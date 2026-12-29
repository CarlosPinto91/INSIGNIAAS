import { actualizarRegistro, darDeBaja, avisoCambio, type RutaPorId } from "../../mutaciones";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import {
  ok,
  notFound,
  bad,
  toStringOrNull,
  parsearFecha,
  parsearFechaHora,
} from "@/lib/iaas/api-helpers";
import { registrarEvento, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { evaluarRemisionIns } from "@/lib/iaas/remision-ins";
import {
  camposEvaluacion,
  sanearSusceptibilidad,
  sanearPruebas,
  sanearRemisionPorBrote,
  presentarAislamiento,
} from "../route";

// ============================================================================
// PUT /api/aislamientos/[id] — actualizar datos técnicos (RE-EVALÚA con el
// motor de reglas: cambiar los resultados actualiza la evaluación y deja
// trazabilidad del estado anterior → posterior), registrar/retirar el ENVÍO
// (SEPARADO de la evaluación técnica) y registrar/retirar el motivo manual de
// remisión por investigación de brote (distinto de los criterios de
// resistencia).
// DELETE /api/aislamientos/[id] — baja física con motivo obligatorio (el
// evento queda en la auditoría).
// ============================================================================

interface RegistroEnvio {
  fecha?: string;
  responsable?: string;
  destino?: string;
  notas?: string;
}

function consultarAislamiento(id: string) {
  return db.aislamiento.findUnique({
    where: { id },
    include: {
      caso: {
        select: {
          nombres: true,
          apellidos: true,
          broteId: true,
          brote: { select: { codigo: true } },
        },
      },
    },
  });
}

export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(
    req,
    id,
    "Aislamiento",
    async (body, ctx) => {
      const existente = await consultarAislamiento(id);
      if (!existente) return notFound("Aislamiento no encontrado");

      const registroEtiqueta =
        `${existente.microorganismo} · ${existente.caso.nombres} ${existente.caso.apellidos ?? ""}`.trim();

      // --- Sub-acción: registro de envío (separado de la evaluación técnica) ---
      const validarEnvio = () => {
        let registroEnvioValor: string | null | undefined;
        let esEnvio = false;
        let esRetiroEnvio = false;
        if (body.registroEnvio !== undefined) {
          if (body.registroEnvio === null) {
            registroEnvioValor = null;
            esRetiroEnvio = !!existente.registroEnvio;
          } else if (typeof body.registroEnvio === "object" && !Array.isArray(body.registroEnvio)) {
            const o = body.registroEnvio as Record<string, unknown>;
            const fecha = parsearFechaHora(o.fecha);
            if (fecha.estado === "invalida") return bad(`Fecha de envío inválida — ${fecha.razon}`);
            const envio: RegistroEnvio = {
              ...(fecha.estado === "ok"
                ? { fecha: fecha.fecha.toISOString() }
                : { fecha: new Date().toISOString() }),
              ...(typeof o.responsable === "string" && o.responsable.trim() !== ""
                ? { responsable: o.responsable.trim().slice(0, 200) }
                : {}),
              ...(typeof o.destino === "string" && o.destino.trim() !== ""
                ? { destino: o.destino.trim().slice(0, 200) }
                : {}),
              ...(typeof o.notas === "string" && o.notas.trim() !== ""
                ? { notas: o.notas.trim().slice(0, 500) }
                : {}),
            };
            registroEnvioValor = JSON.stringify(envio);
            esEnvio = !existente.registroEnvio;
          }
        }
        return { registroEnvioValor, esEnvio, esRetiroEnvio };
      };
      const validarEnvioResultado = validarEnvio();
      if (validarEnvioResultado instanceof Response) return validarEnvioResultado;
      const { registroEnvioValor, esEnvio, esRetiroEnvio } = validarEnvioResultado;

      // --- Sub-acción: remisión por investigación de brote (motivo manual) ---
      const serializarRemision = () => {
        if (body.remisionPorBrote === undefined) return undefined;
        const saneada = sanearRemisionPorBrote(body.remisionPorBrote);
        return saneada ? JSON.stringify(saneada) : null;
      };
      const remisionPorBroteValor = serializarRemision();

      // --- Datos técnicos (re-evaluación determinista si cambian) ---
      const validarEdicion = () => {
        let microorganismo: string | undefined;
        if (body.microorganismo !== undefined) {
          const m = toStringOrNull(body.microorganismo);
          if (!m) return bad("La identificación del microorganismo es obligatoria");
          microorganismo = m;
        }

        let susceptibilidad: ReturnType<typeof sanearSusceptibilidad> | undefined;
        let pruebasDocumentadas: ReturnType<typeof sanearPruebas> | undefined;
        if (body.susceptibilidad !== undefined) {
          try {
            susceptibilidad = sanearSusceptibilidad(body.susceptibilidad);
          } catch (e) {
            return bad(e instanceof Error ? e.message : "susceptibilidad inválida");
          }
        }
        if (body.pruebasDocumentadas !== undefined) {
          try {
            pruebasDocumentadas = sanearPruebas(body.pruebasDocumentadas);
          } catch (e) {
            return bad(e instanceof Error ? e.message : "pruebasDocumentadas inválidas");
          }
        }

        const fechaToma =
          body.fechaTomaMuestra !== undefined ? parsearFecha(body.fechaTomaMuestra) : null;
        if (fechaToma && fechaToma.estado === "invalida")
          return bad(`Fecha de toma de muestra inválida — ${fechaToma.razon}`);
        return { microorganismo, susceptibilidad, pruebasDocumentadas, fechaToma };
      };
      const validarEdicionResultado = validarEdicion();
      if (validarEdicionResultado instanceof Response) return validarEdicionResultado;
      const { microorganismo, susceptibilidad, pruebasDocumentadas, fechaToma } =
        validarEdicionResultado;

      const tipoMuestra =
        body.tipoMuestra !== undefined ? toStringOrNull(body.tipoMuestra) : existente.tipoMuestra;
      const mecanismoResistencia =
        body.mecanismoResistencia !== undefined
          ? toStringOrNull(body.mecanismoResistencia)
          : existente.mecanismoResistencia;

      const hayCambiosTecnicos = () =>
        (microorganismo !== undefined && microorganismo !== existente.microorganismo) ||
        susceptibilidad !== undefined ||
        pruebasDocumentadas !== undefined ||
        (tipoMuestra !== undefined && tipoMuestra !== existente.tipoMuestra) ||
        fechaToma !== null ||
        (mecanismoResistencia !== undefined &&
          mecanismoResistencia !== existente.mecanismoResistencia);

      const evaluarCambios = () => {
        // Evaluación (re-evaluada si cambian datos técnicos; si no, se conserva).
        // Los resultados NO enviados conservan los valores existentes (no se
        // mezclan aislamientos ni se convierten pruebas no enviadas en vacías).
        let evaluacion: ReturnType<typeof evaluarRemisionIns> | null = null;
        if (hayCambiosTecnicos()) {
          const susParaEvaluar = susceptibilidad ?? presentarAislamiento(existente).susceptibilidad;
          const pruebasParaEvaluar =
            pruebasDocumentadas ?? presentarAislamiento(existente).pruebasDocumentadas;
          evaluacion = evaluarRemisionIns({
            microorganismo: microorganismo ?? existente.microorganismo,
            metodoIdentificacion:
              body.metodoIdentificacion !== undefined
                ? toStringOrNull(body.metodoIdentificacion)
                : existente.metodoIdentificacion,
            tipoMuestra: tipoMuestra ?? existente.tipoMuestra,
            servicio:
              body.servicio !== undefined ? toStringOrNull(body.servicio) : existente.servicio,
            fechaTomaMuestra:
              fechaToma && fechaToma.estado === "ok"
                ? fechaToma.fecha
                : fechaToma
                  ? null
                  : existente.fechaTomaMuestra,
            susceptibilidad: susParaEvaluar,
            pruebasDocumentadas: pruebasParaEvaluar,
            mecanismoResistencia,
          });
        }
        return evaluacion;
      };
      const evaluacion = evaluarCambios();

      const datosMuestra = () => ({
        ...(microorganismo !== undefined ? { microorganismo } : {}),
        ...(body.metodoIdentificacion !== undefined
          ? { metodoIdentificacion: toStringOrNull(body.metodoIdentificacion) }
          : {}),
        ...(tipoMuestra !== undefined ? { tipoMuestra } : {}),
        ...(fechaToma
          ? { fechaTomaMuestra: fechaToma.estado === "ok" ? fechaToma.fecha : null }
          : {}),
        ...(body.servicio !== undefined ? { servicio: toStringOrNull(body.servicio) } : {}),
        ...(body.numeroAislamiento !== undefined
          ? { numeroAislamiento: toStringOrNull(body.numeroAislamiento) }
          : {}),
      });

      async function actualizarDatos() {
        const actualizado = await conCandado(() =>
          db.$transaction(async (tx) => {
            const a = await tx.aislamiento.update({
              where: { id },
              data: {
                ...datosMuestra(),
                ...(susceptibilidad !== undefined
                  ? { susceptibilidad: JSON.stringify(susceptibilidad) }
                  : {}),
                ...(pruebasDocumentadas !== undefined
                  ? { pruebasDocumentadas: JSON.stringify(pruebasDocumentadas) }
                  : {}),
                ...(mecanismoResistencia !== undefined ? { mecanismoResistencia } : {}),
                ...(body.notas !== undefined ? { notas: toStringOrNull(body.notas) } : {}),
                ...(remisionPorBroteValor !== undefined
                  ? { remisionPorBrote: remisionPorBroteValor }
                  : {}),
                ...(registroEnvioValor !== undefined ? { registroEnvio: registroEnvioValor } : {}),
                ...(evaluacion ? camposEvaluacion(evaluacion, ctx.responsable) : {}),
              },
            });
            return a;
          }),
        );

        return actualizado;
      }
      const actualizado = await actualizarDatos();
      // Auditoría coordinada: ENVIO como evento propio; el resto como
      // ACTUALIZACION con diff semántico (null vs "" vs valores).
      await conCandado(() =>
        db.$transaction(async (tx) => {
          if (esEnvio) {
            await registrarEvento(tx, {
              entidad: "Aislamiento",
              registroId: id,
              registroEtiqueta,
              broteId: existente.caso.broteId,
              broteCodigo: existente.caso.brote?.codigo ?? null,
              tipoOperacion: "ENVIO",
              motivo: ctx.motivo,
              responsable: ctx.responsable,
              procedencia: "FORMULARIO",
              campos: [
                {
                  campo: "registroEnvio",
                  anterior: null,
                  posterior: "registrado",
                  sensible: false,
                },
                {
                  campo: "estadoEvaluacionAlEnviar",
                  anterior: null,
                  posterior: actualizado.estadoEvaluacion,
                  sensible: false,
                },
              ],
            });
          }
          const diff = calcularDiff(existente, actualizado);
          const cambioTecnico = diff.filter((d) =>
            [
              "microorganismo",
              "susceptibilidad",
              "pruebasDocumentadas",
              "mecanismoResistencia",
              "tipoMuestra",
              "fechaTomaMuestra",
              "estadoEvaluacion",
              "remisionPorBrote",
              "registroEnvio",
            ].includes(d.campo),
          );
          if (cambioTecnico.length > 0 || esRetiroEnvio) {
            await registrarEvento(tx, {
              entidad: "Aislamiento",
              registroId: id,
              registroEtiqueta,
              broteId: existente.caso.broteId,
              broteCodigo: existente.caso.brote?.codigo ?? null,
              tipoOperacion: "ACTUALIZACION",
              motivo: ctx.motivo,
              responsable: ctx.responsable,
              procedencia: "FORMULARIO",
              campos: cambioTecnico.map((d) => ({
                ...d,
                sensible:
                  d.campo !== "estadoEvaluacion" && d.campo !== "registroEnvio" ? true : d.sensible,
              })),
            });
          }
        }),
      );

      return ok(presentarAislamiento(actualizado));
    },
    avisoCambio,
  );
}

// DELETE /api/aislamientos/[id] — baja física con motivo obligatorio
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "Aislamiento", "BAJA_FISICA", async (ctx) => {
    if (!ctx.motivo) {
      return bad(
        "La eliminación de un aislamiento exige un motivo explícito; el evento queda registrado en la auditoría.",
      );
    }
    const existente = await consultarAislamiento(id);
    if (!existente) return notFound("Aislamiento no encontrado");

    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.aislamiento.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Aislamiento",
          registroId: id,
          registroEtiqueta:
            `${existente.microorganismo} · ${existente.caso.nombres} ${existente.caso.apellidos ?? ""}`.trim(),
          broteId: existente.caso.broteId,
          broteCodigo: existente.caso.brote?.codigo ?? null,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [
            {
              campo: "microorganismo",
              anterior: existente.microorganismo,
              posterior: null,
              sensible: true,
            },
            {
              campo: "estadoEvaluacion",
              anterior: existente.estadoEvaluacion,
              posterior: null,
              sensible: false,
            },
          ],
        });
      }),
    );
    return ok({ eliminado: true });
  });
}
