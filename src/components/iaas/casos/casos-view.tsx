"use client";

import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Archive,
  Biohazard,
  ChevronLeft,
  ChevronRight,
  Download,
  FileUp,
  Link2,
  MoreHorizontal,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  Unlink,
  Users,
  Eye,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import { useUiStore } from "@/lib/iaas/ui-store";
import { labelDiagnosticoIaas } from "@/lib/iaas/constants";
import { ESTADOS_EVALUACION } from "@/lib/iaas/remision-ins";
import {
  BadgeClasificacion,
  BadgeEstadoPaciente,
  EmptyState,
  PageHeader,
  StatCard,
  fmtFecha,
} from "@/components/iaas/shared";
import { CasoForm } from "./caso-form";
import { CasoDetallePanel } from "./caso-detalle";
import { BadgeEvaluacionIns } from "./caso-aislamientos";
import {
  edadTexto,
  etiquetaInsCorta,
  etiquetaPeorEstado,
  nombrePaciente,
  documentoTexto,
  type BroteRef,
  type CasoListItem,
  type IpsItem,
} from "./tipos";

const VACIO = "__sin_valor__";
const CASOS_POR_PAGINA = 20;

export default function CasosView() {
  const { setVista, abrirBrote } = useUiStore();
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();

  // ---------- Filtros ----------
  const [qInput, setQInput] = useState("");
  const [q, setQ] = useState("");
  const [filtroBrote, setFiltroBrote] = useState("TODOS"); // TODOS | SIN | CON | <broteId>
  const [filtroIps, setFiltroIps] = useState("TODAS");
  const [filtroFuente, setFiltroFuente] = useState("TODAS");
  const [filtroClasif, setFiltroClasif] = useState("TODAS");
  const [filtroEstado, setFiltroEstado] = useState("TODOS");
  const [filtroEtiquetaIns, setFiltroEtiquetaIns] = useState("TODAS");
  const [mostrarAnulados, setMostrarAnulados] = useState(false);
  const [pagina, setPagina] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => setQ(qInput.trim()), 350);
    return () => clearTimeout(t);
  }, [qInput]);

  // ---------- Consultas ----------
  const { data: casos, isLoading, error } = useQuery<CasoListItem[]>({
    queryKey: ["casos", q, filtroBrote, filtroIps, filtroFuente, filtroClasif, filtroEstado, filtroEtiquetaIns, mostrarAnulados],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (q) sp.set("q", q);
      if (filtroBrote !== "TODOS" && filtroBrote !== "CON") {
        if (filtroBrote === "SIN") sp.set("sinBrote", "true");
        else sp.set("broteId", filtroBrote);
      }
      if (filtroIps !== "TODAS") sp.set("ipsId", filtroIps);
      if (filtroFuente !== "TODAS") sp.set("fuente", filtroFuente);
      if (filtroClasif !== "TODAS") sp.set("tipoClasificacion", filtroClasif);
      if (filtroEstado !== "TODOS") sp.set("estadoPaciente", filtroEstado);
      if (filtroEtiquetaIns !== "TODAS") sp.set("etiquetaIns", filtroEtiquetaIns);
      if (mostrarAnulados) sp.set("mostrarAnulados", "true");
      const r = await fetch(`/api/casos?${sp.toString()}`);
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.error ?? "Error consultando los casos");
      return data as CasoListItem[];
    },
  });

  const { data: brotes } = useQuery<BroteRef[]>({
    queryKey: ["brotes"],
    queryFn: async () => {
      const r = await fetch("/api/brotes");
      if (!r.ok) throw new Error("Error consultando brotes");
      return (await r.json()) as BroteRef[];
    },
  });

  const { data: ipsActivas } = useQuery<IpsItem[]>({
    queryKey: ["ips", "activas"],
    queryFn: async () => {
      const r = await fetch("/api/ips?soloActivas=true");
      if (!r.ok) throw new Error("Error consultando IPS");
      return (await r.json()) as IpsItem[];
    },
  });

  // El filtro "Con brote vinculado" se resuelve en el cliente (la API no tiene el parámetro)
  const casosFiltrados = useMemo(
    () => (casos ?? []).filter((c) => filtroBrote !== "CON" || c.brote !== null),
    [casos, filtroBrote]
  );

  const stats = useMemo(
    () => ({
      total: casosFiltrados.length,
      infectados: casosFiltrados.filter((c) => c.tipoClasificacion === "INFECCION").length,
      colonizados: casosFiltrados.filter((c) => c.tipoClasificacion === "COLONIZACION").length,
      fallecidos: casosFiltrados.filter((c) => c.estadoPaciente === "FALLECIDO").length,
    }),
    [casosFiltrados]
  );

  const totalPaginas = Math.max(1, Math.ceil(casosFiltrados.length / CASOS_POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const casosPagina = casosFiltrados.slice(
    (paginaActual - 1) * CASOS_POR_PAGINA,
    paginaActual * CASOS_POR_PAGINA
  );

  // ---------- Diálogos ----------
  const [formAbierto, setFormAbierto] = useState(false);
  const [casoEditar, setCasoEditar] = useState<CasoListItem | null>(null);
  const [casoVerId, setCasoVerId] = useState<string | null>(null);
  const [casoVincular, setCasoVincular] = useState<CasoListItem | null>(null);
  const [broteDestino, setBroteDestino] = useState("");
  // Confirmación de motivo previa al envío (pertenencia al brote es sensible)
  const [vinculoPendiente, setVinculoPendiente] = useState<{ caso: CasoListItem; broteId: string | null } | null>(null);
  // Anulación (baja trazable) del caso
  const [casoAnular, setCasoAnular] = useState<CasoListItem | null>(null);

  const vincularMut = useMutation({
    mutationFn: async ({ caso, broteId, motivo }: { caso: CasoListItem; broteId: string | null; motivo: string }) => {
      // PUT con el caso completo (la API reemplaza los campos no enviados)
      const r = await fetchAudit(`/api/casos/${caso.id}`, "PUT", {
        responsable,
        motivo,
        body: { ...caso, broteId },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: (_d, vars) => {
      toast.success(
        vars.broteId ? "Caso vinculado al brote correctamente" : "Caso desvinculado; ahora es un caso individual"
      );
      queryClient.invalidateQueries({ queryKey: ["casos"] });
      queryClient.invalidateQueries({ queryKey: ["brotes"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      setCasoVincular(null);
      setVinculoPendiente(null);
      setBroteDestino("");
    },
    onError: (e: Error) => {
      setVinculoPendiente(null);
      toast.error(e.message);
    },
  });

  const anularMut = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      // Baja lógica trazable: el caso sale del conjunto activo pero conserva historial/UDA/reportes
      const r = await fetchAudit(`/api/casos/${id}`, "DELETE", { responsable, motivo });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as { anulado?: boolean; aviso?: string };
    },
    onSuccess: (data) => {
      toast.success("Caso retirado del conjunto activo", { description: data?.aviso });
      setCasoAnular(null);
      queryClient.invalidateQueries({ queryKey: ["casos"] });
      queryClient.invalidateQueries({ queryKey: ["brotes"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const broteDelFiltro = brotes?.find((b) => b.id === filtroBrote);

  /** Cambia un filtro y regresa a la primera página del listado */
  function cambiarFiltro(aplicar: (v: string) => void, valor: string) {
    aplicar(valor);
    setPagina(1);
  }

  return (
    <div>
      <PageHeader
        title="Casos IAAS"
        description="Matriz de caracterización de casos (Anexo 1 del protocolo INS 2024)."
      >
        <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => { setCasoEditar(null); setFormAbierto(true); }}>
          <Plus className="mr-2 h-4 w-4" /> Nuevo caso
        </Button>
        <Button variant="outline" onClick={() => window.open("/api/export/matriz/all", "_blank")}>
          <Download className="mr-2 h-4 w-4" /> Exportar matriz (Excel)
        </Button>
      </PageHeader>

      {/* Filtros */}
      <Card className="mb-4">
        <CardContent className="p-4">
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-7">
            <div className="relative xl:col-span-2">
              <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={qInput}
                onChange={(e) => {
                  setQInput(e.target.value);
                  setPagina(1);
                }}
                placeholder="Buscar por nombre, documento, ID del sistema de vigilancia o microorganismo…"
                className="pl-8"
                aria-label="Buscar casos"
              />
            </div>
            <Select value={filtroBrote} onValueChange={(v) => cambiarFiltro(setFiltroBrote, v)}>
              <SelectTrigger className="w-full" aria-label="Filtrar por brote">
                <SelectValue placeholder="Brote" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos los brotes</SelectItem>
                <SelectItem value="SIN">Casos individuales (sin brote)</SelectItem>
                <SelectItem value="CON">Con brote vinculado</SelectItem>
                {brotes?.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.codigo}
                    {b.microorganismo ? ` — ${b.microorganismo}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filtroIps} onValueChange={(v) => cambiarFiltro(setFiltroIps, v)}>
              <SelectTrigger className="w-full" aria-label="Filtrar por IPS">
                <SelectValue placeholder="IPS" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Todas las IPS</SelectItem>
                {ipsActivas?.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filtroFuente} onValueChange={(v) => cambiarFiltro(setFiltroFuente, v)}>
              <SelectTrigger className="w-full" aria-label="Filtrar por fuente">
                <SelectValue placeholder="Fuente" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Todas las fuentes</SelectItem>
                <SelectItem value="SIVIGILA">Sistema de vigilancia</SelectItem>
                <SelectItem value="MANUAL">Manual</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filtroEtiquetaIns} onValueChange={(v) => cambiarFiltro(setFiltroEtiquetaIns, v)}>
              <SelectTrigger className="w-full" aria-label="Filtrar por etiqueta de remisión al INS">
                <SelectValue placeholder="Etiqueta remisión INS" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Toda etiqueta INS</SelectItem>
                {ESTADOS_EVALUACION.map((e) => (
                  <SelectItem key={e.value} value={e.value}>
                    {etiquetaInsCorta(e.value)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Select value={filtroClasif} onValueChange={(v) => cambiarFiltro(setFiltroClasif, v)}>
                <SelectTrigger className="w-full" aria-label="Filtrar por clasificación">
                  <SelectValue placeholder="Clasificación" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODAS">Toda clasificación</SelectItem>
                  <SelectItem value="INFECCION">Infección</SelectItem>
                  <SelectItem value="COLONIZACION">Colonización</SelectItem>
                </SelectContent>
              </Select>
              <Select value={filtroEstado} onValueChange={(v) => cambiarFiltro(setFiltroEstado, v)}>
                <SelectTrigger className="w-full" aria-label="Filtrar por estado del paciente">
                  <SelectValue placeholder="Estado" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="TODOS">Todo estado</SelectItem>
                  <SelectItem value="HOSPITALIZADO">Hospitalizado</SelectItem>
                  <SelectItem value="EGRESADO">Egresado</SelectItem>
                  <SelectItem value="FALLECIDO">Fallecido</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          {(q !== "" ||
            filtroBrote !== "TODOS" ||
            filtroIps !== "TODAS" ||
            filtroFuente !== "TODAS" ||
            filtroClasif !== "TODAS" ||
            filtroEstado !== "TODOS" ||
            filtroEtiquetaIns !== "TODAS" ||
            mostrarAnulados) && (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">Filtros activos:</span>
              {q !== "" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">Búsqueda: “{q}”</Badge>
              )}
              {filtroBrote !== "TODOS" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                  {filtroBrote === "SIN"
                    ? "Sin brote"
                    : filtroBrote === "CON"
                      ? "Con brote"
                      : `Brote ${broteDelFiltro?.codigo ?? ""}`}
                </Badge>
              )}
              {filtroIps !== "TODAS" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                  IPS: {ipsActivas?.find((i) => i.id === filtroIps)?.nombre ?? ""}
                </Badge>
              )}
              {filtroFuente !== "TODAS" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                  Fuente: {filtroFuente === "SIVIGILA" ? "Sistema de vigilancia" : "Manual"}
                </Badge>
              )}
              {filtroClasif !== "TODAS" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                  {filtroClasif === "INFECCION" ? "Infección" : "Colonización"}
                </Badge>
              )}
              {filtroEstado !== "TODOS" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                  {filtroEstado === "HOSPITALIZADO" ? "Hospitalizados" : filtroEstado === "EGRESADO" ? "Egresados" : "Fallecidos"}
                </Badge>
              )}
              {filtroEtiquetaIns !== "TODAS" && (
                <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200">
                  Remisión INS: {etiquetaInsCorta(filtroEtiquetaIns)}
                </Badge>
              )}
              {mostrarAnulados && (
                <Badge variant="outline" className="bg-zinc-100 text-zinc-600 border-zinc-300">
                  Incluye casos anulados (bajas)
                </Badge>
              )}
              <Button
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs text-muted-foreground"
                onClick={() => {
                  setQInput("");
                  setQ("");
                  setFiltroBrote("TODOS");
                  setFiltroIps("TODAS");
                  setFiltroFuente("TODAS");
                  setFiltroClasif("TODAS");
                  setFiltroEstado("TODOS");
                  setFiltroEtiquetaIns("TODAS");
                  setMostrarAnulados(false);
                  setPagina(1);
                }}
              >
                Limpiar filtros
              </Button>
            </div>
          )}

          {/* Bajas lógicas: mostrar u ocultar los casos anulados */}
          <div className="mt-3 flex items-center justify-between gap-3 rounded-lg border border-zinc-200 bg-zinc-50/50 px-3 py-2">
            <div className="flex items-center gap-2.5">
              <Switch
                id="mostrar-anulados"
                checked={mostrarAnulados}
                onCheckedChange={(v) => {
                  setMostrarAnulados(v);
                  setPagina(1);
                }}
              />
              <Label htmlFor="mostrar-anulados" className="text-xs font-normal text-muted-foreground cursor-pointer">
                Mostrar casos anulados (bajas)
              </Label>
            </div>
            <span className="hidden sm:inline text-[11px] text-muted-foreground">
              Bajas lógicas conservadas con su historial, UDA y reportes
            </span>
          </div>
        </CardContent>
      </Card>

      {/* Resumen */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-4">
        {isLoading ? (
          [...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)
        ) : (
          <>
            <StatCard titulo="Total casos" valor={stats.total} detalle="Casos en el resultado actual" icono={<Users className="h-5 w-5" />} tono="teal" />
            <StatCard titulo="Infectados" valor={stats.infectados} detalle="Con enfermedad asociada" icono={<ShieldAlert className="h-5 w-5" />} tono="rose" />
            <StatCard titulo="Colonizados" valor={stats.colonizados} detalle="Portadores asintomáticos" icono={<Biohazard className="h-5 w-5" />} tono="teal" />
            <StatCard titulo="Fallecidos" valor={stats.fallecidos} detalle="Requieren UDA (Anexo 4)" icono={<ShieldAlert className="h-5 w-5" />} tono="rose" />
          </>
        )}
      </div>

      {/* Tabla */}
      {error ? (
        <EmptyState
          titulo="No fue posible cargar los casos"
          descripcion={error instanceof Error ? error.message : "Verifique la conexión con el servidor."}
        />
      ) : isLoading ? (
        <Card>
          <CardContent className="p-6 space-y-3">
            {[...Array(6)].map((_, i) => (
              <Skeleton key={i} className="h-12" />
            ))}
          </CardContent>
        </Card>
      ) : casosFiltrados.length === 0 ? (
        <EmptyState
          titulo="No hay casos que coincidan"
          descripcion={
            (casos ?? []).length === 0
              ? "Aún no hay casos registrados. Cree el primero de forma manual o importe los datos del evento desdel sistema de vigilancia."
              : "Ningún caso coincide con los filtros aplicados. Ajuste los criterios de búsqueda."
          }
          icono={<Users className="h-10 w-10" />}
          accion={
            <div className="flex flex-wrap justify-center gap-2">
              <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => { setCasoEditar(null); setFormAbierto(true); }}>
                <Plus className="mr-2 h-4 w-4" /> Nuevo caso
              </Button>
              <Button variant="outline" onClick={() => setVista("importar")}>
                <FileUp className="mr-2 h-4 w-4" /> Importar del sistema de vigilancia
              </Button>
            </div>
          }
        />
      ) : (
        <Card>
          <CardContent className="p-0">
            <div className="overflow-auto max-h-[600px] relative">
              <Table className="min-w-[1150px]">
                <TableHeader className="sticky top-0 z-10 bg-muted">
                  <TableRow>
                    <TableHead className="min-w-[190px]">Paciente</TableHead>
                    <TableHead className="whitespace-nowrap">Edad / Sexo</TableHead>
                    <TableHead className="hidden sm:table-cell min-w-[150px]">IPS</TableHead>
                    <TableHead className="hidden lg:table-cell">Servicio al diagnóstico</TableHead>
                    <TableHead className="hidden md:table-cell min-w-[160px]">Microorganismo</TableHead>
                    <TableHead className="hidden lg:table-cell min-w-[125px] whitespace-nowrap">Remisión INS</TableHead>
                    <TableHead className="hidden lg:table-cell min-w-[170px]">Dx IAAS</TableHead>
                    <TableHead>Clasificación</TableHead>
                    <TableHead className="min-w-[130px]">Brote</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="hidden xl:table-cell whitespace-nowrap">Inicio síntomas</TableHead>
                    <TableHead className="hidden md:table-cell">Fuente</TableHead>
                    <TableHead className="w-[50px] sticky right-0 bg-muted" aria-label="Acciones" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {casosPagina.map((c) => (
                    <TableRow
                      key={c.id}
                      className={`cursor-pointer hover:bg-teal-50/40 ${c.anulado ? "opacity-60" : ""}`}
                      onClick={() => setCasoVerId(c.id)}
                    >
                      <TableCell>
                        <p className="font-medium text-sm leading-tight">{nombrePaciente(c)}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <p className="text-xs text-muted-foreground font-mono">{documentoTexto(c) || "Sin documento"}</p>
                          {c.anulado && (
                            <Badge variant="outline" className="bg-zinc-100 text-zinc-600 border-zinc-300">
                              Anulado
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-sm whitespace-nowrap">
                        {edadTexto(c) || "—"}
                        {c.sexo && <span className="text-muted-foreground"> · {c.sexo}</span>}
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <p className="text-sm truncate max-w-[150px]">{c.ips?.nombre ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">{c.ips?.municipio ?? ""}</p>
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">{c.servicioDiagnostico ?? "—"}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <p className="text-sm">{c.microorganismo ?? "—"}</p>
                        {c.perfilResistencia && (
                          <p className="text-xs text-muted-foreground truncate max-w-[170px]">{c.perfilResistencia}</p>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        {c.aislamientos && c.aislamientos.length > 0 ? (
                          <BadgeEvaluacionIns estado={etiquetaPeorEstado(c.aislamientos) ?? ""} corto />
                        ) : (
                          <span className="text-sm text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell className="hidden lg:table-cell text-sm">{labelDiagnosticoIaas(c.diagnosticoIaas) || "—"}</TableCell>
                      <TableCell>
                        <BadgeClasificacion tipo={c.tipoClasificacion} />
                      </TableCell>
                      <TableCell>
                        {c.brote ? (
                          <button
                            className="font-mono text-xs font-semibold text-teal-700 hover:underline"
                            onClick={(e) => {
                              e.stopPropagation();
                              abrirBrote(c.brote!.id);
                            }}
                          >
                            {c.brote.codigo}
                          </button>
                        ) : (
                          <Badge variant="outline" className="bg-zinc-50 text-zinc-600 border-zinc-200">
                            Individual
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <BadgeEstadoPaciente estado={c.estadoPaciente} />
                      </TableCell>
                      <TableCell className="hidden xl:table-cell text-sm whitespace-nowrap">{fmtFecha(c.fechaInicioSintomas)}</TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge
                          variant="outline"
                          className={
                            c.fuente === "SIVIGILA"
                              ? "bg-teal-50 text-teal-700 border-teal-300"
                              : "bg-zinc-100 text-zinc-600 border-zinc-300"
                          }
                        >
                          {c.fuente === "SIVIGILA" ? "Sistema de vigilancia" : "Manual"}
                        </Badge>
                      </TableCell>
                      <TableCell className="sticky right-0 bg-background group-hover:bg-teal-50/40" onClick={(e) => e.stopPropagation()}>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" className="h-9 w-9" aria-label={`Acciones para ${nombrePaciente(c)}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-52">
                            <DropdownMenuItem onSelect={() => setCasoVerId(c.id)}>
                              <Eye className="mr-2 h-4 w-4" /> Ver detalle
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => { setCasoEditar(c); setFormAbierto(true); }}>
                              <Pencil className="mr-2 h-4 w-4" /> Editar
                            </DropdownMenuItem>
                            <DropdownMenuItem onSelect={() => { setCasoVincular(c); setBroteDestino(c.broteId ?? ""); }}>
                              <Link2 className="mr-2 h-4 w-4" /> {c.brote ? "Cambiar de brote" : "Vincular a brote"}
                            </DropdownMenuItem>
                            {c.brote && (
                              <DropdownMenuItem onSelect={() => setVinculoPendiente({ caso: c, broteId: null })}>
                                <Unlink className="mr-2 h-4 w-4" /> Desvincular del brote
                              </DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              className="text-rose-700 focus:text-rose-700 focus:bg-rose-50"
                              onSelect={() => setCasoAnular(c)}
                            >
                              <Archive className="mr-2 h-4 w-4" /> Anular caso (baja trazable)
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Paginación */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-2 border-t px-4 py-3">
              <p className="text-xs text-muted-foreground">
                Mostrando {casosFiltrados.length === 0 ? 0 : (paginaActual - 1) * CASOS_POR_PAGINA + 1}–
                {Math.min(paginaActual * CASOS_POR_PAGINA, casosFiltrados.length)} de {casosFiltrados.length} casos
              </p>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={paginaActual <= 1}
                  onClick={() => setPagina((p) => Math.max(1, p - 1))}
                  className="min-h-[36px]"
                >
                  <ChevronLeft className="mr-1 h-4 w-4" /> Anterior
                </Button>
                <span className="text-xs text-muted-foreground whitespace-nowrap">
                  Página {paginaActual} de {totalPaginas}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={paginaActual >= totalPaginas}
                  onClick={() => setPagina((p) => p + 1)}
                  className="min-h-[36px]"
                >
                  Siguiente <ChevronRight className="ml-1 h-4 w-4" />
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Formulario de creación / edición */}
      <CasoForm
        abierto={formAbierto}
        onCerrar={() => setFormAbierto(false)}
        caso={casoEditar}
        brotes={brotes ?? []}
        ipsOpciones={ipsActivas ?? []}
      />

      {/* Detalle de solo lectura */}
      <CasoDetallePanel casoId={casoVerId} abierto={!!casoVerId} onCerrar={() => setCasoVerId(null)} />

      {/* Vincular a brote */}
      <Dialog
        open={!!casoVincular}
        onOpenChange={(o) => {
          if (!o) {
            setCasoVincular(null);
            setBroteDestino("");
          }
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Vincular a brote</DialogTitle>
            <DialogDescription>
              Seleccione el brote al cual se vinculará el caso de {casoVincular ? nombrePaciente(casoVincular) : ""}.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="brote-destino">Brote en investigación</Label>
            <Select value={broteDestino} onValueChange={setBroteDestino}>
              <SelectTrigger id="brote-destino" className="w-full">
                <SelectValue placeholder="Seleccione un brote" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={VACIO}>Sin brote (caso individual)</SelectItem>
                {(brotes ?? []).map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.codigo} — {b.microorganismo ?? "En estudio"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {casoVincular?.brote && broteDestino !== casoVincular.brote.id && broteDestino !== VACIO && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2.5">
                El caso cambiará del brote {casoVincular.brote.codigo} al brote seleccionado.
              </p>
            )}
            {casoVincular?.brote && broteDestino === VACIO && (
              <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2.5">
                El caso quedará como caso individual, desvinculado del brote {casoVincular.brote.codigo}.
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => { setCasoVincular(null); setBroteDestino(""); }} disabled={vincularMut.isPending}>
              Cancelar
            </Button>
            <Button
              className="bg-teal-600 hover:bg-teal-700"
              disabled={vincularMut.isPending || !casoVincular || broteDestino === ""}
              onClick={() =>
                casoVincular &&
                setVinculoPendiente({ caso: casoVincular, broteId: broteDestino === VACIO ? null : broteDestino })
              }
            >
              {vincularMut.isPending ? "Vinculando…" : "Vincular caso"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Motivo del vínculo / desvinculación (pertenencia al brote: campo sensible) */}
      <DialogoMotivo
        open={vinculoPendiente !== null}
        onOpenChange={(o) => !o && setVinculoPendiente(null)}
        titulo={vinculoPendiente?.broteId ? "Motivo del vínculo al brote" : "Motivo de la desvinculación del brote"}
        descripcion={
          vinculoPendiente?.broteId
            ? "La pertenencia de un caso a un brote es información sensible: describe por qué el caso entra a la investigación."
            : "El caso quedará como caso individual; la salida de la investigación queda registrada con su motivo."
        }
        textoBoton={vinculoPendiente?.broteId ? "Vincular con motivo" : "Desvincular con motivo"}
        cargando={vincularMut.isPending}
        onConfirmar={(motivo) => {
          if (vinculoPendiente) {
            vincularMut.mutate({ caso: vinculoPendiente.caso, broteId: vinculoPendiente.broteId, motivo });
          }
        }}
      />

      {/* Anular caso (baja lógica trazable) */}
      <DialogoMotivo
        open={casoAnular !== null}
        onOpenChange={(o) => !o && setCasoAnular(null)}
        titulo="Anular caso del conjunto activo"
        descripcion={
          "Se retira de la matriz de caracterización el caso de " +
          (casoAnular ? nombrePaciente(casoAnular) : "") +
          ". Es una baja lógica trazable: el historial de cambios, la unidad de análisis (UDA) y los reportes emitidos se conservan."
        }
        textoBoton="Anular caso"
        tonoBoton="destructive"
        cargando={anularMut.isPending}
        onConfirmar={(motivo) => {
          if (casoAnular) anularMut.mutate({ id: casoAnular.id, motivo });
        }}
      />
    </div>
  );
}
