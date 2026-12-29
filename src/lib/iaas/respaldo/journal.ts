// ============================================================================
// QUINTA REFORMA — Registro administrativo externo (journal)
// ============================================================================
// Vive FUERA de la base de datos (db/respaldo/journal.json), por lo que
// sobrevive a la restauración de respaldos antiguos: restaurar un respaldo
// NO borra la evidencia de que esa restauración se realizó.
//
// Escritura atómica por archivo temporal + renombrado (rename atómico en el
// mismo sistema de archivos). NO contiene información clínica.

import { promises as fs } from "@/../sites/files";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { dirRespaldo } from "./constantes";

export type FaseRestauracion = "PREPARACION" | "COMPLETADA" | "FALLIDA" | "ABORTADA_POR_REINICIO";

export interface EntradaJournal {
  id: string;
  tipo:
    | "RESPALDO_GENERADO"
    | "DESCARGA_INICIADA"
    | "RESTAURACION"
    | "RECUPERACION"
    | "PUNTO_RECUPERACION"
    | "PREPARACION_INTERRUMPIDA";
  fase?: FaseRestauracion;
  fecha: string; // ISO 8601 con offset (representación inequívoca)
  responsable: string;
  /** datos específicos según el tipo (ids, versiones, conteos, checksums) */
  datos: Record<string, unknown>;
}

function rutaJournal(): string {
  return path.join(dirRespaldo(), "journal.json");
}

async function leerTodo(): Promise<EntradaJournal[]> {
  try {
    const texto = await fs.readFile(rutaJournal(), "utf8");
    const parsed = JSON.parse(texto);
    return Array.isArray(parsed) ? (parsed as EntradaJournal[]) : [];
  } catch {
    return [];
  }
}

/** Anexa una entrada al journal con escritura atómica (tmp + rename) */
export async function anotar(
  tipo: EntradaJournal["tipo"],
  datos: Record<string, unknown>,
  responsable = "sistema",
  fase?: FaseRestauracion,
): Promise<EntradaJournal> {
  const entrada: EntradaJournal = {
    id: randomUUID(),
    tipo,
    fase,
    fecha: new Date().toISOString(),
    responsable,
    datos,
  };
  const dir = dirRespaldo();
  await fs.mkdir(dir, { recursive: true });
  const todas = await leerTodo();
  todas.push(entrada);
  const tmp = path.join(dir, `journal.${process.pid}.${Date.now()}.tmp`);
  await fs.writeFile(tmp, JSON.stringify(todas, null, 2), "utf8");
  await fs.rename(tmp, rutaJournal());
  return entrada;
}

/** Lee el journal completo (más recientes al final) */
export async function leerJournal(): Promise<EntradaJournal[]> {
  return leerTodo();
}

/** Último respaldo generado (para "cuándo se creó el último respaldo") */
export async function ultimoRespaldo(): Promise<EntradaJournal | null> {
  const todas = await leerTodo();
  for (let i = todas.length - 1; i >= 0; i--) {
    if (todas[i].tipo === "RESPALDO_GENERADO") return todas[i];
  }
  return null;
}

/**
 * Detecta preparaciones de restauración interrumpidas: entradas RESTAURACION
 * en fase PREPARACION sin fase terminal posterior (COMPLETADA / FALLIDA /
 * ABORTADA_POR_REINICIO).
 */
export async function preparacionesInterrumpidas(): Promise<EntradaJournal[]> {
  const todas = await leerTodo();
  const interrumpidas: EntradaJournal[] = [];
  for (let i = 0; i < todas.length; i++) {
    const e = todas[i];
    if (e.tipo !== "RESTAURACION" && e.tipo !== "RECUPERACION") continue;
    if (e.fase !== "PREPARACION") continue;
    const restauracionId = e.datos.restauracionId as string | undefined;
    const tieneTerminal = todas.some(
      (o) =>
        restauracionId !== undefined &&
        o !== e &&
        o.datos.restauracionId === restauracionId &&
        (o.fase === "COMPLETADA" || o.fase === "FALLIDA" || o.fase === "ABORTADA_POR_REINICIO"),
    );
    if (!tieneTerminal) interrumpidas.push(e);
  }
  return interrumpidas;
}

/** Marca las preparaciones interrumpidas como ABORTADA_POR_REINICIO (idempotente) */
export async function registrarInterrupcionesDetectadas(): Promise<EntradaJournal[]> {
  const pendientes = await preparacionesInterrumpidas();
  for (const p of pendientes) {
    await anotar(
      p.tipo,
      { ...p.datos, detectadaEn: new Date().toISOString() },
      "sistema",
      "ABORTADA_POR_REINICIO",
    );
  }
  return pendientes;
}
