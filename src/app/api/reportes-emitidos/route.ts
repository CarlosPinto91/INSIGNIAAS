import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, serverError } from "@/lib/iaas/api-helpers";

// GET /api/reportes-emitidos — archivos e instantáneas conservados de cada emisión
// Filtros: tipo, estado, broteCodigo, referenciaId, q
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const tipo = sp.get("tipo");
    const estado = sp.get("estado");
    const broteCodigo = sp.get("broteCodigo");
    const referenciaId = sp.get("referenciaId");
    const q = sp.get("q");

    const reportes = await db.reporteEmitido.findMany({
      where: {
        ...(tipo ? { tipo } : {}),
        ...(estado ? { estado } : {}),
        ...(broteCodigo ? { broteCodigo } : {}),
        ...(referenciaId ? { referenciaId } : {}),
        ...(q
          ? {
              OR: [
                { titulo: { contains: q } },
                { broteCodigo: { contains: q } },
                { referenciaEtiqueta: { contains: q } },
                { nombreArchivo: { contains: q } },
              ],
            }
          : {}),
      },
      select: {
        id: true,
        tipo: true,
        referenciaId: true,
        referenciaTipo: true,
        referenciaEtiqueta: true,
        broteCodigo: true,
        titulo: true,
        nombreArchivo: true,
        mimeType: true,
        tamanoBytes: true,
        checksumSha256: true,
        instantanea: true,
        version: true,
        rectificaAId: true,
        estado: true,
        motivoAnulacion: true,
        emitidoPor: true,
        generacion: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return ok({
      reportes,
      nota: "Las cifras de cada reporte provienen de la instantánea conservada al emitirlo, no de los datos actuales.",
    });
  } catch (e) {
    return serverError(e);
  }
}
