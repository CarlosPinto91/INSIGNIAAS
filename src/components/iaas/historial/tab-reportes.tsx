"use client";

// ============================================================================
// QUINTA REFORMA — Tab 4: Reportes emitidos
// ============================================================================
// Archivos e instantáneas conservados de cada emisión. La descarga sirve los
// bytes exactos (checksum verificado); anular conserva el documento histórico;
// rectificar crea una versión nueva desde los datos actuales.

import {
  Button,
  Input,
  Label,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controles";
import { CargaHistorial } from "../carga";
import { useMemo, useState } from "react";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Download,
  FileDown,
  FileText,
  Loader2,
  MoreHorizontal,
  RotateCcw,
  SearchX,
  Ban,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { fetchAudit, leerError, useResponsableStore } from "@/hooks/cliente-audit";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { EmptyState, fmtFechaHora } from "@/components/iaas/shared";
import { CLASES_SCROLL, fmtBytes, normalizarNombreResponsable, useDebouncedValue } from "./formato";
import type { ReporteEmitidoItem, RespuestaRectificar, RespuestaReportesEmitidos } from "./tipos";

const OPCIONES_TIPO = ["SITREP", "CAPSULA", "UDA", "MATRIZ"] as const;
const OPCIONES_ESTADO = ["EMITIDO", "ANULADO", "RECTIFICADO"] as const;

// ---------------------------------------------------------------------------
// Badges
// ---------------------------------------------------------------------------
const CLASES_TIPO: Record<string, string> = {
  SITREP: "bg-teal-100 text-teal-800 border-teal-300",
  CAPSULA: "bg-amber-50 text-amber-800 border-amber-300",
  UDA: "bg-rose-50 text-rose-700 border-rose-300",
  MATRIZ: "bg-emerald-50 text-emerald-800 border-emerald-300",
};

function BadgeTipoReporte({ tipo }: { tipo: string }) {
  return (
    <Badge
      variant="outline"
      className={CLASES_TIPO[tipo] ?? "bg-zinc-100 text-zinc-700 border-zinc-300"}
    >
      {tipo}
    </Badge>
  );
}

function BadgeEstadoReporte({ reporte }: { reporte: ReporteEmitidoItem }) {
  if (reporte.estado === "EMITIDO")
    return (
      <Badge variant="outline" className="bg-emerald-50 text-emerald-800 border-emerald-300">
        Emitido
      </Badge>
    );
  if (reporte.estado === "ANULADO")
    return (
      <Badge
        variant="outline"
        className="bg-rose-50 text-rose-700 border-rose-400"
        title={reporte.motivoAnulacion ?? undefined}
      >
        Anulado
      </Badge>
    );
  return (
    <Badge variant="outline" className="bg-zinc-100 text-zinc-700 border-zinc-300">
      Rectificado
    </Badge>
  );
}

// ---------------------------------------------------------------------------
// Render legible de la instantánea (pares clave-valor anidados)
// ---------------------------------------------------------------------------
const ETIQUETAS_CLAVE_INSTANTANEA: Record<string, string> = {
  universo: "Universo",
  corte: "Corte",
  clasificacionesUtilizadas: "Clasificaciones utilizadas",
  indicadores: "Indicadores",
  advertencias: "Advertencias",
  _meta: "Metadatos de la emisión",
};

function esPrimitivo(v: unknown): boolean {
  return v === null || v === undefined || typeof v !== "object";
}

function HojaValor({ v }: { v: unknown }) {
  if (v === null || v === undefined)
    return <span className="font-mono text-xs text-zinc-400 italic">null</span>;
  if (typeof v === "boolean" || typeof v === "number")
    return <span className="font-mono text-xs">{String(v)}</span>;
  const s = String(v);
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(s)) return <span>{fmtFechaHora(s)}</span>;
  if (s === "") return <span className="font-mono text-xs">&quot;&quot;</span>;
  return <span className="break-words">{s}</span>;
}

function TablaPares({ datos, nivel = 0 }: { datos: Record<string, unknown>; nivel?: number }) {
  return (
    <dl
      className={`divide-y divide-dashed rounded-md border ${
        nivel === 0 ? "border-zinc-200" : "border-zinc-200 bg-muted/20"
      }`}
    >
      {Object.entries(datos).map(([k, v]) => (
        <div key={k} className="grid grid-cols-1 gap-1 px-3 py-2 sm:grid-cols-[190px_1fr] sm:gap-3">
          <dt className="text-xs font-medium text-muted-foreground">
            {ETIQUETAS_CLAVE_INSTANTANEA[k] ?? k}
          </dt>
          <dd className="min-w-0 text-sm">
            <ValorNodo v={v} nivel={nivel + 1} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

function ValorNodo({ v, nivel }: { v: unknown; nivel: number }) {
  if (nivel > 3 && !esPrimitivo(v)) {
    return (
      <pre className="overflow-x-auto rounded bg-muted/40 p-2 font-mono text-[11px]">
        {JSON.stringify(v, null, 2)}
      </pre>
    );
  }
  if (esPrimitivo(v)) return <HojaValor v={v} />;
  if (Array.isArray(v)) {
    if (v.every(esPrimitivo)) {
      return (
        <ul className="list-disc space-y-0.5 pl-4 text-sm">
          {v.map((el, i) => (
            <li key={i}>
              <HojaValor v={el} />
            </li>
          ))}
        </ul>
      );
    }
    return (
      <div className="space-y-2">
        {v.map((el, i) => (
          <div key={i} className="rounded-md border border-zinc-200 bg-muted/10 p-2">
            <p className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted-foreground">
              Elemento {i + 1}
            </p>
            {esPrimitivo(el) ? (
              <HojaValor v={el} />
            ) : (
              <TablaPares datos={el as Record<string, unknown>} nivel={nivel + 1} />
            )}
          </div>
        ))}
      </div>
    );
  }
  return <TablaPares datos={v as Record<string, unknown>} nivel={nivel} />;
}

function parseInstantanea(json: string | null): Record<string, unknown> | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Tab
// ---------------------------------------------------------------------------
export default function TabReportes() {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();

  const [tipo, setTipo] = useState("todas");
  const [estado, setEstado] = useState("todas");
  const [qInput, setQInput] = useState("");
  const q = useDebouncedValue(qInput, 350);

  const [instantaneaReporte, setInstantaneaReporte] = useState<ReporteEmitidoItem | null>(null);
  const [anularObjetivo, setAnularObjetivo] = useState<ReporteEmitidoItem | null>(null);
  const [rectificarObjetivo, setRectificarObjetivo] = useState<ReporteEmitidoItem | null>(null);
  const [rectificado, setRectificado] = useState<RespuestaRectificar | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const { data, isLoading, isError, error, isFetching } = useQuery<RespuestaReportesEmitidos>({
    queryKey: ["reportes-emitidos", tipo, estado, q],
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (tipo !== "todas") sp.set("tipo", tipo);
      if (estado !== "todas") sp.set("estado", estado);
      if (q.trim() !== "") sp.set("q", q.trim());
      const r = await fetch(`/api/reportes-emitidos?${sp.toString()}`);
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    placeholderData: keepPreviousData,
  });

  const reportes = useMemo(() => data?.reportes ?? [], [data]);

  const descargarNuevaVersion = (id: string) =>
    window.open(`/api/reportes-emitidos/${id}/descargar`, "_blank");

  const anularMut = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      const r = await fetchAudit(`/api/reportes-emitidos/${id}/anular`, "POST", {
        responsable: normalizarNombreResponsable(responsable),
        body: { motivo },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    onSuccess: (_data, vars) => {
      setAnularObjetivo(null);
      setErrorAccion(null);
      toast.success("Emisión anulada", {
        description:
          "El documento histórico se conserva con su estado y el fundamento de la anulación.",
      });
      // Si la vista previa abierta era del reporte anulado, refrescarla
      if (instantaneaReporte?.id === vars.id) setInstantaneaReporte(null);
      queryClient.invalidateQueries({ queryKey: ["reportes-emitidos"] });
      queryClient.invalidateQueries({ queryKey: ["auditoria"] });
    },
    onError: (e) => setErrorAccion(e instanceof Error ? e.message : "Error anulando la emisión"),
  });

  const rectificarMut = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      const r = await fetchAudit(`/api/reportes-emitidos/${id}/rectificar`, "POST", {
        responsable: normalizarNombreResponsable(responsable),
        body: { motivo },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json() as Promise<RespuestaRectificar>;
    },
    onSuccess: (data) => {
      setRectificarObjetivo(null);
      setErrorAccion(null);
      setRectificado(data);
      toast.success("Versión rectificada emitida", {
        description: `Nueva versión v${data.versionNueva}. El original conserva sus archivos con estado RECTIFICADO.`,
        action: {
          label: "Descargar",
          onClick: () => descargarNuevaVersion(data.nuevaEmisionId),
        },
      });
      queryClient.invalidateQueries({ queryKey: ["reportes-emitidos"] });
      queryClient.invalidateQueries({ queryKey: ["auditoria"] });
    },
    onError: (e) =>
      setErrorAccion(e instanceof Error ? e.message : "Error rectificando la emisión"),
  });

  const instantanea = parseInstantanea(instantaneaReporte?.instantanea ?? null);

  const renderListadoReportes = () => (
    <CardContent className="p-0">
      <div className={`max-h-[600px] overflow-y-auto ${CLASES_SCROLL}`}>
        <div className="min-w-[1050px]">
          <Table>
            <caption className="sr-only">
              Reportes emitidos con archivo e instantánea conservados
            </caption>
            <TableHeader>
              <TableRow className="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_var(--border)]">
                <TableHead className="w-[150px]">Fecha emisión</TableHead>
                <TableHead className="w-[100px]">Tipo</TableHead>
                <TableHead className="min-w-[220px]">Título</TableHead>
                <TableHead className="w-[110px]">Brote</TableHead>
                <TableHead className="w-[150px]">Versión</TableHead>
                <TableHead className="w-[120px]">Estado</TableHead>
                <TableHead className="w-[140px]">Emitido por</TableHead>
                <TableHead className="w-[90px]">Generación</TableHead>
                <TableHead className="w-[90px]">Tamaño</TableHead>
                <TableHead className="w-[70px] text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {reportes.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10} className="p-6">
                    <EmptyState
                      icono={<SearchX className="h-8 w-8" />}
                      titulo="No hay reportes emitidos que coincidan"
                      descripcion="Los reportes se archivan al emitirlos desde el expediente (SITREP, cápsula, UDA o matriz)."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                reportes.map((r) => {
                  const vinculado = r.rectificaAId
                    ? reportes.find((x) => x.id === r.rectificaAId)
                    : null;
                  return (
                    <TableRow key={r.id}>
                      <TableCell className="whitespace-nowrap text-xs">
                        {fmtFechaHora(r.createdAt)}
                      </TableCell>
                      <TableCell>
                        <BadgeTipoReporte tipo={r.tipo} />
                      </TableCell>
                      <TableCell>
                        <span
                          className="block max-w-[260px] truncate text-xs font-medium"
                          title={r.titulo}
                        >
                          {r.titulo}
                        </span>
                        <span
                          className="block max-w-[260px] truncate text-[11px] text-muted-foreground"
                          title={r.nombreArchivo}
                        >
                          {r.nombreArchivo}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">{r.broteCodigo ?? "—"}</TableCell>
                      <TableCell className="text-xs">
                        <span className="font-mono font-medium">v{r.version}</span>
                        {r.rectificaAId && (
                          <span className="block text-[11px] text-muted-foreground">
                            rectifica a v{vinculado ? vinculado.version : r.version - 1}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <BadgeEstadoReporte reporte={r} />
                      </TableCell>
                      <TableCell className="max-w-[140px]">
                        <span className="block truncate text-xs" title={r.emitidoPor}>
                          {r.emitidoPor}
                        </span>
                      </TableCell>
                      <TableCell>
                        <Badge variant="outline" className="bg-zinc-100 text-zinc-700">
                          G{r.generacion}
                        </Badge>
                      </TableCell>
                      <TableCell className="whitespace-nowrap text-xs">
                        {fmtBytes(r.tamanoBytes)}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-11 w-11"
                              aria-label={`Acciones para el reporte ${r.titulo}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-64">
                            <DropdownMenuLabel>Acciones sobre la emisión</DropdownMenuLabel>
                            <DropdownMenuItem
                              onClick={() =>
                                window.open(`/api/reportes-emitidos/${r.id}/descargar`, "_blank")
                              }
                            >
                              <FileDown className="mr-2 h-4 w-4" /> Descargar (bytes conservados)
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => setInstantaneaReporte(r)}>
                              <FileText className="mr-2 h-4 w-4" /> Ver instantánea
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              disabled={r.estado === "ANULADO"}
                              onClick={() => setAnularObjetivo(r)}
                              className="text-rose-700 focus:text-rose-800"
                            >
                              <Ban className="mr-2 h-4 w-4" /> Anular emisión…
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              disabled={r.estado === "ANULADO"}
                              onClick={() => setRectificarObjetivo(r)}
                            >
                              <RotateCcw className="mr-2 h-4 w-4" /> Rectificar (nueva versión desde
                              datos actuales)…
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      {isFetching && (
        <p
          className="flex items-center gap-2 border-t p-2 text-xs text-muted-foreground"
          aria-live="polite"
        >
          <Loader2 className="h-3 w-3 animate-spin" /> Actualizando…
        </p>
      )}
    </CardContent>
  );

  const renderDetalleReporte = () => (
    <Sheet
      open={instantaneaReporte !== null}
      onOpenChange={(o) => !o && setInstantaneaReporte(null)}
    >
      <SheetContent side="right" className={`w-full sm:max-w-lg overflow-y-auto ${CLASES_SCROLL}`}>
        {instantaneaReporte && (
          <>
            <SheetHeader className="pb-2">
              <SheetTitle className="flex flex-wrap items-center gap-2">
                <BadgeTipoReporte tipo={instantaneaReporte.tipo} />
                <span className="text-base">v{instantaneaReporte.version}</span>
              </SheetTitle>
              <SheetDescription>
                Instantánea conservada al emitir: {instantaneaReporte.titulo}
                {instantaneaReporte.broteCodigo ? ` · Brote ${instantaneaReporte.broteCodigo}` : ""}
              </SheetDescription>
            </SheetHeader>
            <div className="space-y-3 px-4 pb-8">
              {instantanea ? (
                <TablaPares datos={instantanea} />
              ) : (
                <p className="text-sm text-muted-foreground">
                  Este reporte no conserva una instantánea legible.
                </p>
              )}
              <p className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
                La instantánea documenta el universo, el corte y los indicadores con los que se
                generó el documento. El archivo descargable sirve los bytes exactos conservados al
                emitir (checksum verificado en lectura).
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );

  return (
    <div className="space-y-4">
      {/* ---------- Filtros ---------- */}
      <Card className="border shadow-sm">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="reportes-tipo">Tipo</Label>
              <Select value={tipo} onValueChange={setTipo}>
                <SelectTrigger
                  id="reportes-tipo"
                  className="h-11 w-full"
                  aria-label="Filtrar por tipo de reporte"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {OPCIONES_TIPO.map((t) => (
                    <SelectItem key={t} value={t}>
                      {t}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reportes-estado">Estado</Label>
              <Select value={estado} onValueChange={setEstado}>
                <SelectTrigger
                  id="reportes-estado"
                  className="h-11 w-full"
                  aria-label="Filtrar por estado de la emisión"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {OPCIONES_ESTADO.map((e) => (
                    <SelectItem key={e} value={e}>
                      {e === "EMITIDO" ? "Emitido" : e === "ANULADO" ? "Anulado" : "Rectificado"}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="reportes-q">Búsqueda</Label>
              <Input
                id="reportes-q"
                className="h-11"
                placeholder="Título, brote, referencia o archivo…"
                value={qInput}
                onChange={(e) => setQInput(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ---------- Error de consulta ---------- */}
      {isError && (
        <Alert variant="destructive">
          <AlertTitle>No fue posible consultar los reportes emitidos</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : "Error desconocido"}
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Resultado de rectificación ---------- */}
      {rectificado && (
        <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
          <RotateCcw className="text-emerald-600" />
          <AlertTitle>Versión rectificada emitida (v{rectificado.versionNueva})</AlertTitle>
          <AlertDescription className="text-emerald-800">
            <p>{rectificado.aviso}</p>
            <Button
              asChild
              variant="outline"
              className="mt-2 h-11 border-emerald-300 text-emerald-800 hover:bg-emerald-50"
            >
              <a href={rectificado.urlDescarga} download>
                <Download className="mr-2 h-4 w-4" /> Descargar la nueva versión
              </a>
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Error de acciones ---------- */}
      {errorAccion && (
        <Alert variant="destructive">
          <AlertTitle>La operación no se completó</AlertTitle>
          <AlertDescription>{errorAccion}</AlertDescription>
        </Alert>
      )}

      {/* ---------- Tabla ---------- */}
      {isLoading ? (
        <CargaHistorial />
      ) : (
        <Card className="border shadow-sm">{renderListadoReportes()}</Card>
      )}

      <p className="text-xs text-muted-foreground">
        Las cifras de cada reporte provienen de la instantánea conservada al emitirlo, no de los
        datos actuales. La anulación, reclasificación o eliminación posterior de casos NO modifica
        ni elimina estos documentos.
      </p>

      {/* ---------- Sheet: instantánea ---------- */}
      {renderDetalleReporte()}

      {/* ---------- Diálogos de motivo ---------- */}
      <DialogoMotivo
        open={anularObjetivo !== null}
        onOpenChange={(o) => !o && setAnularObjetivo(null)}
        titulo="¿Por qué anula esta emisión?"
        descripcion={`La emisión «${anularObjetivo?.titulo ?? ""}» quedará marcada como ANULADA. El documento histórico y su instantánea se conservan íntegros.`}
        textoBoton="Anular emisión"
        tonoBoton="destructive"
        cargando={anularMut.isPending}
        onConfirmar={(motivo) => {
          if (anularObjetivo) anularMut.mutate({ id: anularObjetivo.id, motivo });
        }}
      />

      <DialogoMotivo
        open={rectificarObjetivo !== null}
        onOpenChange={(o) => !o && setRectificarObjetivo(null)}
        titulo="¿Por qué rectifica esta emisión?"
        descripcion={`Se generará una NUEVA versión de «${rectificarObjetivo?.titulo ?? ""}» a partir de los datos actuales. El original conserva sus archivos y pasa a estado RECTIFICADO.`}
        textoBoton="Rectificar emisión"
        tonoBoton="default"
        cargando={rectificarMut.isPending}
        onConfirmar={(motivo) => {
          if (rectificarObjetivo) rectificarMut.mutate({ id: rectificarObjetivo.id, motivo });
        }}
      />
    </div>
  );
}
