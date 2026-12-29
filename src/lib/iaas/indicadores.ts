// Cálculo de indicadores de brotes IAAS (Tabla 5 del protocolo INS 2024)
// + utilidades de fechas y plazos
//
// CIERRE MVP — coherencia mínima de los datos presentados:
// - Los indicadores se calculan sobre el universo de casos que el llamador
//   pase (las rutas filtran anulado=false para resultados actuales).
// - Las clasificaciones distintas de INFECCION/COLONIZACION (p. ej.
//   PENDIENTE) NO se convierten en colonización: quedan como "sinClasificar"
//   y se informan.
// - Los fallecidos sin unidad de análisis (UDA) quedan como "pendientes de
//   clasificación" y marcan los indicadores de mortalidad como provisionales.

import { DIAS_CIERRE_BROTE, DIAS_PLAZO_UDA } from "./constants";

export interface CasoParaIndicadores {
  id?: string;
  tipoClasificacion: string; // INFECCION | COLONIZACION | PENDIENTE (desconocida)
  estadoPaciente: string; // HOSPITALIZADO | EGRESADO | FALLECIDO | PENDIENTE
  fechaDefuncion?: Date | string | null;
  fechaInicioSintomas?: Date | string | null;
}

export interface UdaParaIndicadores {
  clasificacion: string; // ATRIBUIBLE | NO_ATRIBUIBLE | NO_ASOCIADA
  casoId?: string | null;
}

export interface IndicadoresBrote {
  infectados: number;
  colonizados: number;
  sinClasificar: number;
  totalCasos: number;
  expuestos: number | null;
  fallecidos: number;
  muertesAsociadas: number; // atribuibles + no atribuibles
  muertesAtribuibles: number;
  fallecidosPendientesClasificacion: number; // fallecidos sin UDA registrada
  tasaAtaque: number | null; // %
  mortalidad: number | null; // %
  letalidadAtribuible: number | null; // %
  provisional: boolean; // algún dato pendiente afecta la interpretación
  notasProvisional: string[]; // por qué es provisional
}

/** Tasa de ataque (%) = (N° infectados / N° total expuestos) × 100 */
export function calcularTasaAtaque(infectados: number, expuestos: number | null): number | null {
  if (expuestos === null || expuestos <= 0) return null;
  return (infectados / expuestos) * 100;
}

/** Mortalidad (%) = (N° muertes asociadas / N° total expuestos) × 100 */
export function calcularMortalidad(
  muertesAsociadas: number,
  expuestos: number | null,
): number | null {
  if (expuestos === null || expuestos <= 0) return null;
  return (muertesAsociadas / expuestos) * 100;
}

/** Letalidad atribuible (%) = (N° muertes atribuibles / N° total infectados) × 100 */
export function calcularLetalidad(muertesAtribuibles: number, infectados: number): number | null {
  if (infectados <= 0) return null;
  return (muertesAtribuibles / infectados) * 100;
}

/** Calcula todos los indicadores de un brote a partir de sus casos y UDAs */
export function calcularIndicadoresBrote(
  casos: CasoParaIndicadores[],
  expuestos: number | null,
  udas: UdaParaIndicadores[],
): IndicadoresBrote {
  const infectados = casos.filter((c) => c.tipoClasificacion === "INFECCION").length;
  const colonizados = casos.filter((c) => c.tipoClasificacion === "COLONIZACION").length;
  const sinClasificar = casos.filter(
    (c) => c.tipoClasificacion !== "INFECCION" && c.tipoClasificacion !== "COLONIZACION",
  ).length;
  const fallecidosCasos = casos.filter((c) => c.estadoPaciente === "FALLECIDO");
  const fallecidos = fallecidosCasos.length;
  const muertesAsociadas = udas.filter(
    (u) => u.clasificacion === "ATRIBUIBLE" || u.clasificacion === "NO_ATRIBUIBLE",
  ).length;
  const muertesAtribuibles = udas.filter((u) => u.clasificacion === "ATRIBUIBLE").length;

  // Fallecidos pendientes de clasificación (sin unidad de análisis):
  // exacto cuando las UDAs traen casoId; aproximado por conteo si no.
  const idsConUda = new Set(udas.map((u) => u.casoId).filter((x): x is string => !!x));
  const conCasosId = idsConUda.size > 0;
  const fallecidosPendientesClasificacion = conCasosId
    ? fallecidosCasos.filter((c) => !c.id || !idsConUda.has(c.id)).length
    : Math.max(0, fallecidos - udas.length);

  const notasProvisional: string[] = [];
  if (fallecidosPendientesClasificacion > 0) {
    notasProvisional.push(
      `${fallecidosPendientesClasificacion} fallecido(s) pendiente(s) de clasificación en unidad de análisis: mortalidad y letalidad provisionales.`,
    );
  }
  if (sinClasificar > 0) {
    notasProvisional.push(
      `${sinClasificar} caso(s) con clasificación pendiente o desconocida: no se cuentan como infección ni como colonización.`,
    );
  }

  return {
    infectados,
    colonizados,
    sinClasificar,
    totalCasos: casos.length,
    expuestos,
    fallecidos,
    muertesAsociadas,
    muertesAtribuibles,
    fallecidosPendientesClasificacion,
    tasaAtaque: calcularTasaAtaque(infectados, expuestos),
    mortalidad: calcularMortalidad(muertesAsociadas, expuestos),
    letalidadAtribuible: calcularLetalidad(muertesAtribuibles, infectados),
    provisional: notasProvisional.length > 0,
    notasProvisional,
  };
}

/**
 * Oportunidad en la notificación: true si pasó ≤ 24 h entre identificación y
 * notificación. Un intervalo NEGATIVO (notificación anterior a la
 * identificación) es una inconsistencia de datos: no se inventan horas ni se
 * cuenta como oportuna; se devuelve null (sin dato válido).
 */
export function esNotificacionOportuna(
  fechaIdentificacion?: Date | string | null,
  fechaNotificacion?: Date | string | null,
): boolean | null {
  if (!fechaIdentificacion || !fechaNotificacion) return null;
  const diff = new Date(fechaNotificacion).getTime() - new Date(fechaIdentificacion).getTime();
  if (diff < 0) return null; // inconsistencia: fecha de notificación anterior a la identificación
  return diff <= 24 * 60 * 60 * 1000;
}

/** Fecha elegible de cierre: 4 semanas (28 días) después del último caso */
export function fechaElegibleCierre(fechaUltimoCaso?: Date | string | null): Date | null {
  if (!fechaUltimoCaso) return null;
  const d = new Date(fechaUltimoCaso);
  d.setDate(d.getDate() + DIAS_CIERRE_BROTE);
  return d;
}

/** Fecha límite de envío de la UDA: 30 días después de la defunción */
export function fechaLimiteUda(fechaDefuncion?: Date | string | null): Date | null {
  if (!fechaDefuncion) return null;
  const d = new Date(fechaDefuncion);
  d.setDate(d.getDate() + DIAS_PLAZO_UDA);
  return d;
}

export function diasEntre(a: Date | string, b: Date | string): number {
  return Math.floor((new Date(b).getTime() - new Date(a).getTime()) / (24 * 60 * 60 * 1000));
}

/** Serie para curva epidémica: casos por día (infectados y colonizados separados) */
export interface PuntoCurvaEpidemica {
  fecha: string; // YYYY-MM-DD
  etiqueta: string; // DD/MM
  infectados: number;
  colonizados: number;
}

export interface DetalleCurvaEpidemica {
  serie: PuntoCurvaEpidemica[];
  graficados: number;
  excluidosSinFecha: number;
  excluidosClasificacion: number;
  desde: string | null; // YYYY-MM-DD del primer caso graficado
  hasta: string | null; // YYYY-MM-DD del último caso graficado
}

/** Clave UTC YYYY-MM-DD de una fecha (las fechas de calendario se guardan a medianoche UTC). */
function claveDia(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

/**
 * Curva epidémica con intervalo calculado a partir de las FECHAS VÁLIDAS DE
 * LOS CASOS (una fecha general desactualizada del brote no debe ocultar
 * registros). Solo INFECCION suma a infectados y COLONIZACION a colonizados:
 * una clasificación desconocida/pendiente NO se convierte en colonización y
 * queda reportada como excluida.
 */
export function construirCurvaEpidemicaDetallada(
  casos: { fechaInicioSintomas?: Date | string | null; tipoClasificacion: string }[],
): DetalleCurvaEpidemica {
  const excluidosSinFecha = casos.filter((c) => !c.fechaInicioSintomas).length;
  const conClasificacion = casos.filter(
    (c) => c.tipoClasificacion === "INFECCION" || c.tipoClasificacion === "COLONIZACION",
  );
  const excluidosClasificacion = conClasificacion.filter((c) => !c.fechaInicioSintomas).length;
  const graficables = conClasificacion.filter(
    (c) => c.fechaInicioSintomas && !isNaN(new Date(c.fechaInicioSintomas).getTime()),
  );
  const excluidosFechaInvalida = conClasificacion.filter(
    (c) => c.fechaInicioSintomas && isNaN(new Date(c.fechaInicioSintomas).getTime()),
  ).length;

  if (graficables.length === 0) {
    return {
      serie: [],
      graficados: 0,
      excluidosSinFecha,
      excluidosClasificacion: excluidosClasificacion + excluidosFechaInvalida,
      desde: null,
      hasta: null,
    };
  }

  const claves = graficables.map((c) => claveDia(new Date(c.fechaInicioSintomas as Date | string)));
  claves.sort();
  const desde = claves[0];
  const hasta = claves[claves.length - 1];

  // Serie día a día desde el primer hasta el último caso (intervalo de los casos)
  const serie: PuntoCurvaEpidemica[] = [];
  const cursor = new Date(`${desde}T00:00:00.000Z`);
  const fin = new Date(`${hasta}T00:00:00.000Z`);
  while (cursor <= fin) {
    const key = claveDia(cursor);
    const [, m, d] = key.split("-").map(Number);
    serie.push({
      fecha: key,
      etiqueta: `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}`,
      infectados: 0,
      colonizados: 0,
    });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }

  let graficados = 0;
  for (const c of graficables) {
    const key = claveDia(new Date(c.fechaInicioSintomas as Date | string));
    const punto = serie.find((s) => s.fecha === key);
    if (punto) {
      if (c.tipoClasificacion === "INFECCION") punto.infectados++;
      else if (c.tipoClasificacion === "COLONIZACION") punto.colonizados++;
      else continue; // defensa: clasificación desconocida no entra a la curva
      graficados++;
    }
  }

  return {
    serie,
    graficados,
    excluidosSinFecha,
    excluidosClasificacion: excluidosClasificacion + excluidosFechaInvalida,
    desde,
    hasta,
  };
}

/**
 * Compatibilidad: devuelve solo la serie. El intervalo NO depende de las
 * fechas generales del brote (parámetros ignorados deliberadamente para que
 * una fecha desactualizada no oculte registros).
 */
export function construirCurvaEpidemica(
  casos: { fechaInicioSintomas?: Date | string | null; tipoClasificacion: string }[],
  _fechaInicio?: Date | string | null,
  _fechaFin?: Date | string | null,
): PuntoCurvaEpidemica[] {
  return construirCurvaEpidemicaDetallada(casos).serie;
}

export {
  FILTROS_VACIOS,
  type FiltrosIndicadores,
  filtrarBrotes,
  leerFiltrosIndicadores,
  opcionesIndicadores,
  tieneFiltroDeCasos,
} from "./indicadores-filtros";
export {
  type BroteGeografico,
  type ZonaMapa,
  agruparBrotesMapa,
  proyectarZonas,
} from "./mapa-brotes";
