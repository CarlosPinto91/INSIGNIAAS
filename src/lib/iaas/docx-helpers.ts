import type { Brote } from "@prisma/client";
import { labelEstadoBrote } from "@/lib/iaas/constants";
// Helpers para construir documentos Word (.docx) de SITREP / cápsula / UDA
import {
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  HeadingLevel,
  AlignmentType,
  BorderStyle,
  ShadingType,
  ImageRun,
} from "docx";

export function tituloDoc(texto: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 80 },
    children: [new TextRun({ text: texto, bold: true, size: 16, color: "0F766E" })],
  });
}

export function subtituloDoc(texto: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    heading: HeadingLevel.HEADING_1,
    spacing: { before: 60, after: 120 },
    children: [new TextRun({ text: texto, bold: true, size: 24, color: "134E4A" })],
  });
}

export function seccion(texto: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 100 },
    shading: { type: ShadingType.CLEAR, fill: "CCFBF1" },
    children: [new TextRun({ text: texto, bold: true, size: 20, color: "134E4A" })],
  });
}

export function parrafo(
  texto: string,
  opts?: { bold?: boolean; italics?: boolean; size?: number; color?: string },
): Paragraph {
  return new Paragraph({
    spacing: { after: 80 },
    children: [
      new TextRun({
        text: texto,
        bold: opts?.bold,
        italics: opts?.italics,
        size: opts?.size ?? 20,
        color: opts?.color,
      }),
    ],
  });
}

export function vacio(): Paragraph {
  return new Paragraph({ text: "" });
}

// ---------- Helpers del instrumento SITREP (Anexo 2) ----------

/** Subtítulo de apartado con letra (A., B., C.…) dentro de la sección 2. */
export function subseccion(texto: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_3,
    spacing: { before: 200, after: 80 },
    children: [new TextRun({ text: texto, bold: true, size: 19, color: "134E4A" })],
  });
}

/** Término del apartado en negrita (p. ej. "Identificación del brote."). */
export function termino(texto: string): Paragraph {
  return new Paragraph({
    spacing: { before: 120, after: 40 },
    children: [new TextRun({ text: texto, bold: true, size: 19 })],
  });
}

/** Apartado pendiente explícito (reportes preliminares del Anexo 2). */
export function pendienteDoc(queFalta: string): Paragraph {
  return parrafo(`PENDIENTE — ${queFalta}`, { italics: true, size: 18, color: "92400E" });
}

/** Viñeta de lista. */
export function vineta(texto: string): Paragraph {
  return new Paragraph({
    bullet: { level: 0 },
    spacing: { after: 40 },
    children: [new TextRun({ text: texto, size: 18 })],
  });
}

/** Imagen PNG centrada (gráficas del instrumento). */
export function imagenCentrada(png: Buffer, ancho: number, alto: number, alt: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 80, after: 80 },
    children: [
      new ImageRun({
        type: "png",
        data: new Uint8Array(png),
        transformation: { width: ancho, height: alto },
        altText: { title: alt, description: alt, name: alt },
      }),
    ],
  });
}

export function fmtDate(d?: Date | string | null): string {
  if (!d) return "Sin dato";
  // Las fechas de calendario se guardan a medianoche UTC: sin timeZone UTC
  // el día se desplaza según la zona horaria del servidor.
  return new Date(d).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function fmtFechaCorta(d?: Date | string | null): string {
  if (!d) return "—";
  // Ídem fmtDate: medianoche UTC para no desplazar el día.
  return new Date(d).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  });
}

function celdaEtiqueta(texto: string): TableCell {
  return new TableCell({
    width: { size: 38, type: WidthType.PERCENTAGE },
    shading: { type: ShadingType.CLEAR, fill: "F0FDFA" },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: [new TextRun({ text: texto, bold: true, size: 18 })] })],
  });
}

function celdaValor(texto: string): TableCell {
  return new TableCell({
    width: { size: 62, type: WidthType.PERCENTAGE },
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({ children: [new TextRun({ text: texto || "Sin dato", size: 18 })] })],
  });
}

export function tablaDatos(filas: [string, string][]): Table {
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: filas.map(([k, v]) => new TableRow({ children: [celdaEtiqueta(k), celdaValor(v)] })),
  });
}

export function tablaEncabezado(headers: string[], anchos?: number[]): TableRow {
  return new TableRow({
    tableHeader: true,
    children: headers.map(
      (h, i) =>
        new TableCell({
          width: {
            size: anchos?.[i] ?? Math.floor(100 / headers.length),
            type: WidthType.PERCENTAGE,
          },
          shading: { type: ShadingType.CLEAR, fill: "0F766E" },
          margins: { top: 60, bottom: 60, left: 80, right: 80 },
          children: [
            new Paragraph({
              children: [new TextRun({ text: h, bold: true, color: "FFFFFF", size: 16 })],
            }),
          ],
        }),
    ),
  });
}

export function tablaFila(celdas: string[], color?: string): TableRow {
  return new TableRow({
    children: celdas.map(
      (c) =>
        new TableCell({
          margins: { top: 40, bottom: 40, left: 80, right: 80 },
          children: [
            new Paragraph({
              children: [new TextRun({ text: c, size: 16, color, bold: color !== undefined })],
            }),
          ],
        }),
    ),
  });
}

export function pieDoc(): Paragraph {
  return new Paragraph({
    spacing: { before: 300 },
    alignment: AlignmentType.CENTER,
    border: { top: { style: BorderStyle.SINGLE, size: 1, color: "99F6E4", space: 4 } },
    children: [
      new TextRun({
        text: "Documento preliminar generado con INSIGNIAAS (INvestigación y Seguimiento Inteligente para la Gestión y coNtrol de brotes de IAAS) · ",
        italics: true,
        size: 14,
        color: "57534E",
      }),
      new TextRun({
        text: "Flujo de información: UPGD → Secretaría Municipal/Local → Secretaría Departamental/Distrital → INS. Protocolo de vigilancia en salud pública Brotes IAAS, versión 02 (2024).",
        italics: true,
        size: 14,
        color: "57534E",
      }),
    ],
  });
}

/** Etiqueta de salida operativa/preliminar: cursiva gris pequeña, centrada. */
export function notaOperativa(texto: string): Paragraph {
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { after: 40 },
    children: [new TextRun({ text: texto, italics: true, size: 15, color: "57534E" })],
  });
}

export async function empaquetarDocx(children: (Paragraph | Table)[]) {
  const { Document, Packer } = await import("docx");
  return Packer.toBuffer(new Document({ sections: [{ children }] }));
}

/** Los dos formatos muestran los mismos antecedentes y conservan los párrafos opcionales. */
export function antecedentesSitrep(
  b: Pick<
    Brote,
    | "codigo"
    | "fechaIdentificacion"
    | "fechaNotificacion"
    | "estado"
    | "microorganismo"
    | "tipoMicroorganismo"
    | "perfilResistencia"
  >,
) {
  const partesIdentificacion: string[] = [];
  if (b.fechaIdentificacion)
    partesIdentificacion.push(
      `El brote ${b.codigo} fue identificado el ${fmtDate(b.fechaIdentificacion)}`,
    );
  if (b.fechaNotificacion)
    partesIdentificacion.push(
      `notificado a la Entidad Territorial el ${fmtDate(b.fechaNotificacion)}`,
    );
  const microPartes: string[] = [];
  if (b.microorganismo)
    microPartes.push(
      `Microorganismo: ${b.microorganismo}${b.tipoMicroorganismo ? ` (${b.tipoMicroorganismo.toLowerCase()})` : ""}.`,
    );
  if (b.perfilResistencia) microPartes.push(`Perfil de resistencia: ${b.perfilResistencia}.`);
  return {
    identificacion: partesIdentificacion.length
      ? `${partesIdentificacion.join(" y ")}. Estado actual de la investigación: ${labelEstadoBrote(b.estado)}.`
      : "",
    descripcion: microPartes.join(" "),
  };
}
