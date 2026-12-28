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
      return notFound("El contenido almacenado de este reporte no coincide con su resumen: posible alteración. Se rechaza la descarga.");
    }

    // Nombre de archivo saneado (sin rutas ni caracteres de control)
    const nombreSeguro = reporte.nombreArchivo.replace(/[^\w.\- ]+/g, "_");

    return new Response(new Uint8Array(bytes), {
      headers: {
        "Content-Type": reporte.mimeType,
        "Content-Disposition": `attachment; filename="${nombreSeguro}"; filename*=UTF-8''${encodeURIComponent(nombreSeguro)}`,
        "Content-Length": String(bytes.length),
        "X-Content-Type-Options": "nosniff",
        "X-VigIAAS-Origen": "instantanea-conservada",
        "X-VigIAAS-Generacion": String(reporte.generacion),
      },
    });
  } catch (e) {
    return serverError(e);
  }
}
