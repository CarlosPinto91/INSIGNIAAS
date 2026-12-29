import { build } from "esbuild";
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import { spawnSync } from "node:child_process";

const tests = readdirSync("sites")
  .filter((file) => file.endsWith(".test.ts"))
  .sort();
if (!tests.length) throw new Error("No se encontraron pruebas");
const fixture = resolve("sites/analytics-fixture.ts");
await build({
  entryPoints: tests.map((file) => resolve("sites", file)),
  outdir: ".tmp",
  outExtension: { ".js": ".cjs" },
  bundle: true,
  platform: "node",
  format: "cjs",
  alias: {
    "@/lib/db": fixture,
    "@/lib/iaas/asistente/proveedores.server": fixture,
    "next/server": resolve("sites/next-server.ts"),
  },
});
const files = tests.map((file) => resolve(".tmp", file.replace(/\.ts$/, ".cjs")));
const result = spawnSync(process.execPath, ["--test", ...files], { stdio: "inherit" });
process.exitCode = result.status ?? 1;
