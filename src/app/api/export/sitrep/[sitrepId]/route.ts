import { NextRequest } from "next/server";
import { notFound, serverError } from "@/lib/iaas/api-helpers";
import { decodificarCabecera } from "@/lib/iaas/auditoria";
import {
  cargarSitrep,
  archivarEmision,
  calcularHuellaBrote,
  obtenerEmisionActiva,
  respuestaEmision,
  siguienteVersionEmision,
} from "@/lib/iaas/emisiones";
import { generarSitrepPdf } from "@/lib/iaas/pdf-sitrep";
import {
  camposPendientes,
  fechaDdMmAaaa,
  filasCapsula,
  descripcionSociodemograficaAuto,
  textoCriterioConfiguracion,
  type SitrepContenido,
} from "@/lib/iaas/sitrep-instrumento";

import { labelEstadoBrote } from "@/lib/iaas/constants";
import {
  tituloDoc,
  subtituloDoc,
  seccion,
  parrafo,
  subseccion,
  termino,
  pendienteDoc,
  vineta,
  imagenCentrada,
  vacio,
  fmtDate,
  fmtFechaCorta,
  tablaDatos,
  tablaEncabezado,
  tablaFila,
  pieDoc,
  notaOperativa,
} from "@/lib/iaas/docx-helpers";
import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  Table,
  TableRow,
  TableCell,
  WidthType,
  AlignmentType,
  BorderStyle,
} from "docx";

// GET /api/export/sitrep/[sitrepId] — sirve la EMISIÓN CONSERVADA del SITREP.
// Si ya existe una emisión activa para este SITREP se entregan exactamente sus
// bytes archivados (no se regenera). Si no existe, se genera, se archiva con su
// instantánea y se entrega.
// Con ?formato=pdf se entrega una VERSIÓN DE TRABAJO en PDF generada con los
// datos actuales (no reemplaza ni rectifica la emisión Word archivada; el corte
// queda explícito en el pie del documento).
export async function GET(req: NextRequest, { params }: { params: Promise<{ sitrepId: string }> }) {
  try {
    const { sitrepId } = await params;

    if (req.nextUrl.searchParams.get("formato") === "pdf") {
      const r = await generarSitrepPdf(sitrepId, {
        responsable: decodificarCabecera(req.headers.get("x-responsable")),
      });
      if ("error" in r) return notFound(r.error);
      return new Response(new Uint8Array(r.bytes), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${r.nombre}"`,
          "X-Content-Type-Options": "nosniff",
          "X-VigIAAS-Origen": "version-trabajo-pdf",
        },
      });
    }

    const activa = await obtenerEmisionActiva("SITREP", sitrepId);
    if (activa) return respuestaEmision(activa);

    const r = await generarSitrepDoc(sitrepId, {
      responsable: decodificarCabecera(req.headers.get("x-responsable")),
    });
    if ("error" in r) return r.error;
    const emision = await archivarEmision({
      ...r,
      responsable: decodificarCabecera(req.headers.get("x-responsable")),
    });
    return respuestaEmision(emision);
  } catch (e) {
    return serverError(e);
  }
}

// ---------------------------------------------------------------------------
// Utilidades locales del documento
// ---------------------------------------------------------------------------
function nivelComplejidad(nivel?: string | null): string {
  if (nivel === "NIVEL_1") return "Nivel 1";
  if (nivel === "NIVEL_2") return "Nivel 2";
  if (nivel === "NIVEL_3") return "Nivel 3";
  return nivel ?? "Sin dato";
}

/** Celda del encabezado del instrumento: etiqueta pequeña + valor. */
function celdaEncabezado(parrafos: Paragraph[], ancho: number, span?: number): TableCell {
  const borde = { style: BorderStyle.SINGLE, size: 4, color: "A8A29E" };
  return new TableCell({
    width: { size: ancho, type: WidthType.PERCENTAGE },
    columnSpan: span,
    margins: { top: 80, bottom: 80, left: 120, right: 120 },
    verticalAlign: "center",
    borders: { top: borde, bottom: borde, left: borde, right: borde },
    children: parrafos,
  });
}

function lineaEncabezado(
  texto: string,
  opts?: { bold?: boolean; italics?: boolean; size?: number; color?: string },
): Paragraph {
  return new Paragraph({
    spacing: { after: 40 },
    children: [
      new TextRun({
        text: texto,
        bold: opts?.bold,
        italics: opts?.italics,
        size: opts?.size ?? 18,
        color: opts?.color,
      }),
    ],
  });
}

/** Genera el documento SITREP en Word y su instantánea (reutilizado por la rectificación). */
export async function generarSitrepDoc(sitrepId: string, opts?: { responsable?: string | null }) {
  const datos = await cargarSitrep(sitrepId);
  if (!datos) return { error: notFound("SITREP no encontrado") };
  const { sitrep, b, ind, c, tipoEncabezado, curvaDetalle, notaCurva, servicios, pendientesDatos } =
    datos;
  const pendCampos = camposPendientes(c);

  // Corte y versión: la versión se calcula ANTES de archivar (params.version)
  // para que coincida con el nombre del archivo y las etiquetas del documento.
  const version = await siguienteVersionEmision("SITREP", sitrepId);
  const corteEmision = new Date().toISOString();
  const corte = corteEmision.slice(0, 10);
  const huella = await calcularHuellaBrote(b.id);

  // --- Verificar antes de emitir (resumen del expediente al corte) ---
  const { verificar, casosAnulados } = await datos.verificarEmision(opts?.responsable);

  // Gráficas del instrumento (PDF vectorial → PNG). Rojo = infectados,
  // azul = colonizados, como exige el Anexo 2.
  const { pngCurva, pngEndemia } = await datos.graficas();
  const ANCHO_IMG = 600;
  const ALTO_IMG = Math.round((ANCHO_IMG * 470) / 1000);

  try {
    const hijos: (Paragraph | Table)[] = [];

    function escribirEncabezado() {
      hijos.push(tituloDoc("INSTITUTO NACIONAL DE SALUD - SISTEMA DE VIGILANCIA EN SALUD PÚBLICA"));
      hijos.push(subtituloDoc(`${tipoEncabezado.toUpperCase()} — BROTE DE IAAS ${b.codigo}`));
      hijos.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new TextRun({
              text: `Formato del Anexo 2 del protocolo · Generado el ${fmtDate(sitrep.fechaGenerado)}`,
              size: 16,
              color: "57534E",
              italics: true,
            }),
          ],
        }),
      );

      // ------------------------------------------------------------------
      // ENCABEZADO DEL INSTRUMENTO (tabla del Anexo 2)
      // ------------------------------------------------------------------
      hijos.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                celdaEncabezado(
                  [
                    lineaEncabezado(
                      "[ Espacio para insertar el logo de la IPS que realiza el informe ]",
                      { size: 16, color: "78716C" },
                    ),
                  ],
                  22,
                ),
                celdaEncabezado(
                  [
                    lineaEncabezado(`NOMBRE DE LA IPS QUE REALIZA EL INFORME: ${b.ips.nombre}`, {
                      bold: true,
                    }),
                    lineaEncabezado(`Municipio: ${b.ips.municipio}`),
                    lineaEncabezado(`Nivel de complejidad: ${nivelComplejidad(b.ips.nivel)}`),
                    lineaEncabezado(
                      `Equipo que realiza el informe en la IPS: ${c.equipoIps || "Pendiente"}`,
                      {
                        color: c.equipoIps ? undefined : "92400E",
                        italics: !c.equipoIps,
                      },
                    ),
                  ],
                  78,
                  3,
                ),
              ],
            }),
            new TableRow({
              children: [
                celdaEncabezado(
                  [
                    lineaEncabezado(
                      "Reporte de situación de 24 horas, 72 horas, avance o cierre (elegir una de las 3 opciones):",
                      { size: 15, color: "57534E" },
                    ),
                    lineaEncabezado(tipoEncabezado, { bold: true }),
                  ],
                  25,
                ),
                celdaEncabezado(
                  [
                    lineaEncabezado("Situación en seguimiento:", { size: 15, color: "57534E" }),
                    lineaEncabezado(
                      `Brote de IAAS por ${b.microorganismo ?? "microorganismo en estudio"}`,
                      { bold: true },
                    ),
                  ],
                  31,
                ),
                celdaEncabezado(
                  [
                    lineaEncabezado("Fecha de generación de SITREP:", {
                      size: 15,
                      color: "57534E",
                    }),
                    lineaEncabezado(fechaDdMmAaaa(sitrep.fechaGenerado) || "Pendiente", {
                      bold: true,
                    }),
                  ],
                  22,
                ),
                celdaEncabezado(
                  [
                    lineaEncabezado("Hora de informe (hora militar):", {
                      size: 15,
                      color: "57534E",
                    }),
                    lineaEncabezado(c.horaInforme || "Pendiente", {
                      bold: true,
                      color: c.horaInforme ? undefined : "92400E",
                    }),
                  ],
                  22,
                ),
              ],
            }),
          ],
        }),
      );
      hijos.push(vacio());
    }
    escribirEncabezado();
    // ------------------------------------------------------------------
    // VERIFICAR ANTES DE EMITIR (resumen del expediente al corte)
    // Ubicación elegida: tras el encabezado del instrumento y ANTES del
    // apartado 1 — quien lee el reporte debe conocer el universo activo, las
    // exclusiones conservadas en el historial, los denominadores y los
    // pendientes ANTES de interpretar los resultados de la sección 2 (es una
    // verificación de condiciones de lectura; las firmas permanecen en el
    // apartado 6 del Anexo 2).
    // ------------------------------------------------------------------
    hijos.push(seccion(verificar.titulo));
    hijos.push(tablaDatos(verificar.filas));
    hijos.push(vacio());

    // ------------------------------------------------------------------
    // 1. Detalles de la situación
    // ------------------------------------------------------------------
    hijos.push(seccion("1. Detalles de la situación"));
    hijos.push(
      parrafo(
        `Elaborado por: ${c.elaboradoPor || "Pendiente"}`,
        c.elaboradoPor ? {} : { italics: true, color: "92400E" },
      ),
    );
    hijos.push(
      parrafo(
        `Teléfono de contacto: ${c.telefonoContacto || "Pendiente"}`,
        c.telefonoContacto ? {} : { italics: true, color: "92400E" },
      ),
    );
    hijos.push(
      parrafo(
        `Correo electrónico: ${c.correoContacto || "Pendiente"}`,
        c.correoContacto ? {} : { italics: true, color: "92400E" },
      ),
    );

    // ------------------------------------------------------------------
    // 2. Situación
    // ------------------------------------------------------------------
    hijos.push(seccion("2. Situación"));

    function escribirAntecedentes() {
      // --- A. Antecedentes ---
      hijos.push(subseccion("A. Antecedentes:"));

      hijos.push(termino("Identificación del brote."));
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
        hijos.push(
          parrafo(
            `${partesIdentificacion.join(" y ")}. Estado actual de la investigación: ${labelEstadoBrote(b.estado)}.`,
          ),
        );
      if (c.identificacionBrote) hijos.push(parrafo(c.identificacionBrote));
      if (partesIdentificacion.length === 0 && !c.identificacionBrote) {
        hijos.push(
          pendienteDoc("describir cómo y en qué fechas se identificó y reportó el brote."),
        );
      }

      hijos.push(termino("Características del microorganismo."));
      const microPartes: string[] = [];
      if (b.microorganismo)
        microPartes.push(
          `Microorganismo: ${b.microorganismo}${b.tipoMicroorganismo ? ` (${b.tipoMicroorganismo.toLowerCase()})` : ""}.`,
        );
      if (b.perfilResistencia) microPartes.push(`Perfil de resistencia: ${b.perfilResistencia}.`);
      if (microPartes.length > 0) hijos.push(parrafo(microPartes.join(" ")));
      if (c.caracteristicasMicroorganismo) hijos.push(parrafo(c.caracteristicasMicroorganismo));
      else
        hijos.push(
          pendienteDoc(
            "describir fuente, reservorio, vías de transmisión, período de incubación, tasa de mortalidad y revisión bibliográfica de brotes previos notificados (máximo 10 líneas).",
          ),
        );

      hijos.push(termino("Esta sospecha de brote se configura como tal debido a:"));
      const criterio = textoCriterioConfiguracion(b.criterioConfirmacion);
      if (criterio.seleccionado) hijos.push(parrafo(criterio.seleccionado));
      else
        hijos.push(
          pendienteDoc(
            "seleccionar la situación que configura la sospecha (1. aumento inusitado de pacientes infectados, 2. microorganismo nuevo en la IPS o 3. perfil de resistencia bacteriana nuevo).",
          ),
        );

      hijos.push(termino("Endemia del microorganismo en la IPS."));
      if (b.criterioConfirmacion === "1") {
        if (pngEndemia) {
          hijos.push(
            imagenCentrada(pngEndemia, ANCHO_IMG, ALTO_IMG, "Endemia del microorganismo en la IPS"),
          );
          hijos.push(
            parrafo(
              "Gráfica de barras con el número de infecciones por el microorganismo en el servicio donde se presenta el brote, construida con los casos del expediente por fecha de inicio de síntomas. Adjuntar el canal endémico histórico de la IPS cuando esté disponible.",
              { italics: true, size: 17, color: "57534E" },
            ),
          );
        } else {
          hijos.push(
            pendienteDoc(
              "casos sin fecha de inicio de síntomas: no es posible construir la gráfica de endemia.",
            ),
          );
        }
      } else if (b.criterioConfirmacion === "2" || b.criterioConfirmacion === "3") {
        hijos.push(
          parrafo(
            "No es necesaria la gráfica de endemia: el brote se configuró por " +
              (b.criterioConfirmacion === "2"
                ? "la aparición de un microorganismo nuevo en la IPS"
                : "la aparición de un perfil de resistencia bacteriana nuevo en la IPS") +
              " (ítems 2 o 3).",
            { italics: true, size: 18 },
          ),
        );
      } else {
        hijos.push(
          pendienteDoc(
            "seleccionar el criterio de configuración del brote para determinar si aplica la gráfica de endemia.",
          ),
        );
      }
    }
    escribirAntecedentes();
    function escribirSituacion() {
      // --- B. Situación/información actual ---
      hijos.push(subseccion("B. Situación/información actual:"));

      hijos.push(termino("Curva epidémica."));
      if (pngCurva) {
        hijos.push(imagenCentrada(pngCurva, ANCHO_IMG, ALTO_IMG, "Curva epidémica del brote"));
        hijos.push(
          parrafo(
            "Curva epidémica por fecha de inicio de síntomas: casos infectados en color rojo y casos colonizados en color azul (Anexo 2).",
            { italics: true, size: 17, color: "57534E" },
          ),
        );
        if (notaCurva) hijos.push(parrafo(notaCurva, { italics: true, size: 17, color: "57534E" }));
      } else if (b.casos.length > 0) {
        // Hay casos pero ninguno graficable: se informa por qué no hay curva.
        hijos.push(
          parrafo(
            notaCurva ??
              "Casos graficados: 0 — no es posible construir la curva epidémica con los casos del corte.",
            { italics: true, size: 17, color: "57534E" },
          ),
        );
      } else {
        hijos.push(
          pendienteDoc(
            "el brote no tiene casos vinculados en el corte del reporte: no es posible construir la curva epidémica.",
          ),
        );
      }

      hijos.push(termino("Georreferenciación."));
      if (servicios.length > 0) {
        hijos.push(
          parrafo(
            `Distribución de los casos en los servicios del brote: ${servicios.map((s) => `${s.servicio}: ${s.total} (${s.infectados} infectados, ${s.colonizados} colonizados)`).join("; ")}.`,
          ),
        );
      }
      if (c.georreferenciacion) hijos.push(parrafo(c.georreferenciacion));
      else
        hijos.push(
          pendienteDoc(
            "incluir el mapa o la descripción de la ubicación de los casos en el servicio.",
          ),
        );

      hijos.push(
        termino(
          "Descripción sociodemográfica sexo y edad de los casos, clínica; diagnóstico de ingreso al servicio y epidemiológica de los casos, factores de riesgo en común.",
        ),
      );
      hijos.push(parrafo(descripcionSociodemograficaAuto(b.casos)));
      if (c.complementoSociodemografico) hijos.push(parrafo(c.complementoSociodemografico));

      hijos.push(termino("Definición de caso del brote."));
      if (b.definicionCaso?.trim()) hijos.push(parrafo(b.definicionCaso));
      else
        hijos.push(
          pendienteDoc(
            "estandarizar los criterios clínicos, epidemiológicos y microbiológicos (tiempo, persona y lugar) que definen un caso del brote.",
          ),
        );

      hijos.push(termino("Hipótesis de brote."));
      if (b.hipotesis?.trim()) hijos.push(parrafo(b.hipotesis));
      else
        hijos.push(
          pendienteDoc("formular la conjetura de la probable causa de contagio de los casos."),
        );
      if (b.hipotesisEstado)
        hijos.push(
          parrafo(`Estado de la hipótesis: ${b.hipotesisEstado.toLowerCase()}.`, {
            italics: true,
            size: 18,
          }),
        );
      if (b.trazabilidades.length > 0) {
        hijos.push(
          parrafo(
            `De acuerdo con la hipótesis de posible contaminación de medicamentos o insumos, se diligenció la matriz de trazabilidad de medicamentos (Anexo 3) con ${b.trazabilidades.length} ${b.trazabilidades.length === 1 ? "registro" : "registros"}.`,
            { italics: true, size: 18 },
          ),
        );
      }
    }
    escribirSituacion();

    hijos.push(
      termino(
        "Expuestos, casos infectados, casos colonizados, muertes asociadas, muertes atribuidas.",
      ),
    );
    hijos.push(tablaDatos(datos.totales));

    function escribirIndicadores() {
      hijos.push(
        termino(
          "Tasa de ataque (número de casos infectados dentro del brote / número total de expuestos durante los días del brote) × 100.",
        ),
      );
      if (ind.tasaAtaque !== null) {
        hijos.push(
          parrafo(
            `Tasa de ataque global: (${ind.infectados}/${b.numeroExpuestos}) × 100 = ${ind.tasaAtaque.toFixed(1)} %.`,
          ),
        );
        if (servicios.length > 1) {
          hijos.push(
            parrafo(
              "Casos por servicio (el brote afecta más de un servicio; calcular la tasa de ataque por servicio cuando se disponga del número de expuestos por servicio):",
              { size: 18 },
            ),
          );
          hijos.push(
            new Table({
              width: { size: 100, type: WidthType.PERCENTAGE },
              rows: [
                tablaEncabezado(
                  ["Servicio", "Infectados", "Colonizados", "Total"],
                  [46, 18, 18, 18],
                ),
                ...servicios.map((s) =>
                  tablaFila([
                    s.servicio,
                    String(s.infectados),
                    String(s.colonizados),
                    String(s.total),
                  ]),
                ),
              ],
            }),
          );
        }
      } else {
        hijos.push(
          pendienteDoc(
            "número de expuestos sin registrar: no es posible calcular la tasa de ataque.",
          ),
        );
      }

      hijos.push(
        termino(
          "Tasa de mortalidad (número de muertes asociadas dentro del brote / número total de casos expuestos) × 100.",
        ),
      );
      if (ind.mortalidad !== null)
        hijos.push(
          parrafo(
            `(${ind.muertesAsociadas}/${b.numeroExpuestos}) × 100 = ${ind.mortalidad.toFixed(1)} %.`,
          ),
        );
      else
        hijos.push(
          pendienteDoc(
            "número de expuestos sin registrar: no es posible calcular la tasa de mortalidad.",
          ),
        );

      hijos.push(
        termino(
          "Tasa de letalidad (número de muertes atribuibles dentro del brote / número total de casos infectados del brote) × 100.",
        ),
      );
      if (ind.letalidadAtribuible !== null)
        hijos.push(
          parrafo(
            `(${ind.muertesAtribuibles}/${ind.infectados}) × 100 = ${ind.letalidadAtribuible.toFixed(1)} %.`,
          ),
        );
      else
        hijos.push(
          pendienteDoc("sin infectados registrados: no es posible calcular la tasa de letalidad."),
        );

      hijos.push(termino("Refinamiento y evaluación de la hipótesis."));
      if (c.refinamientoHipotesis) hijos.push(parrafo(c.refinamientoHipotesis));
      else
        hijos.push(
          pendienteDoc(
            "evaluar si la hipótesis planteada inicialmente corresponde con la que cierra el brote, si existe una nueva posible fuente asociada y si se procesan muestras ambientales o de medicamentos o insumos.",
          ),
        );

      hijos.push(termino("Comparar con resultados de laboratorio. Análisis de clonalidad."));
      const enviadasLnr = b.udas.filter((u) => u.envioAislamientoIns).length;
      if (enviadasLnr > 0) {
        hijos.push(
          parrafo(
            `Aislamientos del microorganismo remitidos al laboratorio de referencia (LNR-INS) según las unidades de análisis del expediente: ${enviadasLnr} ${enviadasLnr === 1 ? "envío" : "envíos"} registrado${enviadasLnr === 1 ? "" : "s"}.`,
            { size: 18 },
          ),
        );
      }
      if (c.resultadosLaboratorio) hijos.push(parrafo(c.resultadosLaboratorio));
      else
        hijos.push(
          pendienteDoc(
            "reportar si los aislamientos remitidos al laboratorio departamental/distrital fueron clonales y si se trata del mismo microorganismo confirmado en género y especie.",
          ),
        );

      hijos.push(termino("Mantenimiento de la vigilancia y comunicación de los hallazgos."));
      if (c.mantenimientoVigilancia) hijos.push(parrafo(c.mantenimientoVigilancia));
      else
        hijos.push(
          pendienteDoc(
            "describir la vigilancia activa posterior a las medidas (¿las medidas de control detuvieron el brote? ¿Fueron suficientes, se implementaron adecuadamente, hay más de una fuente de contagio?).",
          ),
        );

      hijos.push(termino("Socializar a las partes involucradas."));
      if (c.socializacion) hijos.push(parrafo(c.socializacion));
      else
        hijos.push(
          pendienteDoc(
            "describir la socialización al personal de la situación que se presenta y qué se está haciendo para controlarla.",
          ),
        );
    }
    escribirIndicadores();
    function escribirActividades() {
      // --- C. Actividades realizadas ---
      hijos.push(
        subseccion(
          "C. Actividades realizadas en control de situación y recomendaciones generadas (Establezca fecha y hora de corte):",
        ),
      );
      hijos.push(
        parrafo(
          `Fecha y hora de corte: ${fechaDdMmAaaa(sitrep.fechaGenerado)}${c.horaInforme ? ` — hora ${c.horaInforme} (hora militar)` : ""}.`,
          { bold: true, size: 18 },
        ),
      );
      hijos.push(termino("Implementación de medidas de prevención y control"));
      if (b.medidas.length === 0) {
        hijos.push(
          pendienteDoc(
            "no hay medidas de prevención y control registradas en el expediente del brote.",
          ),
        );
      } else {
        hijos.push(
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: [
              tablaEncabezado(
                [
                  "Medida de Prevención y Control",
                  "Responsable de ejecución",
                  "Fecha de ejecución",
                  "Método de verificación de cumplimiento",
                  "Cumplido SI/NO",
                ],
                [34, 16, 13, 24, 13],
              ),
              ...b.medidas.map((m) =>
                tablaFila([
                  m.descripcion,
                  m.responsable ?? "—",
                  fmtFechaCorta(m.fechaInicio),
                  m.metodoVerificacion ?? "Pendiente",
                  m.cumplido === null || m.cumplido === undefined ? "—" : m.cumplido ? "SÍ" : "NO",
                ]),
              ),
            ],
          }),
        );
      }
    }
    escribirActividades();
    function escribirCierre() {
      // --- D. Pendientes ---
      hijos.push(subseccion("D. Pendientes:"));
      hijos.push(
        parrafo(
          "(Gestión pendiente de investigación de campo, laboratorio y muestras, entre otras, que se encuentre realizando el equipo en terreno.)",
          { italics: true, size: 16, color: "57534E" },
        ),
      );
      if (c.pendientes) hijos.push(parrafo(c.pendientes));
      if (pendientesDatos.length > 0) {
        hijos.push(
          parrafo("Pendientes detectados en los datos del expediente:", { bold: true, size: 18 }),
        );
        for (const p of pendientesDatos) hijos.push(vineta(p));
      }
      if (!c.pendientes && pendientesDatos.length === 0) {
        hijos.push(
          pendienteDoc(
            "describir la gestión pendiente de investigación de campo, laboratorio y muestras.",
          ),
        );
      }

      // --- E. Necesidades ---
      hijos.push(subseccion("E. Necesidades (recursos humanos y físicos):"));
      if (c.necesidades) hijos.push(parrafo(c.necesidades));
      else hijos.push(pendienteDoc("describir las necesidades de recursos humanos y físicos."));

      // ------------------------------------------------------------------
      // 4. Otras actividades
      // ------------------------------------------------------------------
      hijos.push(
        seccion(
          "4. Otras actividades (incluya actividades como reuniones, mesas de trabajo, unidades de análisis, etc.)",
        ),
      );
      if (b.udas.length > 0) {
        hijos.push(
          parrafo(
            `Unidades de análisis de muertes (Anexo 4) diligenciadas en el expediente: ${b.udas.length} (${b.udas.filter((u) => u.clasificacion === "ATRIBUIBLE").length} muertes atribuidas, ${b.udas.filter((u) => u.clasificacion === "NO_ATRIBUIBLE").length} no atribuidas, ${b.udas.filter((u) => u.clasificacion === "NO_ASOCIADA").length} no asociadas).`,
            { size: 18 },
          ),
        );
      }
      if (c.otrasActividades) hijos.push(parrafo(c.otrasActividades));
      else
        hijos.push(
          pendienteDoc(
            "incluir las actividades de gestión puntuales (reuniones con equipos de trabajo interdisciplinar, tomadores de decisión de la IPS, mesas de trabajo, unidades de análisis).",
          ),
        );

      // ------------------------------------------------------------------
      // 5. Conclusiones — cápsula de brote
      // ------------------------------------------------------------------
      hijos.push(seccion("5. Conclusiones"));
      hijos.push(
        parrafo(
          "Para efectos de los informes de brotes de IAAS, las conclusiones se establecen en la cápsula de brote, que resume las variables de importancia de la situación.",
          { italics: true, size: 18 },
        ),
      );
      hijos.push(subseccion("Cápsula de brote"));
      hijos.push(tablaDatos(filasCapsula(b, ind, fmtDate)));
      hijos.push(termino("Medidas de control:"));
      if (b.medidas.length === 0) {
        hijos.push(parrafo("Medidas en instalación.", { italics: true }));
      } else {
        for (const m of b.medidas)
          hijos.push(vineta(`${m.descripcion}${m.responsable ? ` (${m.responsable})` : ""}`));
      }

      // ------------------------------------------------------------------
      // 6. Revisión y aprobación
      // ------------------------------------------------------------------
      hijos.push(seccion("6. Revisión y aprobación"));
      hijos.push(parrafo(`Revisado por: ${c.revisadoPor || "________________________________"}`));
      hijos.push(
        parrafo(`Fecha y hora: ${c.revisadoFechaHora || "________________________________"}`),
      );
      hijos.push(parrafo(`Cargo: ${c.revisadoCargo || "________________________________"}`));
      hijos.push(vacio());
      hijos.push(parrafo(`Aprobado por: ${c.aprobadoPor || "________________________________"}`));
      hijos.push(
        parrafo(`Fecha y hora: ${c.aprobadoFechaHora || "________________________________"}`),
      );
      hijos.push(parrafo(`Cargo: ${c.aprobadoCargo || "________________________________"}`));

      // Etiqueta de salida operativa/preliminar (cierre MVP)
      hijos.push(
        notaOperativa(
          "Salida operativa/preliminar — MVP de demostración con datos sintéticos. La correspondencia oficial completa de este formato no está comprobada.",
        ),
      );
      hijos.push(notaOperativa(`Corte de datos: ${corteEmision} · Versión ${version}`));
      hijos.push(pieDoc());
    }
    escribirCierre();

    const doc = new Document({
      sections: [
        {
          properties: {},
          children: hijos,
        },
      ],
    });

    const buffer = await Packer.toBuffer(doc);
    const nombre = `sitrep_${sitrep.tipo}_${b.codigo}_${corte}_v${version}.docx`;
    const advertencias: string[] = [];
    if (b.numeroExpuestos === null || b.numeroExpuestos === 0)
      advertencias.push("Población expuesta sin dato: indicadores con denominador incompleto.");
    if (!sitrep.enviado) advertencias.push("SITREP pendiente de envío al destinatario oficial.");
    if (pendCampos.length > 0)
      advertencias.push(
        `Instrumento del Anexo 2 con ${pendCampos.length} apartado(s) manual(es) pendiente(s) (marcados como PENDIENTE en el documento).`,
      );
    if (ind.notasProvisional.length > 0) advertencias.push(...ind.notasProvisional);
    return {
      tipo: "SITREP" as const,
      referenciaId: sitrepId,
      referenciaTipo: "Sitrep" as const,
      referenciaEtiqueta: `${tipoEncabezado} · ${b.codigo}`,
      broteCodigo: b.codigo,
      titulo: `${tipoEncabezado} del brote ${b.codigo}`,
      nombreArchivo: nombre,
      mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      buffer,
      version,
      instantanea: {
        universo: {
          broteId: b.id,
          codigo: b.codigo,
          ips: b.ips.nombre,
          estado: b.estado,
          tipoSitrep: sitrep.tipo,
        },
        corte: sitrep.fechaGenerado.toISOString(),
        formato: "Anexo 2 — Estructura Formatos de Reporte de Situación (SITREP)",
        clasificacionesUtilizadas: {
          casosDelBrote: b.casos.length,
          infectados: ind.infectados,
          colonizados: ind.colonizados,
          sinClasificar: ind.sinClasificar,
          fallecidos: ind.fallecidos,
          fallecidosPendientes: ind.fallecidosPendientesClasificacion,
          muertesAsociadas: ind.muertesAsociadas,
          muertesAtribuibles: ind.muertesAtribuibles,
          numeroExpuestos: b.numeroExpuestos,
          excluidosAnulados: casosAnulados,
        },
        indicadores: {
          tasaAtaque: ind.tasaAtaque,
          mortalidad: ind.mortalidad,
          letalidadAtribuible: ind.letalidadAtribuible,
        },
        instrumentoAnexo2: {
          camposDiligenciados: (Object.keys(c) as (keyof SitrepContenido)[]).filter(
            (k) => (c[k] ?? "").trim() !== "",
          ),
          apartadosPendientes: pendCampos.map((p) => p.etiqueta),
          pendientesDetectadosExpediente: pendientesDatos,
          horaInforme: c.horaInforme || null,
        },
        verificarAntesDeEmitir: { filas: verificar.filas },
        graficas: {
          curvaEpidemica: pngCurva !== null,
          endemia: pngEndemia !== null,
          detalleCurva: {
            graficados: curvaDetalle.graficados,
            excluidosSinFecha: curvaDetalle.excluidosSinFecha,
            excluidosClasificacion: curvaDetalle.excluidosClasificacion,
          },
        },
        sitrep: {
          tipo: sitrep.tipo,
          fechaGenerado: sitrep.fechaGenerado.toISOString(),
          destinatario: sitrep.destinatario,
          enviado: sitrep.enviado,
          notas: sitrep.notas,
        },
        advertencias,
        huellaConjunto: huella,
      },
    };
  } catch (e) {
    return { error: serverError(e) };
  }
}
