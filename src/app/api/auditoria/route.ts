import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, serverError } from "@/lib/iaas/api-helpers";
import { asegurarDataset, asegurarLineaBase } from "@/lib/iaas/auditoria";

// GET /api/auditoria — consulta del historial de cambios (SOLO LECTURA)
// Filtros: entidad, tipoOperacion, responsable, procedencia, broteId,
//          registroId, operacionId (lote), desde, hasta, q, pagina
export async function GET(req: NextRequest) {
  try {
    await asegurarDataset(db);
    await asegurarLineaBase();

    const sp = req.nextUrl.searchParams;
    const entidad = sp.get("entidad");
    const tipoOperacion = sp.get("tipoOperacion");
    const responsable = sp.get("responsable");
    const procedencia = sp.get("procedencia");
    const broteId = sp.get("broteId");
    const registroId = sp.get("registroId");
    const operacionId = sp.get("operacionId");
    const desde = sp.get("desde");
    const hasta = sp.get("hasta");
    const q = sp.get("q");
    const pagina = Math.max(1, Number(sp.get("pagina") ?? 1));
    const porPagina = Math.min(100, Math.max(10, Number(sp.get("porPagina") ?? 30)));

    const filtroPorFecha = () =>
      desde || hasta
        ? {
            createdAt: {
              ...(desde ? { gte: new Date(desde) } : {}),
              ...(hasta ? { lte: new Date(`${hasta}T23:59:59.999`) } : {}),
            },
          }
        : {};

    const where = {
      ...(entidad ? { entidad } : {}),
      ...(tipoOperacion ? { tipoOperacion } : {}),
      ...(responsable ? { responsable: { contains: responsable } } : {}),
      ...(procedencia ? { procedencia } : {}),
      ...(broteId ? { OR: [{ broteId }, { registroId: broteId }] } : {}),
      ...(registroId ? { registroId } : {}),
      ...(operacionId ? { operacionId } : {}),
      ...filtroPorFecha(),
      ...(q
        ? {
            OR: [
              { registroEtiqueta: { contains: q } },
              { broteCodigo: { contains: q } },
              { motivo: { contains: q } },
              { responsable: { contains: q } },
              { campos: { contains: q } },
            ],
          }
        : {}),
    };

    const [eventos, total, porTipo] = await Promise.all([
      db.eventoAuditoria.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (pagina - 1) * porPagina,
        take: porPagina,
      }),
      db.eventoAuditoria.count({ where }),
      db.eventoAuditoria.groupBy({
        by: ["tipoOperacion"],
        _count: true,
        where: { resultado: "EXITOSA" },
      }),
    ]);

    return ok({
      eventos,
      total,
      pagina,
      porPagina,
      porTipo: Object.fromEntries(porTipo.map((t) => [t.tipoOperacion, t._count])),
      soloLectura: true,
    });
  } catch (e) {
    return serverError(e);
  }
}
