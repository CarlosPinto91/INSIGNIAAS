import { actual } from "../../solicitud";
import { crearRouter, type ProveedorIA } from "./router";

// Modelos contrastados con los catálogos de las cuentas el 22-09-2026.
// Primero los proveedores verificados disponibles; conserva los modelos de mayor capacidad.
// Evita pagar latencia por cuentas sin saldo/cuota antes de cada respuesta.
function proveedores(): ProveedorIA[] {
  const env = actual().env;
  return [
    {
      nombre: "groq",
      apiKey: env.GROQ_API_KEY ?? "",
      modelo: env.GROQ_MODEL || "openai/gpt-oss-120b",
    },
    {
      nombre: "cloudflare",
      apiKey: env.CLOUDFLARE_API_TOKEN ?? "",
      modelo: env.CLOUDFLARE_MODEL || "@cf/openai/gpt-oss-120b",
      accountId: env.CLOUDFLARE_ACCOUNT_ID,
    },
    {
      nombre: "openrouter",
      apiKey: env.OPENROUTER_API_KEY ?? "",
      modelo: env.OPENROUTER_MODEL || "anthropic/claude-opus-5.5",
    },
    {
      nombre: "nvidia",
      apiKey: env.NVIDIA_API_KEY ?? "",
      modelo: env.NVIDIA_MODEL || "nvidia/nemotron-3-ultra-550b-a55b",
    },
    {
      nombre: "mistral",
      apiKey: env.MISTRAL_API_KEY ?? "",
      modelo: env.MISTRAL_MODEL || "mistral-medium-latest",
    },
    {
      nombre: "cerebras",
      apiKey: env.CEREBRAS_API_KEY ?? "",
      modelo: env.CEREBRAS_MODEL || "gpt-oss-120b",
    },
  ];
}

let router: ReturnType<typeof crearRouter>;
export function consultarModelo(...args: Parameters<ReturnType<typeof crearRouter>>) {
  router ??= crearRouter(proveedores(), {
    tiempoIntentoMs: 10_000,
    fetch: (input, init) => fetch(input, { ...init, redirect: "manual" }),
    registrar: ({ proveedor, estado }) =>
      console.warn(`[asistente/router] ${proveedor}: ${estado}`),
  });
  return router(...args);
}
