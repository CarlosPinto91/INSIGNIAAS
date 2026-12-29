"use client";

// Panel de reportes de situación (SITREP) del brote — Anexo 2 del protocolo.
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Check,
  Circle,
  CircleAlert,
  Download,
  FileText,
  Loader2,
  MailCheck,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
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
import { TIPOS_SITREP } from "@/lib/iaas/constants";
import { BadgeTipoSitrep, EmptyState, fmtFechaHora } from "@/components/iaas/shared";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import {
  leerConfirmacion,
  bajaConAviso,
  fetchAudit,
  leerError,
  useResponsableStore,
} from "@/hooks/cliente-audit";
import { SIN_VALOR, type BroteDetalle, type Sitrep } from "./tipos";

/** Indicadores del brote con el desglose de fallecidos pendientes que entrega el API */
type IndicadoresConPendientes = BroteDetalle["indicadores"] & {
  fallecidosPendientesClasificacion?: number;
};

/** Brote del detalle con indicadores extendidos (campos opcionales del cierre) */
type BroteConIndicadores = Omit<BroteDetalle, "indicadores"> & {
  indicadores: IndicadoresConPendientes;
};

function EstadoSitrepObligatorio({ brote }: { brote: BroteDetalle }) {
  const generados = brote.sitreps.map((s) => s.tipo);
  const ahora = Date.now();
  const identificacion = brote.fechaIdentificacion
    ? new Date(brote.fechaIdentificacion).getTime()
    : null;

  const evaluaciones = (["SITREP_24H", "SITREP_72H"] as const).map((tipo) => {
    const horas = tipo === "SITREP_24H" ? 24 : 72;
    const generado = generados.includes(tipo);
    const vencido =
      !generado && identificacion !== null && ahora > identificacion + horas * 3600 * 1000;
    return { tipo, horas, generado, vencido };
  });

  return (
    <div className="flex flex-wrap items-center gap-2">
      {evaluaciones.map((e) => (
        <span key={e.tipo} className="inline-flex items-center gap-1.5 text-xs">
          <span className="text-muted-foreground font-medium">
            {e.tipo === "SITREP_24H" ? "SITREP 24 h:" : "SITREP 72 h:"}
          </span>
          {e.generado ? (
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700 border-emerald-300">
              Generado
            </Badge>
          ) : e.vencido ? (
            <Badge variant="outline" className="bg-rose-100 text-rose-800 border-rose-300">
              Vencido (plazo de {e.horas} h superado)
            </Badge>
          ) : (
            <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
              Pendiente
            </Badge>
          )}
        </span>
      ))}
    </div>
  );
}

export default function SitrepsPanel({ brote }: { brote: BroteConIndicadores }) {
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const clave = ["brote", brote.id] as const;
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [tipo, setTipo] = useState<string>(SIN_VALOR);
  const [notas, setNotas] = useState("");
  // Envío real al INS pendiente de registrar con motivo (descargar ≠ notificar)
  const [enviando, setEnviando] = useState<Sitrep | null>(null);
  const [eliminando, setEliminando] = useState<Sitrep | null>(null);

  // Verificar antes de emitir: datos que el detalle excluye pero el historial conserva
  const pendientesClasificacion = brote.indicadores.fallecidosPendientesClasificacion ?? 0;
  const sinFechaSintomas = brote.casos.filter((c) => !c.fechaInicioSintomas).length;
  const { data: casosConAnulados } = useQuery<{ anulado: boolean }[]>({
    queryKey: ["casos-anulados", brote.id],
    queryFn: async () => {
      const r = await fetch(`/api/casos?broteId=${brote.id}&mostrarAnulados=true`);
      if (!r.ok) return [];
      return r.json();
    },
  });
  const anulados = (casosConAnulados ?? []).filter((c) => c.anulado === true).length;

  const generar = useMutation({
    mutationFn: async () => {
      const r = await fetchAudit("/api/sitreps", "POST", {
        responsable,
        body: {
          broteId: brote.id,
          tipo: tipo === SIN_VALOR ? null : tipo,
          notas: notas || null,
        },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as Sitrep;
    },
    onSuccess: (sitrep) => {
      toast.success("SITREP generado", { description: "Se descargó el documento de Word." });
      qc.invalidateQueries({ queryKey: clave });
      qc.invalidateQueries({ queryKey: ["brotes"] });
      qc.invalidateQueries({ queryKey: ["alertas"] });
      setDialogoAbierto(false);
      setTipo(SIN_VALOR);
      setNotas("");
      // Descarga automática del Word generado
      window.open(`/api/export/sitrep/${sitrep.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  // Registro del envío real al INS: se pide motivo (descargar ≠ notificar)
  const marcarEnviado = useMutation({
    mutationFn: async ({ s, motivo }: { s: Sitrep; motivo: string }) => {
      const r = await fetchAudit(`/api/sitreps/${s.id}`, "PUT", {
        responsable,
        motivo,
        body: { enviado: true },
      });
      return leerConfirmacion(r);
    },
    onSuccess: () => {
      toast.success("SITREP marcado como enviado");
      setEnviando(null);
      qc.invalidateQueries({ queryKey: clave });
      qc.invalidateQueries({ queryKey: ["alertas"] });
    },
    onError: (e: Error) => {
      setEnviando(null);
      toast.error(e.message);
    },
  });

  const eliminar = useMutation({
    mutationFn: async ({ s, motivo }: { s: Sitrep; motivo: string }) => {
      return bajaConAviso(`/api/sitreps/${s.id}`, responsable, motivo);
    },
    onSuccess: (data) => {
      toast.success("SITREP eliminado del flujo", { description: data?.aviso });
      qc.invalidateQueries({ queryKey: clave });
      setEliminando(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const enviarGenerar = () => {
    if (tipo === SIN_VALOR) {
      toast.error("Seleccione el tipo de SITREP");
      return;
    }
    generar.mutate();
  };

  const renderPendientes = () => (
    <ul className="mt-3 space-y-1.5 text-sm">
      <li className="flex items-start gap-2">
        <Check className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
        <span>
          {brote.casos.length} {brote.casos.length === 1 ? "caso incluido" : "casos incluidos"} en
          los conteos del brote
        </span>
      </li>
      {anulados > 0 && (
        <li className="flex items-start gap-2">
          <CircleAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <span>
            {anulados} {anulados === 1 ? "anulado excluido" : "anulados excluidos"} de los conteos —
            conservado
            {anulados === 1 ? "" : "s"} en el historial
          </span>
        </li>
      )}
      <li className="flex items-start gap-2">
        {brote.numeroExpuestos ? (
          <>
            <Check className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
            <span>Denominadores completos</span>
          </>
        ) : (
          <>
            <CircleAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
            <span className="text-amber-700">
              Número de expuestos sin registrar — tasas no calculables
            </span>
          </>
        )}
      </li>
      {pendientesClasificacion > 0 && (
        <li className="flex items-start gap-2">
          <CircleAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <span className="text-amber-700">
            {pendientesClasificacion} fallecido{pendientesClasificacion === 1 ? "" : "s"} pendiente
            {pendientesClasificacion === 1 ? "" : "s"} de UDA
          </span>
        </li>
      )}
      {sinFechaSintomas > 0 && (
        <li className="flex items-start gap-2">
          <CircleAlert className="h-4 w-4 shrink-0 text-amber-600 mt-0.5" aria-hidden="true" />
          <span className="text-amber-700">
            {sinFechaSintomas} caso{sinFechaSintomas === 1 ? "" : "s"} sin fecha de inicio de
            síntomas — excluido
            {sinFechaSintomas === 1 ? "" : "s"} de la curva epidémica
          </span>
        </li>
      )}
      <li className="flex items-start gap-2">
        {responsable.trim() !== "" ? (
          <>
            <Check className="h-4 w-4 shrink-0 text-emerald-600 mt-0.5" aria-hidden="true" />
            <span>Responsable registrado: {responsable}</span>
          </>
        ) : (
          <>
            <Circle className="h-4 w-4 shrink-0 text-zinc-400 mt-0.5" aria-hidden="true" />
            <span className="text-zinc-500">Responsable registrado: (no registrado)</span>
          </>
        )}
      </li>
    </ul>
  );

  return (
    <div className="space-y-4">
      {/* Verificar antes de emitir: espejo en pantalla del resumen que el SITREP exporta al emitirse */}
      <Card className="border-l-4 border-l-teal-600">
        <CardContent className="p-4 sm:p-5">
          <p className="text-sm font-semibold">Verificar antes de emitir</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Resumen operativo — el reporte exporta esta verificación al emitirse
          </p>
          {renderPendientes()}
        </CardContent>
      </Card>

      {/* Flujo de SITREP */}
      <Card>
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-sm font-semibold">Flujo de reportes de situación</p>
              <p className="text-xs text-muted-foreground mt-0.5">
                Reportes obligatorios al INS — Anexo 2 del protocolo. Los SITREP de 24 y 72 horas
                son de carácter inmediato.
              </p>
            </div>
            <Button
              className="bg-teal-600 hover:bg-teal-700 shrink-0"
              onClick={() => setDialogoAbierto(true)}
            >
              <Plus className="mr-2 h-4 w-4" /> Generar SITREP
            </Button>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {TIPOS_SITREP.map((t) => (
              <div key={t.value} className="rounded-lg border bg-muted/30 p-3">
                <p className="text-xs font-semibold text-teal-800">{t.label}</p>
                <p className="text-[11px] font-medium text-amber-700 mt-0.5">{t.plazo}</p>
                <p className="text-xs text-muted-foreground mt-1 leading-snug">{t.desc}</p>
              </div>
            ))}
          </div>
          <div className="mt-4 pt-4 border-t">
            <EstadoSitrepObligatorio brote={brote} />
          </div>
        </CardContent>
      </Card>

      {/* Destinatario + descargas fijas */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-wrap">
        <div className="flex items-center gap-2 text-sm">
          <Send className="h-4 w-4 text-teal-700" />
          <span className="text-muted-foreground">Envío al INS:</span>
          <span>Según el canal institucional establecido.</span>
        </div>
        <div className="flex flex-wrap gap-2 sm:ml-auto">
          <Button variant="outline" onClick={() => window.open(`/api/export/capsula/${brote.id}`)}>
            <FileText className="mr-2 h-4 w-4" /> Cápsula de información (Word)
          </Button>
          <Button variant="outline" onClick={() => window.open(`/api/export/matriz/${brote.id}`)}>
            <Download className="mr-2 h-4 w-4" /> Matriz de caracterización (Excel)
          </Button>
        </div>
      </div>

      {/* Historial */}
      {brote.sitreps.length === 0 ? (
        <EmptyState
          icono={<FileText className="h-8 w-8" />}
          titulo="Aún no se han generado reportes"
          descripcion="Genere la cápsula de información con la notificación inmediata y los SITREP de 24 y 72 horas según los plazos del protocolo."
          accion={
            <Button
              className="bg-teal-600 hover:bg-teal-700"
              onClick={() => setDialogoAbierto(true)}
            >
              <Plus className="mr-2 h-4 w-4" /> Generar SITREP
            </Button>
          }
        />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Tipo</TableHead>
                <TableHead>Generado</TableHead>
                <TableHead>Estado del envío</TableHead>
                <TableHead className="hidden md:table-cell">Notas</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brote.sitreps.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    <BadgeTipoSitrep tipo={s.tipo} />
                  </TableCell>
                  <TableCell className="text-sm">{fmtFechaHora(s.fechaGenerado)}</TableCell>
                  <TableCell>
                    {s.enviado ? (
                      <Badge
                        variant="outline"
                        className="bg-emerald-50 text-emerald-700 border-emerald-300 whitespace-normal text-left"
                      >
                        Enviado {fmtFechaHora(s.fechaEnvio)}
                      </Badge>
                    ) : (
                      <Badge
                        variant="outline"
                        className="bg-zinc-100 text-zinc-600 border-zinc-300"
                      >
                        Borrador
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-[280px]">
                    <span className="line-clamp-2">{s.notas ?? "—"}</span>
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-teal-700 hover:text-teal-800 hover:bg-teal-50"
                        onClick={() => window.open(`/api/export/sitrep/${s.id}`)}
                        aria-label="Descargar SITREP en Word"
                        title="Descargar Word"
                      >
                        <Download className="h-4 w-4" />
                      </Button>
                      {!s.enviado && (
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-emerald-700 hover:text-emerald-800 hover:bg-emerald-50"
                          onClick={() => setEnviando(s)}
                          disabled={marcarEnviado.isPending}
                          aria-label="Marcar como enviado al INS"
                          title="Marcar como enviado"
                        >
                          <MailCheck className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                        onClick={() => setEliminando(s)}
                        aria-label="Eliminar SITREP"
                        title="Eliminar"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Diálogo generar SITREP */}
      <Dialog open={dialogoAbierto} onOpenChange={setDialogoAbierto}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Generar SITREP</DialogTitle>
            <DialogDescription>
              El documento de Word se genera con los datos actuales del brote ({brote.codigo}) y se
              descarga automáticamente.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="tipo-sitrep" className="text-xs font-medium text-muted-foreground">
                Tipo de reporte<span className="text-rose-600 ml-0.5">*</span>
              </Label>
              <Select value={tipo} onValueChange={setTipo}>
                <SelectTrigger id="tipo-sitrep" className="w-full">
                  <SelectValue placeholder="Seleccione el tipo" />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_SITREP.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                {tipo !== SIN_VALOR
                  ? TIPOS_SITREP.find((t) => t.value === tipo)?.desc
                  : "Plazo y contenido dependen del tipo de reporte."}
              </p>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="notas-sitrep" className="text-xs font-medium text-muted-foreground">
                Notas
              </Label>
              <Textarea
                id="notas-sitrep"
                rows={3}
                value={notas}
                onChange={(e) => setNotas(e.target.value)}
                placeholder="Novedades para incluir en el reporte (nuevos casos, cambios de hipótesis…)"
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDialogoAbierto(false)}
              disabled={generar.isPending}
            >
              Cancelar
            </Button>
            <Button
              className="bg-teal-600 hover:bg-teal-700"
              onClick={enviarGenerar}
              disabled={generar.isPending}
            >
              {generar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Generar y descargar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Registro del envío real al INS: motivo antes de marcar */}
      <DialogoMotivo
        open={enviando !== null}
        onOpenChange={(v) => !v && setEnviando(null)}
        titulo="Registro de envío al INS"
        descripcion={
          "Registro del envío real del SITREP al correo del INS. Descargar el documento no equivale a notificar: la fecha y el motivo quedan en el historial."
        }
        textoBoton="Registrar envío"
        cargando={marcarEnviado.isPending}
        onConfirmar={(motivo) => {
          if (enviando) marcarEnviado.mutate({ s: enviando, motivo });
        }}
      />

      {/* Baja del SITREP del flujo: motivo obligatorio */}
      <DialogoMotivo
        open={eliminando !== null}
        onOpenChange={(v) => !v && setEliminando(null)}
        titulo="Eliminar SITREP del historial"
        descripcion={
          "Se retira este reporte del flujo de notificación. Los documentos emitidos y archivados se conservan con su trazabilidad."
        }
        textoBoton="Eliminar SITREP"
        tonoBoton="destructive"
        cargando={eliminar.isPending}
        onConfirmar={(motivo) => {
          if (eliminando) eliminar.mutate({ s: eliminando, motivo });
        }}
      />
    </div>
  );
}
