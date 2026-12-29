import { conTransaccion, actualizarRegistro, darDeBaja, type RutaPorId } from "../../mutaciones";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, toStringOrNull } from "@/lib/iaas/api-helpers";
import { cambioFormulario, registrarEvento, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// PUT /api/ips/[id] - actualizar IPS con auditoría (desactivar es sensible)
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(
    req,
    id,
    "Ips",
    async (body, ctx) => {
      const existente = await db.ips.findUnique({ where: { id } });
      if (!existente) return notFound("IPS no encontrada");

      const ips = await conTransaccion(async (tx) => {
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
        const diff = calcularDiff(existente, actualizada);
        if (diff.length > 0) {
          await registrarEvento(tx, {
            entidad: "Ips",
            registroId: id,
            registroEtiqueta: `${actualizada.codigo} — ${actualizada.nombre}`,
            ...cambioFormulario(diff, ctx),
          });
        }
        return actualizada;
      });
      return ok(ips);
    },
    " (p. ej. al desactivar una IPS) Registre el motivo e intente de nuevo.",
  );
}

// DELETE /api/ips/[id] - baja trazable: desactiva si hay datos, elimina si está vacía
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "Ips", "ANULACION", async (ctx) => {
    if (!ctx.motivo) return bad("La baja de una IPS exige un motivo explícito.");

    const existente = await db.ips.findUnique({
      where: { id },
      include: { _count: { select: { brotes: true, casos: true } } },
    });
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
            campos: [
              { campo: "activo", anterior: existente.activo, posterior: false, sensible: true },
            ],
          });
          return desactivada;
        }),
      );
      return ok({
        desactivada: true,
        ips,
        message:
          "La IPS tiene brotes o casos asociados; se desactivó (baja trazable) en lugar de eliminarse.",
      });
    }

    await conTransaccion(async (tx) => {
      await tx.ips.delete({ where: { id } });
      await registrarEvento(tx, {
        entidad: "Ips",
        registroId: id,
        registroEtiqueta: `${existente.codigo} — ${existente.nombre}`,
        tipoOperacion: "BAJA_FISICA",
        ...ctx,
        procedencia: "FORMULARIO",
        campos: [{ campo: "codigo", anterior: existente.codigo, posterior: null, sensible: false }],
      });
    });
    return ok({ eliminada: true });
  });
}
