import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { parseContenidoSitrep } from "@/lib/iaas/sitrep-instrumento";

// POST /api/sitreps - generar SITREP (registro del flujo de trabajo) con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "Sitrep", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const broteId = toStringOrNull(body.broteId);
    const tipo = toStringOrNull(body.tipo);
    if (!broteId || !tipo) return bad("El brote y el tipo de SITREP son obligatorios");

    const brote = await db.brote.findUnique({ where: { id: broteId } });
    if (!brote) return bad("Brote no encontrado");

    // Contenido del instrumento Anexo 2 (campos manuales): saneado con
    // blanquealista de claves antes de persistirlo en Sitrep.contenido.
    let contenidoJson: string | null = null;
    if (body.contenido !== undefined && body.contenido !== null) {
      if (typeof body.contenido !== "object" || Array.isArray(body.contenido)) {
        return bad("El contenido del SITREP debe ser un objeto con los campos del instrumento del Anexo 2");
      }
      contenidoJson = JSON.stringify(parseContenidoSitrep(JSON.stringify(body.contenido)));
    }

    const sitrep = await conCandado(() =>
      db.$transaction(async (tx) => {
        const creado = await tx.sitrep.create({
          data: {
            broteId,
            tipo,
            destinatario: toStringOrNull(body.destinatario) ?? "",
            contenido: contenidoJson,
            notas: toStringOrNull(body.notas),
          },
          include: { brote: { include: { ips: true } } },
        });
        await registrarEvento(tx, {
          entidad: "Sitrep",
          registroId: creado.id,
          registroEtiqueta: `SITREP ${creado.tipo} · ${brote.codigo}`,
          broteId,
          broteCodigo: brote.codigo,
          tipoOperacion: "CREACION",
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          motivo: ctx.motivo,
          campos: [{ campo: "tipo", anterior: null, posterior: creado.tipo, sensible: false }],
        });
        return creado;
      }),
    );
    return ok(sitrep, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
