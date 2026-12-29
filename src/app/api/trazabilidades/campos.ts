import { toDate, toStringOrNull } from "@/lib/iaas/api-helpers";

export function camposTrazabilidad(body: Record<string, unknown>) {
  return {
    lote: toStringOrNull(body.lote),
    marcaFabricante: toStringOrNull(body.marcaFabricante),
    fechaVencimiento: toDate(body.fechaVencimiento),
    proveedor: toStringOrNull(body.proveedor),
    casosReciben: toStringOrNull(body.casosReciben),
    observaciones: toStringOrNull(body.observaciones),
  };
}
