"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertOctagon,
  ArrowRight,
  BellRing,
  CalendarCheck,
  FileText,
  Info,
  RefreshCw,
  Send,
  Siren,
  TriangleAlert,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useUiStore } from "@/hooks/ui-store";
import { DIAS_CIERRE_BROTE, DIAS_PLAZO_UDA, HORAS_NOTIFICACION } from "@/lib/iaas/constants";
import {
  BadgeSeveridad,
  EmptyState,
  PageHeader,
  StatCard,
  fmtFecha,
} from "@/components/iaas/shared";

type Severidad = "CRITICA" | "ADVERTENCIA" | "INFO";
type Filtro = "todas" | Severidad;

interface Alerta {
  id: string;
  severidad: Severidad;
  categoria: string;
  titulo: string;
  descripcion: string;
  broteId?: string;
  broteCodigo?: string;
  ipsNombre?: string;
  fechaLimite?: string | null;
}

interface AlertasData {
  alertas: Alerta[];
  resumen: { criticas: number; advertencias: number; informativas: number };
}

const GRUPOS: {
  valor: Severidad;
  etiqueta: string;
  icono: LucideIcon;
  borde: string;
  texto: string;
}[] = [
  {
    valor: "CRITICA",
    etiqueta: "Críticas",
    icono: AlertOctagon,
    borde: "border-l-rose-500",
    texto: "text-rose-700",
  },
  {
    valor: "ADVERTENCIA",
    etiqueta: "Advertencias",
    icono: TriangleAlert,
    borde: "border-l-amber-500",
    texto: "text-amber-700",
  },
  {
    valor: "INFO",
    etiqueta: "Informativas",
    icono: Info,
    borde: "border-l-teal-600",
    texto: "text-teal-700",
  },
];

const PLAZOS: { titulo: string; descripcion: string; icono: LucideIcon }[] = [
  {
    titulo: `SITREP ${HORAS_NOTIFICACION} h`,
    descripcion: "Notificación inmediata tras identificar la sospecha",
    icono: Siren,
  },
  {
    titulo: "SITREP 72 h",
    descripcion: "Informe preliminar de la investigación",
    icono: FileText,
  },
  {
    titulo: "Cierre de brote",
    descripcion: `${DIAS_CIERRE_BROTE / 7} semanas sin nuevos casos`,
    icono: CalendarCheck,
  },
  {
    titulo: "UDA",
    descripcion: `${DIAS_PLAZO_UDA} días desde la defunción para envío al INS`,
    icono: Send,
  },
];

/** Días completos desde que venció la fecha límite (0 si aún no vence o vence hoy) */
function diasVencida(fechaLimite?: string | null): number {
  if (!fechaLimite) return 0;
  return Math.floor((Date.now() - new Date(fechaLimite).getTime()) / 86400000);
}

/** Texto relativo de la última actualización del refresco automático */
function textoActualizado(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `hace ${s} s`;
  const m = Math.floor(s / 60);
  return `hace ${m} min`;
}

export default function AlertasView() {
  const abrirBrote = useUiStore((s) => s.abrirBrote);
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const [ahora, setAhora] = useState(() => Date.now());

  // Reloj discreto para refrescar el texto "Actualizado hace X"
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 15000);
    return () => clearInterval(t);
  }, []);

  const { data, isLoading, error, refetch, isFetching, dataUpdatedAt } = useQuery<AlertasData>({
    queryKey: ["alertas"],
    queryFn: async () => {
      const r = await fetch("/api/alertas");
      if (!r.ok) throw new Error("Error consultando las alertas del protocolo");
      return r.json();
    },
    refetchInterval: 60000,
  });

  if (error) {
    return (
      <div>
        <PageHeader title="Alertas" description="Plazos del protocolo que requieren acción." />
        <EmptyState
          titulo="No fue posible cargar las alertas"
          descripcion="Verifique que el servidor esté respondiendo e intente de nuevo."
          accion={
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => refetch()}>
              <RefreshCw className="mr-2 h-4 w-4" /> Reintentar
            </Button>
          }
        />
      </div>
    );
  }

  const resumen = data?.resumen;
  const alertas = data?.alertas ?? [];
  const total = alertas.length;
  const visibles = filtro === "todas" ? alertas : alertas.filter((a) => a.severidad === filtro);
  const gruposVisibles = GRUPOS.filter((g) => filtro === "todas" || g.valor === filtro);

  const renderListaAlertas = () => (
    <div className="max-h-[calc(100vh-320px)] overflow-y-auto scroll-smooth pr-1 space-y-6 [&::-webkit-scrollbar]:w-2 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-muted-foreground/25">
      {gruposVisibles.map((grupo) => {
        const delGrupo = visibles.filter((a) => a.severidad === grupo.valor);
        if (delGrupo.length === 0) return null;
        const Icono = grupo.icono;
        return (
          <section key={grupo.valor} aria-label={`Alertas ${grupo.etiqueta.toLowerCase()}`}>
            <div className="flex items-center gap-2 mb-3">
              <Icono className={`h-4 w-4 ${grupo.texto}`} aria-hidden="true" />
              <h2 className="text-sm font-semibold text-foreground">{grupo.etiqueta}</h2>
              <Badge variant="secondary" className="font-mono text-xs">
                {delGrupo.length}
              </Badge>
            </div>
            <div className="space-y-3">
              {delGrupo.map((a) => {
                const vencida = a.fechaLimite
                  ? Date.now() > new Date(a.fechaLimite).getTime()
                  : false;
                const dias = diasVencida(a.fechaLimite);
                return (
                  <Card key={a.id} className={`border border-l-4 ${grupo.borde} shadow-sm`}>
                    <CardContent className="p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <BadgeSeveridad severidad={a.severidad} />
                        <span className="text-[11px] uppercase tracking-wide text-muted-foreground">
                          {a.categoria}
                        </span>
                      </div>
                      <p className="font-medium text-foreground mt-2">{a.titulo}</p>
                      <p className="text-sm text-muted-foreground mt-1">{a.descripcion}</p>
                      <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t">
                        <div className="text-xs text-muted-foreground min-w-0">
                          {a.broteCodigo && (
                            <span className="font-mono font-semibold text-teal-800">
                              {a.broteCodigo}
                            </span>
                          )}
                          {a.ipsNombre && <span className="ml-1">· {a.ipsNombre}</span>}
                          {a.fechaLimite && (
                            <span className="ml-1">
                              Límite: {fmtFecha(a.fechaLimite)}
                              {vencida && (
                                <span className="text-rose-600 font-medium">
                                  {dias >= 1
                                    ? ` (vencida hace ${dias} ${dias === 1 ? "día" : "días"})`
                                    : " (vencida hoy)"}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                        {a.broteId && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-teal-700 hover:text-teal-800 hover:bg-teal-50"
                            onClick={() => abrirBrote(a.broteId as string)}
                          >
                            Ir al brote
                            <ArrowRight className="ml-1 h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </section>
        );
      })}
    </div>
  );

  const renderCabecera = () => (
    <PageHeader
      title="Alertas"
      description="Plazos del protocolo que requieren acción: SITREP, notificaciones, cierre de brotes y unidades de análisis."
    >
      {resumen && resumen.criticas > 0 && (
        <Badge className="bg-rose-600 hover:bg-rose-600 border-rose-600 text-white">
          {resumen.criticas} {resumen.criticas === 1 ? "crítica" : "críticas"}
        </Badge>
      )}
      <Button
        variant="outline"
        onClick={() => refetch()}
        disabled={isFetching}
        aria-label="Actualizar alertas"
        className="border-teal-200 text-teal-800 hover:bg-teal-50"
      >
        <RefreshCw className={`mr-2 h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
        Actualizar
      </Button>
    </PageHeader>
  );

  return (
    <div>
      {renderCabecera()}

      {/* Resumen por severidad */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-3 mb-4">
        {isLoading || !resumen ? (
          [...Array(3)].map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard
              titulo="Críticas"
              valor={resumen.criticas}
              detalle="Requieren acción inmediata"
              icono={<AlertOctagon className="h-5 w-5" />}
              tono="rose"
            />
            <StatCard
              titulo="Advertencias"
              valor={resumen.advertencias}
              detalle="Plazos pendientes o por vencer"
              icono={<TriangleAlert className="h-5 w-5" />}
              tono="amber"
            />
            <StatCard
              titulo="Informativas"
              valor={resumen.informativas}
              detalle="Seguimiento del protocolo"
              icono={<Info className="h-5 w-5" />}
              tono="teal"
            />
          </>
        )}
      </div>

      {/* Plazos de referencia del protocolo INS 2024 */}
      <Card className="mb-4 border-teal-200 bg-teal-50/40">
        <CardContent className="p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-800 mb-3">
            Plazos del protocolo INS 2024
          </p>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {PLAZOS.map((p) => (
              <div
                key={p.titulo}
                className="flex items-start gap-2.5 rounded-lg border bg-card p-3"
              >
                <p.icono className="h-4 w-4 mt-0.5 text-teal-700 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-foreground">{p.titulo}</p>
                  <p className="text-xs text-muted-foreground">{p.descripcion}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-muted-foreground mt-3 pt-3 border-t">
            Realice el envío por el canal institucional establecido.
          </p>
        </CardContent>
      </Card>

      {/* Filtro por severidad */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-4">
        <Tabs
          value={filtro}
          onValueChange={(v) => setFiltro(v as Filtro)}
          className="w-full sm:w-auto"
        >
          <TabsList className="grid w-full grid-cols-4 sm:w-auto">
            <TabsTrigger value="todas" className="text-xs sm:text-sm px-2 sm:px-4">
              Todas
              <span className="ml-1.5 text-muted-foreground">{total}</span>
            </TabsTrigger>
            <TabsTrigger value="CRITICA" className="text-xs sm:text-sm px-2 sm:px-4">
              Críticas
              {resumen && <span className="ml-1.5 text-muted-foreground">{resumen.criticas}</span>}
            </TabsTrigger>
            <TabsTrigger value="ADVERTENCIA" className="text-xs sm:text-sm px-2 sm:px-4">
              Advertencias
              {resumen && (
                <span className="ml-1.5 text-muted-foreground">{resumen.advertencias}</span>
              )}
            </TabsTrigger>
            <TabsTrigger value="INFO" className="text-xs sm:text-sm px-2 sm:px-4">
              Informativas
              {resumen && (
                <span className="ml-1.5 text-muted-foreground">{resumen.informativas}</span>
              )}
            </TabsTrigger>
          </TabsList>
        </Tabs>
        {dataUpdatedAt > 0 && (
          <p className="text-xs text-muted-foreground shrink-0">
            Actualizado {textoActualizado(ahora - dataUpdatedAt)}
          </p>
        )}
      </div>

      {/* Lista de alertas agrupada por severidad */}
      {isLoading ? (
        <div className="space-y-3">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : total === 0 ? (
        <EmptyState
          titulo="Sin alertas activas"
          descripcion="Todos los plazos del protocolo están al día"
          icono={<BellRing className="h-10 w-10" />}
        />
      ) : visibles.length === 0 ? (
        <EmptyState
          titulo="No hay alertas de esta severidad"
          descripcion="Cambie el filtro para ver las alertas de otro nivel."
          icono={<BellRing className="h-10 w-10" />}
        />
      ) : (
        renderListaAlertas()
      )}
    </div>
  );
}
