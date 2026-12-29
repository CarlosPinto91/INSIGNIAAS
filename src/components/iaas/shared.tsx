"use client";

// Componentes y helpers compartidos por todas las vistas de INSIGNIAAS
import { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { TableHead } from "@/components/ui/table";
import { Skeleton } from "@/components/ui/skeleton";
import { ESTADOS_BROTE, TIPOS_SITREP } from "@/lib/iaas/constants";

// ---------- Formato de fechas ----------
// Las fechas de calendario se almacenan como medianoche UTC (el día no se
// desplaza por zona horaria); los instantes con hora se presentan en
// America/Bogota (zona de la demostración).
export function fmtFecha(d?: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "UTC",
  });
}

export function fmtFechaHora(d?: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Bogota",
  });
}

export function fmtFechaLarga(d?: Date | string | null): string {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

export function diasDesde(d?: Date | string | null): number | null {
  if (!d) return null;
  return Math.floor((Date.now() - new Date(d).getTime()) / 86400000);
}

export function fmtPorcentaje(v: number | null | undefined, decimales = 1): string {
  if (v === null || v === undefined) return "Sin dato";
  return `${v.toFixed(decimales)} %`;
}

export function parseJsonArr(s?: string | null): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [s];
  } catch {
    return [s];
  }
}

// ---------- Encabezado de página ----------
export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between mb-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description && (
          <p className="text-sm text-muted-foreground mt-1 max-w-2xl">{description}</p>
        )}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2 shrink-0">{children}</div>}
    </div>
  );
}

// ---------- Tarjeta de estadística ----------
const TONOS: Record<string, string> = {
  teal: "bg-teal-50 text-teal-700 border-teal-200",
  emerald: "bg-emerald-50 text-emerald-700 border-emerald-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
  rose: "bg-rose-50 text-rose-700 border-rose-200",
  orange: "bg-orange-50 text-orange-700 border-orange-200",
  zinc: "bg-zinc-100 text-zinc-700 border-zinc-200",
};

export function StatCard({
  titulo,
  valor,
  detalle,
  icono,
  tono = "teal",
}: {
  titulo: string;
  valor: string | number;
  detalle?: string;
  icono?: ReactNode;
  tono?: keyof typeof TONOS | string;
}) {
  return (
    <Card className="min-w-0 border shadow-sm">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground whitespace-normal break-words leading-relaxed">
              {titulo}
            </p>
            <p className="text-2xl sm:text-3xl font-semibold mt-1 text-foreground">{valor}</p>
            {detalle && <p className="text-xs text-muted-foreground mt-1">{detalle}</p>}
          </div>
          {icono && (
            <div className={`rounded-lg border p-2 shrink-0 ${TONOS[tono] ?? TONOS.teal}`}>
              {icono}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

// ---------- Badges de dominio ----------
export function BadgeEstadoBrote({ estado }: { estado: string }) {
  const info = ESTADOS_BROTE.find((e) => e.value === estado);
  const clases: Record<string, string> = {
    SOSPECHA: "bg-amber-100 text-amber-800 border-amber-300",
    EN_INVESTIGACION: "bg-orange-100 text-orange-800 border-orange-300",
    EN_CONTROL: "bg-teal-100 text-teal-800 border-teal-300",
    CERRADO: "bg-emerald-100 text-emerald-800 border-emerald-300",
    DESCARTADO: "bg-zinc-100 text-zinc-600 border-zinc-300",
  };
  return (
    <Badge
      variant="outline"
      className={`${clases[estado] ?? "bg-zinc-100 text-zinc-700"} whitespace-nowrap`}
    >
      {info?.label ?? estado}
    </Badge>
  );
}

export function BadgeClasificacion({ tipo }: { tipo: string }) {
  if (tipo === "INFECCION")
    return (
      <Badge
        variant="outline"
        className="bg-rose-50 text-rose-700 border-rose-300 whitespace-nowrap"
      >
        Infección
      </Badge>
    );
  if (tipo === "PENDIENTE")
    return (
      <Badge
        variant="outline"
        className="bg-amber-50 text-amber-700 border-amber-300 whitespace-nowrap"
      >
        Pendiente
      </Badge>
    );
  return (
    <Badge variant="outline" className="bg-sky-50 text-sky-700 border-sky-300 whitespace-nowrap">
      Colonización
    </Badge>
  );
}

export function BadgeTipoSitrep({ tipo }: { tipo: string }) {
  const info = TIPOS_SITREP.find((t) => t.value === tipo);
  const clases: Record<string, string> = {
    CAPSULA: "bg-teal-50 text-teal-700 border-teal-300",
    SITREP_24H: "bg-amber-50 text-amber-700 border-amber-300",
    SITREP_72H: "bg-orange-50 text-orange-700 border-orange-300",
    AVANCE: "bg-lime-50 text-lime-700 border-lime-300",
    CIERRE: "bg-emerald-50 text-emerald-700 border-emerald-300",
  };
  return (
    <Badge
      variant="outline"
      className={`${clases[tipo] ?? "bg-zinc-100 text-zinc-700"} whitespace-nowrap`}
    >
      {info?.label ?? tipo}
    </Badge>
  );
}

export function BadgeEstadoPaciente({ estado }: { estado: string }) {
  if (estado === "FALLECIDO")
    return (
      <Badge
        variant="outline"
        className="bg-rose-100 text-rose-800 border-rose-300 whitespace-nowrap"
      >
        Fallecido
      </Badge>
    );
  if (estado === "EGRESADO")
    return (
      <Badge
        variant="outline"
        className="bg-zinc-100 text-zinc-600 border-zinc-300 whitespace-nowrap"
      >
        Egresado
      </Badge>
    );
  if (estado === "PENDIENTE")
    return (
      <Badge
        variant="outline"
        className="bg-amber-50 text-amber-700 border-amber-300 whitespace-nowrap"
      >
        Sin información
      </Badge>
    );
  return (
    <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-300 whitespace-nowrap">
      Hospitalizado
    </Badge>
  );
}

export function BadgeSeveridad({ severidad }: { severidad: string }) {
  if (severidad === "CRITICA")
    return (
      <Badge className="bg-rose-600 hover:bg-rose-600 border-rose-600 text-white">Crítica</Badge>
    );
  if (severidad === "ADVERTENCIA")
    return (
      <Badge className="bg-amber-500 hover:bg-amber-500 border-amber-500 text-white">
        Advertencia
      </Badge>
    );
  return (
    <Badge className="bg-teal-600 hover:bg-teal-600 border-teal-600 text-white">Informativa</Badge>
  );
}

// ---------- Estado vacío / carga ----------
export function EmptyState({
  titulo,
  descripcion,
  accion,
  icono,
}: {
  titulo: string;
  descripcion?: string;
  accion?: ReactNode;
  icono?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed p-8 text-center bg-muted/20">
      {icono && <div className="text-muted-foreground mb-3">{icono}</div>}
      <p className="font-medium text-foreground">{titulo}</p>
      {descripcion && <p className="text-sm text-muted-foreground mt-1 max-w-md">{descripcion}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  );
}

export function VistaCargando() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-9 w-64" />
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
        {[...Array(4)].map((_, i) => (
          <Skeleton key={i} className="h-28" />
        ))}
      </div>
      <Skeleton className="h-72" />
    </div>
  );
}

export function ColumnasIdentificacionBrote() {
  return (
    <>
      <TableHead>Código</TableHead>
      <TableHead>IPS / Servicio</TableHead>
      <TableHead className="hidden md:table-cell">Microorganismo</TableHead>
    </>
  );
}
