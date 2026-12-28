// ============================================================================
// QUINTA REFORMA — Constantes del formato de respaldo y del conjunto de datos
// ============================================================================
// Diferenciación explícita de versiones (NO son intercambiables):
// - FORMATO_RESPALDO_VERSION: versión del CONTENEDOR (estructura del JSON).
// - ESQUEMA_DATOS_VERSION:    versión del MODELO de datos (entidades/campos).
// - APP_VERSION:              versión de la APLICACIÓN que generó el archivo.

import pkg from "../../../../package.json";

export const FORMATO_RESPALDO_VERSION = 1 as const;
// v2 (cierre MVP): nueva entidad Aislamiento (etiqueta de posible remisión al
// INS). Los respaldos v1 SIN esa colección siguen siendo restaurables (la
// colección ausente se interpreta como vacía bajo la migración documentada).
export const ESQUEMA_DATOS_VERSION = 2 as const;
export const APP_VERSION = pkg.version ?? "0.2.1";

/** Tamaño máximo aceptado de un archivo de respaldo (20 MB en Sites) */
export const LIMITE_TAMANO_RESPALDO_BYTES = 20 * 1024 * 1024;

/** Directorio raíz de artefactos de respaldo (sobrescribible en pruebas) */
export function dirRespaldo(): string {
  return process.env.VIGIAAS_RESPALDO_DIR ?? "db/respaldo";
}

/** Colecciones de entidades del conjunto de datos, en orden de restauración */
export const ENTIDADES_DATOS = [
  "ips",
  "brotes",
  "casos",
  "aislamientos",
  "sitreps",
  "medidas",
  "checklist",
  "udas",
  "trazabilidades",
  "reportesEmitidos",
  "auditoria",
] as const;

export type NombreEntidad = (typeof ENTIDADES_DATOS)[number];

/** Etiquetas legibles de cada entidad (UI y mensajes de validación) */
export const ETIQUETA_ENTIDAD: Record<NombreEntidad, string> = {
  ips: "Instituciones (IPS)",
  brotes: "Brotes",
  casos: "Casos",
  aislamientos: "Aislamientos microbiológicos",
  sitreps: "SITREP",
  medidas: "Medidas de control",
  checklist: "Componentes de investigación",
  udas: "Análisis UDA",
  trazabilidades: "Trazabilidades",
  reportesEmitidos: "Reportes emitidos",
  auditoria: "Eventos de auditoría",
};

/** Claves naturales únicas por entidad (además del id) */
export const CLAVES_NATURALES_UNICAS: Partial<Record<NombreEntidad, string[]>> = {
  ips: ["codigo"],
  brotes: ["codigo"],
};

/** Relaciones ACTIVAS que deben existir en el respaldo (referencia -> objetivo) */
export const RELACIONES_ACTIVAS: {
  entidad: NombreEntidad;
  campo: string;
  objetivo: NombreEntidad;
}[] = [
  { entidad: "brotes", campo: "ipsId", objetivo: "ips" },
  { entidad: "casos", campo: "ipsId", objetivo: "ips" },
  { entidad: "casos", campo: "broteId", objetivo: "brotes" },
  { entidad: "aislamientos", campo: "casoId", objetivo: "casos" },
  { entidad: "sitreps", campo: "broteId", objetivo: "brotes" },
  { entidad: "medidas", campo: "broteId", objetivo: "brotes" },
  { entidad: "checklist", campo: "broteId", objetivo: "brotes" },
  { entidad: "udas", campo: "broteId", objetivo: "brotes" },
  { entidad: "udas", campo: "casoId", objetivo: "casos" },
  { entidad: "trazabilidades", campo: "broteId", objetivo: "brotes" },
];
