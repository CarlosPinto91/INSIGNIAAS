// Ejecuta el Worker compilado con D1 y R2 locales. No usa una cuenta de Cloudflare.
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Miniflare } from "miniflare";
import initSqlJs from "sql.js";

const servidor = resolve("dist/server");
const modules = {
  "index.js": { type: "esm", contents: readFileSync(resolve(servidor, "index.js"), "utf8") },
};
for (const name of readdirSync(servidor).filter((name) => name.endsWith(".wasm"))) {
  modules[name] = { type: "wasm", contents: readFileSync(resolve(servidor, name)) };
}
const env = {
  DB: { type: "d1", id: "DB" },
  BUCKET: { type: "r2", name: "BUCKET" },
  ASSETS: { type: "assets" },
};
// No se heredan las credenciales de la máquina al arrancar la aplicación.
if (process.env.INSIGNIAAS_IA_LOCAL === "1") {
  for (const provider of ["GROQ", "OPENROUTER", "MISTRAL", "NVIDIA", "CEREBRAS", "CLOUDFLARE"]) {
    for (const field of ["API_KEY", "API_TOKEN", "ACCOUNT_ID", "MODEL"]) {
      const key = provider + "_" + field;
      if (process.env[key]) env[key] = { type: "text", value: process.env[key] };
    }
  }
}

const mf = new Miniflare({
  host: "127.0.0.1",
  port: 8787,
  cf: false,
  telemetry: { enabled: false },
  resourcePersistencePath: resolve(".local"),
  workers: [
    {
      config: {
        name: "insigniaas",
        compatibilityDate: "2026-09-22",
        compatibilityFlags: ["nodejs_compat"],
        manifest: { mainModule: "index.js", modulesRoot: servidor, modules },
        env,
        exports: {},
        assets: {
          directory: resolve("dist/client"),
          hasUserWorker: true,
          runWorkerFirst: ["/api/*"],
        },
      },
    },
  ],
});

async function iniciarSiFalta() {
  const db = await mf.getD1Database("DB");
  await db
    .prepare(
      "CREATE TABLE IF NOT EXISTS expediente (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, manifiesto TEXT NOT NULL)",
    )
    .run();
  if (await db.prepare("SELECT id FROM expediente WHERE id=1").first()) return;

  // Se genera únicamente el esquema del repositorio. No se lee ninguna base externa.
  const esquema = execFileSync(
    process.execPath,
    [
      resolve("node_modules/prisma/build/index.js"),
      "migrate",
      "diff",
      "--from-empty",
      "--to-schema-datamodel",
      "prisma/schema.prisma",
      "--script",
    ],
    {
      encoding: "utf8",
      env: { ...process.env, DATABASE_URL: "file:local.db", CHECKPOINT_DISABLE: "1" },
    },
  );
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  const bucket = await mf.getR2Bucket("BUCKET");
  const dbKey = "snapshots/" + randomUUID() + ".db";
  try {
    sqlite.exec(esquema);
    await bucket.put(dbKey, sqlite.export());
  } finally {
    sqlite.close();
  }
  const creado = await db
    .prepare("INSERT OR IGNORE INTO expediente (id, revision, manifiesto) VALUES (1, 1, ?)")
    .bind(JSON.stringify({ dbKey, files: {} }))
    .run();
  if (creado.meta.changes !== 1) await bucket.delete(dbKey);
}

try {
  const url = await mf.ready;
  await iniciarSiFalta();
  console.log("INSIGNIAAS local en " + url.href);
  console.log("Los datos de esta instancia se guardan en .local/. Utiliza solo datos ficticios.");
  process.once("SIGINT", () => mf.dispose());
  process.once("SIGTERM", () => mf.dispose());
} catch (error) {
  await mf.dispose();
  throw error;
}
