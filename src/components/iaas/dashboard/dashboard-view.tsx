"use client";

import { useQuery } from "@tanstack/react-query";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import {
  Biohazard,
  Users,
  BellRing,
  Stethoscope,
  ArrowRight,
  FileUp,
  TrendingUp,
  Hospital,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useUiStore } from "@/hooks/ui-store";
import {
  PageHeader,
  StatCard,
  BadgeEstadoBrote,
  fmtFecha,
  fmtPorcentaje,
  EmptyState,
} from "@/components/iaas/shared";

interface DashboardData {
  kpis: {
    brotesActivos: number;
    brotesSospecha: number;
    brotesInvestigacion: number;
    brotesControl: number;
    brotesCerrados: number;
    casosTotales: number;
    ipsActivas: number;
    infectadosEnActivos: number;
    tasaAtaquePromedio: number | null;
    alertas: { criticas: number; advertencias: number };
  };
  brotesRecientes: {
    id: string;
    codigo: string;
    estado: string;
    ips: string;
    municipio: string;
    microorganismo: string | null;
    servicioPrincipal: string | null;
    fechaIdentificacion: string | null;
    fechaUltimoCaso: string | null;
    notificacionOportuna: boolean | null;
    elegibleCierre: boolean;
    infectados: number;
    colonizados: number;
    fallecidos: number;
    tasaAtaque: number | null;
  }[];
  casosPorSemana: { semana: string; casos: number }[];
  microorganismosFrecuentes: { nombre: string; brotes: number }[];
}

export default function DashboardView() {
  const { setVista, abrirBrote } = useUiStore();
  const { data, isLoading, error } = useQuery<DashboardData>({
    queryKey: ["dashboard"],
    queryFn: async () => {
      const r = await fetch("/api/dashboard");
      if (!r.ok) throw new Error("Error cargando el panel");
      return r.json();
    },
  });

  if (error) {
    return (
      <EmptyState
        titulo="No fue posible cargar el panel"
        descripcion="Verifique que el servidor esté respondiendo e intente de nuevo."
        accion={<Button onClick={() => location.reload()}>Reintentar</Button>}
      />
    );
  }

  const k = data?.kpis;

  return (
    <div>
      <PageHeader
        title="Panel principal"
        description="Situación actual de la vigilancia de brotes de infecciones asociadas a la atención en salud (IAAS) en el territorio."
      >
        <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => setVista("brotes")}>
          <Biohazard className="mr-2 h-4 w-4" /> Gestionar brotes
        </Button>
        <Button variant="outline" onClick={() => setVista("importar")}>
          <FileUp className="mr-2 h-4 w-4" /> Importar del sistema de vigilancia
        </Button>
      </PageHeader>

      {/* KPIs */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {isLoading || !k ? (
          [...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard
              titulo="Brotes activos"
              valor={k.brotesActivos}
              detalle={`${k.brotesSospecha} en sospecha · ${k.brotesInvestigacion} en investigación · ${k.brotesControl} en control`}
              icono={<Biohazard className="h-5 w-5" />}
              tono="teal"
            />
            <StatCard
              titulo="Infectados en brotes activos"
              valor={k.infectadosEnActivos}
              detalle={`${k.casosTotales} casos registrados en total`}
              icono={<Users className="h-5 w-5" />}
              tono="orange"
            />
            <StatCard
              titulo="Tasa de ataque promedio"
              valor={fmtPorcentaje(k.tasaAtaquePromedio)}
              detalle="Infectados / expuestos en brotes activos"
              icono={<TrendingUp className="h-5 w-5" />}
              tono="amber"
            />
            <StatCard
              titulo="Alertas de plazos"
              valor={k.alertas.criticas + k.alertas.advertencias}
              detalle={
                k.alertas.criticas > 0
                  ? `⚠ ${k.alertas.criticas} críticas requieren acción inmediata`
                  : "Sin alertas críticas"
              }
              icono={<BellRing className="h-5 w-5" />}
              tono={k.alertas.criticas > 0 ? "rose" : "emerald"}
            />
          </>
        )}
      </div>

      {/* Gráficas */}
      <div className="grid gap-4 lg:grid-cols-3 mb-6">
        <Card className="lg:col-span-2">
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Casos por semana epidemiológica</CardTitle>
            <CardDescription>
              Últimas 8 semanas — casos según fecha de inicio de síntomas
            </CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {isLoading || !data ? (
              <Skeleton className="h-full w-full" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={data.casosPorSemana}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="colorCasos" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" />
                  <XAxis dataKey="semana" tick={{ fontSize: 12 }} stroke="#78716c" />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} stroke="#78716c" />
                  <Tooltip
                    formatter={(v: number) => [`${v} casos`, "Casos"]}
                    contentStyle={{ borderRadius: 8, borderColor: "#ccfbf1", fontSize: 13 }}
                  />
                  <Area
                    type="monotone"
                    dataKey="casos"
                    stroke="#0d9488"
                    strokeWidth={2}
                    fill="url(#colorCasos)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Microorganismos en brotes activos</CardTitle>
            <CardDescription>Frecuencia por agente etiológico</CardDescription>
          </CardHeader>
          <CardContent className="h-64">
            {isLoading || !data ? (
              <Skeleton className="h-full w-full" />
            ) : data.microorganismosFrecuentes.length === 0 ? (
              <EmptyState titulo="Sin brotes activos" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={data.microorganismosFrecuentes.map((m) => ({
                    ...m,
                    nombreCorto: m.nombre.length > 18 ? m.nombre.slice(0, 17) + "…" : m.nombre,
                  }))}
                  layout="vertical"
                  margin={{ top: 4, right: 16, left: 8, bottom: 4 }}
                >
                  <XAxis
                    type="number"
                    allowDecimals={false}
                    tick={{ fontSize: 11 }}
                    stroke="#78716c"
                  />
                  <YAxis
                    type="category"
                    dataKey="nombreCorto"
                    width={120}
                    tick={{ fontSize: 11 }}
                    stroke="#78716c"
                  />
                  <Tooltip
                    formatter={(v: number) => [`${v} brotes`, "Brotes"]}
                    contentStyle={{ borderRadius: 8, borderColor: "#ccfbf1", fontSize: 13 }}
                  />
                  <Bar dataKey="brotes" fill="#0d9488" radius={[0, 6, 6, 0]} barSize={22} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Brotes recientes */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Brotes en seguimiento</CardTitle>
              <CardDescription>Últimos brotes registrados en el territorio</CardDescription>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setVista("brotes")}
              className="text-teal-700 hover:text-teal-800 hover:bg-teal-50"
            >
              Ver todos <ArrowRight className="ml-1 h-4 w-4" />
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading || !data ? (
            <div className="p-6 space-y-3">
              {[...Array(3)].map((_, i) => (
                <Skeleton key={i} className="h-12" />
              ))}
            </div>
          ) : data.brotesRecientes.length === 0 ? (
            <div className="p-6">
              <EmptyState
                titulo="Aún no hay brotes registrados"
                descripcion="Cree el primer brote o importe los casos del sistema de vigilancia para iniciar la vigilancia."
                accion={
                  <Button
                    className="bg-teal-600 hover:bg-teal-700"
                    onClick={() => setVista("brotes")}
                  >
                    <Biohazard className="mr-2 h-4 w-4" /> Registrar brote
                  </Button>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Código</TableHead>
                    <TableHead>IPS / Servicio</TableHead>
                    <TableHead className="hidden md:table-cell">Microorganismo</TableHead>
                    <TableHead className="text-center">Casos (inf./colon.)</TableHead>
                    <TableHead className="text-center hidden sm:table-cell">Tasa ataque</TableHead>
                    <TableHead className="hidden lg:table-cell">Identificado</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acción</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.brotesRecientes.map((b) => (
                    <TableRow
                      key={b.id}
                      className="cursor-pointer hover:bg-teal-50/40"
                      onClick={() => abrirBrote(b.id)}
                    >
                      <TableCell className="font-mono text-xs font-semibold text-teal-800">
                        {b.codigo}
                      </TableCell>
                      <TableCell>
                        <p className="font-medium text-sm truncate max-w-[200px]">{b.ips}</p>
                        <p className="text-xs text-muted-foreground">
                          {b.servicioPrincipal ?? "Servicio sin definir"}
                        </p>
                      </TableCell>
                      <TableCell className="hidden md:table-cell text-sm">
                        {b.microorganismo ?? "En estudio"}
                        {b.fallecidos > 0 && (
                          <span className="ml-2 text-xs text-rose-700 font-medium">
                            ({b.fallecidos} fallecidos)
                          </span>
                        )}
                      </TableCell>
                      <TableCell className="text-center text-sm">
                        <span className="font-semibold text-rose-700">{b.infectados}</span>
                        <span className="text-muted-foreground"> / {b.colonizados}</span>
                      </TableCell>
                      <TableCell className="text-center text-sm hidden sm:table-cell">
                        {fmtPorcentaje(b.tasaAtaque)}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">
                        {fmtFecha(b.fechaIdentificacion)}
                      </TableCell>
                      <TableCell>
                        <BadgeEstadoBrote estado={b.estado} />
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-teal-700 hover:text-teal-800 hover:bg-teal-50 h-8"
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirBrote(b.id);
                          }}
                        >
                          Investigar <ArrowRight className="ml-1 h-3.5 w-3.5" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Accesos rápidos */}
      <div className="grid gap-4 sm:grid-cols-3 mt-6">
        <Button
          variant="outline"
          className="h-auto py-4 justify-start text-left border-teal-200 hover:bg-teal-50"
          onClick={() => setVista("alertas")}
        >
          <div className="flex items-center gap-3">
            <BellRing className="h-5 w-5 text-teal-700" />
            <div>
              <p className="font-semibold text-sm text-foreground">Alertas de plazos</p>
              <p className="text-xs text-muted-foreground font-normal">
                SITREP, notificaciones y UDA pendientes
              </p>
            </div>
          </div>
        </Button>
        <Button
          variant="outline"
          className="h-auto py-4 justify-start text-left border-teal-200 hover:bg-teal-50"
          onClick={() => setVista("indicadores")}
        >
          <div className="flex items-center gap-3">
            <Stethoscope className="h-5 w-5 text-teal-700" />
            <div>
              <p className="font-semibold text-sm text-foreground">Indicadores</p>
              <p className="text-xs text-muted-foreground font-normal">
                Tasas de ataque, mortalidad y letalidad
              </p>
            </div>
          </div>
        </Button>
        <Button
          variant="outline"
          className="h-auto py-4 justify-start text-left border-teal-200 hover:bg-teal-50"
          onClick={() => setVista("ips")}
        >
          <div className="flex items-center gap-3">
            <Hospital className="h-5 w-5 text-teal-700" />
            <div>
              <p className="font-semibold text-sm text-foreground">Instituciones (IPS)</p>
              <p className="text-xs text-muted-foreground font-normal">
                {k ? `${k.ipsActivas} IPS activas en vigilancia` : "IPS del territorio"}
              </p>
            </div>
          </div>
        </Button>
      </div>
    </div>
  );
}
