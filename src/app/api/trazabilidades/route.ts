import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toStringOrNull } from "@/lib/iaas/api-helpers";
import {
  conTransaccion,
  entradaFormulario,
  registrarEvento,
  registrarIntentoFallido,
  contextoDePeticion,
} from "../mutaciones";
import { camposTrazabilidad } from "./campos";

// POST /api/trazabilidades - registrar medicamento/insumo (Anexo 3) con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = entradaFormulario("Trazabilidad", "CREACION", ctx.responsable);
  try {
    const body = await req.json();
    const broteId = toStringOrNull(body.broteId);
    const nombre = toStringOrNull(body.nombre);
    if (!broteId) return bad("El brote es obligatorio");
    if (!nombre) return bad("El nombre del medicamento/insumo es obligatorio");
    const brote = await db.brote.findUnique({ where: { id: broteId } });
    if (!brote) return bad("El brote indicado no existe");

    const trazabilidad = await conTransaccion(async (tx) => {
      const creada = await tx.trazabilidad.create({
        data: {
          broteId,
          tipo: toStringOrNull(body.tipo) ?? "MEDICAMENTO",
          nombre,
          ...camposTrazabilidad(body),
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
    });
    return ok(trazabilidad, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
