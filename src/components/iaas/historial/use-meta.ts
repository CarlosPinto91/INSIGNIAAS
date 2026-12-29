import { useQuery } from "@tanstack/react-query";
import { leerError } from "@/hooks/cliente-audit";
import type { RespuestaMeta } from "./tipos";

export function useMeta() {
  return useQuery<RespuestaMeta>({
    queryKey: ["meta"],
    queryFn: async () => {
      const r = await fetch("/api/meta");
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
  });
}
