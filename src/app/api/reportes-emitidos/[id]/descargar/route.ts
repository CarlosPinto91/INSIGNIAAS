import { descargaConservada } from "@/lib/iaas/emisiones";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { notFound, serverError } from "@/lib/iaas/api-helpers";
import { sha256hex } from "@/lib/iaas/respaldo/formato";

// GET /api/reportes-emitidos/[id]/descargar — sirve los BYTES CONSERVADOS de la
// emisión (no se regenera). Verifica el checksum en lectura: si el contenido
// almacenado fue alterado, se rechaza en lugar de servirlo.
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const reporte = await db.reporteEmitido.findUnique({ where: { id } });
    if (!reporte) return notFound("Reporte emitido no encontrado");

    const bytes = Buffer.from(reporte.contenidoB64, "base64");
    const checksum = sha256hex(bytes);
    if (checksum !== reporte.checksumSha256) {
      return notFound(
        "El contenido almacenado de este reporte no coincide con su resumen: posible alteración. Se rechaza la descarga.",
      );
    }
    return descargaConservada(reporte, bytes);
  } catch (e) {
    return serverError(e);
  }
}
