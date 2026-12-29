import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { notFound, serverError } from "@/lib/iaas/api-helpers";
import { calcularIndicadoresBrote, esNotificacionOportuna } from "@/lib/iaas/indicadores";
import { labelEstadoBrote, labelGrupoPoblacional } from "@/lib/iaas/constants";
import {
  empaquetarDocx,
  tituloDoc,
  subtituloDoc,
  seccion,
  parrafo,
  fmtDate,
  tablaDatos,
  pieDoc,
  notaOperativa,
} from "@/lib/iaas/docx-helpers";
import { decodificarCabecera } from "@/lib/iaas/auditoria";
import {
  archivarEmision,
  calcularHuellaBrote,
  huellaCoincide,
  huellaDeEmision,
  obtenerEmisionActiva,
  respuestaEmision,
  siguienteVersionEmision,
} from "@/lib/iaas/emisiones";

// GET /api/export/capsula/[broteId] — cápsula de información en Word.
// CIERRE MVP — descarga operativa vs histórica: sirve la EMISIÓN CONSERVADA si
// existe una activa cuya huella coincida con el expediente actual; si no hay
// activa, o la huella no coincide (o la emisión no traía huella), REGENERA con
// los datos actuales y archiva como NUEVA VERSIÓN (la anterior queda
// RECTIFICADO y conserva sus bytes). El documento nuevo se genera sobre el
// UNIVERSO ACTIVO (casos con anulado=false).
export async function GET(req: NextRequest, { params }: { params: Promise<{ broteId: string }> }) {
  try {
    const { broteId } = await params;
    const activa = await obtenerEmisionActiva("CAPSULA", broteId);
    let motivoRegeneracion: string | null = null;
    if (activa) {
      const huella = await calcularHuellaBrote(broteId);
      const huellaActiva = huellaDeEmision(activa);
      if (huellaActiva && huellaCoincide(huellaActiva, huella)) return respuestaEmision(activa);
      motivoRegeneracion = huellaActiva
        ? "Regeneración operativa: el expediente cambió desde la emisión anterior"
        : "Regeneración operativa: la emisión anterior no registraba huella del expediente";
    }

    // Versión calculada ANTES de archivar (params.version) para que coincida
    // con el nombre del archivo y la etiqueta del documento.
    const version = await siguienteVersionEmision("CAPSULA", broteId);
    const r = await generarCapsulaDoc(broteId, { version });
    if ("error" in r) return r.error;
    const emision = await archivarEmision({
      ...r,
      responsable: decodificarCabecera(req.headers.get("x-responsable")),
      motivo: motivoRegeneracion,
      version,
    });
    return respuestaEmision(emision);
  } catch (e) {
    return serverError(e);
  }
}

// Genera la cápsula de información y su instantánea (reutilizado por la rectificación)
export async function generarCapsulaDoc(broteId: string, opts?: { version?: number }) {
  const b = await db.brote.findUnique({
    where: { id: broteId },
    // Universo activo: los casos anulados no salen en los documentos nuevos
    include: { ips: true, casos: { where: { anulado: false } }, udas: true, medidas: true },
  });
  if (!b) return { error: notFound("Brote no encontrado") };

  const version = opts?.version ?? (await siguienteVersionEmision("CAPSULA", broteId));
  const corte = new Date().toISOString().slice(0, 10);
  const huella = await calcularHuellaBrote(broteId);
  const ind = calcularIndicadoresBrote(b.casos, b.numeroExpuestos, b.udas);
  const oportuna = esNotificacionOportuna(b.fechaIdentificacion, b.fechaNotificacion);
  const medidasTexto =
    b.medidas.length > 0
      ? b.medidas
          .map((m) => `- ${m.descripcion}${m.responsable ? ` (${m.responsable})` : ""}`)
          .join("\n")
      : "Medidas en instalación.";

  const hijos = [
    tituloDoc("INSTITUTO NACIONAL DE SALUD - SISTEMA DE VIGILANCIA EN SALUD PÚBLICA"),
    subtituloDoc("CÁPSULA DE INFORMACIÓN - BROTE DE IAAS"),
    parrafo(`Brote ${b.codigo} · ${b.ips.nombre} (${b.ips.municipio})`, { bold: true }),
    seccion("Datos esenciales"),
    tablaDatos([
      ["Nombre de la UPGD", b.ips.nombre],
      ["Fecha de inicio del brote", fmtDate(b.fechaInicio)],
      ["Microorganismo", b.microorganismo ?? "En estudio"],
      ["Tipo de muestra donde se aisló", b.tipoMuestra ?? ""],
      ["Servicio involucrado", b.servicioPrincipal ?? ""],
      ["Fecha del último caso", fmtDate(b.fechaUltimoCaso)],
      ["Fecha de identificación del brote", fmtDate(b.fechaIdentificacion)],
      ["Número de afectados (infectados)", String(ind.infectados)],
      ["Número de colonizados", String(ind.colonizados)],
      ["Número de expuestos", b.numeroExpuestos !== null ? String(b.numeroExpuestos) : "Sin dato"],
      ["Grupo poblacional afectado", labelGrupoPoblacional(b.grupoPoblacional)],
      ["Muertes totales", String(ind.fallecidos)],
      ["Muertes asociadas / atribuibles", `${ind.muertesAsociadas} / ${ind.muertesAtribuibles}`],
      ["Estado del brote", labelEstadoBrote(b.estado)],
      ["Notificación oportuna (≤24 h)", oportuna === null ? "Sin dato" : oportuna ? "Sí" : "No"],
    ]),
    seccion("Hipótesis de contagio"),
    parrafo(b.hipotesis || "Pendiente de formular."),
    seccion("Medidas de control implementadas"),
    parrafo(medidasTexto),
    parrafo(
      "Este documento debe remitirse junto con el SITREP de 24 horas y la matriz de caracterización del brote por el canal institucional establecido.",
      { italics: true, size: 18 },
    ),
    notaOperativa(
      `Salida operativa/preliminar — MVP de demostración con datos sintéticos. Corte: ${corte} · Versión ${version}`,
    ),
    pieDoc(),
  ];

  const buffer = await empaquetarDocx(hijos);

  const advertenciasCapsula = () => {
    const advertencias: string[] = [];
    if (b.numeroExpuestos === null || b.numeroExpuestos === 0)
      advertencias.push("Población expuesta sin dato: indicadores con denominador incompleto.");
    if (oportuna === false) advertencias.push("Notificación fuera del plazo de 24 horas.");
    if (ind.notasProvisional.length > 0) advertencias.push(...ind.notasProvisional);
    return advertencias;
  };

  const advertencias = advertenciasCapsula();

  return {
    tipo: "CAPSULA" as const,
    referenciaId: broteId,
    referenciaTipo: "Brote" as const,
    referenciaEtiqueta: `Cápsula · ${b.codigo}`,
    broteCodigo: b.codigo,
    titulo: `Cápsula de información del brote ${b.codigo}`,
    nombreArchivo: `capsula_${b.codigo}_${corte}_v${version}.docx`,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer,
    version,
    instantanea: {
      universo: { broteId: b.id, codigo: b.codigo, ips: b.ips.nombre, estado: b.estado },
      corte: new Date().toISOString(),
      clasificacionesUtilizadas: {
        casosDelBrote: b.casos.length,
        infectados: ind.infectados,
        colonizados: ind.colonizados,
        fallecidos: ind.fallecidos,
        muertesAsociadas: ind.muertesAsociadas,
        muertesAtribuibles: ind.muertesAtribuibles,
        numeroExpuestos: b.numeroExpuestos,
      },
      indicadores: {
        tasaAtaque: ind.tasaAtaque,
        mortalidad: ind.mortalidad,
        letalidadAtribuible: ind.letalidadAtribuible,
      },
      notificacionOportuna: oportuna,
      advertencias,
      huellaConjunto: huella,
    },
  };
}
