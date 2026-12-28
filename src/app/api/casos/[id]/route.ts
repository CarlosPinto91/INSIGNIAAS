import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toDate, toInt, toStringOrNull, erroresFechas } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff, ErrorMotivoRequerido } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { presentarAislamientoCrudo } from "@/lib/iaas/remision-ins";

/** Fechas de calendario del caso con su etiqueta legible para los errores */
const FECHAS_CASO: Array<[campo: string, etiqueta: string]> = [
  ["fechaNacimiento", "fecha de nacimiento"],
  ["fechaIngresoIps", "fecha de ingreso a la IPS"],
  ["fechaIngresoServicio", "fecha de ingreso al servicio"],
  ["fechaInicioSintomas", "fecha de inicio de síntomas"],
  ["fechaTomaMuestra", "fecha de toma de muestra"],
  ["fechaDefuncion", "fecha de defunción"],
];

/** Valida los 6 campos de fecha del body (estricto: rechaza fechas imposibles) */
function validarFechasCaso(body: Record<string, unknown>): string[] {
  const campos: Record<string, unknown> = {};
  for (const [campo, etiqueta] of FECHAS_CASO) campos[etiqueta] = body[campo];
  return erroresFechas(campos);
}

/** tipoClasificacion: valor reconocido o PENDIENTE (nunca se inventa INFECCION) */
function normalizarClasificacionCaso(v: unknown, fallback: string): string {
  const s = toStringOrNull(v);
  if (s === null) return fallback;
  return s === "INFECCION" || s === "COLONIZACION" || s === "PENDIENTE" ? s : "PENDIENTE";
}

/** estadoPaciente: valor reconocido o PENDIENTE (nunca se inventa HOSPITALIZADO) */
function normalizarEstadoCaso(v: unknown, fallback: string): string {
  const s = toStringOrNull(v);
  if (s === null) return fallback;
  return s === "HOSPITALIZADO" || s === "EGRESADO" || s === "FALLECIDO" || s === "PENDIENTE" ? s : "PENDIENTE";
}

// GET /api/casos/[id]
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const caso = await db.caso.findUnique({
      where: { id },
      include: {
        ips: true,
        brote: { select: { id: true, codigo: true, estado: true, microorganismo: true, ips: { select: { nombre: true } } } },
        uda: true,
        aislamientos: { orderBy: { createdAt: "asc" } },
      },
    });
    if (!caso) return notFound("Caso no encontrado");
    // Los aislamientos guardan sus listas como JSON: se entregan PARSEADOS
    // (susceptibilidad, pruebas, reglas, requisitos, advertencias, envío y
    // remisión por brote) junto con la etiqueta legible de la evaluación.
    const { aislamientos, ...resto } = caso;
    return ok({
      ...resto,
      aislamientos: (aislamientos ?? []).map(presentarAislamientoCrudo),
    });
  } catch (e) {
    return serverError(e);
  }
}

// PUT /api/casos/[id] - actualizar caso (también vincular/desvincular de brote).
// Agrupa los campos del guardado en UN evento con diff anterior/posterior;
// si el cambio toca campos sensibles exige motivo explícito (la modificación
// y su trazabilidad se confirman juntas o ninguna).
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Caso", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;

    // Fechas estrictas: una fecha imposible (31/02/2026...) se rechaza con
    // mensaje legible ANTES de escribir nada (no se normaliza en silencio)
    const erroresFecha = validarFechasCaso(body);
    if (erroresFecha.length > 0) return bad(`Fechas inválidas: ${erroresFecha.join("; ")}`);

    const existente = await db.caso.findUnique({ where: { id } });
    if (!existente) return notFound("Caso no encontrado");

    if (body.broteId) {
      const brote = await db.brote.findUnique({ where: { id: body.broteId } });
      if (!brote) return bad("Brote no encontrado");
    }

    const caso = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizado = await tx.caso.update({
          where: { id },
          data: {
            broteId: body.broteId === null ? null : toStringOrNull(body.broteId) ?? existente.broteId,
            ipsId: body.ipsId === null ? null : toStringOrNull(body.ipsId) ?? existente.ipsId,
            sivigilaId: toStringOrNull(body.sivigilaId),
            semanaEpidemiologica: toInt(body.semanaEpidemiologica),
            nombres: toStringOrNull(body.nombres) ?? existente.nombres,
            apellidos: toStringOrNull(body.apellidos),
            tipoDocumento: toStringOrNull(body.tipoDocumento),
            numeroDocumento: toStringOrNull(body.numeroDocumento),
            fechaNacimiento: toDate(body.fechaNacimiento),
            edad: toInt(body.edad),
            unidadEdad: toStringOrNull(body.unidadEdad),
            sexo: toStringOrNull(body.sexo),
            grupoPoblacional: toStringOrNull(body.grupoPoblacional),
            municipioResidencia: toStringOrNull(body.municipioResidencia),
            servicioDiagnostico: toStringOrNull(body.servicioDiagnostico),
            servicio48h: toStringOrNull(body.servicio48h),
            fechaIngresoIps: toDate(body.fechaIngresoIps),
            fechaIngresoServicio: toDate(body.fechaIngresoServicio),
            diagnosticoBase: toStringOrNull(body.diagnosticoBase),
            fechaInicioSintomas: toDate(body.fechaInicioSintomas),
            fechaTomaMuestra: toDate(body.fechaTomaMuestra),
            microorganismo: toStringOrNull(body.microorganismo),
            tipoMuestra: toStringOrNull(body.tipoMuestra),
            diagnosticoIaas: toStringOrNull(body.diagnosticoIaas),
            tipoClasificacion: normalizarClasificacionCaso(body.tipoClasificacion, existente.tipoClasificacion),
            clasificacionIaas: toStringOrNull(body.clasificacionIaas),
            esCasoIndice: body.esCasoIndice !== undefined ? Boolean(body.esCasoIndice) : existente.esCasoIndice,
            esCasoPrimario: body.esCasoPrimario !== undefined ? Boolean(body.esCasoPrimario) : existente.esCasoPrimario,
            perfilResistencia: toStringOrNull(body.perfilResistencia),
            procedimientosInvasivos: Array.isArray(body.procedimientosInvasivos)
              ? JSON.stringify(body.procedimientosInvasivos)
              : toStringOrNull(body.procedimientosInvasivos),
            dispositivos: Array.isArray(body.dispositivos) ? JSON.stringify(body.dispositivos) : toStringOrNull(body.dispositivos),
            medicamentosComunes: toStringOrNull(body.medicamentosComunes),
            antibioticos: toStringOrNull(body.antibioticos),
            comorbilidades: toStringOrNull(body.comorbilidades),
            estadoPaciente: normalizarEstadoCaso(body.estadoPaciente, existente.estadoPaciente),
            fechaDefuncion: toDate(body.fechaDefuncion),
            notas: toStringOrNull(body.notas),
          },
          include: {
            ips: { select: { id: true, nombre: true, municipio: true } },
            brote: { select: { id: true, codigo: true, estado: true, microorganismo: true } },
          },
        });

        const brote = actualizado.broteId ? await tx.brote.findUnique({ where: { id: actualizado.broteId } }) : null;
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizado as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Caso",
            registroId: id,
            registroEtiqueta: `${actualizado.nombres} ${actualizado.apellidos ?? ""}`.trim(),
            broteId: actualizado.broteId,
            broteCodigo: brote?.codigo ?? null,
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
    return ok(caso);
  } catch (e) {
    if (e instanceof ErrorMotivoRequerido) {
      return bad(e.message + " Registre el motivo del cambio e intente de nuevo.");
    }
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/casos/[id] — BAJA LÓGICA TRAZABLE (anulación).
// El caso se retira del conjunto activo pero NO se elimina en cascada su UDA,
// los reportes emitidos ni las evidencias. Requiere motivo explícito.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Caso", registroId: id, tipoOperacion: "ANULACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) {
      return bad("La anulación (baja) de un caso exige un motivo explícito. El caso se retirará del conjunto activo conservando su historial, UDA y reportes emitidos.");
    }
    const existente = await db.caso.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("Caso no encontrado");
    if (existente.anulado) return bad("El caso ya está anulado");

    const caso = await conCandado(() =>
      db.$transaction(async (tx) => {
        const anulado = await tx.caso.update({
          where: { id },
          data: {
            anulado: true,
            motivoAnulacion: ctx.motivo,
            anuladoAt: new Date(),
            anuladoPor: ctx.responsable,
          },
        });
        await registrarEvento(tx, {
          entidad: "Caso",
          registroId: id,
          registroEtiqueta: `${existente.nombres} ${existente.apellidos ?? ""}`.trim(),
          broteId: existente.broteId,
          broteCodigo: existente.brote?.codigo ?? null,
          tipoOperacion: "ANULACION",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [
            { campo: "anulado", anterior: false, posterior: true, sensible: true },
            { campo: "motivoAnulacion", anterior: null, posterior: ctx.motivo, sensible: false },
          ],
        });
        return anulado;
      }),
    );
    return ok({
      anulado: true,
      caso,
      aviso: "El caso se retiró del conjunto activo (baja lógica). Su historial, UDA y reportes emitidos se conservan.",
    });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
