import type { FiltrosIndicadores, opcionesIndicadores } from "@/lib/iaas/indicadores-filtros";
// Tipos del contrato de GET /api/indicadores (Tabla 5 del protocolo INS 2024)

export interface IndicadoresGlobal {
  totalBrotes: number;
  brotesActivos: number;
  totalInfectados: number;
  totalColonizados: number;
  totalExpuestos: number | null;
  totalFallecidos: number;
  totalMuertesAsociadas: number;
  totalMuertesAtribuibles: number;
  tasaAtaqueGlobal: number | null;
  mortalidadGlobal: number | null;
  letalidadGlobal: number | null;
  /** Brotes del año sin número de expuestos: las tasas globales no son calculables */
  brotesSinDenominador?: number;
  /** Nota honesta cuando faltan denominadores (null = tasas calculadas) */
  notaTasas?: string | null;
  oportunidadNotificacion: number | null;
}

export interface FilaBroteIndicadores {
  id: string;
  codigo: string;
  estado: string;
  ips: string;
  departamento: string;
  municipio: string;
  microorganismo: string | null;
  servicioPrincipal: string | null;
  fechaIdentificacion: string | null;
  fechaInicio: string | null;
  fechaUltimoCaso: string | null;
  fechaCierre: string | null;
  duracionDias: number | null;
  infectados: number;
  colonizados: number;
  totalCasos: number;
  expuestos: number | null;
  fallecidos: number;
  muertesAsociadas: number;
  muertesAtribuibles: number;
  tasaAtaque: number | null;
  mortalidad: number | null;
  letalidadAtribuible: number | null;
  notificacionOportuna: boolean | null;
  /** Casos con clasificación pendiente o desconocida (no suman a infección ni colonización) */
  sinClasificar?: number;
  /** Fallecidos sin unidad de análisis registrada (UDA) */
  fallecidosPendientesClasificacion?: number;
  /** Algún dato pendiente afecta la interpretación de los indicadores */
  provisional?: boolean;
  /** Motivos por los que los indicadores son provisionales */
  notasProvisional?: string[];
}

export interface FilaMicroorganismo {
  microorganismo: string;
  brotes: number;
  infectados: number;
  expuestos: number | null;
  muertesAtribuibles: number;
  /** Algún brote del microorganismo carece de expuestos: tasa no calculable */
  sinDenominador?: boolean;
  tasaAtaque: number | null;
}

export interface FilaServicio {
  servicio: string;
  cantidad: number;
  porcentaje: number;
}

export interface FilaMes {
  mes: number; // 1-12
  brotes: number;
}

export interface FilaIps {
  ips: string;
  brotes: number;
  casos: number;
}

export interface IndicadoresData {
  filtros: FiltrosIndicadores;
  opciones: ReturnType<typeof opcionesIndicadores>;
  filtroDeCasos: boolean;
  seleccion: { casos: number; brotes: number; brotesDelAnio: number };
  anio: number;
  global: IndicadoresGlobal;
  porBrote: FilaBroteIndicadores[];
  microorganismos: FilaMicroorganismo[];
  servicios: FilaServicio[];
  porMes: FilaMes[];
  porIps: FilaIps[];
}

/** Meses abreviados en español para el eje X de "Brotes por mes" */
export const MESES_CORTOS = [
  "Ene",
  "Feb",
  "Mar",
  "Abr",
  "May",
  "Jun",
  "Jul",
  "Ago",
  "Sep",
  "Oct",
  "Nov",
  "Dic",
] as const;
