import { bad } from "@/lib/iaas/api-helpers";

type Generado = {
  titulo: string;
  nombreArchivo: string;
  mimeType: string;
  buffer: Buffer;
  instantanea: Record<string, unknown>;
};

/** Regenera el documento de la emisión desde los datos actuales */
export async function regenerarDocumento(original: {
  tipo: string;
  referenciaId: string | null;
}): Promise<Generado | { error: ReturnType<typeof bad> }> {
  const refId = original.referenciaId ?? "";
  async function generar() {
    switch (original.tipo) {
      case "SITREP": {
        const { generarSitrepDoc } = await import("@/app/api/export/sitrep/[sitrepId]/route");
        return generarSitrepDoc(refId);
      }
      case "CAPSULA": {
        const { generarCapsulaDoc } = await import("@/app/api/export/capsula/[broteId]/route");
        return generarCapsulaDoc(refId);
      }
      case "UDA": {
        const { generarUdaDoc } = await import("@/app/api/export/uda/[udaId]/route");
        return generarUdaDoc(refId);
      }
    }
  }
  const documento = await generar();
  if (documento) {
    if ("error" in documento && documento.error) return { error: documento.error };
    const { titulo, nombreArchivo, mimeType, buffer, instantanea } = documento;
    return { titulo, nombreArchivo, mimeType, buffer, instantanea };
  }
  return {
    error: bad(
      `La rectificación automática no está disponible para el tipo '${original.tipo}'; genere una nueva emisión desde el expediente.`,
    ),
  };
}
