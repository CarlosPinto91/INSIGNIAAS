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
import { camposUda } from "./campos";

// POST /api/udas - crear unidad de análisis de muerte con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = entradaFormulario("Uda", "CREACION", ctx.responsable);
  try {
    const body = await req.json();
    const casoId = toStringOrNull(body.casoId);
    if (!casoId) return bad("El caso es obligatorio");

    const caso = await db.caso.findUnique({
      where: { id: casoId },
      include: { uda: true, brote: true },
    });
    if (!caso) return bad("El caso no existe");
    if (caso.estadoPaciente !== "FALLECIDO")
      return bad("Solo se puede crear UDA a casos fallecidos");
    if (caso.uda) return bad("Este caso ya tiene una unidad de análisis registrada");
    if (!caso.broteId) return bad("El caso debe pertenecer a un brote para crear la UDA");
    const broteIdDelCaso = caso.broteId;

    const uda = await conTransaccion(async (tx) => {
      const creada = await tx.uda.create({
        data: {
          casoId,
          broteId: broteIdDelCaso,
          ...camposUda(body),
        },
        include: { caso: true },
      });
      await registrarEvento(tx, {
        entidad: "Uda",
        registroId: creada.id,
        registroEtiqueta: `UDA ${creada.clasificacion} · ${caso.nombres}`,
        broteId: caso.broteId,
        broteCodigo: caso.brote?.codigo ?? null,
        tipoOperacion: "CREACION",
        responsable: ctx.responsable,
        procedencia: "FORMULARIO",
        motivo: ctx.motivo,
        campos: [
          {
            campo: "clasificacion",
            anterior: null,
            posterior: creada.clasificacion,
            sensible: true,
          },
        ],
      });
      return creada;
    });
    return ok(uda, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
