import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// POST /api/trazabilidades - registrar medicamento/insumo (Anexo 3) con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "Trazabilidad", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const broteId = toStringOrNull(body.broteId);
    const nombre = toStringOrNull(body.nombre);
    if (!broteId) return bad("El brote es obligatorio");
    if (!nombre) return bad("El nombre del medicamento/insumo es obligatorio");
    const brote = await db.brote.findUnique({ where: { id: broteId } });
    if (!brote) return bad("El brote indicado no existe");

    const trazabilidad = await conCandado(() =>
      db.$transaction(async (tx) => {
        const creada = await tx.trazabilidad.create({
          data: {
            broteId,
            tipo: toStringOrNull(body.tipo) ?? "MEDICAMENTO",
            nombre,
            lote: toStringOrNull(body.lote),
            marcaFabricante: toStringOrNull(body.marcaFabricante),
            fechaVencimiento: toDate(body.fechaVencimiento),
            proveedor: toStringOrNull(body.proveedor),
            casosReciben: toStringOrNull(body.casosReciben),
            observaciones: toStringOrNull(body.observaciones),
          },
        });
        await registrarEvento(tx, {
          entidad: "Trazabilidad",
          registroId: creada.id,
          registroEtiqueta: creada.nombre,
          broteId,
          broteCodigo: brote.codigo,
          tipoOperacion: "CREACION",
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          motivo: ctx.motivo,
          campos: [{ campo: "tipo", anterior: null, posterior: creada.tipo, sensible: false }],
        });
        return creada;
      }),
    );
    return ok(trazabilidad, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
