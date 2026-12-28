import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff, ErrorMotivoRequerido } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// PUT /api/udas/[id] - actualizar UDA con auditoría; un cambio de CLASIFICACIÓN
// de la muerte es sensible y exige motivo explícito
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Uda", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.uda.findUnique({ where: { id }, include: { caso: true, brote: true } });
    if (!existente) return notFound("UDA no encontrada");

    const uda = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizada = await tx.uda.update({
          where: { id },
          data: {
            clasificacion: toStringOrNull(body.clasificacion) ?? existente.clasificacion,
            cuadroClinico: toStringOrNull(body.cuadroClinico),
            fechaProbableExposicion: toDate(body.fechaProbableExposicion),
            aislamientos: toStringOrNull(body.aislamientos),
            antibiograma: toStringOrNull(body.antibiograma),
            antibioticosDetalle: toStringOrNull(body.antibioticosDetalle),
            antibioticoInicio: toDate(body.antibioticoInicio),
            antibioticoFin: toDate(body.antibioticoFin),
            envioAislamientoIns: body.envioAislamientoIns !== undefined ? Boolean(body.envioAislamientoIns) : existente.envioAislamientoIns,
            causasDefuncion: toStringOrNull(body.causasDefuncion),
            analisis: toStringOrNull(body.analisis),
            fechaEnvio: toDate(body.fechaEnvio),
          },
          include: { caso: true },
        });
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizada as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Uda",
            registroId: id,
            registroEtiqueta: `UDA ${actualizada.clasificacion} · ${existente.caso.nombres}`,
            broteId: existente.broteId,
            broteCodigo: existente.brote.codigo,
            tipoOperacion: "ACTUALIZACION",
            campos: diff,
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
          });
        }
        return actualizada;
      }),
    );
    return ok(uda);
  } catch (e) {
    if (e instanceof ErrorMotivoRequerido) {
      return bad(e.message + " El cambio de clasificación de la muerte exige motivo; regístrelo e intente de nuevo.");
    }
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/udas/[id] - baja con motivo (el análisis de la muerte es
// información sensible del expediente)
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Uda", registroId: id, tipoOperacion: "BAJA_FISICA" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) return bad("La baja de una unidad de análisis exige un motivo explícito. Los reportes UDA emitidos se conservan.");

    const existente = await db.uda.findUnique({ where: { id }, include: { caso: true, brote: true } });
    if (!existente) return notFound("UDA no encontrada");

    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.uda.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Uda",
          registroId: id,
          registroEtiqueta: `UDA ${existente.clasificacion} · ${existente.caso.nombres}`,
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [{ campo: "clasificacion", anterior: existente.clasificacion, posterior: null, sensible: true }],
        });
      }),
    );
    return ok({ eliminado: true, aviso: "El registro UDA se eliminó con trazabilidad; los reportes UDA emitidos archivados se conservan." });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
