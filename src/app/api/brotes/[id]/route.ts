import { actualizarRegistro, darDeBaja, avisoCambio, type RutaPorId } from "../../mutaciones";
import { camposBrote } from "../campos";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, notFound, bad, serverError, toStringOrNull } from "@/lib/iaas/api-helpers";
import {
  calcularIndicadoresBrote,
  construirCurvaEpidemica,
  construirCurvaEpidemicaDetallada,
  fechaElegibleCierre,
  esNotificacionOportuna,
} from "@/lib/iaas/indicadores";
import { cambioFormulario, registrarEvento, calcularDiff } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// GET /api/brotes/[id] - detalle completo del brote para la investigación
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const brote = await db.brote.findUnique({
      where: { id },
      include: {
        ips: true,
        casos: {
          where: { anulado: false },
          include: { uda: true, aislamientos: true },
          orderBy: [{ fechaInicioSintomas: "asc" }, { createdAt: "asc" }],
        },
        sitreps: { orderBy: { fechaGenerado: "desc" } },
        medidas: { orderBy: { createdAt: "desc" } },
        checklist: { orderBy: { componente: "asc" } },
        udas: {
          include: { caso: { select: { nombres: true, apellidos: true, numeroDocumento: true } } },
        },
        trazabilidades: { orderBy: { createdAt: "desc" } },
      },
    });
    if (!brote) return notFound("Brote no encontrado");

    const indicadores = calcularIndicadoresBrote(brote.casos, brote.numeroExpuestos, brote.udas);
    const curvaEpidemica = construirCurvaEpidemica(
      brote.casos,
      brote.fechaInicio,
      brote.fechaUltimoCaso,
    );
    const curvaDetalle = construirCurvaEpidemicaDetallada(brote.casos);
    const oportuna = esNotificacionOportuna(brote.fechaIdentificacion, brote.fechaNotificacion);

    return ok({
      ...brote,
      serviciosAfectadosArr: brote.serviciosAfectados ? safeParse(brote.serviciosAfectados) : [],
      indicadores,
      curvaEpidemica,
      curvaDetalle,
      fechaElegibleCierre: fechaElegibleCierre(brote.fechaUltimoCaso),
      notificacionOportuna: oportuna,
    });
  } catch (e) {
    return serverError(e);
  }
}

function safeParse(s: string): string[] {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [s];
  } catch {
    return [s];
  }
}

// PUT /api/brotes/[id] - actualizar brote con diff agrupado y motivo exigido
// en cambios sensibles (estado, fechas epidemiológicas, denominadores...)
export async function PUT(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return actualizarRegistro(
    req,
    id,
    "Brote",
    async (body, ctx) => {
      const existente = await db.brote.findUnique({ where: { id } });
      if (!existente) return notFound("Brote no encontrado");

      if (body.codigo && body.codigo !== existente.codigo) {
        const duplicado = await db.brote.findUnique({ where: { codigo: body.codigo } });
        if (duplicado) return bad("Ya existe un brote con ese código");
      }

      const brote = await conCandado(() =>
        db.$transaction(async (tx) => {
          const actualizado = await tx.brote.update({
            where: { id },
            data: {
              codigo: toStringOrNull(body.codigo) ?? existente.codigo,
              estado: toStringOrNull(body.estado) ?? existente.estado,
              ...camposBrote(body, existente.esPseudobrote),
            },
          });

          const diff = calcularDiff(existente, actualizado);
          if (diff.length > 0) {
            await registrarEvento(tx, {
              entidad: "Brote",
              registroId: id,
              registroEtiqueta: actualizado.codigo,
              broteId: id,
              broteCodigo: actualizado.codigo,
              ...cambioFormulario(diff, ctx),
            });
          }
          return actualizado;
        }),
      );
      return ok(brote);
    },
    avisoCambio,
  );
}

// DELETE /api/brotes/[id] — baja trazable.
// Si el brote tiene dependencias (casos, SITREP, medidas, UDA, trazabilidades)
// se aplica ANULACIÓN LÓGICA: nada se elimina en cascada y los reportes
// emitidos se conservan. Solo un brote sin dependencias permite baja física.
// En ambos casos se exige motivo explícito.
export async function DELETE(req: NextRequest, { params }: RutaPorId) {
  const { id } = await params;
  return darDeBaja(req, id, "Brote", "ANULACION", async (ctx) => {
    if (!ctx.motivo) {
      return bad(
        "La baja de un brote exige un motivo explícito. Los brotes con investigación avanzada se anulan (baja lógica) conservando casos, SITREP, UDA, evidencias y reportes emitidos.",
      );
    }
    const existente = await db.brote.findUnique({
      where: { id },
      include: {
        _count: {
          select: { casos: true, sitreps: true, medidas: true, udas: true, trazabilidades: true },
        },
      },
    });
    if (!existente) return notFound("Brote no encontrado");
    if (existente.anulado) return bad("El brote ya está anulado");

    const dependientes =
      existente._count.casos +
      existente._count.sitreps +
      existente._count.medidas +
      existente._count.udas +
      existente._count.trazabilidades;

    if (dependientes > 0) {
      // BAJA LÓGICA: no hay eliminación en cascada sobre la investigación
      const brote = await conCandado(() =>
        db.$transaction(async (tx) => {
          const anulado = await tx.brote.update({
            where: { id },
            data: {
              anulado: true,
              motivoAnulacion: ctx.motivo,
              anuladoAt: new Date(),
              anuladoPor: ctx.responsable,
            },
          });
          await registrarEvento(tx, {
            entidad: "Brote",
            registroId: id,
            registroEtiqueta: existente.codigo,
            broteId: id,
            broteCodigo: existente.codigo,
            tipoOperacion: "ANULACION",
            motivo: ctx.motivo,
            responsable: ctx.responsable,
            procedencia: "FORMULARIO",
            campos: [
              { campo: "anulado", anterior: false, posterior: true, sensible: true },
              {
                campo: "dependenciasConservadas",
                anterior: null,
                posterior: existente._count,
                sensible: false,
              },
            ],
          });
          return anulado;
        }),
      );
      return ok({
        anulado: true,
        brote,
        aviso: `El brote tenía ${dependientes} registro(s) asociados: se aplicó baja lógica. Casos, SITREP, UDA, evidencias y reportes emitidos se conservan.`,
      });
    }

    // Baja física solo si no hay dependencias (checklist propio se elimina con él)
    await conCandado(() =>
      db.$transaction(async (tx) => {
        await tx.brote.delete({ where: { id } });
        await registrarEvento(tx, {
          entidad: "Brote",
          registroId: id,
          registroEtiqueta: existente.codigo,
          broteCodigo: existente.codigo,
          tipoOperacion: "BAJA_FISICA",
          ...ctx,
          procedencia: "FORMULARIO",
          campos: [
            { campo: "codigo", anterior: existente.codigo, posterior: null, sensible: false },
          ],
        });
      }),
    );
    return ok({
      eliminado: true,
      aviso: "Brote sin dependencias: se aplicó baja física con trazabilidad.",
    });
  });
}
