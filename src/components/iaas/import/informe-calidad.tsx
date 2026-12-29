"use client";

import { AlertTriangle, CheckCircle2, ClipboardCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { InformeCalidad } from "@/lib/iaas/importacion-calidad";

const etiquetas: Record<string, string> = {
  fechaNacimiento: "Fecha de nacimiento",
  fechaIngresoIps: "Fecha de ingreso a la IPS",
  fechaIngresoServicio: "Fecha de ingreso al servicio",
  fechaInicioSintomas: "Fecha de inicio de síntomas",
  fechaTomaMuestra: "Fecha de toma de muestra",
  fechaDefuncion: "Fecha de defunción",
  nombres: "Nombres",
  numeroDocumento: "Documento",
  sivigilaId: "ID del sistema de vigilancia",
  tipoClasificacion: "Clasificación del caso",
  microorganismo: "Microorganismo",
  identificador: "Identificador",
  edad: "Edad",
};
const categorias = {
  DATOS_INCOMPLETOS: "Datos incompletos",
  FECHAS: "Fechas",
  DUPLICADOS: "Duplicados",
  CLASIFICACION: "Clasificación",
  OTROS: "Otros datos",
};

export default function InformeCalidadArchivo({
  informe,
  archivo,
  desactualizado = false,
}: {
  informe: InformeCalidad;
  archivo: string;
  desactualizado?: boolean;
}) {
  return (
    <Card className="min-w-0 border-teal-200" aria-label="Informe de calidad del archivo">
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ClipboardCheck className="h-5 w-5 text-teal-700" /> Informe de calidad
        </CardTitle>
        <CardDescription className="break-words">
          {archivo} · {informe.totalFilas} filas analizadas. Aún no se ha guardado ningún caso.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {desactualizado && (
          <div
            role="alert"
            className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900"
          >
            El mapeo o las opciones cambiaron. Este informe corresponde a la revisión anterior.
            Actualice el informe antes de importar.
          </div>
        )}
        <div className="grid gap-3 rounded-lg bg-teal-50/60 p-3 text-sm sm:grid-cols-2">
          <p>
            <strong>Fechas:</strong> cuándo comenzaron los síntomas o cuándo se tomó la muestra. Se
            muestran como día/mes/año.
          </p>
          <p>
            <strong>Clasificación del caso:</strong> Infección, Colonización o Pendiente de
            revisión. Es una categoría clínica, no una fecha.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Cada variable se evalúa con la columna asignada en el mapeo de esta revisión. Si la
          columna es incorrecta, ajuste el mapeo; si el valor es incorrecto, corrija el Excel y
          vuelva a cargarlo.
        </p>
        <div className="grid gap-3 sm:grid-cols-3" aria-live="polite">
          {[
            [
              "Sin hallazgos en campos evaluados",
              informe.filasSinHallazgos,
              "border-emerald-200 bg-emerald-50 text-emerald-900",
            ],
            [
              "Requieren revisión",
              informe.filasConAdvertencias,
              "border-amber-200 bg-amber-50 text-amber-900",
            ],
            [
              "Se omitirían al importar",
              informe.filasOmitidas,
              "border-rose-200 bg-rose-50 text-rose-900",
            ],
          ].map(([label, value, color]) => (
            <div key={label} className={`rounded-lg border p-3 ${color}`}>
              <p className="text-xs font-medium">{label}</p>
              <p className="text-2xl font-semibold mt-1">{value}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {Object.entries(categorias).map(([key, label]) => (
            <Badge key={key} variant="outline">
              {label}: {informe.porCategoria[key as keyof typeof categorias]} filas
            </Badge>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          Una fila puede tener varios hallazgos. {informe.clasificacionesPendientes} casos
          registrables quedarían pendientes de clasificación. Los conteos son una revisión previa y
          se confirman al importar.
        </p>
        {informe.camposSinEvaluar.length > 0 && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-sm text-amber-900">
            <p className="font-medium">Revisión parcial: columnas no detectadas o sin mapear</p>
            <p className="mt-1">
              {informe.camposSinEvaluar.map((c) => etiquetas[c] ?? c).join(", ")}.
            </p>
            <p className="mt-1 text-xs">
              Confirme el mapeo en el siguiente paso. La ausencia de estas columnas no demuestra que
              los datos estén completos.
            </p>
          </div>
        )}
        {informe.hallazgos.length ? (
          <div className="max-h-[640px] overflow-y-auto rounded-lg border divide-y">
            {informe.hallazgos.map((h, i) => (
              <article
                key={`${h.fila}-${i}`}
                className="space-y-3 p-4"
                aria-label={`Fila ${h.fila}: ${h.variables.map((v) => v.etiqueta).join(" y ")}`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-sm">Fila {h.fila} del archivo</span>
                  <Badge
                    variant="outline"
                    className={
                      h.nivel === "ERROR"
                        ? "border-rose-200 text-rose-800"
                        : "border-amber-200 text-amber-800"
                    }
                  >
                    {h.nivel === "ERROR" ? "Corregir para incluir la fila" : "Revisión humana"}
                  </Badge>
                </div>
                <div className="grid gap-4 lg:grid-cols-3">
                  <div className="space-y-3 min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                      Variable y dato leído
                    </p>
                    {h.variables.map((v) => (
                      <div
                        key={v.campo}
                        className="rounded-md bg-muted/40 p-2.5 text-xs space-y-1 break-words"
                      >
                        <p className="font-semibold text-sm">{v.etiqueta}</p>
                        <p>
                          <span className="text-muted-foreground">Tipo de dato:</span> {v.tipo}
                        </p>
                        <p>
                          <span className="text-muted-foreground">Columna del archivo:</span>{" "}
                          <span className="font-mono">
                            {v.generado
                              ? "Generado con el prefijo de Opciones"
                              : (v.columna ?? "Sin columna asignada")}
                          </span>
                        </p>
                        <p>
                          <span className="text-muted-foreground">Valor encontrado:</span>{" "}
                          <span className="font-medium">{v.valor}</span>
                        </p>
                        {v.fechaInterpretada && (
                          <p>
                            <span className="text-muted-foreground">Fecha interpretada:</span>{" "}
                            <span className="font-medium">{v.fechaInterpretada}</span> (día/mes/año)
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                      Qué se encontró
                    </p>
                    <p className="text-sm leading-relaxed break-words">{h.mensaje}</p>
                  </div>
                  <div className="min-w-0 space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wide text-teal-800">
                      Decisión para continuar
                    </p>
                    <p className="text-sm leading-relaxed">{h.accion}</p>
                    <p
                      className={`rounded-md p-2.5 text-xs leading-relaxed ${h.filaSeOmitira ? "bg-rose-50 text-rose-900" : "bg-amber-50 text-amber-900"}`}
                    >
                      <strong>Si continúa: </strong>
                      {h.filaSeOmitira
                        ? h.nivel === "ERROR"
                          ? "esta fila no se registrará mientras permanezca el error o duplicado."
                          : "otra incidencia de esta fila impide registrarla. Revise todos sus hallazgos."
                        : h.categoria === "CLASIFICACION"
                          ? "el caso se registrará como Pendiente de revisión. No se asignará Infección o Colonización automáticamente."
                          : "esta advertencia no impide registrar la fila. El dato se conservará sin corregirlo automáticamente."}
                    </p>
                  </div>
                </div>
              </article>
            ))}
          </div>
        ) : (
          <p className="flex items-center gap-2 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4" /> No se encontraron incidencias en los campos
            evaluados.
          </p>
        )}
        {informe.totalHallazgos > informe.hallazgos.length && (
          <p className="text-xs text-muted-foreground">
            Se muestran los primeros {informe.hallazgos.length} de {informe.totalHallazgos}{" "}
            hallazgos. Los conteos incluyen todas las filas.
          </p>
        )}
        <p className="flex items-start gap-2 rounded-lg bg-muted/50 p-3 text-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" /> Corrija las filas que
          se omitirían y vuelva a cargar el archivo. Las advertencias y la clasificación requieren
          revisión epidemiológica; el sistema no corrige datos ni decide la clasificación clínica.
        </p>
      </CardContent>
    </Card>
  );
}
