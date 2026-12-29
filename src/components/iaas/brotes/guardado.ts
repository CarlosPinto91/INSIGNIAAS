import type { QueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export function alGuardarEnBrote(
  cliente: QueryClient,
  clave: readonly ["brote", string],
  alternar: (abierto: boolean) => void,
  mensaje: string,
) {
  return {
    onSuccess() {
      toast.success(mensaje);
      cliente.invalidateQueries({ queryKey: clave });
      alternar(false);
    },
    onError: (e: Error) => toast.error(e.message),
  };
}
