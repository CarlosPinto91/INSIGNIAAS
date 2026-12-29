import { NextResponse } from "next/server";

// Helpers compartidos para las API routes

export function ok(data: unknown, init?: ResponseInit) {
  return NextResponse.json(data, init);
}

export function bad(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function notFound(message = "Recurso no encontrado") {
  return NextResponse.json({ error: message }, { status: 404 });
}

export function serverError(e: unknown) {
  console.error("[API] operación fallida", e instanceof Error ? e.name : "Error");
  const message = "No fue posible completar la operación. Revisa los datos e intenta de nuevo.";
  return NextResponse.json({ error: message }, { status: 500 });
}

// ---------------------------------------------------------------------------
// Fechas de calendario sin sorpresas (cierre MVP):
// - Las fechas SIN hora (dd/mm/yyyy, yyyy-mm-dd, seriales de Excel) se
//   construyen como medianoche UTC: el día de calendario se conserva igual
//   sin importar la zona horaria del servidor o del equipo de demostración.
// - Se RECHAZAN las fechas imposibles (31/02/2026, 19/13/2026...): nunca se
//   normalizan al mes siguiente (JS rodaría 31/02 → 03/03).
// - Las fechas-hora (ISO con hora) se conservan como instantes sin tocar la hora.
// ---------------------------------------------------------------------------
export type FechaParseo =
  | { estado: "vacia" }
  | { estado: "invalida"; razon: string }
  | { estado: "ok"; fecha: Date };

/** Valida que un día exista en el calendario (incluidos bisiestos). */
function diaValido(anio: number, mes: number, dia: number): boolean {
  if (mes < 1 || mes > 12) return false;
  if (dia < 1 || dia > 31) return false;
  const diasPorMes = [
    31,
    (anio % 4 === 0 && anio % 100 !== 0) || anio % 400 === 0 ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ];
  return dia <= diasPorMes[mes - 1];
}

function fechaCalendario(s: string, anio: number, mes: number, dia: number): FechaParseo {
  if (!diaValido(anio, mes, dia)) {
    return { estado: "invalida", razon: `${s}: el ${dia}/${mes} no existe en el calendario` };
  }
  return { estado: "ok", fecha: new Date(Date.UTC(anio, mes - 1, dia)) };
}

// Número de serie de Excel (fechas en celdas numéricas): los componentes se
// calculan en UTC y se reconstruyen como medianoche UTC (día intacto).
function parsearSerieExcel(value: number): FechaParseo {
  if (value > 20000 && value < 80000) {
    const ms = Math.round((value - 25569) * 86400000);
    const d = new Date(ms);
    if (isNaN(d.getTime()))
      return { estado: "invalida", razon: "número de serie de fecha inválido" };
    return {
      estado: "ok",
      fecha: new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())),
    };
  }
  return { estado: "invalida", razon: `valor numérico no interpretable como fecha (${value})` };
}

/** Parseo estricto de fechas: distingue vacía de inválida y valida el calendario. */
export function parsearFecha(value: unknown): FechaParseo {
  if (value === null || value === undefined || value === "") return { estado: "vacia" };
  if (value instanceof Date) {
    return isNaN(value.getTime())
      ? { estado: "invalida", razon: "fecha inválida" }
      : { estado: "ok", fecha: value };
  }
  if (typeof value === "number") return parsearSerieExcel(value);
  const s = String(value).trim();
  if (!s) return { estado: "vacia" };

  // dd/mm/yyyy (formato colombiano) — DEBE evaluarse antes que el parser nativo
  // de JS, que interpreta "08/09/2026" como 8 de septiembre (formato M/D/Y de EE. UU.)
  const m = s.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (m) {
    return fechaCalendario(s, Number(m[3]), Number(m[2]), Number(m[1]));
  }
  // yyyy-mm-dd (ISO, formato de los inputs date): fecha de calendario pura
  const iso = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    return fechaCalendario(s, Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }
  // ISO con hora (yyyy-mm-ddThh:mm[:ss]) o fecha al inicio de un texto ISO:
  // conservar el INSTANTE (no se pierde la hora).
  const isoHora = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})T(\d{1,2}):(\d{1,2})/);
  if (isoHora) {
    const anio = Number(isoHora[1]),
      mes = Number(isoHora[2]),
      dia = Number(isoHora[3]);
    if (!diaValido(anio, mes, dia)) {
      return { estado: "invalida", razon: `${s}: la fecha no existe en el calendario` };
    }
    const d = new Date(s);
    return isNaN(d.getTime())
      ? { estado: "invalida", razon: `${s}: hora inválida` }
      : { estado: "ok", fecha: d };
  }
  // Último recurso: parser nativo (p. ej. "September 12, 2026")
  const d = new Date(s);
  return isNaN(d.getTime())
    ? { estado: "invalida", razon: `${s}: formato de fecha no reconocido` }
    : { estado: "ok", fecha: d };
}

/** Fecha-hora con hora preservada: rechaza fechas imposibles, acepta instantes ISO. */
export function parsearFechaHora(value: unknown): FechaParseo {
  if (value === null || value === undefined || value === "") return { estado: "vacia" };
  const s = String(value).trim();
  if (!s) return { estado: "vacia" };
  const d = new Date(s);
  if (isNaN(d.getTime())) return { estado: "invalida", razon: `${s}: fecha-hora no reconocida` };
  // Coherencia de calendario para ISO con fecha explícita
  const m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m && !diaValido(Number(m[1]), Number(m[2]), Number(m[3]))) {
    return { estado: "invalida", razon: `${s}: la fecha no existe en el calendario` };
  }
  return { estado: "ok", fecha: d };
}

/**
 * Convierte string ISO, yyyy-mm-dd o dd/mm/yyyy a Date; null si vacía.
 * Las fechas imposibles devuelven null (compatibilidad) — para RECHAZARLAS con
 * mensaje, usar validarFechasEstrictas() en las rutas.
 */
export function toDate(value: unknown): Date | null {
  const p = parsearFecha(value);
  return p.estado === "ok" ? p.fecha : null;
}

/**
 * Valida un objeto {campo: valor} de fechas de calendario y devuelve los
 * errores legibles (campo + razón). Devuelve [] si todo está bien.
 */
export function erroresFechas(campos: Record<string, unknown>): string[] {
  const errores: string[] = [];
  for (const [nombre, valor] of Object.entries(campos)) {
    const p = parsearFecha(valor);
    if (p.estado === "invalida") errores.push(`${nombre}: ${p.razon}`);
  }
  return errores;
}

export function toInt(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const n = Number(value);
  return isNaN(n) ? null : Math.round(n);
}

export function toStringOrNull(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const s = String(value).trim();
  return s === "" ? null : s;
}

/** Genera el siguiente código de brote: BR-YYYY-NNN */
export function siguienteCodigoBrote(actual: number, year: number): string {
  return `BR-${year}-${String(actual + 1).padStart(3, "0")}`;
}
