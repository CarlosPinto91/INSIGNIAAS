import { NextRequest } from "next/server";
import { notFound, serverError } from "@/lib/iaas/api-helpers";
import { leerRespaldoGenerado } from "@/lib/iaas/respaldo/generar";
import { anotar } from "@/lib/iaas/respaldo/journal";
import { decodificarCabecera, responsableRegistrado } from "@/lib/iaas/auditoria";

// GET /api/respaldos/[id]/descargar — descarga un respaldo generado.
// Sirve exactamente los bytes persistidos (no se regenera).
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    // El id solo puede contener caracteres seguros (uuid); se valida por si acaso
    if (!/^[a-zA-Z0-9-]+$/.test(id)) return notFound("Respaldo no encontrado");
    const leido = await leerRespaldoGenerado(id);
    if (!leido) return notFound("Respaldo no encontrado");

    const responsable = responsableRegistrado(
      decodificarCabecera(req.headers.get("x-responsable")),
    );
    await anotar(
      "DESCARGA_INICIADA",
      { backupId: id, tamanoBytes: leido.buffer.length },
      responsable,
    );

    return new Response(new Uint8Array(leido.buffer), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="vigiaas-respaldo-${id}.json"; filename*=UTF-8''vigiaas-respaldo-${encodeURIComponent(id)}.json`,
        "Content-Length": String(leido.buffer.length),
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (e) {
    return serverError(e);
  }
}
