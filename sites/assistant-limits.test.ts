import test from "node:test";
import assert from "node:assert/strict";
import {
  crearRouter,
  AsistenteNoDisponible,
  type MensajeModelo,
  type ProveedorIA,
} from "../src/lib/iaas/asistente/router";
import { prepararMensajes } from "../src/lib/iaas/asistente/mensajes";
import { construirContextoDatos } from "../src/lib/iaas/asistente/contexto";
import { POST } from "../src/app/api/asistente/route";
import { ultimoPrompt } from "./analytics-fixture";

const proveedores: ProveedorIA[] = [
  { nombre: "groq", apiKey: crypto.randomUUID(), modelo: "test-model" },
  { nombre: "mistral", apiKey: crypto.randomUUID(), modelo: "test-model" },
];
const mensajes: MensajeModelo[] = [
  { role: "system", content: "Contexto largo de prueba" },
  { role: "user", content: "Consulta" },
];
const reducidos: MensajeModelo[] = [
  { role: "system", content: "Breve" },
  { role: "user", content: "Consulta" },
];
const ok = () =>
  Response.json({
    choices: [{ message: { content: "Respuesta verificada" }, finish_reason: "stop" }],
  });

test("413 reintenta una vez con menos contexto y conserva la pregunta", async () => {
  const llamadas: any[] = [];
  const router = crearRouter(proveedores, {
    fetch: (async (url, init) => {
      llamadas.push({ url, body: JSON.parse(String(init?.body)) });
      return llamadas.length === 1 ? new Response(null, { status: 413 }) : ok();
    }) as typeof fetch,
  });
  assert.equal(await router(mensajes, undefined, reducidos), "Respuesta verificada");
  assert.equal(llamadas.length, 2);
  assert.equal(llamadas[0].url, llamadas[1].url);
  assert.deepEqual(llamadas[1].body.messages, reducidos);
  assert.equal(llamadas[1].body.max_tokens, 2048);
});
test("un 413 persistente pasa al respaldo sin bloquear futuras preguntas al principal", async () => {
  const urls: string[] = [];
  let i = 0;
  const router = crearRouter(proveedores, {
    fetch: (async (url) => {
      urls.push(String(url));
      return ++i <= 2 ? new Response(null, { status: 413 }) : ok();
    }) as typeof fetch,
  });
  await router(mensajes, undefined, reducidos);
  await router(reducidos);
  assert.equal(urls.length, 4);
  assert.match(urls[2], /mistral/);
  assert.match(urls[3], /groq/);
});
test("cancelar después del 413 no provoca reintentos ni fallbacks", async () => {
  const signal = new AbortController();
  let calls = 0;
  const router = crearRouter(proveedores, {
    fetch: (async () => {
      calls++;
      signal.abort();
      return new Response(null, { status: 413 });
    }) as typeof fetch,
  });
  await assert.rejects(router(mensajes, signal.signal, reducidos));
  assert.equal(calls, 1);
});
test("429 mantiene pausa Retry-After; errores privados nunca se revelan", async () => {
  let calls = 0;
  const router = crearRouter(proveedores.slice(0, 1), {
    fetch: (async () => {
      calls++;
      return new Response("private billing detail", {
        status: 429,
        headers: { "retry-after": "60" },
      });
    }) as typeof fetch,
  });
  await assert.rejects(router(mensajes), AsistenteNoDisponible);
  await assert.rejects(router(mensajes), AsistenteNoDisponible);
  assert.equal(calls, 1);
});
test("pregunta real de la captura conserva criterios documentados sin enviar perfiles innecesarios", async () => {
  const r = await POST(
    new Request("http://demo/api/asistente", {
      method: "POST",
      body: JSON.stringify({
        mensajes: [
          {
            rol: "usuario",
            texto:
              "Cuáles son los criterios para enviar muestras al INS de acuerdo a la resistencia?",
          },
        ],
      }),
    }),
  );
  assert.equal(r.status, 200);
  assert.match(ultimoPrompt, /Flujograma 7/);
  assert.match(ultimoPrompt, /Flujograma 8/);
  assert.match(ultimoPrompt, /Flujograma 6/);
  assert.match(ultimoPrompt, /no requiere envío|NO afirma/);
  assert.match(ultimoPrompt, /decisión corresponde al laboratorio y LSP/);
  assert(ultimoPrompt.length < 7000);
  assert(!ultimoPrompt.includes("BR-DEMO-001"));
});
test("contexto grande e historial largo respetan ambos presupuestos sin cortar JSON ni la última pregunta", async () => {
  const c = await construirContextoDatos();
  c.brotes = Array.from({ length: 25 }, (_, i) => ({
    ...c.brotes[0],
    codigo: "BR-" + i,
    ips: "Hospital ".repeat(20),
    perfilCasos: {
      ...c.brotes[0].perfilCasos,
      microorganismoDelCaso: {
        categorias: Array.from({ length: 20 }, () => ({
          valor: "Agente ".repeat(15),
          cantidad: 2,
        })),
        categoriasOmitidas: 0,
        registrosEnCategoriasOmitidas: 0,
      },
    },
  }));
  const historial = Array.from({ length: 20 }, (_, i) => ({
    rol: i % 2 ? ("asistente" as const) : ("usuario" as const),
    texto: "Contexto previo ".repeat(260),
  }));
  const ultima =
    "Resume los datos clínicos y microbiológicos de los brotes, respetando los filtros que mencioné. " +
    "Detalle ".repeat(380);
  historial.push({ rol: "usuario", texto: ultima });
  const prompt =
    "CONOCIMIENTO DE LA APLICACIÓN\nApp\nREMISIÓN DE AISLAMIENTOS\nCriterios\nLIMITACIONES QUE";
  for (const reducido of [false, true]) {
    const result = prepararMensajes(prompt, c, historial, "Brotes", reducido);
    assert(result.reduce((n, m) => n + m.content.length, 0) <= (reducido ? 10000 : 14000));
    assert.equal(result.at(-1)?.content, ultima);
    assert.match(result[0].content, /Historial anterior omitido/);
    const json = JSON.parse(result[0].content.split("CONTEXTO DE DATOS (JSON actualizado):\n")[1]);
    assert.equal(json.resumen.casos.total, 5);
    assert(json.detalleOmitido);
  }
});
