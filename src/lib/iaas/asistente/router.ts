/** Enrutamiento de chat. Las credenciales se inyectan únicamente desde el servidor. */
export interface MensajeModelo {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProveedorIA {
  nombre: "openrouter" | "mistral" | "cerebras" | "groq" | "cloudflare" | "nvidia";
  apiKey: string;
  modelo: string;
  accountId?: string;
}

const ENDPOINTS = {
  nvidia: "https://integrate.api.nvidia.com/v1/chat/completions",
  openrouter: "https://openrouter.ai/api/v1/chat/completions",
  mistral: "https://api.mistral.ai/v1/chat/completions",
  cerebras: "https://api.cerebras.ai/v1/chat/completions",
  groq: "https://api.groq.com/openai/v1/chat/completions",
} as const;

function endpoint(p: ProveedorIA): string | null {
  if (p.nombre !== "cloudflare") return ENDPOINTS[p.nombre];
  // La cuenta se configura en el servidor; nunca permite cambiar el dominio.
  return /^[a-f0-9]{32}$/i.test(p.accountId ?? "")
    ? `https://api.cloudflare.com/client/v4/accounts/${p.accountId}/ai/v1/chat/completions`
    : null;
}

export class AsistenteNoDisponible extends Error {
  constructor() {
    super("El asistente está temporalmente ocupado. Intenta nuevamente en unos momentos.");
    this.name = "AsistenteNoDisponible";
  }
}

interface OpcionesRouter {
  fetch?: typeof fetch;
  ahora?: () => number;
  tiempoIntentoMs?: number;
  registrar?: (evento: {
    proveedor: string;
    estado: number | "conexion" | "respuesta_invalida";
  }) => void;
}

/** Conmutación automática; un 413 admite un solo reintento con contexto reducido. */
export function crearRouter(proveedores: ProveedorIA[], opciones: OpcionesRouter = {}) {
  const solicitar = opciones.fetch ?? fetch;
  const ahora = opciones.ahora ?? Date.now;
  const pausaHasta = new Map<string, number>();
  const enPrueba = new Set<string>();
  const tiempoIntentoMs = opciones.tiempoIntentoMs ?? 15_000;

  function pausar(
    p: ProveedorIA,
    estado: number | "conexion" | "respuesta_invalida",
    respuesta?: Response,
  ) {
    let pausa =
      typeof estado === "number" && [401, 402, 403, 404].includes(estado) ? 300_000 : 30_000;
    if (estado === 429) pausa = 60_000;
    const retryAfter = respuesta?.headers.get("retry-after");
    if (retryAfter) {
      const segundos = Number(retryAfter);
      const espera = Number.isFinite(segundos) ? segundos * 1000 : Date.parse(retryAfter) - ahora();
      if (Number.isFinite(espera)) pausa = Math.max(pausa, Math.min(espera, 900_000));
    }
    pausaHasta.set(p.nombre, ahora() + pausa);
    // Solo metadatos controlados: nunca cuerpo de error, mensajes ni credenciales.
    opciones.registrar?.({ proveedor: p.nombre, estado });
  }

  const usaRazonamiento = (p: (typeof proveedores)[number]) =>
    p.nombre === "cerebras" || p.nombre === "groq" || p.nombre === "cloudflare";

  const endpointDisponible = (p: (typeof proveedores)[number]) => {
    if (!p.apiKey.trim() || (pausaHasta.get(p.nombre) ?? 0) > ahora() || enPrueba.has(p.nombre))
      return null;
    return endpoint(p);
  };

  return async function consultar(
    mensajes: MensajeModelo[],
    signal?: AbortSignal,
    mensajesReducidos?: MensajeModelo[],
  ): Promise<string> {
    for (const p of proveedores) {
      signal?.throwIfAborted();
      const url = endpointDisponible(p);
      if (!url) continue;
      // Tras una pausa, solo una solicitud prueba la recuperación del proveedor.
      const recuperando = pausaHasta.has(p.nombre);
      if (recuperando) enPrueba.add(p.nombre);
      const limite = new AbortController();
      const temporizador = setTimeout(() => limite.abort(), tiempoIntentoMs);
      const cancelar = () => limite.abort();
      signal?.addEventListener("abort", cancelar, { once: true });
      try {
        const razonamiento = usaRazonamiento(p);
        const enviar = (contenido: MensajeModelo[]) =>
          solicitar(url, {
            method: "POST",
            headers: { "Content-Type": "application/json", Authorization: `Bearer ${p.apiKey}` },
            redirect: "error",
            cache: "no-store",
            signal: limite.signal,
            body: JSON.stringify({
              model: p.modelo,
              messages: contenido,
              max_tokens: 2048,
              stream: false,
              ...(razonamiento ? { reasoning_effort: "low" } : {}),
              // Nemotron permite desactivar el razonamiento extendido para respuestas ágiles.
              ...(p.nombre === "nvidia"
                ? { chat_template_kwargs: { enable_thinking: false } }
                : {}),
            }),
          });
        let respuesta = await enviar(mensajes);
        if (respuesta.status === 413 && mensajesReducidos) {
          opciones.registrar?.({ proveedor: p.nombre, estado: 413 });
          await respuesta.body?.cancel();
          signal?.throwIfAborted();
          respuesta = await enviar(mensajesReducidos);
        }
        if (!respuesta.ok) {
          // Errores de una petición concreta no vuelven indisponible al proveedor
          // para el resto de consultas (un 413 no es una caída ni falta de saldo).
          if ([400, 413, 422].includes(respuesta.status))
            opciones.registrar?.({ proveedor: p.nombre, estado: respuesta.status });
          else pausar(p, respuesta.status, respuesta);
          await respuesta.body?.cancel();
          continue;
        }
        const data = await respuesta.json();
        const choice = data?.choices?.[0];
        const contenido = choice?.message?.content;
        if (
          typeof contenido !== "string" ||
          !contenido.trim() ||
          choice.finish_reason === "length" ||
          data.error
        ) {
          pausar(p, "respuesta_invalida");
          continue;
        }
        pausaHasta.delete(p.nombre);
        return contenido.trim();
      } catch {
        signal?.throwIfAborted();
        pausar(p, "conexion");
      } finally {
        clearTimeout(temporizador);
        signal?.removeEventListener("abort", cancelar);
        if (recuperando) enPrueba.delete(p.nombre);
      }
    }
    throw new AsistenteNoDisponible();
  };
}
