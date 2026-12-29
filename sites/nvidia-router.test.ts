import test from "node:test";
import assert from "node:assert/strict";
import { crearRouter, type ProveedorIA } from "../src/lib/iaas/asistente/router";

const nvidia: ProveedorIA = {
  nombre: "nvidia",
  apiKey: crypto.randomUUID(),
  modelo: "nvidia/nemotron-3-ultra-550b-a55b",
};
const groq: ProveedorIA = {
  nombre: "groq",
  apiKey: crypto.randomUUID(),
  modelo: "openai/gpt-oss-120b",
};
const mensajes = [{ role: "user" as const, content: "Resume los datos sintéticos." }];
const ok = () =>
  Response.json({
    choices: [{ message: { content: "Respuesta del respaldo" }, finish_reason: "stop" }],
  });

test("tras fallar el principal, NVIDIA recibe historial, clave propia y configuración Nemotron", async () => {
  const llamadas: { url: string; init: RequestInit }[] = [];
  const router = crearRouter([groq, nvidia], {
    fetch: (async (url, init) => {
      llamadas.push({ url: String(url), init: init! });
      return llamadas.length === 1 ? new Response(null, { status: 503 }) : ok();
    }) as typeof fetch,
  });
  assert.equal(await router(mensajes), "Respuesta del respaldo");
  assert.equal(llamadas[1].url, "https://integrate.api.nvidia.com/v1/chat/completions");
  assert.equal(
    new Headers(llamadas[1].init.headers).get("Authorization"),
    "Bearer " + nvidia.apiKey,
  );
  const body = JSON.parse(String(llamadas[1].init.body));
  assert.deepEqual(body.messages, mensajes);
  assert.equal(body.model, nvidia.modelo);
  assert.deepEqual(body.chat_template_kwargs, { enable_thinking: false });
  assert.equal(body.reasoning_effort, undefined);
  assert.equal(JSON.parse(String(llamadas[0].init.body)).chat_template_kwargs, undefined);
});

test("NVIDIA con cuota agotada pasa al siguiente y respeta la pausa sin filtrar detalles privados", async () => {
  const eventos: unknown[] = [];
  const urls: string[] = [];
  const router = crearRouter([nvidia, groq], {
    registrar: (e) => eventos.push(e),
    fetch: (async (url) => {
      urls.push(String(url));
      return String(url).includes("nvidia.com")
        ? new Response("private provider detail", {
            status: 429,
            headers: { "retry-after": "120" },
          })
        : ok();
    }) as typeof fetch,
  });
  assert.equal(await router(mensajes), "Respuesta del respaldo");
  assert.equal(await router(mensajes), "Respuesta del respaldo");
  assert.equal(urls.filter((url) => url.includes("nvidia.com")).length, 1);
  assert.deepEqual(eventos, [{ proveedor: "nvidia", estado: 429 }]);
});
