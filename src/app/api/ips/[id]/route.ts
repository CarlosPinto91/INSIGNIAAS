import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion, calcularDiff, ErrorMotivoRequerido } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// PUT /api/ips/[id] - actualizar IPS con auditoría (desactivar es sensible)
export async function PUT(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Ips", registroId: id, tipoOperacion: "ACTUALIZACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    const existente = await db.ips.findUnique({ where: { id } });
    if (!existente) return notFound("IPS no encontrada");

    const ips = await conCandado(() =>
      db.$transaction(async (tx) => {
        const actualizada = await tx.ips.update({
          where: { id },
          data: {
            codigo: toStringOrNull(body.codigo) ?? existente.codigo,
            nombre: toStringOrNull(body.nombre) ?? existente.nombre,
            municipio: toStringOrNull(body.municipio) ?? "",
            departamento: toStringOrNull(body.departamento) ?? "Meta",
            nivel: toStringOrNull(body.nivel) ?? existente.nivel,
            caracter: toStringOrNull(body.caracter) ?? existente.caracter,
            tieneUci: Boolean(body.tieneUci),
            activo: body.activo !== undefined ? Boolean(body.activo) : existente.activo,
          },
        });
        const diff = calcularDiff(
          existente as unknown as Record<string, unknown>,
          actualizada as unknown as Record<string, unknown>,
        );
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Ips",
            registroId: id,
            registroEtiqueta: `${actualizada.codigo} — ${actualizada.nombre}`,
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
    return ok(ips);
  } catch (e) {
    if (e instanceof ErrorMotivoRequerido) return bad(e.message + " (p. ej. al desactivar una IPS) Registre el motivo e intente de nuevo.");
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// DELETE /api/ips/[id] - baja trazable: desactiva si hay datos, elimina si está vacía
export async function DELETE(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const entrada = { entidad: "Ips", registroId: id, tipoOperacion: "ANULACION" as const, responsable: null as string | null, procedencia: "FORMULARIO" as const };
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    if (!ctx.motivo) return bad("La baja de una IPS exige un motivo explícito.");

    const existente = await db.ips.findUnique({ where: { id }, include: { _count: { select: { brotes: true, casos: true } } } });
    if (!existente) return notFound("IPS no encontrada");

    if (existente._count.brotes > 0 || existente._count.casos > 0) {
      const ips = await conCandado(() =>
        db.$transaction(async (tx) => {
          const desactivada = await tx.ips.update({ where: { id }, data: { activo: false } });
          await registrarEvento(tx, {
            entidad: "Ips",
            registroId: id,
            registroEtiqueta: `${existente.codigo} — ${existente.nombre}`,
            tipoOperacion: "ANULACION",
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
            campos: [{ campo: "activo", anterior: existente.activo, posterior: false, sensible: true }],
          });
          return desactivada;
        }),
      );
      return ok({ desactivada: true, ips, message: "La IPS tiene brotes o casos asociados; se desactivó (baja trazable) en lugar de eliminarse." });
    }

    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.ips.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Ips",
          registroId: id,
          registroEtiqueta: `${existente.codigo} — ${existente.nombre}`,
          tipoOperacion: "BAJA_FISICA",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [{ campo: "codigo", anterior: existente.codigo, posterior: null, sensible: false }],
        });
      }),
    );
    return ok({ eliminada: true });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
