"use client";

// ============================================================================
// QUINTA REFORMA — Tab 3: Recuperación (puntos locales)
// ============================================================================
// Diferencia entre (1) punto de recuperación local, (2) respaldo portable
// descargable y (3) copia externa custodiada (no verificable). La
// previsualización de un punto no modifica nada; recuperar exige motivo.

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, DatabaseBackup, Eye, Loader2, RotateCcw, ShieldAlert } from "lucide-react";
import { fetchAudit, leerError, useResponsableStore } from "@/hooks/cliente-audit";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { EmptyState, fmtFechaHora } from "@/components/iaas/shared";
import { useMeta } from "./use-meta";
import {
  CLASES_SCROLL,
  etiquetaConteo,
  etiquetaOperacion,
  fmtBytes,
  normalizarNombreResponsable,
} from "./formato";
import { VistaPreviaRestauracion } from "./vista-previa";
import type { RespuestaRestauracion, RespuestaVistaPreviaPunto } from "./tipos";

const ETIQUETAS_CREADO_POR: Record<string, string> = {
  RESTAURACION: "Restauración",
  RECUPERACION: "Recuperación",
};

export default function TabRecuperacion() {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();

  const { data: meta, isLoading } = useMeta();

  const [puntoPrevisualizado, setPuntoPrevisualizado] = useState<RespuestaVistaPreviaPunto | null>(
    null,
  );
  const [errorPrevisualizar, setErrorPrevisualizar] = useState<string | null>(null);
  const [errorRecuperar, setErrorRecuperar] = useState<string | null>(null);
  const [dialogoMotivoAbierto, setDialogoMotivoAbierto] = useState(false);
  const [resultado, setResultado] = useState<RespuestaRestauracion | null>(null);

  const previsualizarMut = useMutation({
    mutationFn: async (puntoId: string) => {
      const r = await fetchAudit("/api/respaldos/recuperar", "POST", {
        responsable: normalizarNombreResponsable(responsable),
        body: { puntoId },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json() as Promise<RespuestaVistaPreviaPunto>;
    },
    onSuccess: (data) => {
      setPuntoPrevisualizado(data);
      setErrorPrevisualizar(null);
      setResultado(null);
    },
    onError: (e) =>
      setErrorPrevisualizar(e instanceof Error ? e.message : "Error previsualizando el punto"),
  });

  const recuperarMut = useMutation({
    mutationFn: async (motivo: string) => {
      const puntoId = puntoPrevisualizado?.puntoId;
      if (!puntoId) throw new Error("No hay un punto previsualizado");
      const r = await fetchAudit("/api/respaldos/recuperar", "POST", {
        responsable: normalizarNombreResponsable(responsable),
        body: { puntoId, confirmar: true, motivo },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json() as Promise<RespuestaRestauracion>;
    },
    onSuccess: (data) => {
      setResultado(data);
      setErrorRecuperar(null);
      setPuntoPrevisualizado(null);
      toast.success("Punto recuperado", {
        description: `Nueva generación G${data.resultado.generacionNueva}`,
      });
      queryClient.invalidateQueries();
    },
    onError: (e) =>
      setErrorRecuperar(e instanceof Error ? e.message : "Error ejecutando la recuperación"),
  });

  const puntos = meta?.puntosRecuperacion ?? [];

  return (
    <div className="space-y-4">
      {/* ---------- Qué es cada cosa ---------- */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <DatabaseBackup className="h-4 w-4 text-teal-700" /> Tres cosas distintas que la
            aplicación NO debe confundir
          </CardTitle>
          <CardDescription>
            La protección efectiva depende de dónde está la copia y quién la custodia.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="space-y-3 text-sm">
            <li className="flex gap-3">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal-100 text-xs font-bold text-teal-800"
                aria-hidden="true"
              >
                1
              </span>
              <p>
                <strong>Punto de recuperación local.</strong> Copia completa del conjunto creada
                automáticamente antes de cada restauración. Queda dentro del almacenamiento de este
                equipo: NO protege si el almacenamiento se pierde por completo.
              </p>
            </li>
            <li className="flex gap-3">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-100 text-xs font-bold text-amber-800"
                aria-hidden="true"
              >
                2
              </span>
              <p>
                <strong>Respaldo portable descargable.</strong> Archivo JSON que usted genera y
                descarga. Su protección depende de dónde lo guarde: la aplicación solo inicia la
                descarga.
              </p>
            </li>
            <li className="flex gap-3">
              <span
                className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-zinc-200 text-xs font-bold text-zinc-700"
                aria-hidden="true"
              >
                3
              </span>
              <p>
                <strong>Copia externa efectivamente custodiada.</strong> La aplicación NO puede
                verificar que una copia externa exista, esté íntegra o siga bajo su control: es su
                responsabilidad confirmarlo fuera de ella.
              </p>
            </li>
          </ol>
        </CardContent>
      </Card>

      {/* ---------- Puntos disponibles ---------- */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Puntos de recuperación en este equipo</CardTitle>
          <CardDescription>
            Copias completas creadas automáticamente antes de cada restauración o recuperación.
            Previsualizar no modifica nada.
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : puntos.length === 0 ? (
            <div className="p-4">
              <EmptyState
                icono={<DatabaseBackup className="h-8 w-8" />}
                titulo="No hay puntos de recuperación"
                descripcion="Se crean automáticamente antes de cada restauración o recuperación del conjunto de datos."
              />
            </div>
          ) : (
            <div className={`max-h-[400px] overflow-y-auto ${CLASES_SCROLL}`}>
              <div className="min-w-[640px]">
                <Table>
                  <caption className="sr-only">
                    Puntos de recuperación disponibles en el almacenamiento local
                  </caption>
                  <TableHeader>
                    <TableRow className="bg-muted/50">
                      <TableHead className="w-[160px]">Fecha</TableHead>
                      <TableHead className="w-[110px]">Generación</TableHead>
                      <TableHead className="w-[110px]">Tamaño</TableHead>
                      <TableHead className="w-[150px]">Creado por</TableHead>
                      <TableHead className="text-right">Acción</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {puntos.map((p) => (
                      <TableRow key={p.puntoId}>
                        <TableCell className="whitespace-nowrap text-xs">
                          {fmtFechaHora(p.fecha)}
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className="bg-zinc-100 text-zinc-700">
                            {p.generacion !== null ? `G${p.generacion}` : "—"}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-xs">{fmtBytes(p.tamanoBytes)}</TableCell>
                        <TableCell className="text-xs">
                          {p.creadoPor
                            ? (ETIQUETAS_CREADO_POR[p.creadoPor] ?? etiquetaOperacion(p.creadoPor))
                            : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            variant="outline"
                            className="h-11 text-teal-700"
                            disabled={previsualizarMut.isPending}
                            onClick={() => previsualizarMut.mutate(p.puntoId)}
                            aria-label={`Previsualizar el punto de recuperación del ${fmtFechaHora(p.fecha)}`}
                          >
                            {previsualizarMut.isPending &&
                            previsualizarMut.variables === p.puntoId ? (
                              <Loader2 className="mr-1 h-4 w-4 animate-spin" />
                            ) : (
                              <Eye className="mr-1 h-4 w-4" />
                            )}
                            Previsualizar
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {errorPrevisualizar && (
        <Alert variant="destructive">
          <AlertTitle>No fue posible previsualizar el punto</AlertTitle>
          <AlertDescription>{errorPrevisualizar}</AlertDescription>
        </Alert>
      )}

      {/* ---------- Vista previa del punto ---------- */}
      {puntoPrevisualizado && (
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex flex-wrap items-center gap-2 text-base">
              <Eye className="h-4 w-4 text-teal-700" /> Vista previa del punto
              <span className="break-all font-mono text-xs font-normal text-muted-foreground">
                {puntoPrevisualizado.puntoId}
              </span>
            </CardTitle>
            <CardDescription>
              Previsualizar NO modifica nada. Recuperar este punto reemplazará el conjunto activo y
              exigirá un motivo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <VistaPreviaRestauracion
              validacion={puntoPrevisualizado.validacion}
              efecto={puntoPrevisualizado.efecto}
              encabezado={
                <div className="rounded-lg border bg-muted/30 p-3 text-sm">
                  <dl className="grid grid-cols-1 gap-x-6 gap-y-2 sm:grid-cols-2">
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                        Punto de recuperación
                      </dt>
                      <dd className="break-all font-mono text-xs">{puntoPrevisualizado.puntoId}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                        Tamaño
                      </dt>
                      <dd className="font-medium">{fmtBytes(puntoPrevisualizado.tamanoBytes)}</dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                        Fecha de generación
                      </dt>
                      <dd className="font-medium">
                        {puntoPrevisualizado.validacion.metadatos.fechaGeneracion
                          ? fmtFechaHora(puntoPrevisualizado.validacion.metadatos.fechaGeneracion)
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-xs uppercase tracking-wide text-muted-foreground">
                        Generación de origen
                      </dt>
                      <dd className="font-medium">
                        {puntoPrevisualizado.validacion.metadatos.generacionOrigen !== undefined
                          ? `G${puntoPrevisualizado.validacion.metadatos.generacionOrigen}`
                          : "—"}
                      </dd>
                    </div>
                  </dl>
                </div>
              }
            />

            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button
                variant="outline"
                className="h-11"
                onClick={() => setPuntoPrevisualizado(null)}
                disabled={recuperarMut.isPending}
              >
                Cerrar vista previa
              </Button>
              <Button
                variant="destructive"
                className="h-11"
                disabled={recuperarMut.isPending}
                onClick={() => setDialogoMotivoAbierto(true)}
              >
                {recuperarMut.isPending ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <RotateCcw className="mr-2 h-4 w-4" />
                )}
                {recuperarMut.isPending ? "Recuperando…" : "Recuperar este punto"}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {errorRecuperar && (
        <Alert variant="destructive">
          <ShieldAlert />
          <AlertTitle>La recuperación no se ejecutó</AlertTitle>
          <AlertDescription>{errorRecuperar}</AlertDescription>
        </Alert>
      )}

      {/* ---------- Resultado ---------- */}
      {resultado && (
        <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
          <CheckCircle2 className="text-emerald-600" />
          <AlertTitle>Punto recuperado</AlertTitle>
          <AlertDescription className="text-emerald-800">
            <p>
              El conjunto activo quedó en la{" "}
              <strong>generación G{resultado.resultado.generacionNueva}</strong> (la anterior era G
              {resultado.resultado.generacionAnterior}).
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
            <p className="mt-2">{resultado.aviso}</p>
            <p className="mt-1">
              El conjunto sustituido quedó como nuevo punto de recuperación (ver la tabla superior,
              actualizada).
            </p>
          </AlertDescription>
        </Alert>
      )}

      <p className="text-xs text-muted-foreground">
        No existe una función genérica de «deshacer»: una reversión es otra operación validada y
        trazable.
      </p>

      <DialogoMotivo
        open={dialogoMotivoAbierto}
        onOpenChange={setDialogoMotivoAbierto}
        titulo="¿Por qué recupera este punto?"
        descripcion="Recuperar un punto anterior reemplaza el conjunto activo completo y quedará registrada en el historial de cambios con fecha, responsable y motivo."
        textoBoton="Recuperar este punto"
        tonoBoton="destructive"
        cargando={recuperarMut.isPending}
        onConfirmar={(motivo) => recuperarMut.mutate(motivo)}
      />
    </div>
  );
}
