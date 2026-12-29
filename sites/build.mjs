import fs from "node:fs";
import path from "node:path";
import { build as buildClient } from "vite";
import { build } from "esbuild";
const root = process.cwd();
const routes = fs
  .readdirSync("src/app/api", { recursive: true })
  .filter((p) => p.endsWith("route.ts"))
  .sort((a, b) => a.includes("[") - b.includes("["));
let source = routes
  .map((p, i) => `import * as r${i} from '../src/app/api/${p.replaceAll("\\", "/")}';`)
  .join("\n");
source +=
  "\nexport const rutas = [\n" +
  routes
    .map((p, i) => {
      const parts = p
        .replaceAll("\\", "/")
        .replace(/\/?route.ts$/, "")
        .split("/")
        .filter(Boolean);
      const names = [];
      const pattern = parts
        .map((x) => {
          if (x.startsWith("[")) {
            names.push(x.slice(1, -1));
            return "([^/]+)";
          }
          return x;
        })
        .join("/");
      return `{ patron: new RegExp(${JSON.stringify("^/api/" + pattern + "/?$")}), parametros: ${JSON.stringify(names)}, modulo:r${i} }`;
    })
    .join(",\n") +
  "\n];";
fs.writeFileSync("sites/routes.generated.ts", source);
if (!process.argv.includes("--server-only")) await buildClient();
fs.mkdirSync("dist/server", { recursive: true });
await build({
  entryPoints: ["sites/worker.ts"],
  outfile: "dist/server/index.js",
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  mainFields: ["module", "main"],
  conditions: ["workerd", "worker", "browser"],
  minify: true,
  external: ["node:*", "cloudflare:*"],
  alias: {
    "@": path.join(root, "src"),
    "next/server": path.join(root, "sites/next-server.ts"),
    "server-only": path.join(root, "sites/empty.ts"),
  },
  banner: {
    js: "import { createRequire } from 'node:module'; var require = createRequire('/index.js'); var __dirname = '/';",
  },
  define: { "process.env.NODE_ENV": '"production"' },
  loader: { ".ttf": "binary" },
  plugins: [
    {
      name: "wasm-modules",
      setup(b) {
        b.onResolve({ filter: /^@prisma\/client$/ }, () => ({
          path: path.join(root, "node_modules/.prisma/client/wasm.js"),
        }));
        b.onResolve({ filter: /\.wasm$/ }, (args) => {
          const file = args.path.startsWith(".")
            ? path.resolve(args.resolveDir, args.path)
            : path.resolve(root, "node_modules", args.path);
          const name = path.basename(file);
          fs.copyFileSync(file, path.join(root, "dist/server", name));
          return { path: "./" + name, external: true };
        });
        b.onResolve(
          {
            filter:
              /^(fs|path|util|events|stream|buffer|crypto|os|assert|zlib|string_decoder|constants)$/,
          },
          (args) => ({ path: "node:" + args.path, external: true }),
        );
      },
    },
  ],
});
console.log("Cliente y Worker compilados en dist/.");
