import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toDate, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// POST /api/medidas - crear medida de control con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "MedidaControl", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const broteId = toStringOrNull(body.broteId);
    const descripcion = toStringOrNull(body.descripcion);
    if (!broteId) return bad("El brote es obligatorio");
    if (!descripcion) return bad("La descripción de la medida es obligatoria");
    const brote = await db.brote.findUnique({ where: { id: broteId } });
    if (!brote) return bad("El brote indicado no existe");

    const medida = await conCandado(() =>
      db.$transaction(async (tx) => {
        const creada = await tx.medidaControl.create({
          data: {
            broteId,
            categoria: toStringOrNull(body.categoria) ?? "OTRO",
            descripcion,
            responsable: toStringOrNull(body.responsable),
            fechaInicio: toDate(body.fechaInicio),
            fechaFin: toDate(body.fechaFin),
            estado: toStringOrNull(body.estado) ?? "PLANIFICADA",
            efectividad: toStringOrNull(body.efectividad),
            // Anexo 2 SITREP — apartado 2.C
            metodoVerificacion: toStringOrNull(body.metodoVerificacion),
            cumplido: body.cumplido === undefined || body.cumplido === null ? null : Boolean(body.cumplido),
          },
        });
        await registrarEvento(tx, {
          entidad: "MedidaControl",
          registroId: creada.id,
          registroEtiqueta: creada.descripcion.slice(0, 60),
          broteId,
          broteCodigo: brote.codigo,
          tipoOperacion: "CREACION",
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          motivo: ctx.motivo,
          campos: [{ campo: "categoria", anterior: null, posterior: creada.categoria, sensible: false }],
        });
        return creada;
      }),
    );
    return ok(medida, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
