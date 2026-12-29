import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { notFound, serverError } from "@/lib/iaas/api-helpers";
import {
  empaquetarDocx,
  tituloDoc,
  subtituloDoc,
  seccion,
  parrafo,
  vacio,
  fmtDate,
  tablaDatos,
  pieDoc,
  notaOperativa,
} from "@/lib/iaas/docx-helpers";
import { decodificarCabecera } from "@/lib/iaas/auditoria";
import {
  archivarEmision,
  obtenerEmisionActiva,
  respuestaEmision,
  siguienteVersionEmision,
} from "@/lib/iaas/emisiones";

const CLASIFICACION_LABEL: Record<string, string> = {
  ATRIBUIBLE: "MUERTE ASOCIADA - ATRIBUIBLE a la infección por el microorganismo del brote",
  NO_ATRIBUIBLE: "MUERTE ASOCIADA - NO ATRIBUIBLE a la infección por el microorganismo del brote",
  NO_ASOCIADA: "MUERTE NO ASOCIADA al microorganismo del brote",
};

// GET /api/export/uda/[udaId] — Unidad de Análisis de muerte (Anexo 4) en Word.
// Sirve la EMISIÓN CONSERVADA si existe (documento puntual ligado a su propia
// entidad: NO se regenera por huella); si no, genera, archiva con su
// instantánea y entrega.
export async function GET(req: NextRequest, { params }: { params: Promise<{ udaId: string }> }) {
  try {
    const { udaId } = await params;
    const activa = await obtenerEmisionActiva("UDA", udaId);
    if (activa) return respuestaEmision(activa);

    // Versión calculada ANTES de archivar para que coincida con el nombre del
    // archivo y la etiqueta del documento (via params.version del generador).
    const version = await siguienteVersionEmision("UDA", udaId);
    const documento = await generarUdaDoc(udaId, { version });
    if ("error" in documento) return documento.error;
    const responsable = decodificarCabecera(req.headers.get("x-responsable"));
    return respuestaEmision(await archivarEmision({ ...documento, responsable }));
  } catch (e) {
    return serverError(e);
  }
}

// Genera el documento UDA y su instantánea (reutilizado por la rectificación)
export async function generarUdaDoc(udaId: string, opts?: { version?: number }) {
  const uda = await db.uda.findUnique({
    where: { id: udaId },
    include: {
      caso: { include: { ips: true, brote: { include: { ips: true } } } },
      brote: { include: { ips: true } },
    },
  });
  if (!uda) return { error: notFound("UDA no encontrada") };

  const caso = uda.caso;
  const b = uda.brote;

  const version = opts?.version ?? (await siguienteVersionEmision("UDA", udaId));
  const corte = new Date().toISOString().slice(0, 10);

  const datosIniciales = () =>
    tablaDatos([
      ["Brote", `${b.codigo} - ${b.microorganismo ?? ""}`],
      ["IPS", b.ips.nombre],
      ["Paciente", `${caso.nombres} ${caso.apellidos ?? ""}`],
      ["Documento", `${caso.tipoDocumento ?? ""} ${caso.numeroDocumento ?? ""}`],
      [
        "Edad / Sexo",
        `${caso.edad ?? "?"} ${caso.unidadEdad === "DIAS" ? "días" : caso.unidadEdad === "MESES" ? "meses" : "años"} / ${caso.sexo ?? ""}`,
      ],
      ["Fecha de defunción", fmtDate(caso.fechaDefuncion)],
      ["Clasificación", CLASIFICACION_LABEL[uda.clasificacion] ?? uda.clasificacion],
      ["Fecha de envío al INS", fmtDate(uda.fechaEnvio)],
    ]);

  const textoDiligenciado = (valor: string | null | undefined) =>
    parrafo(valor || "Pendiente de diligenciar.");
  const hijos = [
    tituloDoc("INSTITUTO NACIONAL DE SALUD - SISTEMA DE VIGILANCIA EN SALUD PÚBLICA"),
    subtituloDoc("UNIDAD DE ANÁLISIS DE MUERTE EN BROTE DE IAAS"),
    datosIniciales(),
    seccion("a. Descripción del cuadro clínico"),
    textoDiligenciado(uda.cuadroClinico),
    seccion("b. Información relacionada con la hipótesis de trabajo"),
    parrafo(`Fecha probable de exposición: ${fmtDate(uda.fechaProbableExposicion)}`),
    parrafo(`Hipótesis del brote: ${b.hipotesis || "Pendiente de formular."}`),
    seccion("c. Resumen de aislamientos microbiológicos"),
    textoDiligenciado(uda.aislamientos),
    seccion("d. Antibiograma / fungigrama"),
    textoDiligenciado(uda.antibiograma),
    seccion("e. Antibióticos relacionados con la infección"),
    parrafo(
      `${uda.antibioticosDetalle || "Sin detalle"} (inicio: ${fmtDate(uda.antibioticoInicio)}${
        uda.antibioticoFin ? `, fin: ${fmtDate(uda.antibioticoFin)}` : ""
      })`,
    ),
    seccion("f. Envío de aislamiento al Laboratorio Nacional de Referencia (INS)"),
    parrafo(
      uda.envioAislamientoIns
        ? "Sí se realizó el envío del aislamiento para confirmación de género y especie."
        : "No se ha realizado el envío del aislamiento al INS.",
    ),
    seccion("g. Certificado de defunción (cadena de causas)"),
    textoDiligenciado(uda.causasDefuncion),
    seccion("Análisis y conclusiones"),
    textoDiligenciado(uda.analisis),
    vacio(),
    parrafo(
      `Plazo de envío: 30 días desde la ocurrencia de la muerte (${fmtDate(caso.fechaDefuncion)} → ${fmtDate(
        caso.fechaDefuncion
          ? new Date(new Date(caso.fechaDefuncion).getTime() + 30 * 86400000)
          : null,
      )}).`,
      { italics: true, size: 18 },
    ),
    notaOperativa(
      `Salida operativa/preliminar — MVP de demostración con datos sintéticos. Corte: ${corte} · Versión ${version}`,
    ),
    pieDoc(),
  ];

  const buffer = await empaquetarDocx(hijos);
  const nombre = `uda_${b.codigo}_${caso.nombres.replace(/\s+/g, "")}_${corte}_v${version}.docx`;

  const advertencias: string[] = [];
  if (!uda.fechaEnvio)
    advertencias.push("UDA pendiente de envío al INS (plazo 30 días desde la defunción).");
  if (!uda.causasDefuncion)
    advertencias.push("Cadena de causas del certificado de defunción pendiente.");

  return {
    tipo: "UDA" as const,
    referenciaId: udaId,
    referenciaTipo: "Uda" as const,
    referenciaEtiqueta: `UDA · ${b.codigo} · ${caso.nombres}`,
    broteCodigo: b.codigo,
    titulo: `Unidad de Análisis de muerte — ${caso.nombres} (${b.codigo})`,
    nombreArchivo: nombre,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer,
    instantanea: {
      universo: {
        udaId: uda.id,
        broteId: b.id,
        codigo: b.codigo,
        casoId: caso.id,
        ips: b.ips.nombre,
      },
      corte: new Date().toISOString(),
      clasificacionesUtilizadas: {
        clasificacionMuerte: uda.clasificacion,
        fechaDefuncion: caso.fechaDefuncion?.toISOString() ?? null,
        envioAislamientoIns: uda.envioAislamientoIns,
      },
      camposDiligenciados: {
        cuadroClinico: !!uda.cuadroClinico,
        aislamientos: !!uda.aislamientos,
        antibiograma: !!uda.antibiograma,
        causasDefuncion: !!uda.causasDefuncion,
        analisis: !!uda.analisis,
      },
      plazo: caso.fechaDefuncion
        ? {
            fechaDefuncion: caso.fechaDefuncion.toISOString(),
            vence: new Date(new Date(caso.fechaDefuncion).getTime() + 30 * 86400000).toISOString(),
            enviado: !!uda.fechaEnvio,
          }
        : null,
      advertencias,
    },
  };
}
