"use client";

// Detalle del brote: cabecera con acciones, indicadores, banners de plazos y
// pestañas con los componentes de la investigación.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Biohazard,
  CalendarCheck,
  FileSpreadsheet,
  FileText,
  FlaskConical,
  ListChecks,
  Stethoscope,
  TrendingUp,
  TriangleAlert,
  Users,
} from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  CRITERIOS_CONFIRMACION,
  labelEstadoBrote,
  labelGrupoPoblacional,
  labelTipoBrote,
} from "@/lib/iaas/constants";
import {
  BadgeEstadoBrote,
  EmptyState,
  fmtFecha,
  fmtPorcentaje,
  StatCard,
} from "@/components/iaas/shared";
import { useUiStore } from "@/hooks/ui-store";
import { apiGet, esHoyOFuturo, type BroteDetalle } from "./tipos";
import BroteForm from "./brote-form";
import ChecklistPanel from "./checklist-panel";
import CasosBrotePanel from "./casos-brote-panel";
import CurvaEpidemica, { type DetalleCurvaEpidemica } from "./curva-epidemica";
import MedidasPanel from "./medidas-panel";
import SitrepsPanel from "./sitreps-panel";
import UdaPanel from "./uda-panel";
import TrazabilidadPanel from "./trazabilidad-panel";

const ESTADOS_HIPOTESIS: Record<string, string> = {
  FORMULADA: "Formulada",
  EN_EVALUACION: "En evaluación",
  CONFIRMADA: "Confirmada",
  REFORMULADA: "Reformulada",
};

const TIPOS_MICRO: Record<string, string> = {
  BACTERIA: "Bacteria",
  HONGO: "Hongo / levadura",
  VIRUS: "Virus",
  PARASITO: "Parásito",
};

/** Brote del API con los campos de honestidad del cierre (curvaDetalle e indicadores provisionales) */
type BroteDetalleHonesto = BroteDetalle & {
  curvaDetalle?: DetalleCurvaEpidemica;
  indicadores: BroteDetalle["indicadores"] & {
    sinClasificar?: number;
    fallecidosPendientesClasificacion?: number;
    provisional?: boolean;
    notasProvisional?: string[];
  };
};

function Par({ etiqueta, valor }: { etiqueta: string; valor: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4 border-b py-2.5 text-sm">
      <dt className="text-muted-foreground shrink-0">{etiqueta}</dt>
      <dd className="font-medium text-right">{valor}</dd>
    </div>
  );
}

export default function BroteDetail({ broteId }: { broteId: string }) {
  const cerrarBroteDetalle = useUiStore((s) => s.cerrarBroteDetalle);
  const [editando, setEditando] = useState(false);

  const {
    data: brote,
    isLoading,
    error,
    refetch,
  } = useQuery<BroteDetalleHonesto>({
    queryKey: ["brote", broteId],
    queryFn: () => apiGet<BroteDetalleHonesto>(`/api/brotes/${broteId}`),
  });

  if (error) {
    return (
      <EmptyState
        titulo="No fue posible cargar el brote"
        descripcion="Puede que el brote haya sido eliminado o que haya un problema de conexión."
        accion={
          <div className="flex gap-2">
            <Button variant="outline" onClick={() => cerrarBroteDetalle()}>
              <ArrowLeft className="mr-2 h-4 w-4" /> Volver a la lista
            </Button>
            <Button onClick={() => refetch()}>Reintentar</Button>
          </div>
        }
      />
    );
  }

  if (isLoading || !brote) {
    return (
      <div className="space-y-4">
        <div className="flex items-center gap-3">
          <Skeleton className="h-9 w-9" />
          <Skeleton className="h-7 w-56" />
        </div>
        <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  const ind = brote.indicadores;
  const pendientesClasificacion = ind.fallecidosPendientesClasificacion ?? 0;
  const elegibleCierre =
    brote.fechaElegibleCierre !== null &&
    esHoyOFuturo(brote.fechaElegibleCierre) &&
    brote.estado !== "CERRADO" &&
    brote.estado !== "DESCARTADO";
  const criterio = CRITERIOS_CONFIRMACION.find(
    (c) => c.value === brote.criterioConfirmacion,
  )?.label;

  const renderResumenBrote = () => (
    <TabsContent value="resumen" className="mt-4 space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-semibold mb-2">Identificación</p>
            <dl>
              <Par etiqueta="Código" valor={<span className="font-mono">{brote.codigo}</span>} />
              <Par etiqueta="Estado" valor={labelEstadoBrote(brote.estado)} />
              <Par etiqueta="IPS" valor={`${brote.ips.nombre} (${brote.ips.municipio})`} />
              <Par etiqueta="Fecha de identificación" valor={fmtFecha(brote.fechaIdentificacion)} />
              <Par etiqueta="Fecha de notificación" valor={fmtFecha(brote.fechaNotificacion)} />
              <Par
                etiqueta="Notificación oportuna (24 h)"
                valor={
                  brote.notificacionOportuna === null
                    ? "Sin dato"
                    : brote.notificacionOportuna
                      ? "Sí"
                      : "No"
                }
              />
              <Par etiqueta="Fecha de inicio (caso índice)" valor={fmtFecha(brote.fechaInicio)} />
              <Par etiqueta="Fecha del último caso" valor={fmtFecha(brote.fechaUltimoCaso)} />
              <Par etiqueta="Fecha de cierre" valor={fmtFecha(brote.fechaCierre)} />
              {elegibleCierre && (
                <Par
                  etiqueta="Elegible para cierre desde"
                  valor={fmtFecha(brote.fechaElegibleCierre)}
                />
              )}
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-semibold mb-2">Agente, servicio y población</p>
            <dl>
              <Par etiqueta="Microorganismo" valor={brote.microorganismo ?? "En estudio"} />
              <Par
                etiqueta="Tipo de microorganismo"
                valor={
                  brote.tipoMicroorganismo
                    ? (TIPOS_MICRO[brote.tipoMicroorganismo] ?? brote.tipoMicroorganismo)
                    : "—"
                }
              />
              <Par etiqueta="Perfil de resistencia" valor={brote.perfilResistencia ?? "—"} />
              <Par etiqueta="Tipo de muestra" valor={brote.tipoMuestra ?? "—"} />
              <Par etiqueta="Servicio principal" valor={brote.servicioPrincipal ?? "—"} />
              <Par
                etiqueta="Servicios afectados"
                valor={
                  brote.serviciosAfectadosArr.length > 0
                    ? brote.serviciosAfectadosArr.join(", ")
                    : "—"
                }
              />
              <Par etiqueta="Tipo de brote" valor={labelTipoBrote(brote.tipoBrote) || "—"} />
              <Par etiqueta="Criterio de confirmación" valor={criterio ?? "Sin definir"} />
              <Par
                etiqueta="Grupo poblacional"
                valor={labelGrupoPoblacional(brote.grupoPoblacional) || "—"}
              />
              <Par etiqueta="Número de expuestos" valor={brote.numeroExpuestos ?? "Sin dato"} />
              <Par etiqueta="Pseudobrote" valor={brote.esPseudobrote ? "Sí" : "No"} />
            </dl>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-semibold mb-2">Definición de caso</p>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {brote.definicionCaso ??
                "Definición de caso pendiente (componente 5 de la investigación)."}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-semibold mb-2">
              Hipótesis de contagio
              {brote.hipotesisEstado && (
                <span className="ml-2 text-xs font-medium text-teal-700">
                  {ESTADOS_HIPOTESIS[brote.hipotesisEstado] ?? brote.hipotesisEstado}
                </span>
              )}
            </p>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {brote.hipotesis ??
                "Hipótesis pendiente de formulación (componente 9 de la investigación)."}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4 sm:p-5">
            <p className="text-sm font-semibold mb-2">Notas</p>
            <p className="text-sm text-muted-foreground leading-relaxed whitespace-pre-line">
              {brote.notas ?? "Sin notas registradas."}
            </p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">Mortalidad</p>
          <p className="text-lg font-semibold mt-1">{fmtPorcentaje(ind.mortalidad)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">Muertes asociadas / expuestos</p>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">
            Letalidad atribuible
          </p>
          <p className="text-lg font-semibold mt-1">{fmtPorcentaje(ind.letalidadAtribuible)}</p>
          <p className="text-xs text-muted-foreground mt-0.5">Muertes atribuibles / infectados</p>
        </div>
        <div className="rounded-lg border bg-card p-3">
          <p className="text-xs uppercase tracking-wide text-muted-foreground">SITREP generados</p>
          <p className="text-lg font-semibold mt-1">{brote.sitreps.length}</p>
          <p className="text-xs text-muted-foreground mt-0.5">Reportes en el historial del brote</p>
        </div>
      </div>
    </TabsContent>
  );

  const renderEstadisticas = () => (
    <div className="grid gap-4 grid-cols-2 lg:grid-cols-4">
      <StatCard
        titulo="Infectados"
        valor={ind.infectados}
        detalle={`${ind.totalCasos} casos en total`}
        icono={<Users className="h-5 w-5" />}
        tono="rose"
      />
      <StatCard
        titulo="Colonizados"
        valor={ind.colonizados}
        detalle="Cultivos de tamizaje positivos"
        icono={<Users className="h-5 w-5" />}
        tono="teal"
      />
      <StatCard
        titulo="Tasa de ataque"
        valor={fmtPorcentaje(ind.tasaAtaque)}
        detalle={ind.expuestos != null ? `${ind.expuestos} expuestos` : "Registre los expuestos"}
        icono={<TrendingUp className="h-5 w-5" />}
        tono="amber"
      />
      <StatCard
        titulo="Fallecidos"
        valor={ind.fallecidos}
        detalle={
          ind.fallecidos > 0
            ? `${ind.muertesAsociadas} asociadas · ${ind.muertesAtribuibles} atribuibles${
                pendientesClasificacion > 0
                  ? ` · ${pendientesClasificacion} pendiente${pendientesClasificacion === 1 ? "" : "s"} de clasificación`
                  : ""
              }`
            : "Sin muertes en el brote"
        }
        icono={<Stethoscope className="h-5 w-5" />}
        tono={ind.fallecidos > 0 ? "rose" : "zinc"}
      />
    </div>
  );

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
          <div className="flex items-start gap-3 min-w-0">
            <Button
              variant="outline"
              size="icon"
              className="shrink-0"
              onClick={cerrarBroteDetalle}
              aria-label="Volver a la lista de brotes"
            >
              <ArrowLeft className="h-4 w-4" />
            </Button>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-semibold tracking-tight font-mono text-teal-800">
                  {brote.codigo}
                </h1>
                <BadgeEstadoBrote estado={brote.estado} />
                {brote.esPseudobrote && (
                  <span className="text-xs font-medium text-zinc-600 border border-zinc-300 bg-zinc-100 rounded-full px-2 py-0.5">
                    Pseudobrote
                  </span>
                )}
              </div>
              <p className="text-sm text-muted-foreground mt-1">
                {brote.ips.nombre} · {brote.ips.municipio}
                {brote.servicioPrincipal ? ` · ${brote.servicioPrincipal}` : ""}
                {brote.microorganismo ? ` · ${brote.microorganismo}` : " · Agente en estudio"}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="outline" onClick={() => setEditando(true)}>
              Editar
            </Button>
            <Button variant="outline" onClick={() => window.open(`/api/export/matriz/${brote.id}`)}>
              <FileSpreadsheet className="mr-2 h-4 w-4" /> Matriz Excel
            </Button>
            <Button
              className="bg-teal-600 hover:bg-teal-700"
              onClick={() => window.open(`/api/export/capsula/${brote.id}`)}
            >
              <FileText className="mr-2 h-4 w-4" /> Cápsula Word
            </Button>
          </div>
        </div>
      </div>

      {/* Indicadores */}
      {renderEstadisticas()}

      {/* Indicadores provisionales: datos pendientes que afectan la interpretación */}
      {ind.provisional === true && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900 [&>svg]:text-amber-600">
          <TriangleAlert className="h-4 w-4" />
          <AlertTitle>Indicadores provisionales</AlertTitle>
          <AlertDescription className="text-amber-800">
            <ul className="list-disc pl-4 space-y-0.5">
              {(ind.notasProvisional ?? []).map((nota, i) => (
                <li key={i} className="text-xs leading-relaxed">
                  {nota}
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Banners contextuales */}
      {brote.notificacionOportuna === false && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Notificación fuera del plazo de 24 h</AlertTitle>
          <AlertDescription>
            La notificación se realizó {fmtFecha(brote.fechaNotificacion)}, superando las 24 horas
            desde la identificación del brote ({fmtFecha(brote.fechaIdentificacion)}). Registre la
            situación en el SITREP.
          </AlertDescription>
        </Alert>
      )}
      {elegibleCierre && (
        <Alert className="border-teal-300 bg-teal-50 text-teal-900 [&>svg]:text-teal-700">
          <CalendarCheck className="h-4 w-4" />
          <AlertTitle>Elegible para cierre</AlertTitle>
          <AlertDescription className="text-teal-800">
            Han transcurrido 4 semanas sin casos relacionados (cierre sugerido:{" "}
            {fmtFecha(brote.fechaElegibleCierre)}). Genere el SITREP de cierre y actualice el estado
            del brote.
          </AlertDescription>
        </Alert>
      )}
      {brote.estado === "CERRADO" && (
        <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900 [&>svg]:text-emerald-700">
          <CalendarCheck className="h-4 w-4" />
          <AlertTitle>Brote cerrado</AlertTitle>
          <AlertDescription className="text-emerald-800">
            Cierre registrado el {fmtFecha(brote.fechaCierre)} — 4 semanas sin nuevos casos
            relacionados.
          </AlertDescription>
        </Alert>
      )}

      {/* Pestañas */}
      <Tabs defaultValue="resumen">
        <TabsList className="h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="resumen">Resumen</TabsTrigger>
          <TabsTrigger value="componentes">
            <ListChecks className="mr-1.5 h-3.5 w-3.5" /> Componentes
          </TabsTrigger>
          <TabsTrigger value="casos">
            <Users className="mr-1.5 h-3.5 w-3.5" /> Casos ({brote.casos.length})
          </TabsTrigger>
          <TabsTrigger value="curva">
            <TrendingUp className="mr-1.5 h-3.5 w-3.5" /> Curva epidémica
          </TabsTrigger>
          <TabsTrigger value="medidas">
            <Biohazard className="mr-1.5 h-3.5 w-3.5" /> Medidas
          </TabsTrigger>
          <TabsTrigger value="sitrep">
            <FileText className="mr-1.5 h-3.5 w-3.5" /> SITREP ({brote.sitreps.length})
          </TabsTrigger>
          <TabsTrigger value="muertes">
            <Stethoscope className="mr-1.5 h-3.5 w-3.5" /> Muertes (UDA)
          </TabsTrigger>
          <TabsTrigger value="trazabilidad">
            <FlaskConical className="mr-1.5 h-3.5 w-3.5" /> Trazabilidad
          </TabsTrigger>
        </TabsList>

        {renderResumenBrote()}

        <TabsContent value="componentes" className="mt-4">
          <ChecklistPanel broteId={brote.id} items={brote.checklist} />
        </TabsContent>

        <TabsContent value="casos" className="mt-4">
          <CasosBrotePanel brote={brote} />
        </TabsContent>

        <TabsContent value="curva" className="mt-4">
          <CurvaEpidemica curva={brote.curvaEpidemica} detalle={brote.curvaDetalle} />
        </TabsContent>

        <TabsContent value="medidas" className="mt-4">
          <MedidasPanel broteId={brote.id} medidas={brote.medidas} />
        </TabsContent>

        <TabsContent value="sitrep" className="mt-4">
          <SitrepsPanel brote={brote} />
        </TabsContent>

        <TabsContent value="muertes" className="mt-4">
          <UdaPanel brote={brote} />
        </TabsContent>

        <TabsContent value="trazabilidad" className="mt-4">
          <TrazabilidadPanel broteId={brote.id} trazabilidades={brote.trazabilidades} />
        </TabsContent>
      </Tabs>

      {/* Edición del brote (montaje condicional para precargar datos frescos) */}
      {editando && (
        <BroteForm key={brote.updatedAt} open={editando} onOpenChange={setEditando} brote={brote} />
      )}
    </div>
  );
}
