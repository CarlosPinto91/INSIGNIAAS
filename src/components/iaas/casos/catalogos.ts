import { useQuery } from "@tanstack/react-query";
import type { BroteRef, IpsItem } from "./tipos";

export function useBrotes() {
  return useQuery<BroteRef[]>({
    queryKey: ["brotes"],
    queryFn: async () => {
      const r = await fetch("/api/brotes");
      if (!r.ok) throw new Error("Error consultando brotes");
      return (await r.json()) as BroteRef[];
    },
  });
}

export function useIpsActivas() {
  return useQuery<IpsItem[]>({
    queryKey: ["ips", "activas"],
    queryFn: async () => {
      const r = await fetch("/api/ips?soloActivas=true");
      if (!r.ok) throw new Error("Error consultando IPS");
      return (await r.json()) as IpsItem[];
    },
  });
}

export { type IpsItem, labelCaracterIps, labelNivelIps } from "./tipos";
