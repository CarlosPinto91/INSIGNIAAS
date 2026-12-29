import type { PrismaClient } from "@prisma/client";
import { actual } from "./solicitud";
export const db = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = actual().prisma;
    const value = client[property];
    return typeof value === "function" ? value.bind(client) : value;
  },
});
export async function abrirPunto(ruta: string): Promise<PrismaClient> {
  return actual().abrirPunto(ruta);
}
