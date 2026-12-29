"use client";

// ============================================================================
// QUINTA REFORMA — Tab 1: Historial de cambios (SOLO LECTURA)
// ============================================================================
// Consulta /api/auditoria con filtros y paginación. Los eventos que comparten
// operacionId (un mismo guardado/lote confirmado) se agrupan visualmente.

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
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, ClipboardList, FilterX, Loader2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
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
import { leerError } from "@/hooks/cliente-audit";
import { EmptyState, fmtFechaHora } from "@/components/iaas/shared";
import {
  BadgeOperacion,
  BadgeProcedencia,
  CLASES_SCROLL,
  etiquetaEntidad,
  etiquetaOperacion,
  idCorto,
  parseCamposEvento,
  useDebouncedValue,
  ValorDif,
} from "./formato";
import type { EventoAuditoria, RespuestaAuditoria } from "./tipos";

const OPCIONES_ENTIDAD = [
  "Caso",
  "Brote",
  "Ips",
  "Sitrep",
  "MedidaControl",
  "ChecklistItem",
  "Uda",
  "Trazabilidad",
  "ReporteEmitido",
  "ConjuntoDatos",
] as const;

const OPCIONES_OPERACION = [
  "CREACION",
  "ACTUALIZACION",
  "ANULACION",
  "BAJA_FISICA",
  "IMPORTACION",
  "EMISION",
  "ENVIO",
  "ANULACION_EMISION",
  "RECTIFICACION",
  "RESTAURACION",
  "RECUPERACION",
  "MIGRACION",
  "LINEA_BASE",
  "INTENTO_FALLIDO",
] as const;

const OPCIONES_PROCEDENCIA = [
  "FORMULARIO",
  "IMPORTACION",
  "MIGRACION",
  "RESTAURACION",
  "SISTEMA",
] as const;

interface FiltrosAuditoria {
  entidad: string;
  tipoOperacion: string;
  responsable: string;
  procedencia: string;
  desde: string;
  hasta: string;
  q: string;
  pagina: number;
}

const FILTROS_INICIALES: FiltrosAuditoria = {
  entidad: "todas",
  tipoOperacion: "todas",
  responsable: "",
  procedencia: "todas",
  desde: "",
  hasta: "",
  q: "",
  pagina: 1,
};

// ---------------------------------------------------------------------------
// Tabla de diff (campo / anterior / posterior) con distinción null / "" / 0 / false
// ---------------------------------------------------------------------------
function TablaDiff({ evento }: { evento: EventoAuditoria }) {
  const campos = parseCamposEvento(evento.campos);
  if (campos.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Este evento no conserva cambios campo a campo (p. ej. líneas base, envíos o resúmenes de
        lote).
      </p>
    );
  }
  return (
    <div className={`overflow-x-auto rounded-md border ${CLASES_SCROLL}`}>
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead className="w-[30%]">Campo</TableHead>
            <TableHead className="w-[35%]">Anterior</TableHead>
            <TableHead className="w-[35%]">Posterior</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {campos.map((c) => (
            <TableRow key={c.campo}>
              <TableCell className="align-top">
                <span className="font-medium text-xs break-words">{c.campo}</span>
                {c.sensible && (
                  <Badge
                    variant="outline"
                    className="ml-0 mt-1 block w-fit bg-rose-50 text-rose-700 border-rose-300"
                  >
                    sensible
                  </Badge>
                )}
              </TableCell>
              <TableCell className="align-top">
                <ValorDif valor={c.anterior} />
              </TableCell>
              <TableCell className="align-top">
                <ValorDif valor={c.posterior} />
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sheet de detalle del evento
// ---------------------------------------------------------------------------
function FilaDetalle({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr] gap-1 sm:gap-3 py-1.5 border-b border-dashed last:border-0">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {etiqueta}
      </dt>
      <dd className="text-sm text-foreground min-w-0 break-words">{children}</dd>
    </div>
  );
}

function SheetDetalleEvento({
  evento,
  onOpenChange,
}: {
  evento: EventoAuditoria | null;
  onOpenChange: (o: boolean) => void;
}) {
  return (
    <Sheet open={evento !== null} onOpenChange={onOpenChange}>
      <SheetContent side="right" className={`sm:max-w-lg w-full overflow-y-auto ${CLASES_SCROLL}`}>
        {evento && (
          <>
            <SheetHeader className="pb-2">
              <SheetTitle className="flex flex-wrap items-center gap-2">
                <BadgeOperacion
                  tipo={evento.tipoOperacion}
                  fallido={evento.resultado === "FALLIDA"}
                />
                <span>{etiquetaEntidad(evento.entidad)}</span>
              </SheetTitle>
              <SheetDescription>
                Evento de auditoría conservado junto con el guardado confirmado (solo lectura).
              </SheetDescription>
            </SheetHeader>

            <div className="space-y-5 px-4 pb-8">
              <dl>
                <FilaDetalle etiqueta="Fecha y hora">
                  {fmtFechaHora(evento.createdAt)}{" "}
                  <span className="text-muted-foreground">(hora de Colombia)</span>
                </FilaDetalle>
                <FilaDetalle etiqueta="Operación">
                  <span className="flex flex-wrap items-center gap-2">
                    <BadgeOperacion
                      tipo={evento.tipoOperacion}
                      fallido={evento.resultado === "FALLIDA"}
                    />
                    {evento.tipoOperacion === "INTENTO_FALLIDO" && (
                      <span className="text-xs text-rose-700">
                        Intento que NO modificó los datos
                      </span>
                    )}
                  </span>
                </FilaDetalle>
                <FilaDetalle etiqueta="Entidad">{etiquetaEntidad(evento.entidad)}</FilaDetalle>
                <FilaDetalle etiqueta="Registro">
                  {evento.registroEtiqueta ? (
                    <span>
                      {evento.registroEtiqueta}
                      {evento.registroId && (
                        <span className="block font-mono text-[11px] text-muted-foreground break-all">
                          {evento.registroId}
                        </span>
                      )}
                    </span>
                  ) : (
                    <span className="font-mono text-xs break-all">{evento.registroId ?? "—"}</span>
                  )}
                </FilaDetalle>
                <FilaDetalle etiqueta="Brote">
                  {evento.broteCodigo ?? "—"}
                  {evento.broteId && (
                    <span className="block font-mono text-[11px] text-muted-foreground break-all">
                      {evento.broteId}
                    </span>
                  )}
                </FilaDetalle>
                <FilaDetalle etiqueta="Responsable">{evento.responsable}</FilaDetalle>
                <FilaDetalle etiqueta="Procedencia">
                  <BadgeProcedencia procedencia={evento.procedencia} />
                </FilaDetalle>
                <FilaDetalle etiqueta="Generación">G{evento.generacion}</FilaDetalle>
                <FilaDetalle etiqueta="Resultado">
                  {evento.resultado === "EXITOSA" ? (
                    <Badge
                      variant="outline"
                      className="bg-emerald-50 text-emerald-700 border-emerald-300"
                    >
                      Exitosa
                    </Badge>
                  ) : (
                    <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-300">
                      Fallida (no modificó datos)
                    </Badge>
                  )}
                </FilaDetalle>
                <FilaDetalle etiqueta="Motivo">
                  {evento.motivo ?? <span className="text-muted-foreground">—</span>}
                </FilaDetalle>
                {evento.detalleError && (
                  <FilaDetalle etiqueta="Detalle del error">
                    <span className="text-rose-700 text-xs break-words">{evento.detalleError}</span>
                  </FilaDetalle>
                )}
                <FilaDetalle etiqueta="Lote / operación">
                  <span className="font-mono text-[11px] break-all">{evento.operacionId}</span>
                </FilaDetalle>
              </dl>

              <div className="space-y-2">
                <h3 className="text-sm font-semibold">Campos del cambio</h3>
                <TablaDiff evento={evento} />
                <p className="text-[11px] text-muted-foreground">
                  Los valores se conservan tal como eran: <span className="font-mono">null</span>{" "}
                  (sin dato) y <span className="font-mono">&quot;&quot;</span> (dato vacío) se
                  registran y muestran de forma distinta, igual que{" "}
                  <span className="font-mono">0</span> y <span className="font-mono">false</span>.
                </p>
              </div>

              <p className="rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
                El historial es de solo lectura: una corrección se registra como un evento nuevo.
              </p>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

// ---------------------------------------------------------------------------
// Tab principal
// ---------------------------------------------------------------------------
export default function TabAuditoria() {
  const [filtros, setFiltros] = useState<FiltrosAuditoria>(FILTROS_INICIALES);
  const [eventoDetalle, setEventoDetalle] = useState<EventoAuditoria | null>(null);

  const responsableDebounced = useDebouncedValue(filtros.responsable, 350);
  const qDebounced = useDebouncedValue(filtros.q, 350);

  const queryKey = useMemo(
    () => [
      "auditoria",
      filtros.entidad,
      filtros.tipoOperacion,
      responsableDebounced,
      filtros.procedencia,
      filtros.desde,
      filtros.hasta,
      qDebounced,
      filtros.pagina,
    ],
    [
      filtros.entidad,
      filtros.tipoOperacion,
      responsableDebounced,
      filtros.procedencia,
      filtros.desde,
      filtros.hasta,
      qDebounced,
      filtros.pagina,
    ],
  );

  const { data, isLoading, isError, error, isFetching } = useQuery<RespuestaAuditoria>({
    queryKey,
    queryFn: async () => {
      const sp = new URLSearchParams();
      if (filtros.entidad !== "todas") sp.set("entidad", filtros.entidad);
      if (filtros.tipoOperacion !== "todas") sp.set("tipoOperacion", filtros.tipoOperacion);
      if (responsableDebounced.trim() !== "") sp.set("responsable", responsableDebounced.trim());
      if (filtros.procedencia !== "todas") sp.set("procedencia", filtros.procedencia);
      if (filtros.desde !== "") sp.set("desde", filtros.desde);
      if (filtros.hasta !== "") sp.set("hasta", filtros.hasta);
      if (qDebounced.trim() !== "") sp.set("q", qDebounced.trim());
      sp.set("pagina", String(filtros.pagina));
      const r = await fetch(`/api/auditoria?${sp.toString()}`);
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
    placeholderData: keepPreviousData,
  });

  const eventos = data?.eventos ?? [];
  const total = data?.total ?? 0;
  const porPagina = data?.porPagina ?? 30;
  const pagina = data?.pagina ?? filtros.pagina;

  // Agrupación por operacionId dentro de la página visible
  const conteoLotes = useMemo(() => {
    const m = new Map<string, number>();
    for (const e of eventos) m.set(e.operacionId, (m.get(e.operacionId) ?? 0) + 1);
    return m;
  }, [eventos]);

  const primeroDelLote = (i: number) =>
    i === 0 || eventos[i - 1].operacionId !== eventos[i].operacionId;

  const cambiarFiltro = <K extends keyof FiltrosAuditoria>(clave: K, valor: FiltrosAuditoria[K]) =>
    setFiltros((f) => ({ ...f, [clave]: valor, pagina: 1 }));

  const totalPaginas = Math.max(1, Math.ceil(total / porPagina));
  const desdeMostrar = total === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hastaMostrar = Math.min(pagina * porPagina, total);

  const tieneFiltros = () =>
    filtros.entidad !== "todas" ||
    filtros.tipoOperacion !== "todas" ||
    filtros.responsable.trim() !== "" ||
    filtros.procedencia !== "todas" ||
    filtros.desde !== "" ||
    filtros.hasta !== "" ||
    filtros.q.trim() !== "";

  const hayFiltrosActivos = tieneFiltros();

  const renderPaginacion = () => (
    <div className="flex flex-col-reverse items-center justify-between gap-2 border-t p-3 sm:flex-row">
      <p className="text-xs text-muted-foreground" aria-live="polite">
        Mostrando {desdeMostrar}–{hastaMostrar} de {total} evento{total === 1 ? "" : "s"}
        {isFetching && (
          <Loader2
            className="ml-2 inline h-3 w-3 animate-spin text-muted-foreground"
            aria-label="Actualizando"
          />
        )}
      </p>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          className="h-11"
          disabled={pagina <= 1 || isFetching}
          onClick={() => setFiltros((f) => ({ ...f, pagina: Math.max(1, f.pagina - 1) }))}
        >
          <ChevronLeft className="mr-1 h-4 w-4" /> Anterior
        </Button>
        <span className="text-xs text-muted-foreground">
          Página {pagina} de {totalPaginas}
        </span>
        <Button
          variant="outline"
          className="h-11"
          disabled={pagina >= totalPaginas || isFetching}
          onClick={() => setFiltros((f) => ({ ...f, pagina: f.pagina + 1 }))}
        >
          Siguiente <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  const renderResultadosAuditoria = () => (
    <CardContent className="p-0 sm:p-0">
      <div className={`max-h-[600px] overflow-y-auto ${CLASES_SCROLL}`}>
        <div className="min-w-[900px]">
          <Table>
            <caption className="sr-only">Historial de cambios registrado por la aplicación</caption>
            <TableHeader>
              <TableRow className="sticky top-0 z-10 bg-background shadow-[0_1px_0_0_var(--border)]">
                <TableHead className="w-[150px]">Fecha / hora</TableHead>
                <TableHead className="w-[150px]">Operación</TableHead>
                <TableHead className="w-[130px]">Entidad</TableHead>
                <TableHead>Registro</TableHead>
                <TableHead className="w-[110px]">Brote</TableHead>
                <TableHead className="w-[140px]">Responsable</TableHead>
                <TableHead className="w-[120px]">Procedencia</TableHead>
                <TableHead className="w-[160px]">Motivo</TableHead>
                <TableHead className="w-[110px] text-right">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {eventos.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={9} className="p-6">
                    <EmptyState
                      icono={<ClipboardList className="h-8 w-8" />}
                      titulo="No hay eventos que coincidan"
                      descripcion="Ajuste o limpie los filtros para ver el historial completo de cambios del conjunto de datos."
                    />
                  </TableCell>
                </TableRow>
              ) : (
                eventos.map((e, i) => {
                  const enLote = (conteoLotes.get(e.operacionId) ?? 0) > 1;
                  const esPrimero = enLote && primeroDelLote(i);
                  return (
                    <TableRow
                      key={e.id}
                      className={
                        enLote ? "border-l-4 border-l-teal-300" : "border-l-4 border-l-transparent"
                      }
                    >
                      <TableCell className="whitespace-nowrap text-xs">
                        {fmtFechaHora(e.createdAt)}
                      </TableCell>
                      <TableCell>
                        <div className="space-y-1">
                          <BadgeOperacion
                            tipo={e.tipoOperacion}
                            fallido={e.resultado === "FALLIDA"}
                          />
                          {esPrimero && (
                            <span className="block w-fit rounded-full border border-teal-300 bg-teal-50 px-2 py-0.5 text-[10px] font-medium text-teal-800">
                              Lote/operación {e.operacionId.slice(0, 8)}
                            </span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs">{etiquetaEntidad(e.entidad)}</TableCell>
                      <TableCell className="max-w-[220px]">
                        <span
                          className="block truncate text-xs font-medium"
                          title={e.registroEtiqueta ?? e.registroId ?? ""}
                        >
                          {e.registroEtiqueta ?? idCorto(e.registroId)}
                        </span>
                      </TableCell>
                      <TableCell className="text-xs">{e.broteCodigo ?? "—"}</TableCell>
                      <TableCell className="max-w-[140px]">
                        <span className="block truncate text-xs" title={e.responsable}>
                          {e.responsable}
                        </span>
                      </TableCell>
                      <TableCell>
                        <BadgeProcedencia procedencia={e.procedencia} />
                      </TableCell>
                      <TableCell className="max-w-[160px]">
                        <span
                          className="block truncate text-xs text-muted-foreground"
                          title={e.motivo ?? ""}
                        >
                          {e.motivo ?? "—"}
                        </span>
                      </TableCell>
                      <TableCell className="text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-11 px-3 text-teal-700 hover:text-teal-800"
                          onClick={() => setEventoDetalle(e)}
                          aria-label={`Ver detalle del evento de ${etiquetaEntidad(e.entidad)} del ${fmtFechaHora(e.createdAt)}`}
                        >
                          Ver detalle
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {/* ---------- Paginación ---------- */}
      {renderPaginacion()}
    </CardContent>
  );

  return (
    <div className="space-y-4">
      {/* ---------- Filtros ---------- */}
      <Card className="border shadow-sm">
        <CardContent className="p-4 sm:p-5">
          <div className="grid gap-3 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="audit-entidad">Entidad</Label>
              <Select value={filtros.entidad} onValueChange={(v) => cambiarFiltro("entidad", v)}>
                <SelectTrigger
                  id="audit-entidad"
                  className="h-11 w-full"
                  aria-label="Filtrar por entidad"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {OPCIONES_ENTIDAD.map((e) => (
                    <SelectItem key={e} value={e}>
                      {etiquetaEntidad(e)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-operacion">Operación</Label>
              <Select
                value={filtros.tipoOperacion}
                onValueChange={(v) => cambiarFiltro("tipoOperacion", v)}
              >
                <SelectTrigger
                  id="audit-operacion"
                  className="h-11 w-full"
                  aria-label="Filtrar por tipo de operación"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {OPCIONES_OPERACION.map((t) => (
                    <SelectItem key={t} value={t}>
                      {etiquetaOperacion(t)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-responsable">Responsable</Label>
              <Input
                id="audit-responsable"
                className="h-11"
                placeholder="Nombre de quien confirmó"
                value={filtros.responsable}
                onChange={(e) => cambiarFiltro("responsable", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-procedencia">Procedencia</Label>
              <Select
                value={filtros.procedencia}
                onValueChange={(v) => cambiarFiltro("procedencia", v)}
              >
                <SelectTrigger
                  id="audit-procedencia"
                  className="h-11 w-full"
                  aria-label="Filtrar por procedencia"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="todas">Todas</SelectItem>
                  {OPCIONES_PROCEDENCIA.map((p) => (
                    <SelectItem key={p} value={p}>
                      {p}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-desde">Desde</Label>
              <Input
                id="audit-desde"
                type="date"
                className="h-11"
                value={filtros.desde}
                onChange={(e) => cambiarFiltro("desde", e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="audit-hasta">Hasta</Label>
              <Input
                id="audit-hasta"
                type="date"
                className="h-11"
                value={filtros.hasta}
                onChange={(e) => cambiarFiltro("hasta", e.target.value)}
              />
            </div>

            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="audit-q">Búsqueda</Label>
              <div className="flex gap-2">
                <Input
                  id="audit-q"
                  className="h-11"
                  placeholder="Registro, brote, motivo, responsable o campo…"
                  value={filtros.q}
                  onChange={(e) => cambiarFiltro("q", e.target.value)}
                />
                <Button
                  variant="outline"
                  className="h-11 shrink-0"
                  onClick={() => setFiltros(FILTROS_INICIALES)}
                  disabled={!hayFiltrosActivos}
                >
                  <FilterX className="mr-1 h-4 w-4" /> Limpiar filtros
                </Button>
              </div>
            </div>
          </div>

          {data && Object.keys(data.porTipo).length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Operaciones exitosas registradas:{" "}
              {Object.entries(data.porTipo)
                .map(([t, n]) => `${etiquetaOperacion(t)} ${n}`)
                .join(" · ")}
            </p>
          )}
        </CardContent>
      </Card>

      {/* ---------- Error ---------- */}
      {isError && (
        <Alert variant="destructive">
          <AlertTitle>No fue posible consultar el historial</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : "Error desconocido"}
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Tabla ---------- */}
      {isLoading ? (
        <CargaHistorial />
      ) : (
        <Card className="border shadow-sm">{renderResultadosAuditoria()}</Card>
      )}

      <p className="text-xs text-muted-foreground">
        Cubre formularios, importaciones, anulaciones, emisiones de reportes, migraciones y
        restauraciones.
      </p>

      <SheetDetalleEvento
        evento={eventoDetalle}
        onOpenChange={(o) => !o && setEventoDetalle(null)}
      />
    </div>
  );
}
