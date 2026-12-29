import { actual } from "../src/lib/solicitud";
import path from "node:path";

function ruta(value: string) {
  const p = path.posix.normalize(String(value).replaceAll("\\", "/"));
  if (!p.startsWith("db/respaldo/") || p.includes("../"))
    throw new Error("Ruta de respaldo inválida");
  return p;
}
function falta() {
  return Object.assign(new Error("Archivo no encontrado"), { code: "ENOENT" });
}
export const promises = {
  async mkdir(_p: string, _opts?: unknown) {},
  async readFile(p: string, encoding?: string): Promise<any> {
    p = ruta(p);
    const s = actual();
    if (s.eliminados.has(p)) throw falta();
    let data = s.pendientes.get(p);
    if (!data) {
      const meta = s.manifiesto.files[p];
      if (!meta) throw falta();
      const objeto = await s.env.BUCKET.get(meta.key);
      if (!objeto) throw falta();
      data = Buffer.from(await objeto.arrayBuffer());
    }
    return encoding ? data.toString(encoding) : data;
  },
  async writeFile(p: string, data: any, _encoding?: string) {
    p = ruta(p);
    const s = actual();
    const buffer = Buffer.from(data);
    if (buffer.length > 20 * 1024 * 1024)
      throw new Error("El archivo supera el límite de 20 MB del alojamiento");
    s.pendientes.set(p, buffer);
    s.eliminados.delete(p);
  },
  async rename(from: string, to: string) {
    const data = await promises.readFile(from);
    await promises.writeFile(to, data);
    await promises.unlink(from);
  },
  async unlink(p: string) {
    p = ruta(p);
    const s = actual();
    s.pendientes.delete(p);
    s.eliminados.add(p);
  },
  async rm(p: string, _opts?: unknown) {
    await promises.unlink(p);
  },
  async stat(p: string) {
    p = ruta(p);
    const s = actual();
    const buf = s.pendientes.get(p);
    const meta = s.manifiesto.files[p];
    if (s.eliminados.has(p) || (!buf && !meta)) throw falta();
    return {
      size: buf?.length ?? meta.size,
      mtime: new Date(meta?.modified ?? Date.now()),
      isFile: () => true,
    };
  },
  async readdir(p: string) {
    const prefix = ruta(p + "/").replace(/\/$/, "") + "/";
    const s = actual();
    return [...new Set([...Object.keys(s.manifiesto.files), ...s.pendientes.keys()])]
      .filter((f: string) => f.startsWith(prefix) && !s.eliminados.has(f))
      .map((f: string) => f.slice(prefix.length))
      .filter((f: string) => !f.includes("/"));
  },
};
