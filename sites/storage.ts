import { contexto } from "../src/lib/solicitud";
import { SqliteAdapter } from "./sql-adapter";
import { promises as files } from "./files";
import { PrismaClient } from "@prisma/client";
import initSqlJs from "sql.js/dist/sql-wasm.js";
import sqliteWasm from "sql.js/dist/sql-wasm.wasm";
import { SnapshotCache } from "./snapshot-cache";

const snapshots = new SnapshotCache();

let motor: Promise<any>;
export function sqlite() {
  return (motor ??= initSqlJs({
    instantiateWasm(imports: any, receive: any) {
      const instance = new WebAssembly.Instance(sqliteWasm, imports);
      receive(instance);
      return instance.exports;
    },
  }));
}

async function cliente(bytes: ArrayBuffer | Uint8Array) {
  const SQL = await sqlite();
  const conexion = new SQL.Database(new Uint8Array(bytes));
  const adapter = new SqliteAdapter(conexion, files.writeFile);
  return { conexion, adapter, prisma: new PrismaClient({ adapter }) };
}

export async function preparar(env: any) {
  await env.DB.prepare(
    "CREATE TABLE IF NOT EXISTS expediente (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, manifiesto TEXT NOT NULL)",
  ).run();
}

export async function inicializar(request: Request, env: any) {
  if (!env.INIT_TOKEN || request.headers.get("x-initialization-token") !== env.INIT_TOKEN)
    return new Response("No autorizado", { status: 403 });
  await preparar(env);
  if (await env.DB.prepare("SELECT id FROM expediente WHERE id=1").first())
    return new Response("Expediente ya inicializado", { status: 409 });
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (bytes.length > 20 * 1024 * 1024)
    return new Response("Base demasiado grande", { status: 413 });
  const c = await cliente(bytes);
  try {
    if (c.conexion.exec("PRAGMA quick_check")[0]?.values[0][0] !== "ok")
      throw new Error("Base inválida");
    await c.prisma.brote.count();
    const key = `snapshots/${crypto.randomUUID()}.db`;
    await env.BUCKET.put(key, bytes);
    const result = await env.DB.prepare(
      "INSERT OR IGNORE INTO expediente (id,revision,manifiesto) VALUES (1,1,?)",
    )
      .bind(JSON.stringify({ dbKey: key, files: {} }))
      .run();
    return Response.json(
      { initialized: result.meta.changes === 1 },
      { status: result.meta.changes === 1 ? 201 : 409 },
    );
  } finally {
    await c.prisma.$disconnect();
  }
}

/** Objetos inmutables + compare-and-swap: nunca sobrescribe otra edición. */
export async function conExpediente(env: any, fn: () => Promise<Response>) {
  // El esquema se creó durante la migración. Consultar SIEMPRE la revisión actual,
  // pero no ejecutar DDL ni descargar de R2 la misma versión en cada petición.
  const row = await env.DB.prepare("SELECT revision,manifiesto FROM expediente WHERE id=1").first();
  if (!row)
    return Response.json({ error: "El expediente aún no ha sido inicializado." }, { status: 503 });
  const manifiesto = JSON.parse(row.manifiesto);
  const bytes = await snapshots.read(manifiesto.dbKey, async () => {
    const stored = await env.BUCKET.get(manifiesto.dbKey);
    if (!stored) throw new Error("No se pudo cargar la versión del expediente");
    return stored.arrayBuffer();
  });
  const c = await cliente(bytes);
  const s = {
    ...c,
    env,
    manifiesto,
    pendientes: new Map<string, Buffer>(),
    eliminados: new Set<string>(),
    abrirPunto: async (ruta: string) => (await cliente(await files.readFile(ruta))).prisma,
  };
  try {
    return await contexto.run(s, async () => {
      const response = await fn();
      if (!c.adapter.dirty && !s.pendientes.size && !s.eliminados.size) return response;
      const nuevos: string[] = [];
      if (c.adapter.dirty) {
        const data = c.conexion.export();
        if (data.length > 20 * 1024 * 1024)
          throw new Error("El expediente supera el límite de 20 MB de esta publicación");
        manifiesto.dbKey = `snapshots/${crypto.randomUUID()}.db`;
        nuevos.push(manifiesto.dbKey);
        await env.BUCKET.put(manifiesto.dbKey, data);
      }
      for (const [ruta, buffer] of s.pendientes) {
        const key = `files/${crypto.randomUUID()}`;
        nuevos.push(key);
        await env.BUCKET.put(key, buffer);
        manifiesto.files[ruta] = { key, size: buffer.length, modified: new Date().toISOString() };
      }
      for (const ruta of s.eliminados) delete manifiesto.files[ruta];
      const commit = await env.DB.prepare(
        "UPDATE expediente SET revision=revision+1,manifiesto=? WHERE id=1 AND revision=?",
      )
        .bind(JSON.stringify(manifiesto), row.revision)
        .run();
      if (commit.meta.changes !== 1) {
        await env.BUCKET.delete(nuevos);
        return Response.json(
          {
            error:
              "Otra edición se guardó primero. Actualiza y vuelve a intentarlo; tu operación no se aplicó.",
          },
          { status: 409 },
        );
      }
      return response;
    });
  } finally {
    await c.prisma.$disconnect();
  }
}
