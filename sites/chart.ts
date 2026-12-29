import { Resvg, initWasm } from "@resvg/resvg-wasm";
import wasm from "@resvg/resvg-wasm/index_bg.wasm";
import font from "./NotoSans.ttf";
export interface PuntoGrafica {
  etiqueta: string;
  infectados: number;
  colonizados: number;
}
export interface OpcionesGrafica {
  titulo: string;
  modo: "ambos" | "infectados";
  nota?: string;
}
let listo: Promise<void>;
const escape = (s: string) =>
  s.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!,
  );
export async function generarGraficaPng(
  curva: PuntoGrafica[],
  opts: OpcionesGrafica,
): Promise<Buffer | null> {
  if (!curva.length) return null;
  await (listo ??= initWasm(wasm));
  const max = Math.max(
    1,
    ...curva.map((p) => p.infectados + (opts.modo === "ambos" ? p.colonizados : 0)),
  );
  const step = Math.max(1, Math.ceil(max / 5));
  const top = Math.ceil(max / step) * step;
  const w = 908 / curva.length;
  const base = 418;
  const h = 330;
  const text = (x: number, y: number, s: string, size = 12) =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="#57534e">${escape(s)}</text>`;
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1000" height="470"><rect width="1000" height="470" fill="white"/><g font-family="Noto Sans">${text(36, 30, opts.titulo, 17)}${opts.nota ? text(36, 51, opts.nota, 11) : ""}`;
  svg += `<rect x="715" y="61" width="12" height="12" fill="#e11d48"/>${text(732, 72, "Infectados")}`;
  if (opts.modo === "ambos")
    svg += `<rect x="829" y="61" width="12" height="12" fill="#2563eb"/>${text(846, 72, "Colonizados")}`;
  for (let n = 0; n <= top; n += step) {
    const y = base - (n / top) * h;
    svg += `<path d="M64 ${y}H972" stroke="#e7e5e4"/>${text(28, y + 4, String(n))}`;
  }
  curva.forEach((p, i) => {
    const x = 64 + i * w + w * 0.1;
    const a = (p.infectados / top) * h;
    const b = ((opts.modo === "ambos" ? p.colonizados : 0) / top) * h;
    svg += `<rect x="${x}" y="${base - a}" width="${w * 0.8}" height="${a}" fill="#e11d48"/><rect x="${x}" y="${base - a - b}" width="${w * 0.8}" height="${b}" fill="#2563eb"/>`;
    if (i % Math.max(1, Math.ceil(curva.length / 14)) === 0) svg += text(x, 438, p.etiqueta, 10);
  });
  svg += "</g></svg>";
  const renderer = new Resvg(svg, {
    font: { fontBuffers: [font], defaultFontFamily: "Noto Sans", loadSystemFonts: false },
  });
  const output = renderer.render();
  try {
    return Buffer.from(output.asPng());
  } finally {
    output.free();
    renderer.free();
  }
}
