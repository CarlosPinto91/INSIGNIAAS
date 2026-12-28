import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toDate, toInt, toStringOrNull } from "@/lib/iaas/api-helpers";
import { calcularIndicadoresBrote, construirCurvaEpidemica, construirCurvaEpidemicaDetallada, fechaElegibleCierre, esNotificacionOportuna } from "@/lib/iaas/indicadores";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff, ErrorMotivoRequerido } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// GET /api/brotes/[id] - detalle completo del brote para la investigación
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const brote = await db.brote.findUnique({
      where: { id },
      include: {
        ips: true,
        casos: {
          where: { anulado: false },
          include: { uda: true, aislamientos: true },
          orderBy: [{ fechaInicioSintomas: "asc" }, { createdAt: "asc" }],
        },
        sitreps: { orderBy: { fechaGenerado: "desc" } },
        medidas: { orderBy: { createdAt: "desc" } },
        checklist: { orderBy: { componente: "asc" } },
        udas: { include: { caso: { select: { nombres: true, apellidos: true, numeroDocumento: true } } } },
        trazabilidades: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!brote) return notFound("Brote no encontrado");

    const indicadores = calcularIndicadoresBrote(brote.casos, brote.numeroExpuestos, brote.udas);
    const curvaEpidemica = construirCurvaEpidemica(brote.casos, brote.fechaInicio, brote.fechaUltimoCaso);
    const curvaDetalle = construirCurvaEpidemicaDetallada(brote.casos);
    const oportuna = esNotificacionOportuna(brote.fechaIdentificacion, brote.fechaNotificacion);

    return ok({
      ...brote,
      serviciosAfectadosArr: brote.serviciosAfectados ? safeParse(brote.serviciosAfectados) : [],
      indicadores,
      curvaEpidemica,
      curvaDetalle,
      fechaElegibleCierre: fechaElegibleCierre(brote.fechaUltimoCaso),
      notificacionOportuna: oportuna,
    });
  } catch (e) {
    return serverError(e);
  }
}

function safeParse(s: string): string[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [s];
  } catch {
    return [s];
  }
}

// PUT /api/brotes/[id] - actualizar brote con diff agrupado y motivo exigido
// en cambios sensibles (estado, fechas epidemiológicas, denominadores...)
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Brote", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.brote.findUnique({ where: { id } });
    if (!existente) return notFound("Brote no encontrado");

    if (body.codigo && body.codigo !== existente.codigo) {
      const duplicado = await db.brote.findUnique({ where: { codigo: body.codigo } });
      if (duplicado) return bad("Ya existe un brote con ese código");
    }

    const brote = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizado = await tx.brote.update({
          where: { id },
          data: {
            codigo: toStringOrNull(body.codigo) ?? existente.codigo,
            estado: toStringOrNull(body.estado) ?? existente.estado,
            fechaIdentificacion: toDate(body.fechaIdentificacion),
            fechaNotificacion: toDate(body.fechaNotificacion),
            fechaInicio: toDate(body.fechaInicio),
            fechaUltimoCaso: toDate(body.fechaUltimoCaso),
            fechaCierre: toDate(body.fechaCierre),
            servicioPrincipal: toStringOrNull(body.servicioPrincipal),
            serviciosAfectados: Array.isArray(body.serviciosAfectados)
              ? JSON.stringify(body.serviciosAfectados)
              : toStringOrNull(body.serviciosAfectados),
            microorganismo: toStringOrNull(body.microorganismo),
            tipoMicroorganismo: toStringOrNull(body.tipoMicroorganismo),
            perfilResistencia: toStringOrNull(body.perfilResistencia),
            tipoMuestra: toStringOrNull(body.tipoMuestra),
            tipoBrote: toStringOrNull(body.tipoBrote),
            criterioConfirmacion: toStringOrNull(body.criterioConfirmacion),
            esPseudobrote: body.esPseudobrote !== undefined ? Boolean(body.esPseudobrote) : existente.esPseudobrote,
            grupoPoblacional: toStringOrNull(body.grupoPoblacional),
            numeroExpuestos: toInt(body.numeroExpuestos),
            definicionCaso: toStringOrNull(body.definicionCaso),
            hipotesis: toStringOrNull(body.hipotesis),
            hipotesisEstado: toStringOrNull(body.hipotesisEstado),
            notas: toStringOrNull(body.notas),
          },
        });

        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizado as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Brote",
            registroId: id,
            registroEtiqueta: actualizado.codigo,
            broteId: id,
            broteCodigo: actualizado.codigo,
            tipoOperacion: "ACTUALIZACION",
            campos: diff,
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
          });
        }
        return actualizado;
      }),
    );
    return ok(brote);
  } catch (e) {
    if (e instanceof ErrorMotivoRequerido) {
      return bad(e.message + " Registre el motivo del cambio e intente de nuevo.");
    }
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/brotes/[id] — baja trazable.
// Si el brote tiene dependencias (casos, SITREP, medidas, UDA, trazabilidades)
// se aplica ANULACIÓN LÓGICA: nada se elimina en cascada y los reportes
// emitidos se conservan. Solo un brote sin dependencias permite baja física.
// En ambos casos se exige motivo explícito.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Brote", registroId: id, tipoOperacion: "ANULACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) {
      return bad("La baja de un brote exige un motivo explícito. Los brotes con investigación avanzada se anulan (baja lógica) conservando casos, SITREP, UDA, evidencias y reportes emitidos.");
    }
    const existente = await db.brote.findUnique({
      where: { id },
      include: {
        _count: { select: { casos: true, sitreps: true, medidas: true, udas: true, trazabilidades: true } },
      },
    });
    if (!existente) return notFound("Brote no encontrado");
    if (existente.anulado) return bad("El brote ya está anulado");

    const dependientes =
      existente._count.casos + existente._count.sitreps + existente._count.medidas + existente._count.udas + existente._count.trazabilidades;

    if (dependientes > 0) {
      // BAJA LÓGICA: no hay eliminación en cascada sobre la investigación
      const brote = await conCandado(() =>
        db.$transaction(async (tx) => {
          const anulado = await tx.brote.update({
            where: { id },
            data: { anulado: true, motivoAnulacion: ctx.motivo, anuladoAt: new Date(), anuladoPor: ctx.responsable },
          });
          await registrarEvento(tx, {
            entidad: "Brote",
            registroId: id,
            registroEtiqueta: existente.codigo,
            broteId: id,
            broteCodigo: existente.codigo,
            tipoOperacion: "ANULACION",
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
            campos: [
              { campo: "anulado", anterior: false, posterior: true, sensible: true },
              { campo: "dependenciasConservadas", anterior: null, posterior: existente._count, sensible: false },
            ],
          });
          return anulado;
        }),
      );
      return ok({
        anulado: true,
        brote,
        aviso: `El brote tenía ${dependientes} registro(s) asociados: se aplicó baja lógica. Casos, SITREP, UDA, evidencias y reportes emitidos se conservan.`,
      });
    }

    // Baja física solo si no hay dependencias (checklist propio se elimina con él)
    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.brote.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Brote",
          registroId: id,
          registroEtiqueta: existente.codigo,
          broteCodigo: existente.codigo,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [{ campo: "codigo", anterior: existente.codigo, posterior: null, sensible: false }],
        });
      }),
    );
    return ok({ eliminado: true, aviso: "Brote sin dependencias: se aplicó baja física con trazabilidad." });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
