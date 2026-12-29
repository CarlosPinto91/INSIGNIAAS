// Generador de SITREP en PDF (pdf-lib) — espejo de la estructura del documento
// Word de src/app/api/export/sitrep/[sitrepId]/route.ts (generarSitrepDoc):
// el formato del ANEXO 2 del protocolo INS ("Estructura Formatos de Reporte
// de Situación (SITREP)"): encabezado, 1. Detalles, 2. Situación (A–E),
// 4. Otras actividades, 5. Conclusiones (cápsula de brote) y 6. Revisión y
// aprobación. La numeración reproduce fielmente el anexo original (sin 3).
//
// La EMISIÓN OFICIAL archivada del SITREP sigue siendo la versión Word
// (instantánea + bytes conservados, quinta reforma). El PDF es una versión de
// trabajo generada a partir de los datos actuales: el corte queda explícito en
// el pie de página y NO reemplaza ni rectifica la emisión archivada.

import { cargarSitrep } from "@/lib/iaas/emisiones";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import {
  fechaDdMmAaaa,
  filasCapsula,
  descripcionSociodemograficaAuto,
  textoCriterioConfiguracion,
} from "@/lib/iaas/sitrep-instrumento";
import { labelEstadoBrote } from "@/lib/iaas/constants";
import { fmtDate, fmtFechaCorta } from "@/lib/iaas/docx-helpers";

export type ResultadoSitrepPdf =
  | { error: string }
  | { bytes: Uint8Array; nombre: string; broteCodigo: string; tipoLabel: string };

// ---------- Constantes de página / colores (paleta teal del sistema) ----------
const ANCHO = 595.28; // A4
const ALTO = 841.89;
const MARGEN = 48;
const ANCHO_UTIL = ANCHO - 2 * MARGEN;
const FONDO_PIE = 34; // espacio reservado al pie de cada página

const TEAL = rgb(0x0f / 255, 0x76 / 255, 0x6e / 255);
const TEAL_OSCURO = rgb(0x13 / 255, 0x4e / 255, 0x4a / 255);
const TEAL_CLARO = rgb(0xcc / 255, 0xfb / 255, 0xf1 / 255);
const TEAL_MUY_CLARO = rgb(0xf0 / 255, 0xfd / 255, 0xfa / 255);
const GRIS = rgb(0x57 / 255, 0x53 / 255, 0x4e / 255);
const AMBAR = rgb(0x92 / 255, 0x40 / 255, 0x0e / 255);
const NEGRO = rgb(0.1, 0.1, 0.1);
const BLANCO = rgb(1, 1, 1);
const BORDE = rgb(0.82, 0.82, 0.82);

// ---------- Saneamiento WinAnsi (fuentes estándar del PDF) ----------
const MAPA_CARACTERES: Record<string, string> = {
  "\u2014": "-",
  "\u2013": "-",
  "\u2212": "-",
  "\u2018": "'",
  "\u2019": "'",
  "\u201C": '"',
  "\u201D": '"',
  "\u00AB": '"',
  "\u00BB": '"',
  "\u2026": "...",
  "\u2022": "\u00B7",
  "\u2248": "~",
  "\u2264": "<=",
  "\u2265": ">=",
  "\u2192": "->",
  "\u00A0": " ",
};

function sanear(t: string): string {
  let s = "";
  for (const ch of t ?? "") {
    if (Object.prototype.hasOwnProperty.call(MAPA_CARACTERES, ch)) s += MAPA_CARACTERES[ch];
    else if (ch.charCodeAt(0) <= 255) s += ch;
    // fuera de Latin-1: se omite (las fuentes estándar del PDF no lo soportan)
  }
  return s;
}

interface LineaCelda {
  t: string;
  bold?: boolean;
  italics?: boolean;
  size?: number;
  color?: ReturnType<typeof rgb>;
}

// ---------- Motor de layout ----------
class LayoutPdf {
  private pagina: PDFPage;
  private y = MARGEN; // cursor desde el borde superior
  private numPagina = 1;

  constructor(
    private doc: PDFDocument,
    private f: PDFFont,
    private fb: PDFFont,
    private fi: PDFFont,
  ) {
    this.pagina = doc.addPage([ANCHO, ALTO]);
  }

  private nuevaPagina() {
    this.dibujarPiePagina();
    this.pagina = this.doc.addPage([ANCHO, ALTO]);
    this.numPagina++;
    this.y = MARGEN;
  }

  private dibujarPiePagina() {
    const txt = `INSIGNIAAS \u00B7 SITREP de brote IAAS \u00B7 P\u00E1gina ${this.numPagina}`;
    const size = 7;
    const w = this.f.widthOfTextAtSize(sanear(txt), size);
    this.pagina.drawText(sanear(txt), {
      x: (ANCHO - w) / 2,
      y: 18,
      size,
      font: this.f,
      color: GRIS,
    });
  }

  finalizar() {
    this.dibujarPiePagina();
  }

  private asegurar(h: number) {
    if (this.y + h > ALTO - MARGEN - FONDO_PIE) this.nuevaPagina();
  }

  private envolver(texto: string, font: PDFFont, size: number, anchoMax: number): string[] {
    const limpio = sanear(texto ?? "");
    if (!limpio) return [""];
    const palabras = limpio.split(/\s+/).filter(Boolean);
    if (palabras.length === 0) return [""];
    const lineas: string[] = [];
    let linea = "";
    for (const p of palabras) {
      const prueba = linea ? `${linea} ${p}` : p;
      if (font.widthOfTextAtSize(prueba, size) <= anchoMax) {
        linea = prueba;
        continue;
      }
      if (linea) lineas.push(linea);
      if (font.widthOfTextAtSize(p, size) > anchoMax) {
        // palabra más ancha que la columna: trocear por caracteres
        let trozo = "";
        for (const ch of p) {
          if (font.widthOfTextAtSize(trozo + ch, size) > anchoMax) {
            lineas.push(trozo);
            trozo = ch;
          } else {
            trozo += ch;
          }
        }
        linea = trozo;
      } else {
        linea = p;
      }
    }
    if (linea) lineas.push(linea);
    return lineas;
  }

  titulo(texto: string) {
    this.asegurar(16);
    const size = 8.5;
    const t = sanear(texto);
    const w = this.fb.widthOfTextAtSize(t, size);
    this.pagina.drawText(t, {
      x: (ANCHO - w) / 2,
      y: ALTO - this.y - size,
      size,
      font: this.fb,
      color: TEAL,
    });
    this.y += size + 4;
  }

  subtitulo(texto: string) {
    this.asegurar(24);
    const size = 13;
    const t = sanear(texto);
    const w = this.fb.widthOfTextAtSize(t, size);
    this.pagina.drawText(t, {
      x: (ANCHO - w) / 2,
      y: ALTO - this.y - size,
      size,
      font: this.fb,
      color: TEAL_OSCURO,
    });
    this.y += size + 6;
  }

  meta(texto: string) {
    this.asegurar(14);
    const size = 8;
    const t = sanear(texto);
    const w = this.fi.widthOfTextAtSize(t, size);
    this.pagina.drawText(t, {
      x: (ANCHO - w) / 2,
      y: ALTO - this.y - size,
      size,
      font: this.fi,
      color: GRIS,
    });
    this.y += size + 10;
  }

  seccion(texto: string) {
    this.asegurar(46);
    this.y += 12;
    const size = 10.5;
    const alto = size + 8;
    this.pagina.drawRectangle({
      x: MARGEN,
      y: ALTO - this.y - alto,
      width: ANCHO_UTIL,
      height: alto,
      color: TEAL_CLARO,
    });
    this.pagina.drawText(sanear(texto), {
      x: MARGEN + 8,
      y: ALTO - this.y - alto + 6,
      size,
      font: this.fb,
      color: TEAL_OSCURO,
    });
    this.y += alto + 6;
  }

  /** Subtítulo de apartado con letra (A., B., …) del instrumento. */
  subseccion(texto: string) {
    this.asegurar(30);
    this.y += 6;
    const size = 9.5;
    this.pagina.drawText(sanear(texto), {
      x: MARGEN,
      y: ALTO - this.y - size,
      size,
      font: this.fb,
      color: TEAL_OSCURO,
    });
    this.y += size + 5;
  }

  /** Término del apartado en negrita. */
  termino(texto: string) {
    this.asegurar(24);
    this.y += 3;
    const size = 9;
    const lineas = this.envolver(texto, this.fb, size, ANCHO_UTIL);
    for (const l of lineas) {
      this.asegurar(size * 1.3);
      this.pagina.drawText(l, {
        x: MARGEN,
        y: ALTO - this.y - size,
        size,
        font: this.fb,
        color: NEGRO,
      });
      this.y += size * 1.3;
    }
    this.y += 2;
  }

  parrafo(
    texto: string,
    opts?: { italics?: boolean; bold?: boolean; size?: number; color?: ReturnType<typeof rgb> },
  ) {
    const size = opts?.size ?? 9.5;
    const font = opts?.bold ? this.fb : opts?.italics ? this.fi : this.f;
    const lh = size * 1.35;
    const lineas = this.envolver(texto, font, size, ANCHO_UTIL);
    for (const l of lineas) {
      this.asegurar(lh);
      this.pagina.drawText(l, {
        x: MARGEN,
        y: ALTO - this.y - size,
        size,
        font,
        color: opts?.color ?? NEGRO,
      });
      this.y += lh;
    }
    this.y += 4;
  }

  /** Apartado pendiente explícito (reportes preliminares). */
  pendiente(queFalta: string) {
    this.parrafo(`PENDIENTE - ${queFalta}`, { italics: true, size: 8.5, color: AMBAR });
  }

  /** Viñeta de lista. */
  vineta(texto: string) {
    const size = 8.5;
    const lh = size * 1.3;
    const lineas = this.envolver(texto, this.f, size, ANCHO_UTIL - 14);
    lineas.forEach((l, i) => {
      this.asegurar(lh);
      const x = MARGEN + (i === 0 ? 2 : 14);
      if (i === 0)
        this.pagina.drawText("\u00B7", {
          x,
          y: ALTO - this.y - size,
          size,
          font: this.fb,
          color: NEGRO,
        });
      this.pagina.drawText(l, {
        x: MARGEN + 14,
        y: ALTO - this.y - size,
        size,
        font: this.f,
        color: NEGRO,
      });
      this.y += lh;
    });
    this.y += 2;
  }

  /** Imagen (gráfica del instrumento) escalada al ancho útil. */
  async imagen(png: Uint8Array, altoPt: number) {
    const img = await this.doc.embedPng(png);
    const escala = ANCHO_UTIL / img.width;
    const alto = altoPt > 0 ? altoPt : img.height * escala;
    const ancho = altoPt > 0 ? Math.min(ANCHO_UTIL, img.width * (alto / img.height)) : ANCHO_UTIL;
    this.asegurar(alto + 12);
    this.pagina.drawImage(img, {
      x: MARGEN + (ANCHO_UTIL - ancho) / 2,
      y: ALTO - this.y - alto,
      width: ancho,
      height: alto,
    });
    this.y += alto + 8;
  }

  /** Tabla del encabezado del instrumento (Anexo 2) con celdas multilínea. */
  encabezadoInstrumento(filas: { celdas: { ancho: number; lineas: LineaCelda[] }[] }[]) {
    for (const fila of filas) {
      // Medir alto de la fila
      let altoFila = 0;
      const medidas = fila.celdas.map((c) => {
        const render: { lineas: string[]; l: LineaCelda }[] = [];
        let n = 0;
        for (const l of c.lineas) {
          const size = l.size ?? 8.5;
          const font = l.bold ? this.fb : l.italics ? this.fi : this.f;
          const lineas = this.envolver(l.t, font, size, (ANCHO_UTIL * c.ancho) / 100 - 10);
          render.push({ lineas, l });
          n += lineas.length * (size * 1.35 + 2);
        }
        altoFila = Math.max(altoFila, n + 10);
        return render;
      });
      this.asegurar(altoFila);
      const top = ALTO - this.y;
      // Fondo blanco y borde exterior
      this.pagina.drawRectangle({
        x: MARGEN,
        y: top - altoFila,
        width: ANCHO_UTIL,
        height: altoFila,
        color: BLANCO,
        borderColor: BORDE,
        borderWidth: 0.8,
      });
      let x = MARGEN;
      fila.celdas.forEach((c, ci) => {
        const anchoCelda = (ANCHO_UTIL * c.ancho) / 100;
        // Separador vertical entre celdas
        if (ci > 0) {
          this.pagina.drawLine({
            start: { x, y: top },
            end: { x, y: top - altoFila },
            thickness: 0.6,
            color: BORDE,
          });
        }
        let yCelda = top - 5;
        for (const { lineas, l } of medidas[ci]) {
          const size = l.size ?? 8.5;
          const font = l.bold ? this.fb : l.italics ? this.fi : this.f;
          for (const linea of lineas) {
            this.pagina.drawText(linea, {
              x: x + 5,
              y: yCelda - size,
              size,
              font,
              color: l.color ?? NEGRO,
            });
            yCelda -= size * 1.35 + 2;
          }
        }
        x += anchoCelda;
      });
      this.y += altoFila;
    }
    this.y += 8;
  }

  /** Tabla etiqueta-valor (como tablaDatos del docx). */
  tablaDatos(filas: [string, string][]) {
    const anchoEtiqueta = ANCHO_UTIL * 0.38;
    const anchoValor = ANCHO_UTIL * 0.62;
    const size = 8.5;
    const lh = size * 1.3;
    for (const [k, v] of filas) {
      const lineasK = this.envolver(k, this.fb, size, anchoEtiqueta - 12);
      const lineasV = this.envolver(v || "Sin dato", this.f, size, anchoValor - 12);
      const alto = Math.max(lineasK.length, lineasV.length) * lh + 8;
      this.asegurar(alto);
      const top = ALTO - this.y;
      // fondo de la columna etiqueta
      this.pagina.drawRectangle({
        x: MARGEN,
        y: top - alto,
        width: anchoEtiqueta,
        height: alto,
        color: TEAL_MUY_CLARO,
      });
      lineasK.forEach((l, i) => {
        this.pagina.drawText(l, {
          x: MARGEN + 6,
          y: top - 6 - size - i * lh,
          size,
          font: this.fb,
          color: NEGRO,
        });
      });
      lineasV.forEach((l, i) => {
        this.pagina.drawText(l, {
          x: MARGEN + anchoEtiqueta + 6,
          y: top - 6 - size - i * lh,
          size,
          font: this.f,
          color: NEGRO,
        });
      });
      // bordes
      this.pagina.drawRectangle({
        x: MARGEN,
        y: top - alto,
        width: ANCHO_UTIL,
        height: alto,
        borderColor: BORDE,
        borderWidth: 0.5,
      });
      this.pagina.drawLine({
        start: { x: MARGEN + anchoEtiqueta, y: top },
        end: { x: MARGEN + anchoEtiqueta, y: top - alto },
        thickness: 0.5,
        color: BORDE,
      });
      this.y += alto;
    }
    this.y += 6;
  }

  /** Tabla con encabezado teal y columnas porcentuales (como el docx). */
  tabla(encabezados: string[], filas: string[][], anchos: number[]) {
    const size = 8;
    const lh = size * 1.3;
    const columnas = anchos.map((p) => (ANCHO_UTIL * p) / 100);

    const dibujarFila = (celdas: string[], negrita: boolean, fondo?: ReturnType<typeof rgb>) => {
      const lineas = celdas.map((c, i) =>
        this.envolver(c, negrita ? this.fb : this.f, size, columnas[i] - 8),
      );
      const alto = Math.max(...lineas.map((l) => l.length)) * lh + 6;
      this.asegurar(alto);
      const top = ALTO - this.y;
      if (fondo) {
        this.pagina.drawRectangle({
          x: MARGEN,
          y: top - alto,
          width: ANCHO_UTIL,
          height: alto,
          color: fondo,
        });
      }
      let x = MARGEN;
      lineas.forEach((ls, i) => {
        ls.forEach((l, j) => {
          this.pagina.drawText(l, {
            x: x + 4,
            y: top - 4 - size - j * lh,
            size,
            font: negrita ? this.fb : this.f,
            color: NEGRO,
          });
        });
        x += columnas[i];
      });
      this.pagina.drawRectangle({
        x: MARGEN,
        y: top - alto,
        width: ANCHO_UTIL,
        height: alto,
        borderColor: BORDE,
        borderWidth: 0.5,
      });
      this.y += alto;
    };

    dibujarFila(encabezados, true, TEAL);
    filas.forEach((f, i) => dibujarFila(f, false, i % 2 === 1 ? TEAL_MUY_CLARO : undefined));
    this.y += 6;
  }

  pie(textoFlujo: string) {
    this.asegurar(60);
    this.y += 14;
    this.pagina.drawLine({
      start: { x: MARGEN, y: ALTO - this.y },
      end: { x: ANCHO - MARGEN, y: ALTO - this.y },
      thickness: 0.7,
      color: rgb(0x99 / 255, 0xf6 / 255, 0xe4 / 255),
    });
    this.y += 8;
    const size = 7.5;
    const lineas = this.envolver(textoFlujo, this.fi, size, ANCHO_UTIL);
    for (const l of lineas) {
      const w = this.fi.widthOfTextAtSize(l, size);
      this.pagina.drawText(l, {
        x: (ANCHO - w) / 2,
        y: ALTO - this.y - size,
        size,
        font: this.fi,
        color: GRIS,
      });
      this.y += size * 1.35;
    }
  }

  /** Etiqueta de salida operativa/preliminar: cursiva gris pequeña, centrada. */
  nota(texto: string) {
    const size = 7.5;
    const lineas = this.envolver(texto, this.fi, size, ANCHO_UTIL);
    for (const l of lineas) {
      this.asegurar(size * 1.5);
      const w = this.fi.widthOfTextAtSize(l, size);
      this.pagina.drawText(l, {
        x: (ANCHO - w) / 2,
        y: ALTO - this.y - size,
        size,
        font: this.fi,
        color: GRIS,
      });
      this.y += size * 1.35;
    }
    this.y += 2;
  }
}

function nivelComplejidad(nivel?: string | null): string {
  if (nivel === "NIVEL_1") return "Nivel 1";
  if (nivel === "NIVEL_2") return "Nivel 2";
  if (nivel === "NIVEL_3") return "Nivel 3";
  return nivel ?? "Sin dato";
}

/** Genera el SITREP en PDF a partir de los datos actuales (versión de trabajo). */
export async function generarSitrepPdf(
  sitrepId: string,
  opts?: { responsable?: string | null },
): Promise<ResultadoSitrepPdf> {
  const datos = await cargarSitrep(sitrepId);
  if (!datos) return { error: "SITREP no encontrado" };
  const { sitrep, b, ind, c, tipoEncabezado, notaCurva, servicios, pendientesDatos } = datos;

  // --- Verificar antes de emitir (espejo de la sección del Word) ---
  const { verificar } = await datos.verificarEmision(opts?.responsable);
  const corteTrabajo = new Date().toISOString();

  // Gráficas del instrumento (mismas del Word: PDF vectorial → PNG)
  const { pngCurva, pngEndemia } = await datos.graficas();

  const doc = await PDFDocument.create();
  const f = await doc.embedFont(StandardFonts.Helvetica);
  const fb = await doc.embedFont(StandardFonts.HelveticaBold);
  const fi = await doc.embedFont(StandardFonts.HelveticaOblique);
  const pdf = new LayoutPdf(doc, f, fb, fi);

  doc.setTitle(`SITREP ${sitrep.tipo} - Brote ${b.codigo}`);
  doc.setCreator("Sistema de Gestión de Brotes IAAS (INSIGNIAAS)");
  doc.setSubject("Reporte de situación de brote de IAAS - Anexo 2 del protocolo INS 2024");

  pdf.titulo("INSTITUTO NACIONAL DE SALUD - SISTEMA DE VIGILANCIA EN SALUD PÚBLICA");
  pdf.subtitulo(`${tipoEncabezado.toUpperCase()} - BROTE DE IAAS ${b.codigo}`);
  pdf.meta(`Formato del Anexo 2 del protocolo · Generado el ${fmtDate(sitrep.fechaGenerado)}`);

  function escribirEncabezado() {
    // ENCABEZADO DEL INSTRUMENTO (Anexo 2)
    pdf.encabezadoInstrumento([
      {
        celdas: [
          {
            ancho: 22,
            lineas: [
              {
                t: "[ Espacio para insertar el logo de la IPS que realiza el informe ]",
                size: 6.5,
                color: GRIS,
                italics: true,
              },
            ],
          },
          {
            ancho: 78,
            lineas: [
              { t: `NOMBRE DE LA IPS QUE REALIZA EL INFORME: ${b.ips.nombre}`, bold: true },
              { t: `Municipio: ${b.ips.municipio}` },
              { t: `Nivel de complejidad: ${nivelComplejidad(b.ips.nivel)}` },
              {
                t: `Equipo que realiza el informe en la IPS: ${c.equipoIps || "Pendiente"}`,
                color: c.equipoIps ? undefined : AMBAR,
                italics: !c.equipoIps,
              },
            ],
          },
        ],
      },
      {
        celdas: [
          {
            ancho: 25,
            lineas: [
              {
                t: "Reporte de situación de 24 horas, 72 horas, avance o cierre (elegir una de las 3 opciones):",
                size: 6.5,
                color: GRIS,
              },
              { t: tipoEncabezado, bold: true },
            ],
          },
          {
            ancho: 31,
            lineas: [
              { t: "Situación en seguimiento:", size: 6.5, color: GRIS },
              {
                t: `Brote de IAAS por ${b.microorganismo ?? "microorganismo en estudio"}`,
                bold: true,
              },
            ],
          },
          {
            ancho: 22,
            lineas: [
              { t: "Fecha de generación de SITREP:", size: 6.5, color: GRIS },
              { t: fechaDdMmAaaa(sitrep.fechaGenerado) || "Pendiente", bold: true },
            ],
          },
          {
            ancho: 22,
            lineas: [
              { t: "Hora de informe (hora militar):", size: 6.5, color: GRIS },
              {
                t: c.horaInforme || "Pendiente",
                bold: true,
                color: c.horaInforme ? undefined : AMBAR,
              },
            ],
          },
        ],
      },
    ]);
  }
  escribirEncabezado();

  // VERIFICAR ANTES DE EMITIR (espejo del Word: tras el encabezado y antes
  // del apartado 1, para conocer universo/denominadores/pendientes primero)
  pdf.seccion(verificar.titulo);
  pdf.tablaDatos(verificar.filas);

  // 1. Detalles de la situación
  pdf.seccion("1. Detalles de la situación");
  pdf.parrafo(
    `Elaborado por: ${c.elaboradoPor || "Pendiente"}`,
    c.elaboradoPor ? undefined : { italics: true, color: AMBAR },
  );
  pdf.parrafo(
    `Teléfono de contacto: ${c.telefonoContacto || "Pendiente"}`,
    c.telefonoContacto ? undefined : { italics: true, color: AMBAR },
  );
  pdf.parrafo(
    `Correo electrónico: ${c.correoContacto || "Pendiente"}`,
    c.correoContacto ? undefined : { italics: true, color: AMBAR },
  );

  // 2. Situación
  pdf.seccion("2. Situación");

  async function escribirAntecedentes() {
    // A. Antecedentes
    pdf.subseccion("A. Antecedentes:");
    pdf.termino("Identificación del brote.");
    const partesIdentificacion: string[] = [];
    if (b.fechaIdentificacion)
      partesIdentificacion.push(
        `El brote ${b.codigo} fue identificado el ${fmtDate(b.fechaIdentificacion)}`,
      );
    if (b.fechaNotificacion)
      partesIdentificacion.push(
        `notificado a la Entidad Territorial el ${fmtDate(b.fechaNotificacion)}`,
      );
    if (partesIdentificacion.length > 0)
      pdf.parrafo(
        `${partesIdentificacion.join(" y ")}. Estado actual de la investigación: ${labelEstadoBrote(b.estado)}.`,
      );
    if (c.identificacionBrote) pdf.parrafo(c.identificacionBrote);
    if (partesIdentificacion.length === 0 && !c.identificacionBrote) {
      pdf.pendiente("describir cómo y en qué fechas se identificó y reportó el brote.");
    }

    pdf.termino("Características del microorganismo.");
    const microPartes: string[] = [];
    if (b.microorganismo)
      microPartes.push(
        `Microorganismo: ${b.microorganismo}${b.tipoMicroorganismo ? ` (${b.tipoMicroorganismo.toLowerCase()})` : ""}.`,
      );
    if (b.perfilResistencia) microPartes.push(`Perfil de resistencia: ${b.perfilResistencia}.`);
    if (microPartes.length > 0) pdf.parrafo(microPartes.join(" "));
    if (c.caracteristicasMicroorganismo) pdf.parrafo(c.caracteristicasMicroorganismo);
    else
      pdf.pendiente(
        "describir fuente, reservorio, vías de transmisión, período de incubación, tasa de mortalidad y revisión bibliográfica de brotes previos notificados (máximo 10 líneas).",
      );

    pdf.termino("Esta sospecha de brote se configura como tal debido a:");
    const criterio = textoCriterioConfiguracion(b.criterioConfirmacion);
    if (criterio.seleccionado) pdf.parrafo(criterio.seleccionado);
    else
      pdf.pendiente(
        "seleccionar la situación que configura la sospecha (1. aumento inusitado de pacientes infectados, 2. microorganismo nuevo en la IPS o 3. perfil de resistencia bacteriana nuevo).",
      );

    pdf.termino("Endemia del microorganismo en la IPS.");
    if (b.criterioConfirmacion === "1") {
      if (pngEndemia) {
        await pdf.imagen(pngEndemia, 200);
        pdf.parrafo(
          "Gráfica de barras con el número de infecciones por el microorganismo en el servicio donde se presenta el brote, construida con los casos del expediente por fecha de inicio de síntomas. Adjuntar el canal endémico histórico de la IPS cuando esté disponible.",
          { italics: true, size: 7.5, color: GRIS },
        );
      } else {
        pdf.pendiente(
          "casos sin fecha de inicio de síntomas: no es posible construir la gráfica de endemia.",
        );
      }
    } else if (b.criterioConfirmacion === "2" || b.criterioConfirmacion === "3") {
      pdf.parrafo(
        "No es necesaria la gráfica de endemia: el brote se configuró por " +
          (b.criterioConfirmacion === "2"
            ? "la aparición de un microorganismo nuevo en la IPS"
            : "la aparición de un perfil de resistencia bacteriana nuevo en la IPS") +
          " (ítems 2 o 3).",
        { italics: true, size: 8.5 },
      );
    } else {
      pdf.pendiente(
        "seleccionar el criterio de configuración del brote para determinar si aplica la gráfica de endemia.",
      );
    }
  }
  await escribirAntecedentes();

  async function escribirSituacion() {
    // B. Situación/información actual
    pdf.subseccion("B. Situación/información actual:");

    pdf.termino("Curva epidémica.");
    if (pngCurva) {
      await pdf.imagen(pngCurva, 200);
      pdf.parrafo(
        "Curva epidémica por fecha de inicio de síntomas: casos infectados en color rojo y casos colonizados en color azul (Anexo 2).",
        { italics: true, size: 7.5, color: GRIS },
      );
      if (notaCurva) pdf.parrafo(notaCurva, { italics: true, size: 7.5, color: GRIS });
    } else if (b.casos.length > 0) {
      // Hay casos pero ninguno graficable: se informa por qué no hay curva.
      pdf.parrafo(
        notaCurva ??
          "Casos graficados: 0 — no es posible construir la curva epidémica con los casos del corte.",
        { italics: true, size: 7.5, color: GRIS },
      );
    } else {
      pdf.pendiente(
        "el brote no tiene casos vinculados en el corte del reporte: no es posible construir la curva epidémica.",
      );
    }

    pdf.termino("Georreferenciación.");
    if (servicios.length > 0) {
      pdf.parrafo(
        `Distribución de los casos en los servicios del brote: ${servicios.map((s) => `${s.servicio}: ${s.total} (${s.infectados} infectados, ${s.colonizados} colonizados)`).join("; ")}.`,
      );
    }
    if (c.georreferenciacion) pdf.parrafo(c.georreferenciacion);
    else
      pdf.pendiente(
        "incluir el mapa o la descripción de la ubicación de los casos en el servicio.",
      );

    pdf.termino(
      "Descripción sociodemográfica sexo y edad de los casos, clínica; diagnóstico de ingreso al servicio y epidemiológica de los casos, factores de riesgo en común.",
    );
    pdf.parrafo(descripcionSociodemograficaAuto(b.casos));
    if (c.complementoSociodemografico) pdf.parrafo(c.complementoSociodemografico);

    pdf.termino("Definición de caso del brote.");
    if (b.definicionCaso?.trim()) pdf.parrafo(b.definicionCaso);
    else
      pdf.pendiente(
        "estandarizar los criterios clínicos, epidemiológicos y microbiológicos (tiempo, persona y lugar) que definen un caso del brote.",
      );

    pdf.termino("Hipótesis de brote.");
    if (b.hipotesis?.trim()) pdf.parrafo(b.hipotesis);
    else pdf.pendiente("formular la conjetura de la probable causa de contagio de los casos.");
    if (b.hipotesisEstado)
      pdf.parrafo(`Estado de la hipótesis: ${b.hipotesisEstado.toLowerCase()}.`, {
        italics: true,
        size: 8.5,
      });
    if (b.trazabilidades.length > 0) {
      pdf.parrafo(
        `De acuerdo con la hipótesis de posible contaminación de medicamentos o insumos, se diligenció la matriz de trazabilidad de medicamentos (Anexo 3) con ${b.trazabilidades.length} ${b.trazabilidades.length === 1 ? "registro" : "registros"}.`,
        { italics: true, size: 8.5 },
      );
    }
  }
  await escribirSituacion();

  pdf.termino(
    "Expuestos, casos infectados, casos colonizados, muertes asociadas, muertes atribuidas.",
  );
  pdf.tablaDatos(datos.totales);

  function escribirIndicadores() {
    pdf.termino(
      "Tasa de ataque (número de casos infectados dentro del brote / número total de expuestos durante los días del brote) x 100.",
    );
    if (ind.tasaAtaque !== null) {
      pdf.parrafo(
        `Tasa de ataque global: (${ind.infectados}/${b.numeroExpuestos}) x 100 = ${ind.tasaAtaque.toFixed(1)} %.`,
      );
      if (servicios.length > 1) {
        pdf.parrafo(
          "Casos por servicio (el brote afecta más de un servicio; calcular la tasa de ataque por servicio cuando se disponga del número de expuestos por servicio):",
          { size: 8.5 },
        );
        pdf.tabla(
          ["Servicio", "Infectados", "Colonizados", "Total"],
          servicios.map((s) => [
            s.servicio,
            String(s.infectados),
            String(s.colonizados),
            String(s.total),
          ]),
          [46, 18, 18, 18],
        );
      }
    } else {
      pdf.pendiente("número de expuestos sin registrar: no es posible calcular la tasa de ataque.");
    }

    pdf.termino(
      "Tasa de mortalidad (número de muertes asociadas dentro del brote / número total de casos expuestos) x 100.",
    );
    if (ind.mortalidad !== null)
      pdf.parrafo(
        `(${ind.muertesAsociadas}/${b.numeroExpuestos}) x 100 = ${ind.mortalidad.toFixed(1)} %.`,
      );
    else
      pdf.pendiente(
        "número de expuestos sin registrar: no es posible calcular la tasa de mortalidad.",
      );

    pdf.termino(
      "Tasa de letalidad (número de muertes atribuibles dentro del brote / número total de casos infectados del brote) x 100.",
    );
    if (ind.letalidadAtribuible !== null)
      pdf.parrafo(
        `(${ind.muertesAtribuibles}/${ind.infectados}) x 100 = ${ind.letalidadAtribuible.toFixed(1)} %.`,
      );
    else pdf.pendiente("sin infectados registrados: no es posible calcular la tasa de letalidad.");

    pdf.termino("Refinamiento y evaluación de la hipótesis.");
    if (c.refinamientoHipotesis) pdf.parrafo(c.refinamientoHipotesis);
    else
      pdf.pendiente(
        "evaluar si la hipótesis planteada inicialmente corresponde con la que cierra el brote, si existe una nueva posible fuente asociada y si se procesan muestras ambientales o de medicamentos o insumos.",
      );

    pdf.termino("Comparar con resultados de laboratorio. Análisis de clonalidad.");
    const enviadasLnr = b.udas.filter((u) => u.envioAislamientoIns).length;
    if (enviadasLnr > 0) {
      pdf.parrafo(
        `Aislamientos del microorganismo remitidos al laboratorio de referencia (LNR-INS) según las unidades de análisis del expediente: ${enviadasLnr} ${enviadasLnr === 1 ? "envío" : "envíos"} registrado${enviadasLnr === 1 ? "" : "s"}.`,
        { size: 8.5 },
      );
    }
    if (c.resultadosLaboratorio) pdf.parrafo(c.resultadosLaboratorio);
    else
      pdf.pendiente(
        "reportar si los aislamientos remitidos al laboratorio departamental/distrital fueron clonales y si se trata del mismo microorganismo confirmado en género y especie.",
      );

    pdf.termino("Mantenimiento de la vigilancia y comunicación de los hallazgos.");
    if (c.mantenimientoVigilancia) pdf.parrafo(c.mantenimientoVigilancia);
    else
      pdf.pendiente(
        "describir la vigilancia activa posterior a las medidas (¿las medidas de control detuvieron el brote? ¿Fueron suficientes, se implementaron adecuadamente, hay más de una fuente de contagio?).",
      );

    pdf.termino("Socializar a las partes involucradas.");
    if (c.socializacion) pdf.parrafo(c.socializacion);
    else
      pdf.pendiente(
        "describir la socialización al personal de la situación que se presenta y qué se está haciendo para controlarla.",
      );
  }
  escribirIndicadores();

  function escribirActividades() {
    // C. Actividades realizadas
    pdf.subseccion(
      "C. Actividades realizadas en control de situación y recomendaciones generadas (Establezca fecha y hora de corte):",
    );
    pdf.parrafo(
      `Fecha y hora de corte: ${fechaDdMmAaaa(sitrep.fechaGenerado)}${c.horaInforme ? ` - hora ${c.horaInforme} (hora militar)` : ""}.`,
      { bold: true, size: 8.5 },
    );
    pdf.termino("Implementación de medidas de prevención y control");
    if (b.medidas.length === 0) {
      pdf.pendiente(
        "no hay medidas de prevención y control registradas en el expediente del brote.",
      );
    } else {
      pdf.tabla(
        [
          "Medida de Prevención y Control",
          "Responsable de ejecución",
          "Fecha de ejecución",
          "Método de verificación de cumplimiento",
          "Cumplido SI/NO",
        ],
        b.medidas.map((m) => [
          m.descripcion,
          m.responsable ?? "—",
          fmtFechaCorta(m.fechaInicio),
          m.metodoVerificacion ?? "Pendiente",
          m.cumplido === null || m.cumplido === undefined ? "—" : m.cumplido ? "SÍ" : "NO",
        ]),
        [34, 16, 13, 24, 13],
      );
    }
  }
  escribirActividades();
  function escribirCierre() {
    // D. Pendientes
    pdf.subseccion("D. Pendientes:");
    pdf.parrafo(
      "(Gestión pendiente de investigación de campo, laboratorio y muestras, entre otras, que se encuentre realizando el equipo en terreno.)",
      { italics: true, size: 7.5, color: GRIS },
    );
    if (c.pendientes) pdf.parrafo(c.pendientes);
    if (pendientesDatos.length > 0) {
      pdf.parrafo("Pendientes detectados en los datos del expediente:", { bold: true, size: 8.5 });
      for (const p of pendientesDatos) pdf.vineta(p);
    }
    if (!c.pendientes && pendientesDatos.length === 0) {
      pdf.pendiente(
        "describir la gestión pendiente de investigación de campo, laboratorio y muestras.",
      );
    }

    // E. Necesidades
    pdf.subseccion("E. Necesidades (recursos humanos y físicos):");
    if (c.necesidades) pdf.parrafo(c.necesidades);
    else pdf.pendiente("describir las necesidades de recursos humanos y físicos.");

    // 4. Otras actividades
    pdf.seccion(
      "4. Otras actividades (incluya actividades como reuniones, mesas de trabajo, unidades de análisis, etc.)",
    );
    if (b.udas.length > 0) {
      pdf.parrafo(
        `Unidades de análisis de muertes (Anexo 4) diligenciadas en el expediente: ${b.udas.length} (${b.udas.filter((u) => u.clasificacion === "ATRIBUIBLE").length} muertes atribuidas, ${b.udas.filter((u) => u.clasificacion === "NO_ATRIBUIBLE").length} no atribuidas, ${b.udas.filter((u) => u.clasificacion === "NO_ASOCIADA").length} no asociadas).`,
        { size: 8.5 },
      );
    }
    if (c.otrasActividades) pdf.parrafo(c.otrasActividades);
    else
      pdf.pendiente(
        "incluir las actividades de gestión puntuales (reuniones con equipos de trabajo interdisciplinar, tomadores de decisión de la IPS, mesas de trabajo, unidades de análisis).",
      );

    // 5. Conclusiones — cápsula de brote
    pdf.seccion("5. Conclusiones");
    pdf.parrafo(
      "Para efectos de los informes de brotes de IAAS, las conclusiones se establecen en la cápsula de brote, que resume las variables de importancia de la situación.",
      { italics: true, size: 8.5 },
    );
    pdf.subseccion("Cápsula de brote");
    pdf.tablaDatos(filasCapsula(b, ind, fmtDate));
    pdf.termino("Medidas de control:");
    if (b.medidas.length === 0) {
      pdf.parrafo("Medidas en instalación.", { italics: true });
    } else {
      for (const m of b.medidas)
        pdf.vineta(`${m.descripcion}${m.responsable ? ` (${m.responsable})` : ""}`);
    }

    // 6. Revisión y aprobación
    pdf.seccion("6. Revisión y aprobación");
    pdf.parrafo(`Revisado por: ${c.revisadoPor || "________________________________"}`);
    pdf.parrafo(`Fecha y hora: ${c.revisadoFechaHora || "________________________________"}`);
    pdf.parrafo(`Cargo: ${c.revisadoCargo || "________________________________"}`);
    pdf.parrafo(`Aprobado por: ${c.aprobadoPor || "________________________________"}`);
    pdf.parrafo(`Fecha y hora: ${c.aprobadoFechaHora || "________________________________"}`);
    pdf.parrafo(`Cargo: ${c.aprobadoCargo || "________________________________"}`);
  }
  escribirCierre();
  // Etiqueta de salida operativa/preliminar (espejo del Word) + pie de flujo
  pdf.nota(
    "Salida operativa/preliminar — MVP de demostración con datos sintéticos. La correspondencia oficial completa de este formato no está comprobada.",
  );
  pdf.nota(`Corte de datos: ${corteTrabajo} · Versión de trabajo en PDF (no archivada)`);
  pdf.pie(
    "Flujo de información: UPGD -> Secretaría Municipal/Local -> Secretaría Departamental/Distrital -> INS. Protocolo de vigilancia en salud pública Brotes IAAS, versión 02 (2024). Versión de trabajo en PDF generada por el asistente de INSIGNIAAS; la emisión oficial archivada de este SITREP corresponde a su versión Word.",
  );

  pdf.finalizar();
  const bytes = await doc.save();
  return {
    bytes,
    nombre: `SITREP_${sitrep.tipo}_${b.codigo}.pdf`,
    broteCodigo: b.codigo,
    tipoLabel: tipoEncabezado,
  };
}
