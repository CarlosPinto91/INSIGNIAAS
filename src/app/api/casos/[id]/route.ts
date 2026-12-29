import { actualizarRegistro, darDeBaja, avisoCambio, type RutaPorId } from "../../mutaciones";
import { camposCaso, validarFechasCaso, relacionesCaso } from "../campos";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toInt, toStringOrNull } from "@/lib/iaas/api-helpers";
import { cambioFormulario, registrarEvento, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { presentarAislamientoCrudo } from "@/lib/iaas/remision-ins";

// GET /api/casos/[id]
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const caso = await db.caso.findUnique({
      where: { id },
      include: {
        ips: true,
        brote: {
          select: {
            id: true,
            codigo: true,
            estado: true,
            microorganismo: true,
            ips: { select: { nombre: true } },
          },
        },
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
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(
    req,
    id,
    "Caso",
    async (body, ctx) => {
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
              broteId:
                body.broteId === null ? null : (toStringOrNull(body.broteId) ?? existente.broteId),
              ipsId: body.ipsId === null ? null : (toStringOrNull(body.ipsId) ?? existente.ipsId),
              sivigilaId: toStringOrNull(body.sivigilaId),
              semanaEpidemiologica: toInt(body.semanaEpidemiologica),
              nombres: toStringOrNull(body.nombres) ?? existente.nombres,
              ...camposCaso(body, existente),
            },
            include: relacionesCaso,
          });

          const brote = actualizado.broteId
            ? await tx.brote.findUnique({ where: { id: actualizado.broteId } })
            : null;
          const diff = calcularDiff(existente, actualizado);
          if (diff.length > 0) {
            await registrarEvento(tx, {
              entidad: "Caso",
              registroId: id,
              registroEtiqueta: `${actualizado.nombres} ${actualizado.apellidos ?? ""}`.trim(),
              broteId: actualizado.broteId,
              broteCodigo: brote?.codigo ?? null,
              ...cambioFormulario(diff, ctx),
            });
          }
          return actualizado;
        }),
      );
      return ok(caso);
    },
    avisoCambio,
  );
}

// DELETE /api/casos/[id] — BAJA LÓGICA TRAZABLE (anulación).
// El caso se retira del conjunto activo pero NO se elimina en cascada su UDA,
// los reportes emitidos ni las evidencias. Requiere motivo explícito.
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "Caso", "ANULACION", async (ctx) => {
    if (!ctx.motivo) {
      return bad(
        "La anulación (baja) de un caso exige un motivo explícito. El caso se retirará del conjunto activo conservando su historial, UDA y reportes emitidos.",
      );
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
      aviso:
        "El caso se retiró del conjunto activo (baja lógica). Su historial, UDA y reportes emitidos se conservan.",
    });
  });
}
