"use client";

// Vista de brotes: lista con filtros y resumen, o el detalle del brote activo
// (seleccionado desde el dashboard, alertas o la propia lista).
import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  Biohazard,
  CheckCircle2,
  FileSpreadsheet,
  MoreVertical,
  Plus,
  RotateCcw,
  Search,
  TrendingUp,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ESTADOS_BROTE } from "@/lib/iaas/constants";
import {
  BadgeEstadoBrote,
  EmptyState,
  fmtFecha,
  fmtPorcentaje,
  PageHeader,
  StatCard,
} from "@/components/iaas/shared";
import { useUiStore } from "@/hooks/ui-store";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/hooks/cliente-audit";
import { apiGet, type BroteLista, type IpsLista } from "./tipos";
import BroteDetail from "./brote-detail";
import BroteForm from "./brote-form";

const TODAS = "todas";
const TODAS_IPS = "todas";
const TODOS_ANIOS = "todos";

/** Abrevia un perfil de resistencia para la columna de la tabla */
function perfilCorto(perfil?: string | null): string {
  if (!perfil) return "";
  const sigla = perfil.match(/\(([^)]+)\)/);
  if (sigla) return sigla[1];
  return perfil.length > 26 ? `${perfil.slice(0, 25)}…` : perfil;
}

export default function BrotesView() {
  const broteActivoId = useUiStore((s) => s.broteActivoId);

  if (broteActivoId) {
    return <BroteDetail broteId={broteActivoId} />;
  }
  return <ListaBrotes />;
}

function ListaBrotes() {
  const abrirBrote = useUiStore((s) => s.abrirBrote);
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();

  const [estado, setEstado] = useState(TODAS);
  const [ipsId, setIpsId] = useState(TODAS_IPS);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaDebounce, setBusquedaDebounce] = useState("");
  const [anio, setAnio] = useState(TODOS_ANIOS);
  const [mostrarAnulados, setMostrarAnulados] = useState(false);
  const [creando, setCreando] = useState(false);
  const [anulando, setAnulando] = useState<BroteLista | null>(null);

  const anios = useMemo(() => {
    const actual = new Date().getFullYear();
    return [0, 1, 2, 3].map((i) => actual - i);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setBusquedaDebounce(busqueda), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const hayFiltros =
    estado !== TODAS || ipsId !== TODAS_IPS || busquedaDebounce !== "" || anio !== TODOS_ANIOS;

  const {
    data: brotes,
    isLoading,
    error,
    refetch,
  } = useQuery<BroteLista[]>({
    queryKey: ["brotes", estado, ipsId, busquedaDebounce, anio, mostrarAnulados],
    queryFn: () => {
      const sp = new URLSearchParams();
      if (estado !== TODAS) sp.set("estado", estado);
      if (ipsId !== TODAS_IPS) sp.set("ipsId", ipsId);
      if (busquedaDebounce) sp.set("q", busquedaDebounce);
      if (anio !== TODOS_ANIOS) sp.set("anio", anio);
      if (mostrarAnulados) sp.set("mostrarAnulados", "true");
      const qs = sp.toString();
      return apiGet<BroteLista[]>(`/api/brotes${qs ? `?${qs}` : ""}`);
    },
  });

  const { data: ipsList } = useQuery<IpsLista[]>({
    queryKey: ["ips-activas"],
    queryFn: () => apiGet<IpsLista[]>("/api/ips?soloActivas=true"),
  });

  // Baja trazable: anulación lógica si hay dependientes, baja física si está vacío.
  // En ambos casos la respuesta trae un aviso para el usuario.
  const anular = useMutation({
    mutationFn: async ({ brote, motivo }: { brote: BroteLista; motivo: string }) => {
      const r = await fetchAudit(`/api/brotes/${brote.id}`, "DELETE", { responsable, motivo });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as { anulado?: boolean; eliminado?: boolean; aviso?: string };
    },
    onSuccess: (data, vars) => {
      toast.success(
        data?.anulado
          ? `Brote ${vars.brote.codigo} anulado (baja lógica)`
          : `Brote ${vars.brote.codigo} eliminado`,
        {
          description: data?.aviso,
        },
      );
      qc.invalidateQueries({ queryKey: ["brotes"] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
      qc.invalidateQueries({ queryKey: ["alertas"] });
      qc.invalidateQueries({ queryKey: ["casos"] });
      setAnulando(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const limpiarFiltros = () => {
    setEstado(TODAS);
    setIpsId(TODAS_IPS);
    setBusqueda("");
    setBusquedaDebounce("");
    setAnio(TODOS_ANIOS);
    setMostrarAnulados(false);
  };

  // Resumen calculado sobre el resultado del mismo query
  const resumen = useMemo(() => {
    const lista = brotes ?? [];
    const activos = lista.filter((b) => b.estado !== "CERRADO" && b.estado !== "DESCARTADO");
    const infectados = lista.reduce((a, b) => a + b.indicadores.infectados, 0);
    const tasas = activos
      .map((b) => b.indicadores.tasaAtaque)
      .filter((t): t is number => t !== null);
    const tasaPromedio = tasas.length > 0 ? tasas.reduce((a, t) => a + t, 0) / tasas.length : null;
    return {
      activos: activos.length,
      infectados,
      tasaPromedio,
      cerrados: lista.filter((b) => b.estado === "CERRADO").length,
    };
  }, [brotes]);

  if (error) {
    return (
      <div>
        <PageHeader
          title="Brotes"
          description="Gestión e investigación de brotes de IAAS según los componentes del protocolo INS 2024."
        />
        <EmptyState
          titulo="No fue posible cargar los brotes"
          descripcion="Verifique que el servidor esté respondiendo e intente de nuevo."
          accion={<Button onClick={() => refetch()}>Reintentar</Button>}
        />
      </div>
    );
  }

  const renderFilasBrotes = (brotes: BroteLista[]) => (
    <TableBody>
      {brotes.map((b) => {
        const pctChecklist =
          b.checklistTotal > 0 ? (b.checklistCompletados / b.checklistTotal) * 100 : 0;
        return (
          <TableRow
            key={b.id}
            className={`cursor-pointer hover:bg-teal-50/40 ${b.anulado ? "opacity-60" : ""}`}
            onClick={() => abrirBrote(b.id)}
          >
            <TableCell className="font-mono text-xs font-semibold text-teal-800 whitespace-nowrap">
              <span className="inline-flex items-center gap-1.5">
                {b.codigo}
                {b.anulado && (
                  <Badge
                    variant="outline"
                    className="bg-zinc-100 text-zinc-600 border-zinc-300 font-sans"
                  >
                    Anulado
                  </Badge>
                )}
              </span>
            </TableCell>
            <TableCell>
              <p className="font-medium text-sm truncate max-w-[220px]">{b.ips.nombre}</p>
              <p className="text-xs text-muted-foreground">
                {b.servicioPrincipal ?? "Servicio sin definir"}
              </p>
            </TableCell>
            <TableCell className="hidden md:table-cell">
              <p className="text-sm">{b.microorganismo ?? "En estudio"}</p>
              {b.perfilResistencia && (
                <p
                  className="text-xs text-muted-foreground truncate max-w-[200px]"
                  title={b.perfilResistencia}
                >
                  {perfilCorto(b.perfilResistencia)}
                </p>
              )}
            </TableCell>
            <TableCell className="text-center text-sm whitespace-nowrap">
              <span className="font-semibold text-rose-700">{b.indicadores.infectados}</span>
              <span className="text-muted-foreground"> / {b.indicadores.colonizados}</span>
            </TableCell>
            <TableCell className="text-center text-sm hidden sm:table-cell">
              {fmtPorcentaje(b.indicadores.tasaAtaque)}
            </TableCell>
            <TableCell className="text-center text-sm hidden lg:table-cell">
              {b.indicadores.fallecidos > 0 ? (
                <span className="font-semibold text-rose-700">{b.indicadores.fallecidos}</span>
              ) : (
                <span className="text-muted-foreground">0</span>
              )}
            </TableCell>
            <TableCell className="hidden xl:table-cell">
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium tabular-nums whitespace-nowrap">
                  {b.checklistCompletados}/{b.checklistTotal}
                </span>
                <div
                  className="h-1.5 w-14 rounded-full bg-zinc-200 overflow-hidden"
                  aria-hidden="true"
                >
                  <div className="h-full bg-teal-600" style={{ width: `${pctChecklist}%` }} />
                </div>
              </div>
            </TableCell>
            <TableCell className="text-center text-sm hidden md:table-cell">
              <span className="inline-flex items-center justify-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
                {b.totalSitreps}
              </span>
            </TableCell>
            <TableCell>
              <BadgeEstadoBrote estado={b.estado} />
            </TableCell>
            <TableCell className="hidden lg:table-cell text-sm whitespace-nowrap">
              {fmtFecha(b.fechaIdentificacion)}
            </TableCell>
            <TableCell onClick={(e) => e.stopPropagation()}>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-8 w-8"
                    aria-label={`Acciones del brote ${b.codigo}`}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => abrirBrote(b.id)}>
                    Investigar brote
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    className="text-rose-700 focus:text-rose-700"
                    onClick={() => setAnulando(b)}
                  >
                    <Archive className="mr-2 h-4 w-4" /> Anular brote (baja trazable)
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        );
      })}
    </TableBody>
  );

  const renderConfirmarBaja = () => (
    <DialogoMotivo
      open={anulando !== null}
      onOpenChange={(v) => !v && setAnulando(null)}
      titulo={`Anular brote ${anulando?.codigo ?? ""} (baja trazable)`}
      descripcion={
        "Si el brote tiene casos, SITREP, medidas o unidades de análisis asociadas se aplicará una anulación lógica: nada se elimina y los reportes emitidos se conservan. Solo un brote sin dependientes permite baja física."
      }
      textoBoton="Anular brote"
      tonoBoton="destructive"
      cargando={anular.isPending}
      onConfirmar={(motivo) => {
        if (anulando) anular.mutate({ brote: anulando, motivo });
      }}
    />
  );

  return (
    <div>
      <PageHeader
        title="Brotes"
        description="Gestión e investigación de brotes de infecciones asociadas a la atención en salud según los componentes del protocolo INS 2024."
      >
        <Button variant="outline" asChild>
          <a href="/api/export/matriz/all" download>
            <FileSpreadsheet className="mr-2 h-4 w-4" /> Matriz general (todos los casos)
          </a>
        </Button>
        <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => setCreando(true)}>
          <Plus className="mr-2 h-4 w-4" /> Nuevo brote
        </Button>
      </PageHeader>

      {/* Resumen */}
      <div className="grid gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        {isLoading || !brotes ? (
          [...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard
              titulo="Brotes activos"
              valor={resumen.activos}
              detalle={`${brotes.length} brotes en total`}
              icono={<Biohazard className="h-5 w-5" />}
              tono="teal"
            />
            <StatCard
              titulo="Infectados acumulados"
              valor={resumen.infectados}
              detalle="En los brotes del listado actual"
              icono={<Users className="h-5 w-5" />}
              tono="orange"
            />
            <StatCard
              titulo="Tasa de ataque promedio"
              valor={fmtPorcentaje(resumen.tasaPromedio)}
              detalle="Brotes activos con expuestos registrados"
              icono={<TrendingUp className="h-5 w-5" />}
              tono="amber"
            />
            <StatCard
              titulo="Brotes cerrados"
              valor={resumen.cerrados}
              detalle="Cierre: 4 semanas sin casos"
              icono={<CheckCircle2 className="h-5 w-5" />}
              tono="emerald"
            />
          </>
        )}
      </div>

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1 min-w-0">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Buscar por código, microorganismo, servicio o IPS…"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            aria-label="Buscar brotes"
          />
        </div>
        <div className="grid grid-cols-2 sm:flex gap-3">
          <Select value={estado} onValueChange={setEstado}>
            <SelectTrigger className="w-full sm:w-44" aria-label="Filtrar por estado">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS}>Todos los estados</SelectItem>
              {ESTADOS_BROTE.map((e) => (
                <SelectItem key={e.value} value={e.value}>
                  {e.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={ipsId} onValueChange={setIpsId}>
            <SelectTrigger className="w-full sm:w-52" aria-label="Filtrar por IPS">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODAS_IPS}>Todas las IPS</SelectItem>
              {(ipsList ?? []).map((i) => (
                <SelectItem key={i.id} value={i.id}>
                  {i.nombre}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={anio} onValueChange={setAnio}>
            <SelectTrigger className="w-full sm:w-32" aria-label="Filtrar por año">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={TODOS_ANIOS}>Todos los años</SelectItem>
              {anios.map((a) => (
                <SelectItem key={a} value={String(a)}>
                  {a}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {hayFiltros && (
            <Button
              variant="ghost"
              onClick={limpiarFiltros}
              className="text-teal-700 hover:text-teal-800 hover:bg-teal-50"
            >
              <RotateCcw className="mr-2 h-4 w-4" /> Limpiar
            </Button>
          )}
        </div>
      </div>

      {/* Bajas lógicas: incluir o no los brotes anulados en el listado */}
      <div className="mb-4 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2">
        <div className="flex items-center gap-2.5">
          <Switch
            id="brotes-mostrar-anulados"
            checked={mostrarAnulados}
            onCheckedChange={setMostrarAnulados}
          />
          <Label
            htmlFor="brotes-mostrar-anulados"
            className="text-xs font-normal text-muted-foreground cursor-pointer"
          >
            Mostrar brotes anulados (bajas)
          </Label>
        </div>
        <span className="hidden sm:inline text-[11px] text-muted-foreground">
          Brotes con investigación se anulan conservando casos, SITREP y UDA
        </span>
      </div>

      {/* Tabla */}
      {isLoading || !brotes ? (
        <div className="rounded-lg border bg-card space-y-3 p-4">
          {[...Array(5)].map((_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : brotes.length === 0 ? (
        <EmptyState
          icono={<Biohazard className="h-8 w-8" />}
          titulo={
            hayFiltros ? "Ningún brote coincide con los filtros" : "Aún no hay brotes registrados"
          }
          descripcion={
            hayFiltros
              ? "Ajuste los filtros de estado, IPS o búsqueda para encontrar el brote."
              : "Registre el primer brote del territorio o importe los casos del sistema de vigilancia para iniciar la vigilancia."
          }
          accion={
            hayFiltros ? (
              <Button variant="outline" onClick={limpiarFiltros}>
                <RotateCcw className="mr-2 h-4 w-4" /> Limpiar filtros
              </Button>
            ) : (
              <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => setCreando(true)}>
                <Plus className="mr-2 h-4 w-4" /> Registrar brote
              </Button>
            )
          }
        />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Código</TableHead>
                <TableHead>IPS / Servicio</TableHead>
                <TableHead className="hidden md:table-cell">Microorganismo</TableHead>
                <TableHead className="text-center">Casos</TableHead>
                <TableHead className="text-center hidden sm:table-cell">Tasa ataque</TableHead>
                <TableHead className="text-center hidden lg:table-cell">Fallecidos</TableHead>
                <TableHead className="hidden xl:table-cell">Checklist</TableHead>
                <TableHead className="text-center hidden md:table-cell">SITREP</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="hidden lg:table-cell">Identificado</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            {renderFilasBrotes(brotes)}
          </Table>
        </div>
      )}

      {/* Crear brote (montaje condicional: estado inicial limpio) */}
      {creando && <BroteForm key="nuevo" open={creando} onOpenChange={setCreando} brote={null} />}

      {/* Baja trazable del brote: motivo obligatorio antes del envío */}
      {renderConfirmarBaja()}
    </div>
  );
}
