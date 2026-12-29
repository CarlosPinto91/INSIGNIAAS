"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Bot,
  FileDown,
  FileSpreadsheet,
  FileText,
  GripVertical,
  Loader2,
  RotateCcw,
  SendHorizonal,
  Trash2,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { useUiStore } from "@/hooks/ui-store";

/**
 * Asistente IA de ayuda de INSIGNIAAS.
 *
 * - Botón flotante (abajo a la derecha) + panel lateral de conversación.
 * - Puede consultar datos del sistema (conteos y documentos disponibles) y
 *   ofrecer descargas: SITREP en Word/PDF, base de datos de casos en Excel.
 * - El backend (/api/asistente) restringe el alcance a temas de INSIGNIAAS,
 *   vigilancia de IAAS, Sistema de vigilancia y protocolo INS 2024.
 */

interface AccionDescarga {
  tipo: "sitrep" | "matriz" | "capsula" | "uda";
  id: string;
  formato: "word" | "pdf" | "excel";
  etiqueta: string;
  url: string;
}

interface Mensaje {
  id: number;
  rol: "usuario" | "asistente";
  texto: string;
  acciones?: AccionDescarga[];
}

const PREGUNTAS_SUGERIDAS = [
  "¿Cuántos brotes hay registrados y en qué estado?",
  "¿Cuántos hombres tengo notificados en los brotes?",
  "Resume el perfil demográfico, clínico y microbiológico de los casos",
  "Muéstrame los SITREP disponibles",
  "Quiero descargar la base de datos de casos en Excel",
  "¿Cuáles son los plazos de los SITREP?",
  "¿Cómo genero un respaldo del expediente?",
];

let contadorId = 0;
const nuevoId = () => ++contadorId;

/** Render en línea seguro (negritas, cursivas, código) — sin HTML crudo. */
function enLinea(texto: string): ReactNode[] {
  const partes: ReactNode[] = [];
  const regex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g;
  let ultimo = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = regex.exec(texto)) !== null) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index));
    const t = m[0];
    if (t.startsWith("**")) {
      partes.push(
        <strong key={`n${k++}`} className="font-semibold">
          {t.slice(2, -2)}
        </strong>,
      );
    } else if (t.startsWith("`")) {
      partes.push(
        <code key={`c${k++}`} className="rounded bg-muted px-1 py-0.5 font-mono text-[12px]">
          {t.slice(1, -1)}
        </code>,
      );
    } else {
      partes.push(<em key={`i${k++}`}>{t.slice(1, -1)}</em>);
    }
    ultimo = m.index + t.length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}

// ---------------------------------------------------------------------------
// Tablas Markdown (el asistente entrega tablas cruzadas de conteos)
// ---------------------------------------------------------------------------

type Alineacion = "izq" | "cen" | "der";

/** ¿La línea es una fila de tabla Markdown (empieza por "|")? */
function esFilaTabla(l: string): boolean {
  const t = l.trim();
  return t.startsWith("|") && t.length > 1;
}

/** Celdas de una fila, sin las barras de los extremos. */
function celdasFila(l: string): string[] {
  let t = l.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|")) t = t.slice(0, -1);
  return t.split("|").map((c) => c.trim());
}

/** ¿Fila separadora de encabezado (|---|:-:|---:|)? */
function esFilaSeparadora(cs: string[]): boolean {
  return cs.length > 0 && cs.every((c) => /^:?-+:?$/.test(c));
}

/** Alineación de cada columna leída de la fila separadora. */
function alineacionesDesde(cs: string[]): Alineacion[] {
  return cs.map((c) =>
    c.startsWith(":") && c.endsWith(":") ? "cen" : c.endsWith(":") ? "der" : "izq",
  );
}

function claseAlineacion(a: Alineacion | undefined): string {
  if (a === "cen") return "text-center";
  if (a === "der") return "text-right";
  return "text-left";
}

interface TablaMd {
  encabezado: string[];
  alineacion: Alineacion[];
  filas: string[][];
}

/** Convierte un bloque de líneas de tabla en una estructura renderizable. */
function parsearTabla(lineas: string[]): TablaMd | null {
  const crudas = lineas.map(celdasFila).filter((cs) => !(cs.length > 0 && esFilaSeparadora(cs)));
  if (crudas.length === 0) return null;
  const separadora = lineas.map(celdasFila).find((cs) => cs.length > 0 && esFilaSeparadora(cs));
  const nCols = Math.max(...crudas.map((cs) => cs.length));
  const norm = (cs: string[]): string[] => {
    const copia = cs.slice(0, nCols);
    while (copia.length < nCols) copia.push("");
    return copia;
  };
  return {
    encabezado: norm(crudas[0]),
    alineacion: separadora ? alineacionesDesde(separadora) : [],
    filas: crudas.slice(1).map(norm),
  };
}

/** Tabla con encabezado teal, filas alternas y scroll horizontal. */
function TablaMarkdown({ tabla }: { tabla: TablaMd }) {
  return (
    <div className="my-1.5 max-w-full overflow-x-auto rounded-md border border-teal-200 bg-white">
      <table className="w-full min-w-max border-collapse text-xs">
        <thead>
          <tr className="border-b border-teal-200 bg-teal-50">
            {tabla.encabezado.map((c, i) => (
              <th
                key={i}
                scope="col"
                className={cn(
                  "whitespace-nowrap px-2.5 py-1.5 font-semibold text-teal-900",
                  claseAlineacion(tabla.alineacion[i]),
                )}
              >
                {enLinea(c)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {tabla.filas.map((f, fi) => (
            <tr
              key={fi}
              className={cn(
                "border-b border-teal-100 last:border-b-0",
                fi % 2 === 1 && "bg-teal-50/40",
              )}
            >
              {f.map((c, ci) => (
                <td
                  key={ci}
                  className={cn(
                    "whitespace-nowrap px-2.5 py-1.5",
                    ci === 0 && "font-medium",
                    claseAlineacion(tabla.alineacion[ci]),
                  )}
                >
                  {enLinea(c)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Renderizador markdown ligero y seguro: todo pasa por nodos de texto de React. */
function ContenidoMensaje({ texto }: { texto: string }) {
  const bloques: ReactNode[] = [];
  let lista: { tipo: "ul" | "ol"; items: string[] } | null = null;
  let lineasTabla: string[] | null = null;
  let clave = 0;

  const cerrarLista = () => {
    if (!lista) return;
    const items = lista.items.map((it, i) => <li key={i}>{enLinea(it)}</li>);
    bloques.push(
      lista.tipo === "ul" ? (
        <ul key={`l${clave++}`} className="list-disc space-y-0.5 pl-4">
          {items}
        </ul>
      ) : (
        <ol key={`l${clave++}`} className="list-decimal space-y-0.5 pl-4">
          {items}
        </ol>
      ),
    );
    lista = null;
  };

  const cerrarTabla = () => {
    if (!lineasTabla) return;
    const t = parsearTabla(lineasTabla);
    if (t) bloques.push(<TablaMarkdown key={`tb${clave++}`} tabla={t} />);
    lineasTabla = null;
  };

  for (const linea of texto.split("\n")) {
    const l = linea.trim();
    if (esFilaTabla(l)) {
      cerrarLista();
      lineasTabla = lineasTabla ?? [];
      lineasTabla.push(l);
    } else if (/^[-*•]\s+/.test(l)) {
      cerrarTabla();
      if (!lista || lista.tipo !== "ul") {
        cerrarLista();
        lista = { tipo: "ul", items: [] };
      }
      lista.items.push(l.replace(/^[-*•]\s+/, ""));
    } else if (/^\d+[.)]\s+/.test(l)) {
      cerrarTabla();
      if (!lista || lista.tipo !== "ol") {
        cerrarLista();
        lista = { tipo: "ol", items: [] };
      }
      lista.items.push(l.replace(/^\d+[.)]\s+/, ""));
    } else if (l === "") {
      cerrarLista();
      cerrarTabla();
    } else if (/^#{1,4}\s+/.test(l)) {
      cerrarLista();
      cerrarTabla();
      bloques.push(
        <p key={`t${clave++}`} className="font-semibold">
          {enLinea(l.replace(/^#{1,4}\s+/, ""))}
        </p>,
      );
    } else {
      cerrarLista();
      cerrarTabla();
      bloques.push(<p key={`p${clave++}`}>{enLinea(l)}</p>);
    }
  }
  cerrarLista();
  cerrarTabla();

  return <div className="space-y-1 leading-relaxed">{bloques}</div>;
}

/** Icono y etiqueta corta según el formato del archivo. */
function metaFormato(formato: string): { icono: React.ElementType; corta: string } {
  if (formato === "pdf") return { icono: FileDown, corta: "PDF" };
  if (formato === "excel") return { icono: FileSpreadsheet, corta: "Excel" };
  return { icono: FileText, corta: "Word" };
}

/** Botones de descarga ofrecidos por el asistente (validados en el backend). */
function BotonesDescarga({ acciones }: { acciones: AccionDescarga[] }) {
  if (acciones.length === 0) return null;
  return (
    <div className="mt-2.5 flex flex-col gap-1.5 border-t border-teal-100 pt-2.5">
      {acciones.map((a) => {
        const { icono: Icono, corta } = metaFormato(a.formato);
        return (
          <a
            key={`${a.tipo}-${a.id}-${a.formato}`}
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            download
            className="inline-flex min-h-[36px] items-center gap-2 rounded-md border border-teal-300 bg-teal-50 px-2.5 py-1.5 text-left text-xs font-medium text-teal-900 transition-colors hover:border-teal-500 hover:bg-teal-100"
          >
            <Icono className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              Descargar {corta} · {a.etiqueta}
            </span>
          </a>
        );
      })}
    </div>
  );
}

export default function AsistenteIA() {
  const [abierto, setAbierto] = useState(false);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [entrada, setEntrada] = useState("");
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const contRef = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(448);
  const [maximoAncho, setMaximoAncho] = useState(1200);
  const [esMovil, setEsMovil] = useState(false);
  const [arrastrando, setArrastrando] = useState(false);
  const arrastre = useRef<{ x: number; ancho: number } | null>(null);
  const { vista } = useUiStore();

  useEffect(() => {
    const ajustar = () => {
      const maximo = Math.max(360, Math.min(1200, window.innerWidth - 24));
      setEsMovil(window.innerWidth < 640);
      setMaximoAncho(maximo);
      setAncho((actual) => Math.min(actual, maximo));
    };
    ajustar();
    window.addEventListener("resize", ajustar);
    return () => window.removeEventListener("resize", ajustar);
  }, []);

  const cambiarAncho = (valor: number) =>
    setAncho(Math.round(Math.max(360, Math.min(maximoAncho, valor))));
  const terminarArrastre = () => {
    arrastre.current = null;
    setArrastrando(false);
  };

  // Desplazar la conversación al último mensaje (sin setState en el efecto).
  useEffect(() => {
    const el = contRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [mensajes, cargando, abierto]);

  async function consultar(historial: Mensaje[]) {
    setCargando(true);
    setError(null);
    try {
      const r = await fetch("/api/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mensajes: historial.map((m) => ({ rol: m.rol, texto: m.texto })),
          vista,
        }),
      });
      const data: unknown = await r.json().catch(() => null);
      const respuesta = (data as { respuesta?: unknown } | null)?.respuesta;
      if (!r.ok || typeof respuesta !== "string" || respuesta.length === 0) {
        throw new Error(
          (data as { error?: string } | null)?.error ??
            "No fue posible obtener la respuesta del asistente.",
        );
      }
      const acciones = (data as { acciones?: unknown } | null)?.acciones;
      const accionesValidas: AccionDescarga[] = Array.isArray(acciones)
        ? acciones.filter(
            (a): a is AccionDescarga =>
              !!a &&
              typeof a === "object" &&
              typeof (a as AccionDescarga).url === "string" &&
              (a as AccionDescarga).url.startsWith("/api/") &&
              typeof (a as AccionDescarga).etiqueta === "string",
          )
        : [];
      setMensajes((prev) => [
        ...prev,
        { id: nuevoId(), rol: "asistente", texto: respuesta, acciones: accionesValidas },
      ]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error inesperado al consultar el asistente.");
    } finally {
      setCargando(false);
    }
  }

  async function enviar(textoDirecto?: string) {
    const pregunta = (textoDirecto ?? entrada).trim();
    if (!pregunta || cargando) return;
    const historial: Mensaje[] = [...mensajes, { id: nuevoId(), rol: "usuario", texto: pregunta }];
    setMensajes(historial);
    setEntrada("");
    await consultar(historial);
  }

  async function reintentar() {
    if (cargando || mensajes.length === 0 || mensajes[mensajes.length - 1].rol !== "usuario")
      return;
    await consultar(mensajes);
  }

  function limpiar() {
    if (cargando) return;
    setMensajes([]);
    setError(null);
    setEntrada("");
  }

  return (
    <>
      {/* Botón flotante */}
      <Button
        type="button"
        onClick={() => setAbierto(true)}
        className="fixed right-5 bottom-5 z-50 h-14 w-14 rounded-full bg-teal-600 p-0 text-white shadow-lg transition-transform hover:scale-105 hover:bg-teal-700"
        aria-label="Abrir el asistente IA de ayuda de INSIGNIAAS"
        aria-haspopup="dialog"
      >
        <Bot className="h-6 w-6" aria-hidden="true" />
      </Button>

      {/* Panel de conversación */}
      <Sheet
        open={abierto}
        onOpenChange={(valor) => {
          setAbierto(valor);
          if (!valor) terminarArrastre();
        }}
      >
        <SheetContent
          side="right"
          className={cn(
            "flex h-full w-full flex-col gap-0 p-0 sm:max-w-none",
            arrastrando && "select-none cursor-col-resize",
          )}
          style={{ width: esMovil ? "100vw" : `min(100vw, ${ancho}px)`, maxWidth: "100vw" }}
          aria-describedby={undefined}
        >
          <div
            role="separator"
            aria-label="Cambiar ancho del asistente"
            aria-orientation="vertical"
            aria-valuemin={360}
            aria-valuemax={maximoAncho}
            aria-valuenow={ancho}
            aria-valuetext={`${ancho} píxeles de ancho`}
            tabIndex={0}
            title="Arrastra hacia la izquierda para ampliar. También puedes usar las flechas."
            className="absolute inset-y-0 -left-1.5 z-10 hidden w-3 cursor-col-resize touch-none items-center justify-center outline-none sm:flex hover:bg-teal-100/70 focus-visible:bg-teal-100 focus-visible:ring-2 focus-visible:ring-teal-600"
            onPointerDown={(e) => {
              if (e.button !== 0) return;
              e.preventDefault();
              e.currentTarget.focus();
              arrastre.current = { x: e.clientX, ancho };
              setArrastrando(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={(e) => {
              if (arrastre.current)
                cambiarAncho(arrastre.current.ancho + arrastre.current.x - e.clientX);
            }}
            onPointerUp={(e) => {
              terminarArrastre();
              if (e.currentTarget.hasPointerCapture(e.pointerId))
                e.currentTarget.releasePointerCapture(e.pointerId);
            }}
            onPointerCancel={terminarArrastre}
            onLostPointerCapture={terminarArrastre}
            onDoubleClick={() => cambiarAncho(448)}
            onKeyDown={(e) => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
              e.preventDefault();
              cambiarAncho(
                e.key === "Home"
                  ? 360
                  : e.key === "End"
                    ? maximoAncho
                    : ancho + (e.key === "ArrowLeft" ? 40 : -40),
              );
            }}
          >
            <span className="rounded border border-teal-200 bg-white py-3 text-teal-700 shadow-sm">
              <GripVertical className="h-5 w-3" aria-hidden="true" />
            </span>
          </div>
          <SheetHeader className="space-y-1.5 border-b px-4 py-3">
            <div className="flex items-center justify-between gap-2 pr-8">
              <SheetTitle className="flex min-w-0 items-center gap-2 text-base text-teal-800">
                <span className="rounded-lg bg-teal-600 p-1.5 text-white" aria-hidden="true">
                  <Bot className="h-4 w-4" />
                </span>
                Asistente IA · INSIGNIAAS
              </SheetTitle>
              {mensajes.length > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={limpiar}
                  disabled={cargando}
                  className="h-8 shrink-0 gap-1.5 px-2 text-xs text-muted-foreground"
                  aria-label="Limpiar la conversación"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Limpiar
                </Button>
              )}
            </div>
            <p className="text-xs leading-snug text-muted-foreground">
              Consulta resúmenes demográficos, clínicos y microbiológicos de casos y brotes, SITREP
              y UDA. Descarga documentos en Word, PDF o Excel y consulta vigilancia IAAS y protocolo
              INS 2024.
            </p>
          </SheetHeader>

          {/* Conversación */}
          <div
            ref={contRef}
            role="log"
            aria-live="polite"
            aria-label="Conversación con el asistente"
            className="insigniaas-scroll min-h-0 min-w-0 flex-1 space-y-3 overflow-y-auto px-4 py-4"
          >
            {mensajes.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-lg border border-teal-200 bg-teal-50/60 p-3 text-sm leading-relaxed text-teal-900">
                  Hola, soy el asistente de <strong>INSIGNIAAS</strong>. Puedo consultarte los datos
                  del sistema (sexo, grupos de edad, clasificación, estado vital, microorganismos,
                  brotes, SITREP y UDA), ofrecerte descargas en <strong>Word</strong>,{" "}
                  <strong>PDF</strong> o <strong>Excel</strong>, y explicarte el uso de la
                  aplicación y el protocolo INS 2024. Por protección de datos solo consulto
                  agregados, nunca información personal de pacientes.
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-medium text-muted-foreground">Preguntas frecuentes:</p>
                  <div className="flex flex-col gap-2">
                    {PREGUNTAS_SUGERIDAS.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => enviar(p)}
                        className="min-h-[40px] rounded-lg border border-teal-200 bg-white px-3 py-2 text-left text-xs text-teal-900 transition-colors hover:border-teal-400 hover:bg-teal-50"
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              mensajes.map((m) => (
                <div
                  key={m.id}
                  className={cn("flex", m.rol === "usuario" ? "justify-end" : "justify-start")}
                >
                  <div
                    className={cn(
                      "min-w-0 max-w-[88%] break-words rounded-lg px-3 py-2 text-sm",
                      m.rol === "usuario"
                        ? "bg-teal-600 text-white"
                        : "border bg-white text-foreground shadow-xs",
                    )}
                  >
                    {m.rol === "asistente" ? (
                      <>
                        <ContenidoMensaje texto={m.texto} />
                        <BotonesDescarga acciones={m.acciones ?? []} />
                      </>
                    ) : (
                      <p className="whitespace-pre-wrap">{m.texto}</p>
                    )}
                  </div>
                </div>
              ))
            )}

            {cargando && (
              <div className="flex justify-start">
                <div
                  className="flex items-center gap-1 rounded-lg border bg-white px-3 py-2.5"
                  aria-label="El asistente está escribiendo una respuesta"
                >
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:0ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:150ms]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-teal-600 [animation-delay:300ms]" />
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900"
              >
                <p className="font-medium">No se pudo enviar la pregunta</p>
                <p className="mt-0.5 text-xs leading-relaxed">{error}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={reintentar}
                  className="mt-2 h-8 gap-1.5 border-rose-300 px-2 text-xs text-rose-900 hover:bg-rose-100 hover:text-rose-900"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reintentar
                </Button>
              </div>
            )}
          </div>

          {/* Entrada */}
          <form
            className="border-t p-3"
            onSubmit={(e) => {
              e.preventDefault();
              void enviar();
            }}
          >
            <div className="flex items-end gap-2">
              <Textarea
                value={entrada}
                onChange={(e) => setEntrada(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void enviar();
                  }
                }}
                placeholder="Escribe tu pregunta sobre el sistema…"
                rows={2}
                maxLength={2000}
                className="min-h-11 resize-none text-sm"
                aria-label="Pregunta para el asistente"
                disabled={cargando}
              />
              <Button
                type="submit"
                size="icon"
                disabled={cargando || entrada.trim().length === 0}
                className="h-11 w-11 shrink-0 bg-teal-600 hover:bg-teal-700"
                aria-label="Enviar la pregunta al asistente"
              >
                {cargando ? (
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                ) : (
                  <SendHorizonal className="h-4 w-4" aria-hidden="true" />
                )}
              </Button>
            </div>
            <p className="mt-2 text-[10px] leading-snug text-muted-foreground">
              Consulta agregados del sistema (sin datos personales de pacientes). Asistente con
              alcance limitado — no reemplaza el criterio profesional.{" "}
              <span className="whitespace-nowrap">Enter envía · Mayús+Enter: nueva línea.</span>
            </p>
          </form>
        </SheetContent>
      </Sheet>
    </>
  );
}
