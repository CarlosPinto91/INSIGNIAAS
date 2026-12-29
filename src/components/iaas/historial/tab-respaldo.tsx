"use client";

// ============================================================================
// QUINTA REFORMA — Tab 2: Respaldo y restauración
// ============================================================================
// - Conjunto de datos activo (GET /api/meta)
// - Último respaldo con aviso de custodia NO verificable
// - Generar respaldo completo (POST /api/respaldos) + descarga
// - Restaurar desde archivo: validar (sin escritura) → vista previa →
//   confirmación explícita escribiendo "RESTAURAR" + motivo obligatorio.

import { useMeta } from "./use-meta";
import { useRef, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  CheckCircle2,
  Database,
  Download,
  FileJson,
  HardDriveDownload,
  History,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Upload,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { fetchAudit, leerError, useResponsableStore } from "@/hooks/cliente-audit";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { EmptyState, fmtFechaHora } from "@/components/iaas/shared";
import { etiquetaConteo, fmtBytes, normalizarNombreResponsable } from "./formato";
import { VistaPreviaRestauracion } from "./vista-previa";
import type {
  RespuestaGenerarRespaldo,
  RespuestaMeta,
  RespuestaRestauracion,
  RespuestaValidarRespaldo,
} from "./tipos";

const FRASE_NO_AUTORIZA =
  "Seleccionar, leer o previsualizar un archivo NO autoriza la restauración.";

// ---------------------------------------------------------------------------
// Stepper visual de 3 pasos
// ---------------------------------------------------------------------------
function Stepper({ paso }: { paso: 1 | 2 | 3 }) {
  const pasos = [
    { n: 1, etiqueta: "Seleccionar y validar" },
    { n: 2, etiqueta: "Vista previa" },
    { n: 3, etiqueta: "Confirmación explícita" },
  ];
  return (
    <ol
      className="flex flex-col gap-2 sm:flex-row sm:items-center"
      aria-label="Progreso de la restauración"
    >
      {pasos.map((p, i) => {
        const hecho = p.n < paso;
        const actual = p.n === paso;
        return (
          <li key={p.n} className="flex items-center gap-2">
            <span
              aria-current={actual ? "step" : undefined}
              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold ${
                hecho
                  ? "border-emerald-400 bg-emerald-100 text-emerald-800"
                  : actual
                    ? "border-teal-500 bg-teal-600 text-white"
                    : "border-zinc-300 bg-zinc-50 text-zinc-400"
              }`}
            >
              {hecho ? <CheckCircle2 className="h-4 w-4" /> : p.n}
            </span>
            <span
              className={`text-xs font-medium ${actual ? "text-foreground" : "text-muted-foreground"}`}
            >
              {p.etiqueta}
            </span>
            {i < pasos.length - 1 && (
              <span className="hidden h-px w-6 bg-zinc-300 sm:block" aria-hidden="true" />
            )}
          </li>
        );
      })}
    </ol>
  );
}

// ---------------------------------------------------------------------------
// Tarjetas informativas
// ---------------------------------------------------------------------------
function CardConjuntoActivo({ meta }: { meta: RespuestaMeta }) {
  const d = meta.dataset;
  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Database className="h-4 w-4 text-teal-700" /> Conjunto de datos activo
        </CardTitle>
        <CardDescription>
          Identidad y versiones del conjunto que la aplicación está usando.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <div>
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Identificador (datasetId)
          </p>
          <p className="mt-0.5 break-all font-mono text-xs" title={d.datasetId ?? undefined}>
            {d.datasetId ?? "—"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Generación
          </span>
          <Badge className="bg-teal-600 hover:bg-teal-600 border-teal-600 text-white">
            G{d.generacion}
          </Badge>
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Integridad
          </span>
          {d.integridad === "ok" ? (
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300">
              ok
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-rose-50 text-rose-700 border-rose-300">
              {d.integridad}
            </Badge>
          )}
        </div>
        <dl className="grid grid-cols-1 gap-2 rounded-md border bg-muted/30 p-3 text-xs sm:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Versión de la aplicación</dt>
            <dd className="font-mono font-medium">{d.versiones.aplicacion}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Versión del esquema de datos</dt>
            <dd className="font-mono font-medium">{d.versiones.esquema}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Versión del formato de respaldo</dt>
            <dd className="font-mono font-medium">{d.versiones.formatoRespaldo}</dd>
          </div>
        </dl>
      </CardContent>
    </Card>
  );
}

function CardUltimoRespaldo({ meta }: { meta: RespuestaMeta }) {
  const ultimo = meta.ultimoRespaldo;
  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <History className="h-4 w-4 text-teal-700" /> Último respaldo
        </CardTitle>
        <CardDescription>
          Estado del respaldo completo más reciente generado desde esta aplicación.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {!ultimo ? (
          <EmptyState
            icono={<FileJson className="h-8 w-8" />}
            titulo="Aún no ha generado respaldos"
            descripcion="Genere un respaldo completo y descargue el archivo para custodiarlo fuera de este equipo."
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-2 text-sm sm:grid-cols-2">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Fecha</p>
                <p className="font-medium">{fmtFechaHora(ultimo.fecha)}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Tamaño</p>
                <p className="font-medium">{fmtBytes(ultimo.tamanoBytes)}</p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Alcance</p>
                <p className="font-medium">{ultimo.alcance ?? "Respaldo completo"}</p>
              </div>
            </div>
            {ultimo.conteos && (
              <div className="flex flex-wrap gap-1.5">
                {Object.entries(ultimo.conteos).map(([clave, n]) => (
                  <Badge key={clave} variant="outline" className="bg-zinc-50 text-zinc-700">
                    {etiquetaConteo(clave)}: {n}
                  </Badge>
                ))}
              </div>
            )}
            <Alert className="border-amber-300 bg-amber-50 text-amber-900">
              <ShieldAlert className="text-amber-600" />
              <AlertTitle>La custodia externa no es verificable</AlertTitle>
              <AlertDescription className="text-amber-800">
                La aplicación solo inició la descarga del archivo; no puede verificar que se haya
                guardado fuera de este equipo. Una segunda copia en el mismo almacenamiento NO
                protege ante su pérdida completa.
              </AlertDescription>
            </Alert>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function CardGenerarRespaldo() {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();
  const [resultado, setResultado] = useState<RespuestaGenerarRespaldo | null>(null);
  const [error, setError] = useState<string | null>(null);

  const generarMut = useMutation({
    mutationFn: async () => {
      const r = await fetchAudit("/api/respaldos", "POST", {
        responsable: normalizarNombreResponsable(responsable),
        body: {},
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json() as Promise<RespuestaGenerarRespaldo>;
    },
    onSuccess: (data) => {
      setResultado(data);
      setError(null);
      toast.success("Respaldo generado", {
        description: `backupId ${data.backupId.slice(0, 8)}… · ${fmtBytes(data.tamanoBytes)}`,
      });
      queryClient.invalidateQueries({ queryKey: ["meta"] });
    },
    onError: (e) => setError(e instanceof Error ? e.message : "Error generando el respaldo"),
  });

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <HardDriveDownload className="h-4 w-4 text-teal-700" /> Generar respaldo completo
        </CardTitle>
        <CardDescription>
          Exporta el conjunto activo (datos, archivos e historial) a un archivo JSON descargable y
          verificable.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button
          className="h-11 bg-teal-600 hover:bg-teal-700"
          onClick={() => generarMut.mutate()}
          disabled={generarMut.isPending}
        >
          {generarMut.isPending ? (
            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          ) : (
            <HardDriveDownload className="mr-2 h-4 w-4" />
          )}
          {generarMut.isPending ? "Generando respaldo…" : "Generar respaldo"}
        </Button>

        {error && (
          <Alert variant="destructive">
            <AlertTitle>No fue posible generar el respaldo</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {resultado && (
          <div className="space-y-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-semibold text-emerald-900">Respaldo generado</p>
              <Badge
                variant="outline"
                className="bg-emerald-100 text-emerald-800 border-emerald-300"
              >
                {fmtBytes(resultado.tamanoBytes)}
              </Badge>
            </div>
            <p
              className="break-all font-mono text-[11px] text-emerald-900"
              title={resultado.backupId}
            >
              backupId: {resultado.backupId}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {Object.entries(resultado.conteos).map(([clave, n]) => (
                <Badge key={clave} variant="outline" className="bg-white text-zinc-700">
                  {etiquetaConteo(clave)}: {n}
                </Badge>
              ))}
            </div>
            <Button
              asChild
              variant="outline"
              className="h-11 border-teal-300 text-teal-800 hover:bg-teal-50"
            >
              <a href={resultado.urlDescarga} download>
                <Download className="mr-2 h-4 w-4" /> Descargar archivo de respaldo (.json)
              </a>
            </Button>
            <p className="text-xs text-emerald-900/80">{resultado.avisoCustodia}</p>
          </div>
        )}

        <p className="text-xs text-muted-foreground">
          Exportar un respaldo no cambia estados clínicos, no aprueba reportes ni registra envíos.
        </p>
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Restaurar desde archivo (wizard de 3 pasos)
// ---------------------------------------------------------------------------
function CardRestaurar() {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();
  const inputArchivoRef = useRef<HTMLInputElement>(null);

  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [validado, setValidado] = useState<RespuestaValidarRespaldo | null>(null);
  const [errorValidar, setErrorValidar] = useState<string | null>(null);
  const [textoConfirmacion, setTextoConfirmacion] = useState("");
  const [errorRestaurar, setErrorRestaurar] = useState<string | null>(null);
  const [dialogoMotivoAbierto, setDialogoMotivoAbierto] = useState(false);
  const [resultado, setResultado] = useState<RespuestaRestauracion | null>(null);

  const validarMut = useMutation({
    mutationFn: async (archivo: File) => {
      const formData = new FormData();
      formData.append("archivo", archivo);
      const r = await fetchAudit("/api/respaldos/validar", "POST", {
        responsable: normalizarNombreResponsable(responsable),
        formData,
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json() as Promise<RespuestaValidarRespaldo>;
    },
    onSuccess: (data) => {
      setValidado(data);
      setErrorValidar(null);
      setErrorRestaurar(null);
      setTextoConfirmacion("");
      setResultado(null);
      setPaso(2);
    },
    onError: (e) => {
      setErrorValidar(e instanceof Error ? e.message : "Error validando el archivo");
      setValidado(null);
      setPaso(1);
    },
  });

  const restaurarMut = useMutation({
    mutationFn: async (motivo: string) => {
      if (!validado) throw new Error("No hay un archivo validado");
      const r = await fetchAudit("/api/respaldos/restaurar", "POST", {
        responsable: normalizarNombreResponsable(responsable),
        body: {
          uploadId: validado.uploadId,
          checksumSha256: validado.checksumSha256,
          motivo,
        },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json() as Promise<RespuestaRestauracion>;
    },
    onSuccess: (data) => {
      setResultado(data);
      setErrorRestaurar(null);
      setValidado(null);
      setTextoConfirmacion("");
      setPaso(1);
      if (inputArchivoRef.current) inputArchivoRef.current.value = "";
      toast.success("Restauración completada", {
        description: `Nueva generación G${data.resultado.generacionNueva}`,
      });
      queryClient.invalidateQueries();
    },
    onError: (e) =>
      setErrorRestaurar(e instanceof Error ? e.message : "Error ejecutando la restauración"),
  });

  const cancelarVistaPrevia = () => {
    setValidado(null);
    setErrorValidar(null);
    setTextoConfirmacion("");
    setPaso(1);
    if (inputArchivoRef.current) inputArchivoRef.current.value = "";
  };

  const renderEncabezadoArchivo = () =>
    validado ? (
      <div className="rounded-lg border bg-muted/30 p-3 text-sm">
        <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Archivo</dt>
            <dd className="break-all font-medium">{validado.nombreArchivo}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Tamaño</dt>
            <dd className="font-medium">{fmtBytes(validado.tamanoBytes)}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Fecha de generación
            </dt>
            <dd className="font-medium">
              {validado.validacion.metadatos.fechaGeneracion
                ? fmtFechaHora(validado.validacion.metadatos.fechaGeneracion)
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">Versiones</dt>
            <dd className="font-mono text-xs">
              app {validado.validacion.metadatos.appVersionGeneradora ?? "—"} · esquema v
              {validado.validacion.metadatos.esquemaVersion ?? "—"} · formato v
              {validado.validacion.metadatos.formatoVersion ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">backupId</dt>
            <dd className="break-all font-mono text-xs">
              {validado.validacion.metadatos.backupId ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              datasetId de origen
            </dt>
            <dd className="break-all font-mono text-xs">
              {validado.validacion.metadatos.datasetIdOrigen ?? "—"}
            </dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase tracking-wide text-muted-foreground">
              Checksum del contenido validado (SHA-256)
            </dt>
            <dd
              className="break-all font-mono text-[11px] text-muted-foreground"
              title={validado.checksumSha256}
            >
              {validado.checksumSha256}
            </dd>
          </div>
        </dl>
      </div>
    ) : null;

  const encabezadoArchivo = renderEncabezadoArchivo();

  const renderSeleccionArchivo = () =>
    paso === 1 && (
      <div className="space-y-3">
        <div className="space-y-1.5">
          <Label htmlFor="respaldo-archivo">Archivo de respaldo (.json)</Label>
          <Input
            ref={inputArchivoRef}
            id="respaldo-archivo"
            type="file"
            accept=".json,application/json"
            className="h-11 cursor-pointer"
            disabled={validarMut.isPending}
            onChange={(e) => {
              const archivo = e.target.files?.[0];
              if (archivo) validarMut.mutate(archivo);
            }}
          />
        </div>
        {validarMut.isPending && (
          <p className="flex items-center gap-2 text-sm text-muted-foreground" aria-live="polite">
            <Loader2 className="h-4 w-4 animate-spin" /> Validando sin modificar la base…
          </p>
        )}
        {errorValidar && (
          <Alert variant="destructive">
            <AlertTitle>El archivo no pasó la validación</AlertTitle>
            <AlertDescription>{errorValidar}</AlertDescription>
          </Alert>
        )}
        <p className="text-xs text-muted-foreground">
          El archivo se trata como una entrada no confiable: la validación es completa (estructura,
          identificadores, relaciones, manifiesto y archivos embebidos) y no escribe nada en la base
          de datos.
        </p>
      </div>
    );

  return (
    <Card className="border shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Upload className="h-4 w-4 text-amber-700" /> Restaurar desde archivo
        </CardTitle>
        <CardDescription>
          Reemplaza el conjunto activo por el contenido de un archivo de respaldo, con validación
          previa y confirmación explícita.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Stepper paso={paso} />

        <Alert className="border-zinc-300 bg-zinc-50 text-zinc-800">
          <ShieldAlert className="text-zinc-500" />
          <AlertDescription className="font-medium">{FRASE_NO_AUTORIZA}</AlertDescription>
        </Alert>

        {/* ---------- Paso 1: seleccionar y validar ---------- */}
        {renderSeleccionArchivo()}

        {/* ---------- Paso 2: vista previa ---------- */}
        {paso === 2 && validado && (
          <div className="space-y-4">
            <VistaPreviaRestauracion
              validacion={validado.validacion}
              efecto={validado.efecto}
              encabezado={encabezadoArchivo}
            />
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="outline" className="h-11" onClick={cancelarVistaPrevia}>
                Cancelar
              </Button>
              <Button
                className="h-11 bg-teal-600 hover:bg-teal-700"
                disabled={!validado.validacion.valido}
                onClick={() => setPaso(3)}
              >
                Continuar a la confirmación
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              «Cancelar» vuelve al paso anterior y NO modifica nada: el archivo queda solo como una
              validación en preparación.
            </p>
          </div>
        )}

        {/* ---------- Paso 3: confirmación explícita ---------- */}
        {paso === 3 && validado && (
          <div className="space-y-4">
            <Alert variant="destructive">
              <ShieldAlert />
              <AlertTitle>Confirmar la sustitución del conjunto de datos</AlertTitle>
              <AlertDescription>
                <p>
                  Va a reemplazar el conjunto activo completo por{" "}
                  <span className="font-medium">{validado.nombreArchivo}</span> (
                  {fmtBytes(validado.tamanoBytes)}, checksum{" "}
                  <span className="font-mono text-[11px]">
                    {validado.checksumSha256.slice(0, 16)}…
                  </span>
                  ).
                </p>
                <p className="mt-1">
                  Antes de sustituir se crea un punto de recuperación con el estado actual. La
                  operación exige un motivo, que quedará registrado en el historial.
                </p>
              </AlertDescription>
            </Alert>

            <div className="space-y-1.5">
              <Label htmlFor="confirmar-restaurar">
                Escriba exactamente <span className="font-mono font-semibold">RESTAURAR</span> para
                habilitar el botón
              </Label>
              <Input
                id="confirmar-restaurar"
                className="h-11 font-mono"
                value={textoConfirmacion}
                onChange={(e) => setTextoConfirmacion(e.target.value)}
                placeholder="RESTAURAR"
                autoComplete="off"
                spellCheck={false}
              />
            </div>

            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span>Responsable registrado:</span>
              <Badge variant="outline" className="font-normal">
                {responsable.trim() === "" ? "(no registrado)" : responsable}
              </Badge>
              <span className="sr-only">. La aplicación no autentica identidades.</span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => setPaso(2)}
                disabled={restaurarMut.isPending}
              >
                Volver a la vista previa
              </Button>
              <Button
                variant="destructive"
                className="h-11"
                disabled={textoConfirmacion !== "RESTAURAR" || restaurarMut.isPending}
                onClick={() => setDialogoMotivoAbierto(true)}
              >
                {restaurarMut.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="mr-2 h-4 w-4" />
                )}
                {restaurarMut.isPending ? "Restaurando…" : "Restaurar el conjunto de datos"}
              </Button>
            </div>
          </div>
        )}

        {/* ---------- Error de la restauración ---------- */}
        {errorRestaurar && (
          <Alert variant="destructive">
            <AlertTitle>La restauración no se ejecutó</AlertTitle>
            <AlertDescription>{errorRestaurar}</AlertDescription>
          </Alert>
        )}

        {/* ---------- Resultado ---------- */}
        {resultado && (
          <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
            <CheckCircle2 className="text-emerald-600" />
            <AlertTitle>Restauración completada</AlertTitle>
            <AlertDescription className="text-emerald-800">
              <p>
                El conjunto activo quedó en la{" "}
                <strong>generación G{resultado.resultado.generacionNueva}</strong> (la anterior era
                G{resultado.resultado.generacionAnterior}).
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {Object.entries(resultado.resultado.conteos).map(([clave, n]) => (
                  <Badge
                    key={clave}
                    variant="outline"
                    className="border-emerald-300 bg-white text-emerald-900"
                  >
                    {etiquetaConteo(clave)}: {n}
                  </Badge>
                ))}
              </div>
              <p className="mt-2">
                El estado anterior quedó como punto de recuperación (ver pestaña{" "}
                <strong>Recuperación</strong>).
              </p>
            </AlertDescription>
          </Alert>
        )}

        <DialogoMotivo
          open={dialogoMotivoAbierto}
          onOpenChange={setDialogoMotivoAbierto}
          titulo="¿Por qué restaura este respaldo?"
          descripcion="La restauración reemplaza el conjunto activo completo y quedará registrada en el historial de cambios junto con la fecha, el responsable y el archivo validado."
          textoBoton="Restaurar el conjunto de datos"
          tonoBoton="destructive"
          cargando={restaurarMut.isPending}
          onConfirmar={(motivo) => restaurarMut.mutate(motivo)}
        />
      </CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------------------
// Tab
// ---------------------------------------------------------------------------
export default function TabRespaldo() {
  const { data: meta, isLoading, isError, error } = useMeta();

  return (
    <div className="space-y-4">
      {isLoading && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </div>
      )}
      {isError && (
        <Alert variant="destructive">
          <AlertTitle>No fue posible consultar el estado del conjunto de datos</AlertTitle>
          <AlertDescription>
            {error instanceof Error ? error.message : "Error desconocido"}
          </AlertDescription>
        </Alert>
      )}
      {meta && (
        <div className="grid gap-4 lg:grid-cols-2">
          <CardConjuntoActivo meta={meta} />
          <CardUltimoRespaldo meta={meta} />
        </div>
      )}
      <CardGenerarRespaldo />
      <CardRestaurar />
    </div>
  );
}
