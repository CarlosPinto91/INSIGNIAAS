import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { notFound, serverError } from "@/lib/iaas/api-helpers";
import { calcularIndicadoresBrote, esNotificacionOportuna } from "@/lib/iaas/indicadores";
import {
  labelEstadoBrote,
  labelDiagnosticoIaas,
  labelGrupoPoblacional,
  labelTipoBrote,
} from "@/lib/iaas/constants";
import { decodificarCabecera } from "@/lib/iaas/auditoria";
import {
  archivarEmision,
  calcularHuellaBrote,
  huellaCoincide,
  huellaDeEmision,
  obtenerEmisionActiva,
  respuestaEmision,
  siguienteVersionEmision,
  type HuellaConjunto,
} from "@/lib/iaas/emisiones";
import {
  parsearJsonObjeto as safeParseObj,
  etiquetaEstadoEvaluacion,
  resumenEstadosAislamientos,
} from "@/lib/iaas/remision-ins";

import ExcelJS from "exceljs";

function fmtDate(d?: Date | string | null): string {
  if (!d) return "";
  // Las fechas de calendario se guardan a medianoche UTC: se formatean en
  // UTC para que el día no se desplace según la zona del servidor.
  return new Date(d).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  });
}

function safeParseArr(s?: string | null): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [s];
  } catch {
    return [s];
  }
}

/** Parseo seguro de un JSON arreglo de objetos (p. ej. reglas activadas). */
function safeParseObjArr(s?: string | null): Record<string, unknown>[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    if (!Array.isArray(v)) return [];
    return v.filter(
      (x): x is Record<string, unknown> => !!x && typeof x === "object" && !Array.isArray(x),
    );
  } catch {
    return [];
  }
}

interface AislamientoMatriz {
  estadoEvaluacion: string;
  reglasActivadas: string | null;
  remisionPorBrote: string | null;
}

/** Etiqueta remisión INS del caso: resumen del peor estado de sus aislamientos. */
function etiquetaRemisionIns(aislamientos: AislamientoMatriz[]): string {
  const peor = resumenEstadosAislamientos(aislamientos.map((a) => a.estadoEvaluacion));
  return peor ? etiquetaEstadoEvaluacion(peor) : "";
}

/** Detalle remisión INS del caso: remisión por brote + reglas activadas (máx. 2). */
function detalleRemisionIns(aislamientos: AislamientoMatriz[]): string {
  const partes: string[] = [];
  const agregarMotivo = (a: (typeof aislamientos)[number]) => {
    const rb = safeParseObj(a.remisionPorBrote);
    if (
      rb &&
      typeof rb.motivo === "string" &&
      rb.motivo.trim() !== "" &&
      !partes.some((p) => p.startsWith("Remisión por investigación de brote"))
    ) {
      const fuente = typeof rb.fuente === "string" && rb.fuente.trim() !== "" ? rb.fuente : "";
      partes.push(
        `Remisión por investigación de brote: ${rb.motivo}${fuente ? ` (fuente: ${fuente})` : ""}`,
      );
    }
  };

  for (const a of aislamientos) {
    if (partes.length >= 3) break; // 1 remisión por brote + 2 flujogramas
    agregarMotivo(a);
    const reglas = safeParseObjArr(a.reglasActivadas);
    for (const r of reglas) {
      if (partes.filter((p) => p.startsWith("Flujograma")).length >= 2) break;
      const descripcion = typeof r.descripcion === "string" ? r.descripcion : "";
      if (!descripcion) continue;
      const flujograma = typeof r.flujograma === "string" ? r.flujograma : "";
      const evidencia = typeof r.evidencia === "string" ? r.evidencia : "";
      partes.push(
        `Flujograma ${flujograma}: ${descripcion}${evidencia ? ` — evidencia: ${evidencia}` : ""}`,
      );
    }
  }
  return partes.join(" | ");
}

// GET /api/export/matriz/[broteId] (broteId=all → global)
// La matriz POR BROTE es una EMISIÓN archivada con instantánea; la global
// (todos los casos) es una exportación de trabajo y NO se archiva.
//
// CIERRE MVP — descarga operativa vs histórica: los documentos NUEVOS se
// generan sobre el UNIVERSO ACTIVO (casos con anulado=false; los anulados
// salen de los resultados actuales pero NO del historial: las emisiones
// anteriores los conservan). La emisión activa se sirve solo si su huella
// coincide con el expediente actual; si no, se regenera y se archiva como
// NUEVA VERSIÓN (la anterior queda RECTIFICADO y conservada).
export async function GET(req: NextRequest, { params }: { params: Promise<{ broteId: string }> }) {
  try {
    const { broteId } = await params;
    const esGlobal = broteId === "all";

    let huella: HuellaConjunto | null = null;
    let motivoRegeneracion: string | null = null;
    if (!esGlobal) {
      huella = await calcularHuellaBrote(broteId);
      const activa = await obtenerEmisionActiva("MATRIZ", broteId);
      if (activa) {
        const huellaActiva = huellaDeEmision(activa);
        if (huellaActiva && huellaCoincide(huellaActiva, huella)) {
          // Huella vigente: se sirven los bytes conservados.
          return respuestaEmision(activa);
        }
        motivoRegeneracion = huellaActiva
          ? "Regeneración operativa: el expediente cambió desde la emisión anterior"
          : "Regeneración operativa: la emisión anterior no registraba huella del expediente";
      }
    }

    // Corte y versión se calculan ANTES de archivar (params.version) para que
    // el nombre del archivo coincida con la versión registrada.
    const corte = new Date().toISOString().slice(0, 10);
    const version = esGlobal ? null : await siguienteVersionEmision("MATRIZ", broteId);

    const consultarDatosMatriz = async () => {
      const brote = esGlobal
        ? null
        : await db.brote.findUnique({
            where: { id: broteId },
            include: {
              ips: true,
              casos: {
                // Universo activo: los casos anulados no salen en los documentos nuevos
                where: { anulado: false },
                include: {
                  uda: true,
                  brote: { select: { codigo: true } },
                  aislamientos: {
                    select: {
                      estadoEvaluacion: true,
                      reglasActivadas: true,
                      remisionPorBrote: true,
                    },
                  },
                },
              },
              udas: true,
              sitreps: true,
            },
          });
      if (!esGlobal && !brote) return notFound("Brote no encontrado");

      const casos = esGlobal
        ? await db.caso.findMany({
            where: { anulado: false },
            include: {
              ips: true,
              brote: true,
              uda: true,
              aislamientos: {
                select: { estadoEvaluacion: true, reglasActivadas: true, remisionPorBrote: true },
              },
            },
            orderBy: { createdAt: "desc" },
          })
        : brote!.casos;
      return { brote, casos };
    };

    const datos = await consultarDatosMatriz();
    if (datos instanceof Response) return datos;
    const { brote, casos } = datos;

    const wb = new ExcelJS.Workbook();
    wb.creator = "Sistema de Gestión de Brotes IAAS";
    wb.created = new Date();

    const escribirMatriz = () => {
      // ---------- Hoja 1: Matriz de caracterización ----------
      const ws = wb.addWorksheet("Matriz de caracterización", {
        views: [{ state: "frozen", ySplit: 3 }],
      });

      const titulo = esGlobal
        ? "MATRIZ DE CARACTERIZACIÓN DE CASOS IAAS - TODOS LOS CASOS"
        : `MATRIZ DE CARACTERIZACIÓN DE Brote ${brote!.codigo} - ${brote!.ips.nombre}`;
      ws.mergeCells("A1:V1");
      const celdaTitulo = ws.getCell("A1");
      celdaTitulo.value = titulo;
      celdaTitulo.font = { bold: true, size: 13, color: { argb: "FF0F766E" } };
      celdaTitulo.alignment = { horizontal: "center", vertical: "middle" };
      ws.getRow(1).height = 28;

      // Fila 2: identificación como salida operativa/preliminar (cierre MVP)
      ws.mergeCells("A2:V2");
      const celdaNota = ws.getCell("A2");
      celdaNota.value = esGlobal
        ? `Salida operativa/preliminar — MVP de demostración con datos sintéticos. Corte: ${corte}`
        : `Salida operativa/preliminar — MVP de demostración con datos sintéticos. Corte: ${corte} · Versión ${version}`;
      celdaNota.font = { italic: true, size: 9, color: { argb: "FF57534E" } };
      celdaNota.alignment = { horizontal: "center", vertical: "middle" };
      ws.getRow(2).height = 14;

      const columnas = [
        { header: "N°", key: "n", width: 5 },
        { header: "Código brote", key: "brote", width: 14 },
        { header: "Fuente", key: "fuente", width: 11 },
        { header: "ID del sistema de vigilancia", key: "sivigilaId", width: 13 },
        { header: "Semana epi.", key: "semana", width: 10 },
        { header: "Nombres", key: "nombres", width: 18 },
        { header: "Apellidos", key: "apellidos", width: 20 },
        { header: "Tipo doc.", key: "tipoDoc", width: 9 },
        { header: "N° documento", key: "documento", width: 15 },
        { header: "Edad", key: "edad", width: 7 },
        { header: "Unidad edad", key: "unidadEdad", width: 10 },
        { header: "Sexo", key: "sexo", width: 6 },
        { header: "Grupo poblacional", key: "grupo", width: 15 },
        { header: "Municipio residencia", key: "municipio", width: 18 },
        { header: "Fecha ingreso IPS", key: "fechaIngresoIps", width: 14 },
        { header: "Servicio al diagnóstico", key: "servicioDx", width: 20 },
        { header: "Servicio 48 h previas", key: "servicio48h", width: 20 },
        { header: "Fecha ingreso servicio", key: "fechaIngresoServ", width: 14 },
        { header: "Diagnóstico base", key: "dxCli", width: 28 },
        { header: "Comorbilidades", key: "comorbilidades", width: 28 },
        { header: "Fecha inicio síntomas", key: "fechaInicio", width: 14 },
        { header: "Fecha toma muestra", key: "fechaMuestra", width: 14 },
        { header: "Tipo de muestra", key: "tipoMuestra", width: 24 },
        { header: "Microorganismo", key: "micro", width: 24 },
        { header: "Perfil de resistencia", key: "resistencia", width: 28 },
        { header: "Diagnóstico IAAS", key: "dxIaas", width: 26 },
        { header: "Clasificación (Infección/Colonización)", key: "clasificacion", width: 16 },
        { header: "IAAS primaria / reincidente", key: "iaasTipo", width: 16 },
        { header: "Caso índice", key: "casoIndice", width: 10 },
        { header: "Caso primario", key: "casoPrimario", width: 10 },
        { header: "Dispositivos / procedimientos invasivos", key: "dispositivos", width: 30 },
        { header: "Medicamentos en común", key: "medicamentos", width: 24 },
        { header: "Antibióticos", key: "antibioticos", width: 26 },
        { header: "Estado del paciente", key: "estadoPaciente", width: 14 },
        { header: "Fecha defunción", key: "fechaDefuncion", width: 14 },
        { header: "Clasificación muerte (UDA)", key: "uda", width: 20 },
        { header: "Observaciones", key: "notas", width: 30 },
        { header: "Etiqueta remisión INS", key: "etiquetaIns", width: 30 },
        { header: "Detalle remisión INS", key: "detalleIns", width: 46 },
      ];

      ws.columns = columnas.map((c) => ({ key: c.key, width: c.width }));
      const headerRow = ws.getRow(3);
      columnas.forEach((c) => {
        const cell = headerRow.getCell(c.key);
        cell.value = c.header;
        cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
        cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
        cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true };
        cell.border = {
          top: { style: "thin" },
          bottom: { style: "thin" },
          left: { style: "thin" },
          right: { style: "thin" },
        };
      });
      headerRow.height = 32;

      const broteFijo = esGlobal ? null : brote!.codigo;
      const identificacionFila = (c: (typeof casos)[number], i: number) => ({
        n: i + 1,
        brote: esGlobal ? (c.brote?.codigo ?? "Caso individual") : broteFijo,
        fuente: c.fuente === "SIVIGILA" ? "Sistema de vigilancia" : c.fuente,
        sivigilaId: c.sivigilaId ?? "",
        semana: c.semanaEpidemiologica ?? "",
        nombres: c.nombres,
        apellidos: c.apellidos ?? "",
        tipoDoc: c.tipoDocumento ?? "",
        documento: c.numeroDocumento ?? "",
        edad: c.edad ?? "",
        unidadEdad: c.unidadEdad ?? "",
        sexo: c.sexo ?? "",
        grupo: labelGrupoPoblacional(c.grupoPoblacional),
        municipio: c.municipioResidencia ?? "",
      });
      const datosIngresoFila = (c: (typeof casos)[number]) => ({
        fechaIngresoIps: fmtDate(c.fechaIngresoIps),
        servicioDx: c.servicioDiagnostico ?? "",
        servicio48h: c.servicio48h ?? "",
        fechaIngresoServ: fmtDate(c.fechaIngresoServicio),
        dxCli: c.diagnosticoBase ?? "",
        comorbilidades: c.comorbilidades ?? "",
        fechaInicio: fmtDate(c.fechaInicioSintomas),
        fechaMuestra: fmtDate(c.fechaTomaMuestra),
        tipoMuestra: c.tipoMuestra ?? "",
        micro: c.microorganismo ?? "",
        resistencia: c.perfilResistencia ?? "",
        dxIaas: labelDiagnosticoIaas(c.diagnosticoIaas),
      });
      const seguimientoFila = (c: (typeof casos)[number]) => ({
        // Clasificación honesta: PENDIENTE/desconocida NO se muestra como
        // colonización (coherente con sinClasificar de la instantánea).
        clasificacion:
          c.tipoClasificacion === "INFECCION"
            ? "Infección"
            : c.tipoClasificacion === "COLONIZACION"
              ? "Colonización"
              : "Pendiente",
        iaasTipo:
          c.clasificacionIaas === "REINCIDENTE"
            ? "Reincidente"
            : c.clasificacionIaas === "PRIMARIA"
              ? "Primaria"
              : "",
        casoIndice: c.esCasoIndice ? "Sí" : "",
        casoPrimario: c.esCasoPrimario ? "Sí" : "",
        dispositivos: safeParseArr(c.dispositivos).join(", "),
        medicamentos: c.medicamentosComunes ?? "",
        antibioticos: c.antibioticos ?? "",
        estadoPaciente: c.estadoPaciente,
        fechaDefuncion: fmtDate(c.fechaDefuncion),
        uda: c.uda ? c.uda.clasificacion : "",
        notas: c.notas ?? "",
        etiquetaIns: etiquetaRemisionIns(c.aislamientos ?? []),
        detalleIns: detalleRemisionIns(c.aislamientos ?? []),
      });
      casos.forEach((c, i) => {
        const row = ws.addRow({
          ...identificacionFila(c, i),
          ...datosIngresoFila(c),
          ...seguimientoFila(c),
        });
        row.font = { size: 9 };
        if (i % 2 === 1) {
          row.eachCell((cell) => {
            cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF0FDFA" } };
          });
        }
        if (c.estadoPaciente === "FALLECIDO") {
          row.getCell("estadoPaciente").font = { size: 9, bold: true, color: { argb: "FF9F1239" } };
        }
      });
      ws.autoFilter = { from: { row: 3, column: 1 }, to: { row: 3, column: columnas.length } };
    };

    escribirMatriz();

    const escribirResumenBrote = () => {
      // ---------- Hoja 2: Resumen del brote (cápsula de información) ----------
      if (!esGlobal && brote) {
        const ws2 = wb.addWorksheet("Resumen del brote");
        const ind = calcularIndicadoresBrote(brote.casos, brote.numeroExpuestos, brote.udas);
        const oportuna = esNotificacionOportuna(brote.fechaIdentificacion, brote.fechaNotificacion);

        const datosDelBrote = (): [string, string][] => [
          ["CÁPSULA DE INFORMACIÓN - Brote de IAAS", ""],
          ["", ""],
          ["Código del brote", brote.codigo],
          ["UPGD / IPS", brote.ips.nombre],
          ["Municipio", `${brote.ips.municipio} (${brote.ips.departamento})`],
          ["Estado", labelEstadoBrote(brote.estado)],
          ["Fecha de inicio del brote (caso índice)", fmtDate(brote.fechaInicio)],
          ["Fecha de identificación del brote", fmtDate(brote.fechaIdentificacion)],
          ["Fecha de notificación", fmtDate(brote.fechaNotificacion)],
          [
            "Notificación oportuna (≤24 h)",
            oportuna === null ? "Sin dato" : oportuna ? "Sí" : "No",
          ],
          ["Microorganismo", brote.microorganismo ?? ""],
          ["Tipo de microorganismo", brote.tipoMicroorganismo ?? ""],
          ["Perfil de resistencia", brote.perfilResistencia ?? ""],
          ["Tipo de muestra", brote.tipoMuestra ?? ""],
          ["Servicio involucrado", brote.servicioPrincipal ?? ""],
          ["Tipo de brote", labelTipoBrote(brote.tipoBrote)],
          ["Fecha del último caso", fmtDate(brote.fechaUltimoCaso)],
          ["Grupo poblacional afectado", labelGrupoPoblacional(brote.grupoPoblacional)],
        ];
        const indicadoresDelBrote = (): [string, string][] => [
          ["", ""],
          ["INDICADORES", ""],
          ["Número de afectados (infectados)", String(ind.infectados)],
          ["Número de colonizados", String(ind.colonizados)],
          [
            "Número de expuestos",
            brote.numeroExpuestos !== null ? String(brote.numeroExpuestos) : "Sin dato",
          ],
          ["Muertes totales", String(ind.fallecidos)],
          ["Muertes asociadas", String(ind.muertesAsociadas)],
          ["Muertes atribuibles", String(ind.muertesAtribuibles)],
          [
            "Tasa de ataque",
            ind.tasaAtaque !== null ? `${ind.tasaAtaque.toFixed(1)} %` : "Sin dato",
          ],
          ["Mortalidad", ind.mortalidad !== null ? `${ind.mortalidad.toFixed(1)} %` : "Sin dato"],
          [
            "Letalidad atribuible",
            ind.letalidadAtribuible !== null
              ? `${ind.letalidadAtribuible.toFixed(1)} %`
              : "Sin dato",
          ],
          ["", ""],
          ["HIPÓTESIS Y MEDIDAS", ""],
          ["Hipótesis de contagio", brote.hipotesis ?? ""],
          ["Estado de la hipótesis", brote.hipotesisEstado ?? ""],
          ["Definición de caso", brote.definicionCaso ?? ""],
        ];
        const datos: [string, string][] = [...datosDelBrote(), ...indicadoresDelBrote()];

        ws2.columns = [{ width: 38 }, { width: 70 }];
        datos.forEach(([k, v]) => {
          const row = ws2.addRow([k, v]);
          if (v === "" && k !== "") {
            row.getCell(1).font = { bold: true, size: 12, color: { argb: "FF0F766E" } };
          } else {
            row.getCell(1).font = { bold: true, size: 10 };
            row.getCell(2).alignment = { wrapText: true, vertical: "top" };
          }
        });
      }
    };

    escribirResumenBrote();

    const buffer = await wb.xlsx.writeBuffer();
    const nombre = esGlobal
      ? "matriz_casos_IAAS.xlsx"
      : `matriz_brote_${brote!.codigo}_${corte}_v${version}.xlsx`;

    if (esGlobal) {
      // Exportación de trabajo (todos los casos activos): no es una emisión de expediente
      return new Response(buffer as ArrayBuffer, {
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${nombre}"`,
        },
      });
    }

    // Emisión por brote: se archiva con su instantánea y se sirven los bytes conservados
    function resumenDeEmision() {
      const ind = calcularIndicadoresBrote(brote!.casos, brote!.numeroExpuestos, brote!.udas);
      const oportuna = esNotificacionOportuna(brote!.fechaIdentificacion, brote!.fechaNotificacion);
      const advertencias: string[] = [];
      if (brote!.numeroExpuestos === null || brote!.numeroExpuestos === 0)
        advertencias.push("Población expuesta sin dato: indicadores con denominador incompleto.");
      if (oportuna === false) advertencias.push("Notificación fuera del plazo de 24 horas.");
      if (ind.notasProvisional.length > 0) advertencias.push(...ind.notasProvisional);
      return { ind, advertencias };
    }
    const { ind, advertencias } = resumenDeEmision();

    const emision = await archivarEmision({
      tipo: "MATRIZ",
      referenciaId: broteId,
      referenciaTipo: "Brote",
      referenciaEtiqueta: `Matriz Anexo 1 · ${brote!.codigo}`,
      broteCodigo: brote!.codigo,
      titulo: `Matriz de caracterización (Anexo 1) del brote ${brote!.codigo}`,
      nombreArchivo: nombre,
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: Buffer.from(buffer as ArrayBuffer),
      responsable: decodificarCabecera(req.headers.get("x-responsable")),
      motivo: motivoRegeneracion,
      version: version ?? undefined,
      instantanea: {
        universo: {
          broteId: brote!.id,
          codigo: brote!.codigo,
          ips: brote!.ips.nombre,
          estado: brote!.estado,
        },
        corte: new Date().toISOString(),
        clasificacionesUtilizadas: {
          casosEnMatriz: brote!.casos.length,
          infectados: ind.infectados,
          colonizados: ind.colonizados,
          sinClasificar: ind.sinClasificar,
          excluidosAnulados: huella!.casosAnulados,
          fallecidos: ind.fallecidos,
          fallecidosPendientesClasificacion: ind.fallecidosPendientesClasificacion,
          notasProvisional: ind.notasProvisional,
          numeroExpuestos: brote!.numeroExpuestos,
        },
        indicadores: {
          tasaAtaque: ind.tasaAtaque,
          mortalidad: ind.mortalidad,
          letalidadAtribuible: ind.letalidadAtribuible,
        },
        advertencias,
        huellaConjunto: huella!,
      },
    });
    return respuestaEmision(emision);
  } catch (e) {
    return serverError(e);
  }
}
