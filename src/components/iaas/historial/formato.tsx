"use client";

// ============================================================================
// QUINTA REFORMA — Helpers de presentación para "Historial y respaldos"
// ============================================================================
// Etiquetas legibles, badges por operación/estado, formato de tamaños,
// render del diff conservando la distinción null / "" / 0 / false, y debounce.

import { type ReactNode, useEffect, useState } from "react";
import {
  Badge,
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/controles";
import { cn } from "@/lib/utils";
import type { CampoDiff } from "./tipos";

// ---------- Etiquetas de entidades (auditoría) ----------
export const ETIQUETAS_ENTIDAD_AUDIT: Record<string, string> = {
  Caso: "Caso",
  Brote: "Brote",
  Ips: "IPS",
  Sitrep: "SITREP",
  MedidaControl: "Medida de control",
  ChecklistItem: "Componente de investigación",
  Uda: "Análisis UDA",
  Trazabilidad: "Trazabilidad",
  ReporteEmitido: "Reporte emitido",
  ConjuntoDatos: "Conjunto de datos",
};

export function etiquetaEntidad(entidad: string): string {
  return ETIQUETAS_ENTIDAD_AUDIT[entidad] ?? entidad;
}

// ---------- Etiquetas de conteos (respaldo / efecto) ----------
export const ETIQUETAS_CONTEO: Record<string, string> = {
  ips: "Instituciones",
  brotes: "Brotes",
  casos: "Casos",
  sitreps: "SITREP",
  medidas: "Medidas",
  checklist: "Componentes",
  udas: "Análisis UDA",
  trazabilidades: "Trazabilidades",
  reportesEmitidos: "Reportes emitidos",
  auditoria: "Eventos de auditoría",
};

export function etiquetaConteo(clave: string): string {
  return ETIQUETAS_CONTEO[clave] ?? clave;
}

// ---------- Etiquetas de operaciones ----------
export const ETIQUETAS_OPERACION: Record<string, string> = {
  CREACION: "Creación",
  ACTUALIZACION: "Actualización",
  ANULACION: "Anulación",
  BAJA_FISICA: "Baja física",
  IMPORTACION: "Importación",
  EMISION: "Emisión",
  ENVIO: "Envío",
  ANULACION_EMISION: "Anulación de emisión",
  RECTIFICACION: "Rectificación",
  RESTAURACION: "Restauración",
  RECUPERACION: "Recuperación",
  MIGRACION: "Migración",
  LINEA_BASE: "Línea base",
  INTENTO_FALLIDO: "Fallido",
};

export function etiquetaOperacion(tipo: string): string {
  return ETIQUETAS_OPERACION[tipo] ?? tipo;
}

// ---------- Badge por tipo de operación ----------
const CLASES_OPERACION: Record<string, string> = {
  CREACION: "bg-emerald-100 text-emerald-800 border-emerald-300",
  ACTUALIZACION: "bg-teal-50 text-teal-700 border-teal-300",
  ANULACION: "bg-rose-100 text-rose-800 border-rose-300",
  BAJA_FISICA: "bg-rose-100 text-rose-800 border-rose-300",
  ANULACION_EMISION: "bg-rose-100 text-rose-800 border-rose-300",
  IMPORTACION: "bg-amber-50 text-amber-800 border-amber-300",
  EMISION: "bg-teal-100 text-teal-800 border-teal-300",
  ENVIO: "bg-teal-100 text-teal-800 border-teal-300",
  RECTIFICACION: "bg-teal-100 text-teal-800 border-teal-300",
  RESTAURACION: "bg-zinc-700 text-white border-zinc-700",
  RECUPERACION: "bg-zinc-700 text-white border-zinc-700",
  MIGRACION: "bg-zinc-100 text-zinc-700 border-zinc-300",
  LINEA_BASE: "bg-zinc-100 text-zinc-700 border-zinc-300",
  INTENTO_FALLIDO: "bg-transparent text-rose-700 border-rose-400",
};

export function BadgeOperacion({ tipo, fallido }: { tipo: string; fallido?: boolean }) {
  const esFallido = fallido || tipo === "INTENTO_FALLIDO";
  return (
    <Badge
      variant="outline"
      className={cn(
        "whitespace-nowrap",
        CLASES_OPERACION[tipo] ?? "bg-zinc-100 text-zinc-700 border-zinc-300",
      )}
    >
      {esFallido && tipo !== "INTENTO_FALLIDO"
        ? `${etiquetaOperacion(tipo)} (fallido)`
        : etiquetaOperacion(tipo)}
    </Badge>
  );
}

// ---------- Badge de procedencia ----------
export function BadgeProcedencia({ procedencia }: { procedencia: string }) {
  return (
    <Badge variant="outline" className="whitespace-nowrap">
      {procedencia}
    </Badge>
  );
}

// ---------- Tamaño legible ----------
export function fmtBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

// ---------- Normalización del nombre del responsable ----------
// El responsable viaja en la cabecera HTTP "x-responsable" (cliente-audit.ts):
// fetch() rechaza caracteres fuera de ISO-8859-1 (p. ej. «—», comillas tipográficas,
// emojis). Se normalizan los equivalentes y se retira el resto, avisando a quien usa
// la aplicación. El acento español (á é í ó ú ñ) SÍ está en ISO-8859-1 y se conserva.
export function normalizarNombreResponsable(nombre: string): string {
  return nombre
    .replace(/[\u2014\u2013]/g, "-")
    .replace(/[\u2018\u2019\u201B]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, "...")
    .replace(/[\u00A0\u2007\u202F]/g, " ")
    .replace(/[\u0100-\uFFFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------- Debounce ----------
export function useDebouncedValue<T>(valor: T, ms = 350): T {
  const [debounced, setDebounced] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return debounced;
}

// ---------- Parseo del diff del evento ----------
export function parseCamposEvento(campos: string | null | undefined): CampoDiff[] {
  if (!campos) return [];
  try {
    const v = JSON.parse(campos);
    return Array.isArray(v) ? (v as CampoDiff[]) : [];
  } catch {
    return [];
  }
}

// ---------- Render de valores del diff (conserva null / "" / 0 / false) ----------
export function fmtValorDif(v: unknown): string {
  if (v === null || v === undefined) return "null";
  if (typeof v === "string") return v === "" ? '""' : v;
  if (typeof v === "boolean") return v ? "true" : "false";
  if (typeof v === "number") return String(v);
  try {
    return JSON.stringify(v) ?? "null";
  } catch {
    return String(v);
  }
}

/** Clases según el tipo literal: null y "" se muestran en mono para que se distingan */
export function clasesValorDif(v: unknown): string {
  if (v === null || v === undefined) return "font-mono text-xs text-zinc-400 italic";
  if (typeof v === "string" && v === "") return "font-mono text-xs text-zinc-500";
  if (typeof v === "boolean" || typeof v === "number") return "font-mono text-xs";
  return "text-xs";
}

/** Celda de valor del diff: texto truncado con el valor completo en title */
export function ValorDif({ valor }: { valor: unknown }) {
  const texto = fmtValorDif(valor);
  return (
    <span className={cn("block max-w-[220px] truncate", clasesValorDif(valor))} title={texto}>
      {texto}
    </span>
  );
}

/** Id corto legible (cuid/uuid) */
export function idCorto(id: string | null | undefined): string {
  if (!id) return "—";
  return id.length > 12 ? `${id.slice(0, 8)}…` : id;
}

/** Scrollbar sutil reutilizable (misma convención del resto de la app) */
export const CLASES_SCROLL =
  "[&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/25";

export function PanelDetalleHistorial({
  open,
  onOpenChange,
  children,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={`w-full sm:max-w-lg overflow-y-auto ${CLASES_SCROLL}`}>
        {children}
      </SheetContent>
    </Sheet>
  );
}

export function CabeceraDetalle({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  return (
    <SheetHeader className="pb-2">
      <SheetTitle className="flex flex-wrap items-center gap-2">{titulo}</SheetTitle>
      <SheetDescription>{children}</SheetDescription>
    </SheetHeader>
  );
}
