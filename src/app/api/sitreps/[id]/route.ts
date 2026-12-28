import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { parseContenidoSitrep } from "@/lib/iaas/sitrep-instrumento";

// PUT /api/sitreps/[id] - actualizar / marcar envío (el ENVÍO es un evento
// de auditoría distinto de la generación y de la emisión del documento)
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Sitrep", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.sitrep.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("SITREP no encontrado");

    const data: Record<string, unknown> = {};
    if (body.notas !== undefined) data.notas = toStringOrNull(body.notas);
    if (body.destinatario !== undefined) data.destinatario = toStringOrNull(body.destinatario);
    if (body.contenido !== undefined) {
      // Instrumento Anexo 2: saneado con blanquealista de claves
      if (body.contenido !== null && (typeof body.contenido !== "object" || Array.isArray(body.contenido))) {
        return bad("El contenido del SITREP debe ser un objeto con los campos del instrumento del Anexo 2");
      }
      data.contenido = body.contenido === null ? null : JSON.stringify(parseContenidoSitrep(JSON.stringify(body.contenido)));
    }
    if (body.enviado !== undefined) {
      data.enviado = Boolean(body.enviado);
      data.fechaEnvio = body.enviado ? (toDate(body.fechaEnvio) ?? new Date()) : null;
    }

    const sitrep = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizado = await tx.sitrep.update({ where: { id }, data });
        const esEnvio = body.enviado === true && !existente.enviado;
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizado as unknown as Record<string, unknown>,
        );
        if (esEnvio || diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Sitrep",
            registroId: id,
            registroEtiqueta: `SITREP ${existente.tipo} · ${existente.brote.codigo}`,
            broteId: existente.broteId,
            broteCodigo: existente.brote.codigo,
            tipoOperacion: esEnvio ? "ENVIO" : "ACTUALIZACION",
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
            campos: esEnvio
              ? [
                  { campo: "enviado", anterior: existente.enviado, posterior: true, sensible: false },
                  { campo: "fechaEnvio", anterior: existente.fechaEnvio, posterior: actualizado.fechaEnvio, sensible: false },
                  { campo: "destinatario", anterior: existente.destinatario, posterior: actualizado.destinatario, sensible: false },
                ]
              : diff,
          });
        }
        return actualizado;
      }),
    );
    return ok(sitrep);
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/sitreps/[id] - baja con motivo; la EMISIÓN del documento
// (ReporteEmitido) es independiente y se conserva íntegra.
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Sitrep", registroId: id, tipoOperacion: "BAJA_FISICA" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) return bad("La baja de un SITREP exige un motivo explícito. El documento emitido y archivado se conserva.");

    const existente = await db.sitrep.findUnique({ where: { id }, include: { brote: true } });
    if (!existente) return notFound("SITREP no encontrado");

    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.sitrep.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Sitrep",
          registroId: id,
          registroEtiqueta: `SITREP ${existente.tipo} · ${existente.brote.codigo}`,
          broteId: existente.broteId,
          broteCodigo: existente.brote.codigo,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [{ campo: "tipo", anterior: existente.tipo, posterior: null, sensible: false }],
        });
      }),
    );
    return ok({ eliminado: true, aviso: "El registro del flujo se eliminó con trazabilidad; los reportes emitidos archivados se conservan." });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
