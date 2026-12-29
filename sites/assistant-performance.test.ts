import { test } from "node:test";
import assert from "node:assert/strict";
import { textoConDescargas, descargaDirecta } from "../src/lib/iaas/asistente/respuestas";
import { SnapshotCache } from "./snapshot-cache";

test("una descarga válida sin texto confirma el archivo; nunca muestra un fallo", () => {
  const result = descargaDirecta("Dame la base de datos de todos los casos")!;
  assert.equal(result.acciones[0].url, "/api/export/matriz/all");
  assert.match(textoConDescargas("", result.acciones), /Puedes descargar/);
  assert.match(textoConDescargas("   ", [...result.acciones, ...result.acciones]), /documentos/);
  assert.match(textoConDescargas("", []), /reformular/);
  assert.equal(textoConDescargas("Texto del modelo", result.acciones), "Texto del modelo");
});

test("el atajo acepta cortesía y Excel, pero no ignora filtros, negaciones ni otras preguntas", () => {
  for (const text of [
    "Por favor, dame la base de datos de todos los casos.",
    "Quiero descargar la base de datos completa de casos en Excel",
    "Descarga la base de datos de casos, por favor",
  ]) {
    assert.ok(descargaDirecta(text), text);
  }
  for (const text of [
    "No me des la base de datos de todos los casos",
    "Dame la base de datos de todos los casos de 2025",
    "Dame la base de datos de todos los casos excepto anulados",
    "Dame la base de datos de todos los casos y explica la tasa",
    "Dame los casos de Villavicencio",
    "Como descargo la base de datos?",
    "Dame esa misma base",
  ]) {
    assert.equal(descargaDirecta(text), null, text);
  }
});

test("el snapshot reutiliza solo la misma clave y entrega copias aisladas", async () => {
  const cache = new SnapshotCache();
  let loads = 0;
  const load = async () => {
    loads++;
    return new Uint8Array([loads, 2]).buffer;
  };
  const first = await cache.read("snapshot-a", load);
  first[0] = 99;
  const hit = await cache.read("snapshot-a", load);
  assert.equal(hit[0], 1);
  hit[0] = 88;
  assert.equal((await cache.read("snapshot-a", load))[0], 1);
  assert.equal(loads, 1);
  assert.equal((await cache.read("snapshot-b", load))[0], 2);
  assert.equal(loads, 2);
  await cache.read("snapshot-a", load);
  assert.equal(loads, 3);
});

test("la caché es acotada y no conserva fallos ni promesas de otra petición", async () => {
  const cache = new SnapshotCache(1);
  let loads = 0;
  const load = async () => {
    loads++;
    return new Uint8Array([1, 2]).buffer;
  };
  await cache.read("large", load);
  await cache.read("large", load);
  assert.equal(loads, 2);
  await assert.rejects(
    cache.read("missing", async () => {
      throw new Error("R2 unavailable");
    }),
  );
  assert.deepEqual(await cache.read("missing", load), new Uint8Array([1, 2]));
});
