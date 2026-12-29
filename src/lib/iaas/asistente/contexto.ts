// ============================================================================
// Asistente IA — Contexto de datos del sistema y acciones de descarga
// ============================================================================
// Construye una fotografía COMPACTA y SIN DATOS PERSONALES del estado del
// sistema (conteos, brotes, SITREP, UDA) para que el asistente responda con
// datos reales, y valida las acciones de descarga que el modelo propone
// contra entidades que EXISTEN realmente (nunca se aceptan IDs inventados).

import { CAMPOS_CASO_AGREGADO, frecuencias, resumirCasos } from "./agregados";
import { db } from "@/lib/db";
import { labelEstadoBrote, labelTipoSitrep } from "@/lib/iaas/constants";
import { etiquetaInsCorta } from "@/lib/iaas/remision-ins";

export interface AccionDescarga {
  /** sitrep | matriz | capsula | uda */
  tipo: "sitrep" | "matriz" | "capsula" | "uda";
  id: string;
  /** word | pdf | excel */
  formato: "word" | "pdf" | "excel";
  /** etiqueta corta del documento (p. ej. "SITREP 24 horas · BR-2025-003") */
  etiqueta: string;
  /** URL relativa de descarga */
  url: string;
}

export interface ContextoDatos {
  perfiles: {
    alcance: string;
    todosLosCasos: ReturnType<typeof resumirCasos>;
    casosEnBrotes: ReturnType<typeof resumirCasos>;
    microbiologiaAislamientos: {
      microorganismos: ReturnType<typeof frecuencias>;
      tiposMuestra: ReturnType<typeof frecuencias>;
      mecanismos: ReturnType<typeof frecuencias>;
    };
  };
  resumen: {
    brotes: { total: number; porEstado: Record<string, number>; truncados: number };
    casos: {
      total: number;
      infeccion: number;
      colonizacion: number;
      pendientes: number;
      sinBrote: number;
      anulados: number;
    };
    sitreps: { total: number; enviados: number; pendientes: number };
    udas: { total: number };
    aislamientos: {
      total: number;
      porEtiqueta: Record<string, number>;
      enviados: number;
      sinFechaToma: number;
    };
  };
  brotes: {
    id: string;
    codigo: string;
    ips: string;
    municipio: string;
    departamento: string;
    perfilCasos: ReturnType<typeof resumirCasos>;
    microorganismo: string;
    servicio: string;
    estado: string;
    casos: { infeccion: number; colonizacion: number; total: number };
    fechaIdentificacion: string;
  }[];
  sitreps: {
    id: string;
    tipo: string;
    brote: string;
    fechaGenerado: string;
    enviado: boolean;
  }[];
  udas: {
    id: string;
    brote: string;
    clasificacion: string;
    fechaEnvio: string;
  }[];
  aislamientos: {
    id: string;
    microorganismo: string;
    tipoMuestra: string;
    etiqueta: string;
    brote: string;
    fechaTomaMuestra: string;
    enviado: boolean;
  }[];
}

const MAX_BROTES = 25;
const MAX_SITREPS = 25;
const MAX_UDAS = 15;
const MAX_AISLAMIENTOS = 20;

function fmtCorta(d?: Date | null): string {
  if (!d) return "sin fecha";
  return new Date(d).toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

/** Fotografía del estado del sistema, SIN datos personales de pacientes. */
export async function construirContextoDatos(): Promise<ContextoDatos> {
  const [brotes, casos, casosSinBrote, casosAnulados, sitreps, udas, aislamientos] =
    await Promise.all([
      db.brote.findMany({
        where: { anulado: false },
        select: {
          id: true,
          codigo: true,
          estado: true,
          microorganismo: true,
          servicioPrincipal: true,
          fechaIdentificacion: true,
          ips: { select: { nombre: true, municipio: true, departamento: true } },
          casos: { where: { anulado: false }, select: { tipoClasificacion: true } },
        },
        orderBy: { fechaIdentificacion: "desc" },
      }),
      db.caso.findMany({
        where: { anulado: false, OR: [{ broteId: null }, { brote: { anulado: false } }] },
        select: CAMPOS_CASO_AGREGADO,
      }),
      db.caso.count({ where: { anulado: false, broteId: null } }),
      db.caso.count({ where: { anulado: true } }),
      db.sitrep.findMany({
        where: { brote: { anulado: false } },
        select: {
          id: true,
          tipo: true,
          fechaGenerado: true,
          enviado: true,
          brote: { select: { codigo: true } },
        },
        orderBy: { fechaGenerado: "desc" },
      }),
      db.uda.findMany({
        where: { brote: { anulado: false } },
        select: {
          id: true,
          clasificacion: true,
          fechaEnvio: true,
          brote: { select: { codigo: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.aislamiento.findMany({
        where: { caso: { anulado: false, OR: [{ broteId: null }, { brote: { anulado: false } }] } },
        select: {
          id: true,
          estadoEvaluacion: true,
          registroEnvio: true,
          fechaTomaMuestra: true,
          microorganismo: true,
          tipoMuestra: true,
          mecanismoResistencia: true,
          caso: { select: { brote: { select: { codigo: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }),
    ]);

  const infeccion = casos.filter((c) => c.tipoClasificacion === "INFECCION").length;
  const colonizacion = casos.filter((c) => c.tipoClasificacion === "COLONIZACION").length;

  const porEstado: Record<string, number> = {};
  for (const b of brotes) {
    porEstado[b.estado] = (porEstado[b.estado] ?? 0) + 1;
  }

  const porEtiqueta: Record<string, number> = {};
  let aislamientosEnviados = 0;
  for (const a of aislamientos) {
    porEtiqueta[a.estadoEvaluacion] = (porEtiqueta[a.estadoEvaluacion] ?? 0) + 1;
    if (a.registroEnvio) aislamientosEnviados += 1;
  }

  return {
    perfiles: {
      alcance:
        "Registros de casos no anulados, sin brote o vinculados a brotes no anulados, de TODOS los años. No son personas únicas. Edades registradas (días/365.25, meses/12), no edad actual. VIVO = HOSPITALIZADO o EGRESADO en el último registro, no un desenlace definitivo. Clasificación pendiente incluida en totales. Datos faltantes explícitos. Los agregados se calculan ANTES de truncar listas. No inferir cruces no disponibles ni ausencia de resistencia a partir de SIN_DATO.",
      todosLosCasos: resumirCasos(casos),
      casosEnBrotes: resumirCasos(casos.filter((c) => c.broteId !== null)),
      microbiologiaAislamientos: {
        microorganismos: frecuencias(aislamientos.map((a) => a.microorganismo)),
        tiposMuestra: frecuencias(aislamientos.map((a) => a.tipoMuestra)),
        mecanismos: frecuencias(aislamientos.map((a) => a.mecanismoResistencia)),
      },
    },
    resumen: {
      brotes: {
        total: brotes.length,
        porEstado,
        truncados: Math.max(0, brotes.length - MAX_BROTES),
      },
      casos: {
        total: casos.length,
        pendientes: casos.length - infeccion - colonizacion,
        infeccion,
        colonizacion,
        sinBrote: casosSinBrote,
        anulados: casosAnulados,
      },
      sitreps: {
        total: sitreps.length,
        enviados: sitreps.filter((s) => s.enviado).length,
        pendientes: sitreps.filter((s) => !s.enviado).length,
      },
      udas: { total: udas.length },
      aislamientos: {
        total: aislamientos.length,
        porEtiqueta,
        enviados: aislamientosEnviados,
        sinFechaToma: aislamientos.filter((a) => !a.fechaTomaMuestra).length,
      },
    },
    brotes: brotes.slice(0, MAX_BROTES).map((b) => ({
      id: b.id,
      codigo: b.codigo,
      ips: b.ips.nombre,
      municipio: b.ips.municipio,
      departamento: b.ips.departamento,
      perfilCasos: resumirCasos(casos.filter((c) => c.broteId === b.id)),
      microorganismo: b.microorganismo ?? "sin microorganismo registrado",
      servicio: b.servicioPrincipal ?? "sin servicio registrado",
      estado: labelEstadoBrote(b.estado),
      casos: {
        infeccion: b.casos.filter((c) => c.tipoClasificacion === "INFECCION").length,
        colonizacion: b.casos.filter((c) => c.tipoClasificacion === "COLONIZACION").length,
        total: b.casos.length,
      },
      fechaIdentificacion: fmtCorta(b.fechaIdentificacion),
    })),
    sitreps: sitreps.slice(0, MAX_SITREPS).map((s) => ({
      id: s.id,
      tipo: labelTipoSitrep(s.tipo),
      brote: s.brote.codigo,
      fechaGenerado: fmtCorta(s.fechaGenerado),
      enviado: s.enviado,
    })),
    udas: udas.slice(0, MAX_UDAS).map((u) => ({
      id: u.id,
      brote: u.brote.codigo,
      clasificacion:
        u.clasificacion === "ATRIBUIBLE"
          ? "muerte atribuible al brote"
          : u.clasificacion === "NO_ATRIBUIBLE"
            ? "muerte asociada, no atribuible"
            : "muerte no asociada",
      fechaEnvio: u.fechaEnvio ? fmtCorta(u.fechaEnvio) : "pendiente de envío al INS",
    })),
    aislamientos: aislamientos.slice(0, MAX_AISLAMIENTOS).map((a) => ({
      id: a.id,
      microorganismo: a.microorganismo,
      tipoMuestra: a.tipoMuestra ?? "sin tipo de muestra registrado",
      etiqueta: etiquetaInsCorta(a.estadoEvaluacion),
      brote: a.caso.brote?.codigo ?? "caso sin brote vinculado",
      fechaTomaMuestra: a.fechaTomaMuestra ? fmtCorta(a.fechaTomaMuestra) : "sin fecha",
      enviado: Boolean(a.registroEnvio),
    })),
  };
}

const REGEX_ACCION =
  /\[ACCION:\s*(sitrep|matriz|capsula|uda)\s+([A-Za-z0-9_-]+)\s+(word|pdf|excel)\s*\]/g;
const REGEX_ACCION_SUELTA = /\[ACCION[^\]]*\]/g;

// ============================================================================
// Normalización de tablas Markdown
// ============================================================================
// Los modelos de lenguaje a veces emiten tablas con líneas vacías entre filas
// o sin la fila separadora tras el encabezado, lo que rompe el formato de
// tabla Markdown. Estas utilidades reparan esos bloques para que el frontend
// los renderice como tablas reales.

/** ¿Es una fila de tabla Markdown válida (empieza por "|" y tiene celdas)? */
function esFilaTabla(l: string): boolean {
  const t = l.trim();
  if (!t.startsWith("|")) return false;
  return t.replace(/\|/g, "").trim().length > 0 || (t.match(/\|/g)?.length ?? 0) >= 2;
}

/** Celdas de una fila de tabla, sin las barras de los extremos. */
function celdasFila(l: string): string[] {
  let t = l.trim();
  if (t.startsWith("|")) t = t.slice(1);
  if (t.endsWith("|")) t = t.slice(0, -1);
  return t.split("|").map((c) => c.trim());
}

/** ¿Es la fila separadora de encabezado (|---|---|…|)? */
function esFilaSeparadora(l: string): boolean {
  const cs = celdasFila(l);
  return cs.length > 0 && cs.every((c) => /^:?-+:?$/.test(c));
}

/**
 * Repara todos los bloques de tabla del texto:
 * - elimina las líneas vacías intercaladas entre filas de una misma tabla;
 * - garantiza la fila separadora inmediatamente después del encabezado;
 * - descarta filas separadoras sueltas en otras posiciones;
 * - normaliza filas pegadas que no empiezan por "|".
 */
export function normalizarTablas(texto: string): string {
  const lineas = texto.split("\n");
  const salida: string[] = [];
  let i = 0;

  const leerFilas = () => {
    // Recolectar el bloque de tabla, absorbiendo líneas vacías intermedias
    // y filas pegadas sin barra inicial.
    const filas: string[] = [];
    while (i < lineas.length) {
      const l = lineas[i];
      const t = l.trim();
      if (esFilaTabla(l)) {
        filas.push(t);
        i += 1;
      } else if (t === "") {
        let j = i + 1;
        while (j < lineas.length && lineas[j].trim() === "") j += 1;
        if (j < lineas.length && esFilaTabla(lineas[j])) {
          i = j; // la tabla continúa tras las líneas vacías: se absorben
        } else {
          break; // la tabla termina aquí
        }
      } else if (filas.length > 0 && t.includes("|") && !esFilaSeparadora(l)) {
        filas.push(`| ${t}`);
        i += 1;
      } else {
        break;
      }
    }
    return filas;
  };

  while (i < lineas.length) {
    if (!esFilaTabla(lineas[i])) {
      salida.push(lineas[i]);
      i += 1;
      continue;
    }

    const filas = leerFilas();

    if (filas.length === 0) continue;

    // Encabezado + separador garantizado
    const nCols = Math.max(...filas.map((f) => celdasFila(f).length));
    const separador = `|${Array.from({ length: nCols }, () => "---").join("|")}|`;
    salida.push(filas[0]);
    const conSeparador = filas.length > 1 && esFilaSeparadora(filas[1]);
    salida.push(conSeparador ? filas[1] : separador);
    for (let k = conSeparador ? 2 : 1; k < filas.length; k += 1) {
      if (esFilaSeparadora(filas[k])) continue;
      salida.push(filas[k]);
    }

    // Separar la tabla del texto que continúa inmediatamente después
    if (i < lineas.length && lineas[i].trim() !== "") salida.push("");
  }

  return salida.join("\n");
}

interface AccionCruda {
  tipo: "sitrep" | "matriz" | "capsula" | "uda";
  id: string;
  formato: "word" | "pdf" | "excel";
}

/** Extrae los tokens [ACCION: ...] del texto del modelo. */
export function extraerAcciones(texto: string): { acciones: AccionCruda[]; limpio: string } {
  const acciones: AccionCruda[] = [];
  for (const m of texto.matchAll(REGEX_ACCION)) {
    acciones.push({
      tipo: m[1] as AccionCruda["tipo"],
      id: m[2],
      formato: m[3] as AccionCruda["formato"],
    });
  }
  const limpio = texto
    .replace(REGEX_ACCION_SUELTA, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return { acciones, limpio };
}

/**
 * Valida las acciones propuestas contra el contexto real: solo se aceptan
 * descargas de documentos que existen. Devuelve acciones con URL lista.
 */
export function validarAcciones(crudas: AccionCruda[], ctx: ContextoDatos): AccionDescarga[] {
  const vistas = new Set<string>();
  const resultado: AccionDescarga[] = [];

  const agregarUda = (a: AccionCruda) => {
    const u = ctx.udas.find((x) => x.id === a.id);
    if (!u) return;
    const clave = `uda:${u.id}`;
    if (vistas.has(clave)) return;
    vistas.add(clave);
    resultado.push({
      tipo: "uda",
      id: u.id,
      formato: "word",
      etiqueta: `UDA · ${u.brote}`,
      url: `/api/export/uda/${u.id}`,
    });
  };

  const agregarCapsula = (a: AccionCruda) => {
    const b = ctx.brotes.find((x) => x.id === a.id);
    if (!b) return;
    const clave = `capsula:${b.id}`;
    if (vistas.has(clave)) return;
    vistas.add(clave);
    resultado.push({
      tipo: "capsula",
      id: b.id,
      formato: "word",
      etiqueta: `Cápsula de información · ${b.codigo}`,
      url: `/api/export/capsula/${b.id}`,
    });
  };

  const agregarMatriz = (a: AccionCruda) => {
    if (a.id === "all") {
      if (vistas.has("matriz:all")) return;
      vistas.add("matriz:all");
      resultado.push({
        tipo: "matriz",
        id: "all",
        formato: "excel",
        etiqueta: "Base de datos de casos (todos)",
        url: "/api/export/matriz/all",
      });
    } else {
      const b = ctx.brotes.find((x) => x.id === a.id);
      if (!b) return;
      const clave = `matriz:${b.id}`;
      if (vistas.has(clave)) return;
      vistas.add(clave);
      resultado.push({
        tipo: "matriz",
        id: b.id,
        formato: "excel",
        etiqueta: `Matriz Anexo 1 · ${b.codigo}`,
        url: `/api/export/matriz/${b.id}`,
      });
    }
  };

  for (const a of crudas.slice(0, 8)) {
    if (a.tipo === "sitrep" && (a.formato === "word" || a.formato === "pdf")) {
      const s = ctx.sitreps.find((x) => x.id === a.id);
      if (!s) continue;
      const clave = `sitrep:${s.id}:${a.formato}`;
      if (vistas.has(clave)) continue;
      vistas.add(clave);
      resultado.push({
        tipo: "sitrep",
        id: s.id,
        formato: a.formato,
        etiqueta: `${s.tipo} · ${s.brote}`,
        url:
          a.formato === "pdf"
            ? `/api/export/sitrep/${s.id}?formato=pdf`
            : `/api/export/sitrep/${s.id}`,
      });
    } else if (a.tipo === "matriz" && a.formato === "excel") {
      agregarMatriz(a);
    } else if (a.tipo === "capsula" && a.formato === "word") {
      agregarCapsula(a);
    } else if (a.tipo === "uda" && a.formato === "word") {
      agregarUda(a);
    }
  }

  return resultado.slice(0, 6);
}
