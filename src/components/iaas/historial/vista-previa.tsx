"use client";

// ============================================================================
// QUINTA REFORMA — Vista previa de una restauración / recuperación
// ============================================================================
// Componente compartido por "Respaldo y restauración" (archivo validado) y
// "Recuperación" (punto local). Muestra SOLO información: previsualizar no
// modifica nada ni autoriza la sustitución.

import type { ReactNode } from "react";
import { AlertTriangle, CheckCircle2, FileWarning, ListX, XCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { CLASES_SCROLL, etiquetaConteo } from "./formato";
import type { EfectoRestauracion, ResultadoValidacion } from "./tipos";

function ListaConteos({
  titulo,
  conteos,
  tono,
}: {
  titulo: string;
  conteos: Record<string, number>;
  tono: "teal" | "zinc";
}) {
  const entradas = Object.entries(conteos);
  return (
    <div
      className={`rounded-lg border p-3 ${tono === "teal" ? "border-teal-200 bg-teal-50/40" : "border-zinc-200 bg-zinc-50"}`}
    >
      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-foreground">{titulo}</p>
      {entradas.length === 0 ? (
        <p className="text-xs text-muted-foreground">Sin registros.</p>
      ) : (
        <dl className="space-y-1">
          {entradas.map(([clave, n]) => (
            <div key={clave} className="flex items-baseline justify-between gap-2 text-sm">
              <dt className="text-muted-foreground">{etiquetaConteo(clave)}</dt>
              <dd className="font-mono font-medium">{n}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}

function ListaDejaranDeAparecer({
  lista,
}: {
  lista: { brotes: string[]; casos: string[]; reportesEmitidos: string[]; ips: string[] };
}) {
  const vacia =
    lista.brotes.length === 0 &&
    lista.casos.length === 0 &&
    lista.reportesEmitidos.length === 0 &&
    lista.ips.length === 0;
  if (vacia) {
    return <p className="text-sm">No hay registros que dejarán de aparecer.</p>;
  }
  const grupos: { etiqueta: string; items: string[] }[] = [
    { etiqueta: "Brotes", items: lista.brotes },
    { etiqueta: "Casos", items: lista.casos },
    { etiqueta: "Reportes emitidos", items: lista.reportesEmitidos },
    { etiqueta: "IPS", items: lista.ips },
  ].filter((g) => g.items.length > 0);
  return (
    <div className="space-y-2">
      {grupos.map((g) => (
        <div key={g.etiqueta}>
          <p className="text-xs font-semibold">
            {g.etiqueta} que dejarían de aparecer ({g.items.length})
          </p>
          <ul
            className={`mt-1 max-h-32 space-y-0.5 overflow-y-auto pl-4 text-xs ${CLASES_SCROLL}`}
            style={{ listStyleType: "disc" }}
          >
            {g.items.slice(0, 50).map((it, i) => (
              <li key={`${g.etiqueta}-${i}`} className="break-words">
                {it}
              </li>
            ))}
            {g.items.length > 50 && (
              <li className="text-muted-foreground">… y {g.items.length - 50} más</li>
            )}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function VistaPreviaRestauracion({
  validacion,
  efecto,
  encabezado,
}: {
  validacion: ResultadoValidacion;
  efecto: EfectoRestauracion;
  encabezado?: ReactNode;
}) {
  return (
    <div className="space-y-4">
      {encabezado}

      {/* ---------- Conteo del respaldo vs conjunto activo ---------- */}
      <div className="grid gap-3 md:grid-cols-2">
        <ListaConteos titulo="Contenido del respaldo" conteos={validacion.conteos} tono="teal" />
        <ListaConteos
          titulo="Conjunto activo actual"
          conteos={efecto.conteosActuales}
          tono="zinc"
        />
      </div>

      {/* ---------- Estado de las verificaciones ---------- */}
      <div className="space-y-2">
        <h4 className="text-sm font-semibold">Estado de las verificaciones</h4>
        {validacion.valido ? (
          <Alert className="border-emerald-300 bg-emerald-50 text-emerald-900">
            <CheckCircle2 className="text-emerald-600" />
            <AlertTitle>Respaldo verificado</AlertTitle>
            <AlertDescription className="text-emerald-800">
              El respaldo superó todas las verificaciones de estructura, identificadores,
              relaciones, manifiesto y archivos.
            </AlertDescription>
          </Alert>
        ) : (
          <Alert variant="destructive">
            <XCircle />
            <AlertTitle>El respaldo NO superó la validación</AlertTitle>
            <AlertDescription>
              <p>Los errores de integridad impiden continuar.</p>
              <ul className="mt-2 w-full space-y-1">
                {validacion.errores.map((err, i) => (
                  <li
                    key={`${err.codigo}-${i}`}
                    className="rounded border border-rose-200 bg-rose-50/60 px-2 py-1 text-xs"
                  >
                    <span className="font-mono font-semibold">{err.codigo}</span>
                    {err.entidad && (
                      <span className="text-muted-foreground">
                        {" "}
                        ({err.entidad}
                        {err.registroId ? ` · ${err.registroId}` : ""})
                      </span>
                    )}
                    <span className="block">{err.mensaje}</span>
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </div>

      {/* ---------- Advertencias ---------- */}
      {validacion.advertencias.length > 0 && (
        <Alert className="border-amber-300 bg-amber-50 text-amber-900">
          <AlertTriangle className="text-amber-600" />
          <AlertTitle>Advertencias ({validacion.advertencias.length})</AlertTitle>
          <AlertDescription className="text-amber-800">
            <p>Las advertencias explican su efecto y permiten continuar bajo responsabilidad.</p>
            <ul className="mt-2 w-full space-y-1">
              {validacion.advertencias.map((adv, i) => (
                <li
                  key={`${adv.codigo}-${i}`}
                  className="rounded border border-amber-200 bg-amber-50/60 px-2 py-1 text-xs"
                >
                  <span className="font-mono font-semibold">{adv.codigo}</span>
                  <span className="block">{adv.mensaje}</span>
                </li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* ---------- Migraciones ---------- */}
      {validacion.migraciones.length > 0 && (
        <Card className="border-zinc-300 bg-zinc-50 shadow-none">
          <CardContent className="p-4 space-y-2">
            <h4 className="flex items-center gap-2 text-sm font-semibold">
              <FileWarning className="h-4 w-4 text-zinc-500" /> Migraciones que se aplicarían
            </h4>
            <ul className="space-y-1.5">
              {validacion.migraciones.map((m, i) => (
                <li key={`${m.desde}-${m.hacia}-${i}`} className="text-sm">
                  <span className="font-mono text-xs">
                    v{m.desde} → v{m.hacia}
                  </span>
                  <span className="ml-2 text-muted-foreground">{m.descripcion}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              Las migraciones se ejecutan sobre una copia de trabajo; el archivo original se
              conserva.
            </p>
          </CardContent>
        </Card>
      )}

      {/* ---------- Efecto sobre el conjunto actual ---------- */}
      <Alert className="border-2 border-amber-400 bg-amber-50 text-amber-950">
        <ListX className="text-amber-600" />
        <AlertTitle className="font-semibold">Efecto sobre el conjunto actual</AlertTitle>
        <AlertDescription className="text-amber-900">
          <p className="font-medium">{efecto.tipoOperacion}</p>
          {efecto.dejaranDeAparecer ? (
            <div className="mt-2 w-full">
              <ListaDejaranDeAparecer lista={efecto.dejaranDeAparecer} />
            </div>
          ) : (
            <p className="mt-1">
              Los registros del conjunto activo que no estén en este contenido dejarán de aparecer.
            </p>
          )}
          {efecto.mismoConjunto === false && (
            <p className="mt-2 rounded border border-amber-400 bg-amber-100/70 px-2 py-1 text-xs font-medium">
              El respaldo proviene de OTRO conjunto de datos (datasetId distinto).
            </p>
          )}
        </AlertDescription>
      </Alert>

      {/* ---------- Diferenciación explícita ---------- */}
      <p className="rounded-md border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900">
        Esta operación <strong>REEMPLAZA el conjunto activo completo</strong>. No es una importación
        acumulativa: los datos actuales que no estén en el respaldo dejarán de aparecer en el
        conjunto activo (quedarán recuperables mediante el punto de recuperación que se crea antes
        de sustituir).
      </p>
    </div>
  );
}
