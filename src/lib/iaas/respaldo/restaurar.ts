// ============================================================================
// QUINTA REFORMA — Restauración atómica y recuperable
// ============================================================================
// Estrategia (SQLite proporciona transacciones reales):
//  1. Candado de escritura en proceso (ninguna edición se pierde en silencio).
//  2. Validación completa del respaldo ANTES de escribir.
//  3. Punto de recuperación del estado actual mediante VACUUM INTO
//     (copia consistente y verificable). Si falla, NO se toca la base.
//  4. Journal externo: fase PREPARACION (sobrevive al reemplazo de la base).
//  5. Transacción interactiva: borrado + inserción de TODAS las entidades +
//     verificación de conteos + evento de auditoría RESTAURACION.
//     Si cualquier paso falla → rollback → el conjunto anterior queda íntegro.
//  6. Journal: fase COMPLETADA. La generación se incrementa.
//
// Si el proceso se interrumpe entre 4 y 6, la transacción nunca se confirmó:
// el conjunto queda completo y reconocible, y `detectarPreparacionesInterrumpidas`
// lo identifica al reiniciar.

import { promises as fs } from "@/../sites/files";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";
import { abrirPunto, db } from "@/lib/db";
import { dirRespaldo, ENTIDADES_DATOS, type NombreEntidad } from "./constantes";
import { anotar } from "./journal";
import { conCandado } from "./candado";
import { validarRespaldo, type ResultadoValidacion } from "./validar";
import type { RespaldoV1 } from "./formato";
import { registrarEvento, responsableRegistrado, type EntradaAudit } from "@/lib/iaas/auditoria";

// ---------------------------------------------------------------------------
// Conversión de registros (fechas ISO → Date) para reinsertar con Prisma
// ---------------------------------------------------------------------------
const CAMPOS_FECHA: Record<NombreEntidad, string[]> = {
  ips: ["createdAt", "updatedAt"],
  brotes: [
    "fechaIdentificacion",
    "fechaNotificacion",
    "fechaInicio",
    "fechaUltimoCaso",
    "fechaCierre",
    "anuladoAt",
    "createdAt",
    "updatedAt",
  ],
  casos: [
    "fechaNacimiento",
    "fechaIngresoIps",
    "fechaIngresoServicio",
    "fechaInicioSintomas",
    "fechaTomaMuestra",
    "fechaDefuncion",
    "anuladoAt",
    "createdAt",
    "updatedAt",
  ],
  aislamientos: ["fechaTomaMuestra", "evaluadoEn", "createdAt", "updatedAt"],
  sitreps: ["fechaGenerado", "fechaEnvio", "createdAt", "updatedAt"],
  medidas: ["fechaInicio", "fechaFin", "createdAt", "updatedAt"],
  checklist: ["fechaCompletado"],
  udas: [
    "fechaProbableExposicion",
    "antibioticoInicio",
    "antibioticoFin",
    "fechaEnvio",
    "createdAt",
    "updatedAt",
  ],
  trazabilidades: ["fechaVencimiento", "createdAt", "updatedAt"],
  reportesEmitidos: ["createdAt"],
  auditoria: ["createdAt"],
};

function aRegistroPrisma(
  reg: Record<string, unknown>,
  entidad: NombreEntidad,
): Record<string, unknown> {
  const salida: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(reg)) {
    if (v !== null && v !== undefined && CAMPOS_FECHA[entidad].includes(k)) {
      const d = new Date(String(v));
      salida[k] = isNaN(d.getTime()) ? null : d;
    } else {
      salida[k] = v ?? null;
    }
  }
  return salida;
}

// Delegados de inserción por entidad (orden de restauración)
type Delegate = {
  deleteMany: (args?: { where?: unknown }) => Promise<unknown>;
  create: (args: { data: unknown }) => Promise<unknown>;
  count: (args?: { where?: unknown }) => Promise<number>;
};

function delegado(
  cliente: Prisma.TransactionClient | PrismaClient,
  entidad: NombreEntidad,
): Delegate {
  const c = cliente as unknown as Record<string, Delegate>;
  switch (entidad) {
    case "ips":
      return c.ips;
    case "brotes":
      return c.brote;
    case "casos":
      return c.caso;
    case "aislamientos":
      return c.aislamiento;
    case "sitreps":
      return c.sitrep;
    case "medidas":
      return c.medidaControl;
    case "checklist":
      return c.checklistItem;
    case "udas":
      return c.uda;
    case "trazabilidades":
      return c.trazabilidad;
    case "reportesEmitidos":
      return c.reporteEmitido;
    case "auditoria":
      return c.eventoAuditoria;
  }
}

export interface OpcionesRestauracion {
  responsable: string;
  motivo: string | null;
  tipoOrigen: "RESTAURACION" | "RECUPERACION";
  /** identificador del archivo o punto de origen (trazabilidad) */
  origenEtiqueta: string;
  checksumOrigen?: string;
  /** SOLO pruebas: directorio alternativo para el punto de recuperación */
  dirPuntos?: string;
  /** SOLO pruebas: punto de inyección de fallas controladas */
  simularFalla?: "DESPUES_PREPARACION" | "DURANTE_ESCRITURA";
}

export interface ResultadoRestauracion {
  restauracionId: string;
  puntoRecuperacionId: string;
  generacionNueva: number;
  generacionAnterior: number;
  conteos: Record<string, number>;
  validacion: ResultadoValidacion;
}

/**
 * Ejecuta la restauración (o recuperación) de forma atómica y recuperable.
 * Requiere un respaldo YA VALIDADO (se re-valida internamente).
 */
export async function ejecutarRestauracion(
  respaldo: RespaldoV1,
  opciones: OpcionesRestauracion,
): Promise<ResultadoRestauracion> {
  return conCandado(async () => {
    const restauracionId = randomUUID();
    const responsable = responsableRegistrado(opciones.responsable);

    // 1) Validación completa ANTES de escribir (entrada no confiable)
    const validacion = validarRespaldo(respaldo);
    if (!validacion.valido) {
      throw new Error(
        `El respaldo no superó la validación y NO se escribió nada: ${validacion.errores
          .slice(0, 3)
          .map((e) => e.mensaje)
          .join(
            " | ",
          )}${validacion.errores.length > 3 ? ` (+${validacion.errores.length - 3} errores más)` : ""}`,
      );
    }

    async function crearPuntoDeRecuperacion() {
      // 2) Punto de recuperación VERIFICABLE del estado actual (antes de tocar nada)
      const puntoId = randomUUID();
      const dirPuntos = opciones.dirPuntos ?? path.join(dirRespaldo(), "recuperaciones");
      const rutaPunto = path.join(dirPuntos, `${puntoId}.db`);
      try {
        await fs.mkdir(dirPuntos, { recursive: true });
        await db.$queryRawUnsafe(`VACUUM INTO '${rutaPunto.replace(/'/g, "''")}'`);
      } catch (e) {
        // Falla la conservación del punto previo → NO se borra nada, NO se comunica éxito
        await anotarSafe(
          opciones.tipoOrigen,
          {
            restauracionId,
            error: `Punto de recuperación: ${msg(e)}`,
            origen: opciones.origenEtiqueta,
          },
          responsable,
          "FALLIDA",
        );
        throw new Error(
          `No se pudo conservar el punto de recuperación del estado actual (${msg(e)}). La restauración se detuvo SIN modificar la base.`,
        );
      }
      // Verificación del punto creado
      const tamanoPunto = (await fs.stat(rutaPunto)).size;
      if (tamanoPunto === 0) {
        await anotarSafe(
          opciones.tipoOrigen,
          { restauracionId, error: "Punto de recuperación vacío" },
          responsable,
          "FALLIDA",
        );
        throw new Error(
          "El punto de recuperación quedó vacío; la restauración se detuvo sin modificar la base.",
        );
      }
      return { puntoId, rutaPunto, tamanoPunto };
    }
    const { puntoId, rutaPunto, tamanoPunto } = await crearPuntoDeRecuperacion();

    const metaAntes = await db.metaDataset.findUnique({ where: { id: "dataset" } });
    const generacionAnterior = metaAntes?.generacion ?? 1;

    // 3) Journal: fase PREPARACION (registro administrativo EXTERNO a la base)
    await anotarSafe(
      opciones.tipoOrigen,
      {
        restauracionId,
        puntoRecuperacionId: puntoId,
        tamanoPunto,
        generacionAnterior,
        backupId: respaldo.metadatos.backupId,
        datasetIdRespaldo: respaldo.metadatos.datasetIdOrigen,
        checksumOrigen: opciones.checksumOrigen ?? null,
        origen: opciones.origenEtiqueta,
        responsable,
        motivo: opciones.motivo,
      },
      responsable,
      "PREPARACION",
    );
    await anotarSafe(
      "PUNTO_RECUPERACION",
      {
        puntoId,
        ruta: path.basename(rutaPunto),
        tamanoBytes: tamanoPunto,
        generacion: generacionAnterior,
        creadoPor: opciones.tipoOrigen,
      },
      responsable,
    );

    if (opciones.simularFalla === "DESPUES_PREPARACION") {
      // SOLO pruebas: simula una interrupción de la aplicación aquí
      throw new Error("[SIMULACIÓN] Interrupción de la aplicación después de la preparación.");
    }

    // 4) Transacción interactiva: todo o nada
    try {
      const generacionNueva = await db.$transaction(
        async (tx) => {
          const metaTx = await tx.metaDataset.findUnique({ where: { id: "dataset" } });
          const genAnterior = metaTx?.generacion ?? 1;
          const genNueva = genAnterior + 1;

          const reemplazarEntidades = async () => {
            // Borrado en orden de dependencias (FK)
            for (const entidad of [...ENTIDADES_DATOS].reverse()) {
              await delegado(tx, entidad).deleteMany({});
            }

            // Inserción en orden de restauración
            for (const entidad of ENTIDADES_DATOS) {
              const regs = (respaldo.datos[entidad] ?? []) as Record<string, unknown>[];
              for (const reg of regs) {
                await delegado(tx, entidad).create({ data: aRegistroPrisma(reg, entidad) });
                if (opciones.simularFalla === "DURANTE_ESCRITURA" && entidad === "casos") {
                  throw new Error(
                    "[SIMULACIÓN] Excepción provocada durante la escritura de casos.",
                  );
                }
              }
            }
          };

          await reemplazarEntidades();

          // El conjunto de datos toma la identidad del respaldo restaurado y
          // avanza de generación (las emisiones previas conservan la suya).
          await tx.metaDataset.upsert({
            where: { id: "dataset" },
            create: {
              id: "dataset",
              datasetId:
                respaldo.datos.metaDataset?.datasetId ??
                respaldo.metadatos.datasetIdOrigen ??
                randomUUID(),
              generacion: genNueva,
              lineaBaseRegistrada: true,
            },
            update: {
              datasetId:
                respaldo.datos.metaDataset?.datasetId ??
                respaldo.metadatos.datasetIdOrigen ??
                randomUUID(),
              generacion: genNueva,
              lineaBaseRegistrada: true,
            },
          });

          const verificarConteos = async () => {
            // Verificación de conteos dentro de la transacción
            for (const entidad of ENTIDADES_DATOS) {
              const esperado = (respaldo.datos[entidad] ?? []).length;
              const real = await delegado(tx, entidad).count({});
              if (esperado !== real) {
                throw new Error(
                  `Verificación posterior a la escritura: ${entidad} esperados ${esperado}, encontrados ${real}. Se revierte la restauración.`,
                );
              }
            }
          };

          await verificarConteos();

          // Evento de auditoría DENTRO de la transacción (escritura coordinada)
          const entrada: EntradaAudit = {
            operacionId: restauracionId,
            entidad: "ConjuntoDatos",
            tipoOperacion: opciones.tipoOrigen,
            motivo: opciones.motivo,
            responsable,
            procedencia: "RESTAURACION",
            campos: [
              {
                campo: "backupId",
                anterior: null,
                posterior: respaldo.metadatos.backupId,
                sensible: false,
              },
              {
                campo: "datasetIdRestaurado",
                anterior: metaTx?.datasetId ?? null,
                posterior: respaldo.datos.metaDataset?.datasetId ?? null,
                sensible: false,
              },
              { campo: "generacion", anterior: genAnterior, posterior: genNueva, sensible: false },
              { campo: "puntoRecuperacionId", anterior: null, posterior: puntoId, sensible: false },
              {
                campo: "origen",
                anterior: null,
                posterior: opciones.origenEtiqueta,
                sensible: false,
              },
              {
                campo: "conteos",
                anterior: null,
                posterior: respaldo.manifiesto.conteos,
                sensible: false,
              },
            ],
          };
          await registrarEvento(tx, entrada);

          return genNueva;
        },
        { timeout: 180_000 },
      );

      // 5) Journal: fase COMPLETADA (el registro administrativo vive fuera del
      //    historial reemplazado: restaurar no borra la evidencia de la restauración)
      await anotarSafe(
        opciones.tipoOrigen,
        {
          restauracionId,
          puntoRecuperacionId: puntoId,
          generacionAnterior,
          generacionNueva,
          conteos: respaldo.manifiesto.conteos,
          backupId: respaldo.metadatos.backupId,
        },
        responsable,
        "COMPLETADA",
      );

      return {
        restauracionId,
        puntoRecuperacionId: puntoId,
        generacionNueva,
        generacionAnterior,
        conteos: respaldo.manifiesto.conteos,
        validacion,
      };
    } catch (e) {
      await anotarSafe(
        opciones.tipoOrigen,
        {
          restauracionId,
          error: msg(e),
          puntoRecuperacionId: puntoId,
          origen: opciones.origenEtiqueta,
        },
        responsable,
        "FALLIDA",
      );
      // El conjunto anterior permanece íntegro (rollback de la transacción)
      throw e;
    }
  }, true);
}

// ---------------------------------------------------------------------------
// Recuperación de un punto anterior (mismo flujo validado)
// ---------------------------------------------------------------------------

/**
 * Recupera un punto de recuperación: lo exporta a formato de respaldo desde
 * la copia consistente, lo valida con las mismas reglas y lo restaura.
 */
export async function recuperarPunto(
  puntoId: string,
  opciones: { responsable: string; motivo: string | null },
): Promise<ResultadoRestauracion> {
  const rutaPunto = path.join(dirRespaldo(), "recuperaciones", `${puntoId}.db`);
  const stat = await fs.stat(rutaPunto).catch(() => null);
  if (!stat) throw new Error("El punto de recuperación indicado no existe.");

  const clientePunto = await abrirPunto(rutaPunto);
  try {
    // Verificación básica del archivo del punto antes de usarlo
    const integridad = (await clientePunto.$queryRawUnsafe("PRAGMA quick_check;")) as {
      quick_check?: string;
    }[];
    if (integridad[0]?.quick_check !== "ok") {
      throw new Error("El punto de recuperación no superó la verificación de integridad.");
    }
    const { construirRespaldo } = await import("./formato");
    const respaldo = await construirRespaldo(clientePunto, `recuperación del punto ${puntoId}`);
    return await ejecutarRestauracion(respaldo, {
      responsable: opciones.responsable,
      motivo: opciones.motivo,
      tipoOrigen: "RECUPERACION",
      origenEtiqueta: `punto-de-recuperación:${puntoId}`,
    });
  } finally {
    await clientePunto.$disconnect().catch(() => undefined);
  }
}

// ---------------------------------------------------------------------------
// Detección de preparaciones interrumpidas al reiniciar
// ---------------------------------------------------------------------------

/** Verifica la integridad del conjunto activo (usada tras detectar interrupciones) */
export async function verificarIntegridad(): Promise<string> {
  const filas = (await db.$queryRawUnsafe("PRAGMA quick_check;")) as { quick_check?: string }[];
  return filas[0]?.quick_check ?? "desconocido";
}

async function anotarSafe(
  tipo: Parameters<typeof anotar>[0],
  datos: Record<string, unknown>,
  responsable: string,
  fase?: Parameters<typeof anotar>[3],
): Promise<void> {
  try {
    await anotar(tipo, datos, responsable, fase);
  } catch {
    // el journal nunca debe enmascarar el error original de la restauración
  }
}

function msg(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}
