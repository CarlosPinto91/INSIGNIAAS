// ============================================================================
// QUINTA REFORMA — Auditoría de los cambios reales
// ============================================================================
// Cubre TODOS los caminos de modificación desde la capa que confirma los
// cambios (API): formularios, importaciones, anulaciones, emisiones de
// reportes, migraciones y restauraciones.
//
// Principios:
// - El evento se escribe EN LA MISMA transacción que la modificación
//   (escritura coordinada: si falla la trazabilidad, no se confirma el cambio).
// - La diferencia de valores conserva el significado de null, "", 0 y false.
// - Operaciones sensibles exigen motivo explícito (agrupado por guardado).
// - Una operación fallida se registra como INTENTO_FALLIDO, diferenciada del
//   historial de datos aplicadas.
// - El historial es de solo lectura: una corrección es un evento nuevo.

import { randomUUID } from "node:crypto";
import type { Prisma, PrismaClient } from "@prisma/client";
import { APP_VERSION, ESQUEMA_DATOS_VERSION } from "@/lib/iaas/versiones";

/** Cliente Prisma o transacción interactiva */
export type ClienteAudit = Prisma.TransactionClient | PrismaClient;

export type TipoOperacion =
  | "CREACION"
  | "ACTUALIZACION"
  | "ANULACION"
  | "BAJA_FISICA"
  | "IMPORTACION"
  | "EMISION"
  | "ENVIO"
  | "ANULACION_EMISION"
  | "RECTIFICACION"
  | "RESTAURACION"
  | "RECUPERACION"
  | "MIGRACION"
  | "LINEA_BASE"
  | "INTENTO_FALLIDO";

export type Procedencia = "FORMULARIO" | "IMPORTACION" | "MIGRACION" | "RESTAURACION" | "SISTEMA";

export interface CampoDiff {
  campo: string;
  anterior: unknown;
  posterior: unknown;
  sensible: boolean;
}

export interface EntradaAudit {
  operacionId?: string;
  entidad: string;
  registroId?: string | null;
  registroEtiqueta?: string | null;
  broteId?: string | null;
  broteCodigo?: string | null;
  tipoOperacion: TipoOperacion;
  campos?: CampoDiff[];
  motivo?: string | null;
  responsable?: string | null;
  procedencia: Procedencia;
  resultado?: "EXITOSA" | "FALLIDA";
  detalleError?: string | null;
}

// ---------------------------------------------------------------------------
// Campos sensibles: su modificación exige un motivo explícito.
// Información clínica, clasificación, pertenencia al brote, denominadores,
// fechas epidemiológicas, anulaciones y reportes.
// ---------------------------------------------------------------------------
const SENSIBLES_COMUNES = new Set<string>([
  // Caso — información clínica y clasificación
  "tipoClasificacion",
  "clasificacionIaas",
  "diagnosticoIaas",
  "estadoPaciente",
  "fechaDefuncion",
  "fechaInicioSintomas",
  "fechaTomaMuestra",
  "fechaIngresoIps",
  "fechaIngresoServicio",
  "microorganismo",
  "perfilResistencia",
  "esCasoIndice",
  "esCasoPrimario",
  // Pertenencia al brote / institución
  "broteId",
  "ipsId",
  // Brote — denominadores y fechas epidemiológicas
  "numeroExpuestos",
  "fechaIdentificacion",
  "fechaNotificacion",
  "fechaInicio",
  "fechaUltimoCaso",
  "fechaCierre",
  "estado",
  "criterioConfirmacion",
  "esPseudobrote",
  // UDA — clasificación de la muerte
  "clasificacion",
  // IPS — activación/desactivación
  "activo",
]);

export function esCampoSensible(campo: string): boolean {
  return SENSIBLES_COMUNES.has(campo);
}

/** ¿La operación toca campos sensibles y por tanto exige motivo? */
export function exigeMotivo(entrada: EntradaAudit): boolean {
  if (entrada.tipoOperacion === "ANULACION" || entrada.tipoOperacion === "ANULACION_EMISION")
    return true;
  if (entrada.tipoOperacion === "RECTIFICACION") return true;
  if (entrada.tipoOperacion === "BAJA_FISICA") return true;
  return (entrada.campos ?? []).some((c) => c.sensible);
}

/** Campos técnicos que no se registran en las diferencias (ruido del ORM) */
const CAMPOS_EXCLUIDOS_DIFF = new Set<string>(["updatedAt"]);

/**
 * Diferencia semántica entre el estado anterior y el posterior.
 * Conserva la diferencia de tipo y significado entre vacío (""), null,
 * cero (0), falso (false) y una cadena textual: los valores se registran
 * tal cual en JSON, que distingue todos esos casos.
 */
export function calcularDiff(
  anterior: Record<string, unknown>,
  posterior: Record<string, unknown>,
): CampoDiff[] {
  const campos = new Set([...Object.keys(anterior), ...Object.keys(posterior)]);
  const diff: CampoDiff[] = [];
  for (const campo of campos) {
    if (CAMPOS_EXCLUIDOS_DIFF.has(campo)) continue;
    const a = anterior[campo];
    const b = posterior[campo];
    // Comparación que distingue null/undefined de "" y de 0/false:
    // JSON.stringify produce representaciones distintas para cada caso.
    if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) {
      diff.push({
        campo,
        anterior: a ?? null,
        posterior: b ?? null,
        sensible: esCampoSensible(campo),
      });
    }
  }
  return diff;
}

/** Normaliza el responsable registrado (sin autenticación; nunca vacío) */
export function responsableRegistrado(responsable?: string | null): string {
  const r = (responsable ?? "").trim();
  return r === "" ? "(responsable no registrado)" : r;
}

/** Lee el contexto de auditoría de una petición (body o cabeceras) */
export function contextoDePeticion(
  req: Request,
  body?: Record<string, unknown>,
): { responsable: string; motivo: string | null } {
  // El body viaja como JSON/FormData (sin codificar); las cabeceras HTTP
  // viajan codificadas porcentualmente y se decodifican aquí.
  const responsableCrudo =
    (body?.responsable as string | undefined) ??
    decodificarCabecera(req.headers.get("x-responsable"));
  const responsable = responsableRegistrado(responsableCrudo ?? null);
  const motivoCrudo =
    (body?.motivo as string | undefined) ?? decodificarCabecera(req.headers.get("x-motivo"));
  const motivo = motivoCrudo && motivoCrudo.trim() !== "" ? motivoCrudo.trim() : null;
  return { responsable, motivo };
}

/**
 * Las cabeceras HTTP viajan codificadas porcentualmente (solo aceptan
 * ISO-8859-1); se decodifican con tolerancia a valores sin codificar.
 * Exportada para las rutas que leen el responsable directamente.
 */
export function decodificarCabecera(v: string | null): string | null {
  if (v === null || v === undefined || v === "") return null;
  try {
    return decodeURIComponent(v);
  } catch {
    return v; // valor sin codificar (p. ej. enviado por otro cliente)
  }
}

// ---------------------------------------------------------------------------
// Bootstrap del conjunto de datos (fila única MetaDataset) + línea base
// ---------------------------------------------------------------------------

/** Garantiza que exista la fila MetaDataset y devuelve la generación activa */
export async function asegurarDataset(
  db: ClienteAudit,
): Promise<{ datasetId: string; generacion: number }> {
  const existente = await db.metaDataset.findUnique({ where: { id: "dataset" } });
  if (existente) return { datasetId: existente.datasetId, generacion: existente.generacion };
  const creado = await db.metaDataset.create({
    data: {
      id: "dataset",
      datasetId: randomUUID(),
      generacion: 1,
      esquemaVersion: ESQUEMA_DATOS_VERSION,
      appVersion: APP_VERSION,
    },
  });
  return { datasetId: creado.datasetId, generacion: creado.generacion };
}

/**
 * Registra la línea base de migración para datos existentes sin historial.
 * NO inventa autores, fechas ni razones de cambios antiguos: los valores
 * previos se identifican como no disponibles.
 */
export async function asegurarLineaBase(): Promise<void> {
  const { db } = await import("@/lib/db");
  const meta = await asegurarDataset(db);
  if (meta.generacion > 1) return; // el historial vino de un respaldo restaurado
  const yaRegistrada = await db.metaDataset.findUnique({ where: { id: "dataset" } });
  if (!yaRegistrada || yaRegistrada.lineaBaseRegistrada) return;

  const conteos = {
    ips: await db.ips.count(),
    brotes: await db.brote.count(),
    casos: await db.caso.count(),
    sitreps: await db.sitrep.count(),
    medidas: await db.medidaControl.count(),
    checklist: await db.checklistItem.count(),
    udas: await db.uda.count(),
    trazabilidades: await db.trazabilidad.count(),
  };
  const total = Object.values(conteos).reduce((a, b) => a + b, 0);

  await db.$transaction([
    db.eventoAuditoria.create({
      data: {
        operacionId: randomUUID(),
        entidad: "ConjuntoDatos",
        tipoOperacion: "LINEA_BASE",
        motivo:
          "Migración de la quinta reforma: datos existentes al momento de habilitar la auditoría. Valores previos y autores históricos NO disponibles.",
        responsable: "migración (quinta reforma)",
        procedencia: "MIGRACION",
        generacion: meta.generacion,
        resultado: "EXITOSA",
        campos: JSON.stringify([
          { campo: "conteosIniciales", anterior: null, posterior: conteos, sensible: false },
          { campo: "totalRegistros", anterior: null, posterior: total, sensible: false },
        ]),
      },
    }),
    db.metaDataset.update({
      where: { id: "dataset" },
      data: { lineaBaseRegistrada: true },
    }),
  ]);
}

// ---------------------------------------------------------------------------
// Registro de eventos
// ---------------------------------------------------------------------------

export class ErrorMotivoRequerido extends Error {
  constructor(public readonly entrada: EntradaAudit) {
    super(
      `La operación sobre ${entrada.entidad} modifica campos sensibles (${entrada.tipoOperacion}) y requiere un motivo explícito.`,
    );
    this.name = "ErrorMotivoRequerido";
  }
}

export function cambioFormulario(campos: CampoDiff[], ctx: ReturnType<typeof contextoDePeticion>) {
  return { tipoOperacion: "ACTUALIZACION", campos, ...ctx, procedencia: "FORMULARIO" } as const;
}

function identidadEvento(entrada: EntradaAudit) {
  return {
    operacionId: entrada.operacionId ?? randomUUID(),
    entidad: entrada.entidad,
    registroId: entrada.registroId ?? null,
    registroEtiqueta: entrada.registroEtiqueta ?? null,
    broteId: entrada.broteId ?? null,
    broteCodigo: entrada.broteCodigo ?? null,
  };
}

export function entradaFormulario(
  entidad: string,
  tipoOperacion: TipoOperacion,
  responsable: string | null,
  registroId?: string,
): EntradaAudit {
  return { entidad, registroId, tipoOperacion, responsable, procedencia: "FORMULARIO" };
}

/** Estas operaciones solo aceptan el motivo escrito en el cuerpo. */
export function autorYMotivo(req: Request, body: { responsable?: string; motivo?: unknown }) {
  const responsable = responsableRegistrado(
    body.responsable ?? decodificarCabecera(req.headers.get("x-responsable")),
  );
  const motivo = typeof body.motivo === "string" ? body.motivo.trim() : "";
  return { responsable, motivo };
}

/**
 * Registra un evento de auditoría. Si la operación es sensible y no trae
 * motivo, lanza ErrorMotivoRequerido (la capa que confirma el cambio debe
 * abortar: no se confirma un cambio sensible sin su trazabilidad obligatoria).
 */
export async function registrarEvento(cliente: ClienteAudit, entrada: EntradaAudit): Promise<void> {
  const db = cliente as PrismaClient;
  const responsable = responsableRegistrado(entrada.responsable);
  const resultado = entrada.resultado ?? "EXITOSA";

  if (resultado === "EXITOSA" && exigeMotivo(entrada) && !entrada.motivo) {
    throw new ErrorMotivoRequerido(entrada);
  }

  await db.eventoAuditoria.create({
    data: {
      ...identidadEvento(entrada),
      tipoOperacion: entrada.tipoOperacion,
      campos: entrada.campos ? JSON.stringify(entrada.campos) : null,
      motivo: entrada.motivo ?? null,
      responsable,
      procedencia: entrada.procedencia,
      generacion: (await asegurarDataset(db)).generacion,
      resultado,
      detalleError: entrada.detalleError ?? null,
    },
  });
}

/**
 * Registra un intento fallido (diferenciado del historial de datos):
 * la modificación NO se aplicó.
 */
export async function registrarIntentoFallido(
  entrada: EntradaAudit,
  error: unknown,
): Promise<void> {
  try {
    const { db } = await import("@/lib/db");
    await db.eventoAuditoria.create({
      data: {
        ...identidadEvento(entrada),
        tipoOperacion: "INTENTO_FALLIDO",
        campos: entrada.campos ? JSON.stringify(entrada.campos) : null,
        motivo: entrada.motivo ?? null,
        responsable: responsableRegistrado(entrada.responsable),
        procedencia: entrada.procedencia,
        generacion: (await asegurarDataset(db)).generacion,
        resultado: "FALLIDA",
        detalleError: error instanceof Error ? error.message.slice(0, 500) : "error desconocido",
      },
    });
  } catch {
    // el registro del intento fallido nunca debe enmascarar el error original
  }
}

/** Parsea el JSON de campos de un evento (para la interfaz) */
export function parsearCampos(campos: string | null | undefined): CampoDiff[] {
  if (!campos) return [];
  try {
    const v = JSON.parse(campos);
    return Array.isArray(v) ? (v as CampoDiff[]) : [];
  } catch {
    return [];
  }
}
