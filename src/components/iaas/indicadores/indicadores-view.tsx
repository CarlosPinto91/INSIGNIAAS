"use client";

import { useState } from "react";
import { FiltrosIndicadoresPanel } from "./filtros-indicadores";
import { FILTROS_VACIOS, type FiltrosIndicadores } from "@/lib/iaas/indicadores-filtros";
import { MapaBrotes } from "./mapa-brotes";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  ArrowRight,
  Biohazard,
  CalendarDays,
  Clock,
  Percent,
  Skull,
  Target,
  TrendingUp,
  Users,
  UsersRound,
} from "lucide-react";
import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUiStore } from "@/lib/iaas/ui-store";
import {
  BadgeEstadoBrote,
  EmptyState,
  PageHeader,
  StatCard,
  fmtFecha,
  fmtPorcentaje,
} from "@/components/iaas/shared";
import {
  MESES_CORTOS,
  type FilaBroteIndicadores,
  type FilaServicio,
  type IndicadoresData,
} from "./tipos";

const ANIO_ACTUAL = new Date().getFullYear();
const ANIOS = [ANIO_ACTUAL, ANIO_ACTUAL - 1, ANIO_ACTUAL - 2];

const ACENTOS: Record<string, string> = {
  rose: "bg-rose-50 text-rose-700 border-rose-200",
  orange: "bg-orange-50 text-orange-700 border-orange-200",
  amber: "bg-amber-50 text-amber-700 border-amber-200",
};

/** Tarjeta de indicador clave con la fórmula del protocolo visible */
function TarjetaFormula({
  titulo,
  valor,
  formula,
  valores,
  icono,
  acento,
  sinCalcular,
}: {
  titulo: string;
  valor: string;
  formula: string;
  valores: string;
  icono: ReactNode;
  acento: string;
  /** true cuando la tasa no es calculable por falta de denominadores */
  sinCalcular?: boolean;
}) {
  return (
    <Card className="border shadow-sm">
      <CardContent className="p-6">
        <div className="flex items-center gap-2.5">
          <div className={`rounded-lg border p-2 ${acento}`} aria-hidden="true">
            {icono}
          </div>
          <p className="text-sm font-semibold text-foreground">{titulo}</p>
        </div>
        <p className={`text-3xl font-semibold mt-3 ${sinCalcular ? "text-amber-700" : "text-foreground"}`}>{valor}</p>
        <p className="text-xs text-muted-foreground mt-2">{formula}</p>
        <p className="text-xs font-mono text-muted-foreground/80 mt-1">{valores}</p>
      </CardContent>
    </Card>
  );
}

/** Badge de oportunidad en la notificación (≤ 24 h) */
function BadgeNotificacion({ oportuna }: { oportuna: boolean | null }) {
  if (oportuna === null)
    return (
      <Badge variant="outline" className="bg-zinc-100 text-zinc-600 border-zinc-300 whitespace-nowrap">
        —
      </Badge>
    );
  return oportuna ? (
    <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300 whitespace-nowrap">
      Oportuna
    </Badge>
  ) : (
    <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-300 whitespace-nowrap">
      Tardía
    </Badge>
  );
}

/** Interpretación automática null-safe de los indicadores del año */
function construirInterpretacion(d: IndicadoresData): string[] {
  const g = d.global;
  const frases: string[] = [];
  frases.push(
    `En la selección de ${d.anio} se identificaron ${g.totalBrotes} ${g.totalBrotes === 1 ? "brote" : "brotes"} de IAAS en el territorio${
      g.brotesActivos > 0
        ? `, de los cuales ${g.brotesActivos} ${g.brotesActivos === 1 ? "permanece activo" : "permanecen activos"}`
        : ""
    }.`
  );

  const partes: string[] = [];
  const topMicro = d.microorganismos[0];
  const topServ = d.servicios[0];
  if (topMicro && topMicro.brotes > 0) {
    partes.push(
      `el microorganismo más frecuente fue ${topMicro.microorganismo} (${topMicro.brotes} ${
        topMicro.brotes === 1 ? "brote" : "brotes"
      })`
    );
  }
  if (topServ && topServ.cantidad > 0) {
    partes.push(`el servicio más afectado fue ${topServ.servicio} (${topServ.porcentaje.toFixed(0)} % de los brotes)`);
  }
  if (partes.length > 0) frases.push(`En cuanto a la distribución, ${partes.join(" y ")}.`);

  if (g.oportunidadNotificacion !== null) {
    const valor = `La oportunidad en la notificación fue del ${g.oportunidadNotificacion.toFixed(1)} %`;
    if (g.oportunidadNotificacion >= 80) frases.push(`${valor}, dentro del estándar del protocolo.`);
    else if (g.oportunidadNotificacion >= 50) frases.push(`${valor}; se recomienda reforzar la notificación dentro de las primeras 24 horas.`);
    else frases.push(`${valor}; requiere acción correctiva inmediata sobre el proceso de notificación.`);
  } else {
    frases.push("No hay información suficiente para evaluar la oportunidad en la notificación (faltan fechas de notificación registradas).");
  }

  return frases;
}

export default function IndicadoresView() {
  const setVista = useUiStore((s) => s.setVista);
  const abrirBrote = useUiStore((s) => s.abrirBrote);
  const [anio, setAnio] = useState(ANIO_ACTUAL);
  const [filtros, setFiltros] = useState<FiltrosIndicadores>({...FILTROS_VACIOS});

  const { data, isPending, isFetching, error, refetch } = useQuery<IndicadoresData>({
    queryKey: ["indicadores", anio, filtros],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({ anio: String(anio), ...filtros });
      const r = await fetch(`/api/indicadores?${params}`, { signal });
      if (!r.ok) throw new Error("Error consultando los indicadores de vigilancia");
      return r.json();
    },
  });

  const isLoading = isPending || isFetching;

  const g = data?.global;
  const sinDatos = !isLoading && !!data && data.global.totalBrotes === 0;

  const tonoOportunidad =
    g?.oportunidadNotificacion === null || g?.oportunidadNotificacion === undefined
      ? "zinc"
      : g.oportunidadNotificacion >= 80
        ? "emerald"
        : g.oportunidadNotificacion >= 50
          ? "amber"
          : "rose";

  const datosMes = (data?.porMes ?? []).map((m) => ({
    mes: MESES_CORTOS[m.mes - 1] ?? String(m.mes),
    brotes: m.brotes,
  }));

  const servicios = data?.servicios ?? [];
  const porIps = data?.porIps ?? [];
  const maxBrotesIps = porIps.length > 0 ? Math.max(...porIps.map((i) => i.brotes)) : 0;

  return (
    <div>
      <PageHeader
        title="Indicadores"
        description="Indicadores de magnitud, oportunidad y riesgo de morir en brotes de IAAS (Tabla 5 del protocolo INS 2024)."
      >
        <Select value={String(anio)} onValueChange={(v) => { setAnio(Number(v)); setFiltros({...FILTROS_VACIOS}); }}>
          <SelectTrigger className="w-[130px]" aria-label="Año de análisis">
            <CalendarDays className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ANIOS.map((a) => (
              <SelectItem key={a} value={String(a)}>
                {a}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </PageHeader>

      <FiltrosIndicadoresPanel key={anio} aplicados={filtros} opciones={data?.opciones} cargando={isFetching} onAplicar={setFiltros} />
      {!isLoading && data && <p role="status" className="text-sm text-muted-foreground mb-4"><strong>{data.seleccion.casos} {data.seleccion.casos === 1 ? "caso" : "casos"}</strong> en <strong>{data.seleccion.brotes} {data.seleccion.brotes === 1 ? "brote" : "brotes"}</strong> en la selección. Incluye casos pendientes de clasificación. Universo del año: {data.seleccion.brotesDelAnio} brotes no anulados.</p>}
      {error ? <EmptyState titulo="No fue posible cargar los indicadores" descripcion="Intente de nuevo o limpie los filtros." accion={<Button onClick={() => refetch()}>Reintentar</Button>} /> : sinDatos ? (
        <EmptyState
          titulo={`Sin resultados para la selección de ${anio}`}
          descripcion="No hay brotes o casos que coincidan con todos los filtros. Limpie los filtros o seleccione otro año."
          icono={<Biohazard className="h-10 w-10" />}
          accion={
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => setVista("brotes")}>
              Ver brotes <ArrowRight className="ml-2 h-4 w-4" />
            </Button>
          }
        />
      ) : (
        <>
          {/* Indicadores de magnitud */}
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 mb-4">
            {isLoading || !g ? (
              [...Array(6)].map((_, i) => <Skeleton key={i} className="h-28" />)
            ) : (
              <>
                <StatCard
                  titulo="Brotes en la selección"
                  valor={g.totalBrotes}
                  detalle="Identificados en el año seleccionado"
                  icono={<Biohazard className="h-5 w-5" />}
                  tono="teal"
                />
                <StatCard
                  titulo="Brotes activos"
                  valor={g.brotesActivos}
                  detalle="Sospecha, investigación o control"
                  icono={<Activity className="h-5 w-5" />}
                  tono="orange"
                />
                <StatCard
                  titulo="Infectados"
                  valor={g.totalInfectados}
                  detalle={`${g.totalColonizados} colonizados`}
                  icono={<Users className="h-5 w-5" />}
                  tono="rose"
                />
                <StatCard
                  titulo="Expuestos"
                  valor={g.totalExpuestos ?? "—"}
                  detalle={data?.filtroDeCasos ? "Sin desglose para este grupo" : "Población expuesta en brotes"}
                  icono={<UsersRound className="h-5 w-5" />}
                  tono="zinc"
                />
                {g.notaTasas != null ? (
                  <Card className="border shadow-sm">
                    <CardContent className="p-4 sm:p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground whitespace-normal break-words leading-relaxed">
                            Tasa de ataque global
                          </p>
                          <p className="text-lg sm:text-xl font-semibold mt-1 leading-snug text-amber-700">
                            No calculable para esta selección
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {g.notaTasas}
                          </p>
                        </div>
                        <div className={`rounded-lg border p-2 shrink-0 ${ACENTOS.amber}`} aria-hidden="true">
                          <TrendingUp className="h-5 w-5" />
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ) : (
                  <StatCard
                    titulo="Tasa de ataque global"
                    valor={fmtPorcentaje(g.tasaAtaqueGlobal)}
                    detalle="infectados/expuestos"
                    icono={<TrendingUp className="h-5 w-5" />}
                    tono="amber"
                  />
                )}
                <StatCard
                  titulo="Oportunidad notificación"
                  valor={fmtPorcentaje(g.oportunidadNotificacion)}
                  detalle="notificados ≤ 24 h"
                  icono={<Clock className="h-5 w-5" />}
                  tono={tonoOportunidad}
                />
              </>
            )}
          </div>

          {/* Indicadores clave con fórmula (Tabla 5) */}
          <div className="grid gap-4 md:grid-cols-3 mb-4">
            {isLoading || !g ? (
              [...Array(3)].map((_, i) => <Skeleton key={i} className="h-44" />)
            ) : (
              <>
                <TarjetaFormula
                  titulo="Mortalidad"
                  valor={g.notaTasas != null ? "No calculable" : fmtPorcentaje(g.mortalidadGlobal)}
                  sinCalcular={g.notaTasas != null}
                  formula="Muertes asociadas / expuestos × 100"
                  valores={`${g.totalMuertesAsociadas} / ${g.totalExpuestos ?? "—"}`}
                  icono={<Skull className="h-5 w-5" />}
                  acento={ACENTOS.rose}
                />
                <TarjetaFormula
                  titulo="Letalidad atribuible"
                  valor={g.notaTasas != null ? "No calculable" : fmtPorcentaje(g.letalidadGlobal)}
                  sinCalcular={g.notaTasas != null}
                  formula="Muertes atribuibles / infectados × 100"
                  valores={`${g.totalMuertesAtribuibles} / ${g.totalInfectados}`}
                  icono={<Percent className="h-5 w-5" />}
                  acento={ACENTOS.orange}
                />
                <TarjetaFormula
                  titulo="Tasa de ataque"
                  valor={g.notaTasas != null ? "No calculable" : fmtPorcentaje(g.tasaAtaqueGlobal)}
                  sinCalcular={g.notaTasas != null}
                  formula="Infectados / expuestos × 100"
                  valores={`${g.totalInfectados} / ${g.totalExpuestos ?? "—"}`}
                  icono={<Target className="h-5 w-5" />}
                  acento={ACENTOS.amber}
                />
              </>
            )}
          </div>

          {/* Gráficas */}
          <div className="grid gap-4 lg:grid-cols-2 mb-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Brotes por mes</CardTitle>
                <CardDescription>Distribución mensual según la fecha de identificación del brote</CardDescription>
              </CardHeader>
              <CardContent className="h-[240px]">
                {isLoading || !data ? (
                  <Skeleton className="h-full w-full" />
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={datosMes} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis dataKey="mes" tick={{ fontSize: 11 }} stroke="#78716c" interval={0} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#78716c" />
                      <Tooltip
                        formatter={(v: number) => [`${v} ${v === 1 ? "brote" : "brotes"}`, "Brotes"]}
                        contentStyle={{ borderRadius: 8, borderColor: "#ccfbf1", fontSize: 13 }}
                      />
                      <Bar dataKey="brotes" fill="#0d9488" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Brotes por servicio principal</CardTitle>
                <CardDescription>Porcentaje de brotes según el servicio principal</CardDescription>
              </CardHeader>
              <CardContent className="h-[260px]">
                {isLoading || !data ? (
                  <Skeleton className="h-full w-full" />
                ) : servicios.length === 0 ? (
                  <div className="h-full flex items-center justify-center">
                    <p className="text-sm text-muted-foreground">Sin servicios registrados</p>
                  </div>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={servicios} layout="vertical" margin={{ top: 4, right: 16, left: 8, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                      <XAxis
                        type="number"
                        tick={{ fontSize: 11 }}
                        stroke="#78716c"
                        tickFormatter={(v: number) => `${v} %`}
                      />
                      <YAxis
                        type="category"
                        dataKey="servicio"
                        width={120}
                        tick={{ fontSize: 11 }}
                        stroke="#78716c"
                        tickFormatter={(v: string) => (v.length > 18 ? v.slice(0, 17) + "…" : v)}
                      />
                      <Tooltip
                        formatter={(_v: number, _n: string, item: { payload?: FilaServicio }) => {
                          const f = item?.payload;
                          return [
                            `${f?.cantidad ?? 0} ${f?.cantidad === 1 ? "brote" : "brotes"} (${(f?.porcentaje ?? 0).toFixed(0)} %)`,
                            f?.servicio ?? "Servicio",
                          ];
                        }}
                        contentStyle={{ borderRadius: 8, borderColor: "#fde68a", fontSize: 13 }}
                      />
                      <Bar dataKey="porcentaje" fill="#f59e0b" radius={[0, 6, 6, 0]} barSize={22} />
                    </BarChart>
                  </ResponsiveContainer>
                )}
              </CardContent>
            </Card>
          </div>

          {/* Tasa de ataque por microorganismo */}
          <Card className="mb-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Tasa de ataque por microorganismo</CardTitle>
              <CardDescription>Agregación de casos y expuestos de los brotes por el mismo agente</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading || !data ? (
                <div className="p-6 space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Microorganismo</TableHead>
                        <TableHead className="text-center">Brotes</TableHead>
                        <TableHead className="text-center">Infectados</TableHead>
                        <TableHead className="text-center">Expuestos</TableHead>
                        <TableHead className="text-center">Tasa de ataque</TableHead>
                        <TableHead className="text-center">Muertes atribuibles</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.microorganismos.map((m) => (
                        <TableRow key={m.microorganismo}>
                          <TableCell className="font-medium">{m.microorganismo}</TableCell>
                          <TableCell className="text-center">{m.brotes}</TableCell>
                          <TableCell className="text-center">{m.infectados}</TableCell>
                          <TableCell className="text-center">{m.expuestos ?? "—"}</TableCell>
                          <TableCell className="text-center">
                            {m.sinDenominador ? (
                              <span className="font-medium text-amber-700">No calculable</span>
                            ) : (
                              fmtPorcentaje(m.tasaAtaque)
                            )}
                          </TableCell>
                          <TableCell className="text-center">
                            {m.muertesAtribuibles > 0 ? (
                              <span className="font-medium text-rose-700">{m.muertesAtribuibles}</span>
                            ) : (
                              m.muertesAtribuibles
                            )}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  <p className="text-xs text-muted-foreground px-4 py-3 border-t">
                    La tasa de ataque por microorganismo se calcula sumando los casos de los brotes por el mismo
                    microorganismo / total de expuestos (sección 6.1 del protocolo).
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          <MapaBrotes key={JSON.stringify({ anio, ...filtros })} brotes={data?.porBrote ?? []} anio={anio} cargando={isLoading} />

          {/* Brotes por IPS */}
          <Card className="mb-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Brotes por IPS</CardTitle>
              <CardDescription>Instituciones prestadoras de servicios de salud del territorio</CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading || !data ? (
                <div className="p-6 space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : porIps.length === 0 ? (
                <div className="p-6">
                  <EmptyState titulo="Sin IPS con brotes en el año" />
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead className="min-w-[220px]">IPS</TableHead>
                        <TableHead className="min-w-[200px]">Brotes</TableHead>
                        <TableHead className="text-center">Casos</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {porIps.map((i) => (
                        <TableRow key={i.ips}>
                          <TableCell className="font-medium">{i.ips}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div
                                className="h-2 flex-1 rounded-full bg-teal-100 overflow-hidden"
                                role="img"
                                aria-label={`${i.brotes} de ${maxBrotesIps} brotes`}
                              >
                                <div
                                  className="h-full rounded-full bg-teal-600"
                                  style={{ width: `${maxBrotesIps > 0 ? (i.brotes / maxBrotesIps) * 100 : 0}%` }}
                                />
                              </div>
                              <span className="text-xs text-muted-foreground whitespace-nowrap w-16">
                                {i.brotes} {i.brotes === 1 ? "brote" : "brotes"}
                              </span>
                            </div>
                          </TableCell>
                          <TableCell className="text-center">{i.casos}</TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Detalle por brote */}
          <Card className="mb-4">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Detalle por brote</CardTitle>
              <CardDescription>
                Indicadores de los brotes y casos seleccionados en {anio} — haga clic en el código para abrir la
                investigación
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading || !data ? (
                <div className="p-6 space-y-3">
                  {[...Array(3)].map((_, i) => (
                    <Skeleton key={i} className="h-10" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table className="min-w-[1200px]">
                    <TableHeader>
                      <TableRow className="bg-muted/50">
                        <TableHead>Código</TableHead>
                        <TableHead>IPS</TableHead>
                        <TableHead>Microorganismo</TableHead>
                        <TableHead>Servicio</TableHead>
                        <TableHead>Estado</TableHead>
                        <TableHead>Inicio</TableHead>
                        <TableHead>Último caso</TableHead>
                        <TableHead className="text-center">Duración</TableHead>
                        <TableHead className="text-center">Casos inf./colon.</TableHead>
                        <TableHead className="text-center">Expuestos</TableHead>
                        <TableHead className="text-center">Fallecidos</TableHead>
                        <TableHead className="text-center">T. ataque</TableHead>
                        <TableHead className="text-center">Mortalidad</TableHead>
                        <TableHead className="text-center">Letalidad</TableHead>
                        <TableHead>Notificación</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {data.porBrote.map((b: FilaBroteIndicadores) => (
                        <TableRow key={b.id} className="hover:bg-teal-50/40">
                          <TableCell className="whitespace-nowrap">
                            <button
                              type="button"
                              className="font-mono text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline"
                              onClick={() => abrirBrote(b.id)}
                              aria-label={`Abrir investigación del brote ${b.codigo}`}
                            >
                              {b.codigo}
                            </button>
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{b.ips}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{b.microorganismo ?? "En estudio"}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{b.servicioPrincipal ?? "—"}</TableCell>
                          <TableCell>
                            <BadgeEstadoBrote estado={b.estado} />
                          </TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{fmtFecha(b.fechaInicio)}</TableCell>
                          <TableCell className="whitespace-nowrap text-sm">{fmtFecha(b.fechaUltimoCaso)}</TableCell>
                          <TableCell className="text-center text-sm whitespace-nowrap">
                            {b.duracionDias !== null ? `${b.duracionDias} días` : "—"}
                          </TableCell>
                          <TableCell className="text-center text-sm whitespace-nowrap">
                            <span className="font-semibold text-rose-700">{b.infectados}</span>
                            <span className="text-muted-foreground"> / {b.colonizados}</span>
                          </TableCell>
                          <TableCell className="text-center text-sm">{b.expuestos ?? "—"}</TableCell>
                          <TableCell className="text-center text-sm whitespace-nowrap">
                            {b.fallecidos > 0 ? (
                              <span className="font-medium text-rose-700">
                                {b.fallecidos}
                                {(b.fallecidosPendientesClasificacion ?? 0) > 0 ? "*" : ""}
                              </span>
                            ) : (
                              b.fallecidos
                            )}
                          </TableCell>
                          <TableCell className="text-center text-sm whitespace-nowrap">{fmtPorcentaje(b.tasaAtaque)}</TableCell>
                          <TableCell className="text-center text-sm whitespace-nowrap">{fmtPorcentaje(b.mortalidad)}</TableCell>
                          <TableCell className="text-center text-sm whitespace-nowrap">
                            {fmtPorcentaje(b.letalidadAtribuible)}
                          </TableCell>
                          <TableCell>
                            <BadgeNotificacion oportuna={b.notificacionOportuna} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                  {data.porBrote.some((b) => (b.fallecidosPendientesClasificacion ?? 0) > 0) && (
                    <p className="text-xs text-muted-foreground px-4 py-3 border-t">
                      * incluye fallecidos pendientes de clasificación en unidad de análisis (indicadores provisionales)
                    </p>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Interpretación automática */}
          {data && data.global.totalBrotes > 0 && (
            <Card className="border-teal-200 bg-teal-50/40">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Interpretación</CardTitle>
                <CardDescription>Lectura automática de la selección de {anio}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-1.5">
                {construirInterpretacion(data).map((f, i) => (
                  <p key={i} className="text-sm text-foreground/90">
                    {f}
                  </p>
                ))}
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
