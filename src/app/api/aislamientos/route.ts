import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toStringOrNull, parsearFecha } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import {
  evaluarRemisionIns,
  etiquetaEstadoEvaluacion,
  type PruebaDocumentada,
  type ResultadoSusceptibilidad,
  type ReglaActivada,
} from "@/lib/iaas/remision-ins";

// ============================================================================
// POST /api/aislamientos — registrar un aislamiento microbiológico de un caso
// y evaluarlo con las reglas deterministas versionadas de los flujogramas 6,
// 7 y 8 (Enterobacterales) del documento del INS de marzo de 2026, verificado
// contra el PDF oficial (docs/fuentes/).
//
// La etiqueta resultante es una AYUDA DE REVISIÓN con el Laboratorio de Salud
// Pública (LSP): no es una orden de envío ni una confirmación de mecanismo de
// resistencia. La evaluación técnica queda SEPARADA del registro de envío.
// ============================================================================

interface EntradaSusceptibilidad {
  antibiotico?: unknown;
  resultado?: unknown;
  cim?: unknown;
}

interface EntradaPrueba {
  prueba?: unknown;
  resultado?: unknown;
  detalle?: unknown;
}

/** Sanea la lista de resultados de susceptibilidad S/I/R (procede del laboratorio). */
export function sanearSusceptibilidad(v: unknown): ResultadoSusceptibilidad[] {
  if (v === null || v === undefined) return [];
  if (!Array.isArray(v)) throw new Error("susceptibilidad debe ser una lista");
  return v
    .filter((x): x is EntradaSusceptibilidad => !!x && typeof x === "object")
    .filter((x) => typeof x.antibiotico === "string" && x.antibiotico.trim() !== "" && (x.resultado === "S" || x.resultado === "I" || x.resultado === "R"))
    .slice(0, 200)
    .map((x) => ({
      antibiotico: String(x.antibiotico).trim().slice(0, 80),
      resultado: x.resultado as "S" | "I" | "R",
      ...(typeof x.cim === "string" && x.cim.trim() !== "" ? { cim: x.cim.trim().slice(0, 40) } : {}),
    }));
}

/** Sanea la lista de pruebas documentadas (POSITIVO/NEGATIVO; no realizada = ausente). */
export function sanearPruebas(v: unknown): PruebaDocumentada[] {
  if (v === null || v === undefined) return [];
  if (!Array.isArray(v)) throw new Error("pruebasDocumentadas debe ser una lista");
  return v
    .filter((x): x is EntradaPrueba => !!x && typeof x === "object")
    .filter((x) => typeof x.prueba === "string" && x.prueba.trim() !== "" && (x.resultado === "POSITIVO" || x.resultado === "NEGATIVO"))
    .slice(0, 100)
    .map((x) => ({
      prueba: String(x.prueba).trim().slice(0, 160),
      resultado: x.resultado as "POSITIVO" | "NEGATIVO",
      ...(typeof x.detalle === "string" && x.detalle.trim() !== "" ? { detalle: x.detalle.trim().slice(0, 300) } : {}),
    }));
}

/** Sanea el motivo manual de remisión por investigación de brote. */
export function sanearRemisionPorBrote(v: unknown): { motivo: string; evidencia?: string; fuente?: string } | null {
  if (v === null || v === undefined) return null;
  if (typeof v !== "object" || Array.isArray(v)) throw new Error("remisionPorBrote debe ser un objeto");
  const o = v as Record<string, unknown>;
  const motivo = typeof o.motivo === "string" ? o.motivo.trim().slice(0, 500) : "";
  if (motivo === "") return null;
  return {
    motivo,
    ...(typeof o.evidencia === "string" && o.evidencia.trim() !== "" ? { evidencia: o.evidencia.trim().slice(0, 500) } : {}),
    ...(typeof o.fuente === "string" && o.fuente.trim() !== "" ? { fuente: o.fuente.trim().slice(0, 500) } : {}),
  };
}

export interface AislamientoRespuesta {
  id: string;
  casoId: string;
  microorganismo: string;
  metodoIdentificacion: string | null;
  tipoMuestra: string | null;
  fechaTomaMuestra: Date | null;
  servicio: string | null;
  numeroAislamiento: string | null;
  susceptibilidad: ResultadoSusceptibilidad[];
  pruebasDocumentadas: PruebaDocumentada[];
  mecanismoResistencia: string | null;
  estadoEvaluacion: string;
  estadoEvaluacionEtiqueta: string;
  reglasActivadas: ReglaActivada[];
  requisitosPendientes: string[];
  advertencias: string[];
  versionReglas: string | null;
  evaluadoEn: Date | null;
  evaluadoPor: string | null;
  remisionPorBrote: { motivo: string; evidencia?: string; fuente?: string } | null;
  registroEnvio: { fecha?: string; responsable?: string; destino?: string; notas?: string } | null;
  notas: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/** Parsea un JSON arreglo de strings de forma segura. */
function parsearArr(s: string | null): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

/** Parsea un JSON objeto de forma segura. */
function parsearObj(s: string | null): Record<string, unknown> | null {
  if (!s) return null;
  try {
    const v = JSON.parse(s);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Presenta un aislamiento con sus JSON parseados y la etiqueta legible. */
export function presentarAislamiento(a: {
  id: string;
  casoId: string;
  microorganismo: string;
  metodoIdentificacion: string | null;
  tipoMuestra: string | null;
  fechaTomaMuestra: Date | null;
  servicio: string | null;
  numeroAislamiento: string | null;
  susceptibilidad: string | null;
  pruebasDocumentadas: string | null;
  mecanismoResistencia: string | null;
  estadoEvaluacion: string;
  reglasActivadas: string | null;
  requisitosPendientes: string | null;
  advertencias: string | null;
  versionReglas: string | null;
  evaluadoEn: Date | null;
  evaluadoPor: string | null;
  remisionPorBrote: string | null;
  registroEnvio: string | null;
  notas: string | null;
  createdAt: Date;
  updatedAt: Date;
}): AislamientoRespuesta {
  const rb = parsearObj(a.remisionPorBrote);
  const envio = parsearObj(a.registroEnvio);
  return {
    ...a,
    susceptibilidad: sanearSusceptibilidad(parsearArr(a.susceptibilidad)),
    pruebasDocumentadas: sanearPruebas(parsearArr(a.pruebasDocumentadas)),
    reglasActivadas: parsearArr(a.reglasActivadas) as unknown as ReglaActivada[],
    requisitosPendientes: parsearArr(a.requisitosPendientes).filter((x): x is string => typeof x === "string"),
    advertencias: parsearArr(a.advertencias).filter((x): x is string => typeof x === "string"),
    estadoEvaluacionEtiqueta: etiquetaEstadoEvaluacion(a.estadoEvaluacion),
    remisionPorBrote: rb && typeof rb.motivo === "string" ? (rb as { motivo: string; evidencia?: string; fuente?: string }) : null,
    registroEnvio: envio ? (envio as { fecha?: string; responsable?: string; destino?: string; notas?: string }) : null,
  };
}

// POST /api/aislamientos
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "Aislamiento", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();

    const casoId = toStringOrNull(body.casoId);
    if (!casoId) return bad("El aislamiento debe vincularse a un caso identificable (casoId)");

    const caso = await db.caso.findUnique({ where: { id: casoId }, include: { brote: { select: { id: true, codigo: true } } } });
    if (!caso) return bad("El caso indicado no existe");

    const microorganismo = toStringOrNull(body.microorganismo);
    if (!microorganismo) return bad("La identificación del microorganismo es obligatoria");

    let susceptibilidad: ResultadoSusceptibilidad[];
    let pruebasDocumentadas: PruebaDocumentada[];
    let remisionPorBrote: { motivo: string; evidencia?: string; fuente?: string } | null;
    try {
      susceptibilidad = sanearSusceptibilidad(body.susceptibilidad);
      pruebasDocumentadas = sanearPruebas(body.pruebasDocumentadas);
      remisionPorBrote = sanearRemisionPorBrote(body.remisionPorBrote);
    } catch (e) {
      return bad(e instanceof Error ? e.message : "Datos de laboratorio inválidos");
    }

    const fechaToma = parsearFecha(body.fechaTomaMuestra);
    if (fechaToma.estado === "invalida") return bad(`Fecha de toma de muestra inválida — ${fechaToma.razon}`);

    // Evaluación determinista (motor versionado, flujogramas 6-8 Enterobacterales)
    const evaluacion = evaluarRemisionIns({
      microorganismo,
      metodoIdentificacion: toStringOrNull(body.metodoIdentificacion),
      tipoMuestra: toStringOrNull(body.tipoMuestra),
      servicio: toStringOrNull(body.servicio),
      fechaTomaMuestra: fechaToma.estado === "ok" ? fechaToma.fecha : null,
      susceptibilidad,
      pruebasDocumentadas,
      mecanismoResistencia: toStringOrNull(body.mecanismoResistencia),
    });

    const creado = await conCandado(() =>
      db.$transaction(async (tx) => {
        const a = await tx.aislamiento.create({
          data: {
            casoId,
            microorganismo,
            metodoIdentificacion: toStringOrNull(body.metodoIdentificacion),
            tipoMuestra: toStringOrNull(body.tipoMuestra),
            fechaTomaMuestra: fechaToma.estado === "ok" ? fechaToma.fecha : null,
            servicio: toStringOrNull(body.servicio),
            numeroAislamiento: toStringOrNull(body.numeroAislamiento),
            susceptibilidad: JSON.stringify(susceptibilidad),
            pruebasDocumentadas: JSON.stringify(pruebasDocumentadas),
            mecanismoResistencia: toStringOrNull(body.mecanismoResistencia),
            estadoEvaluacion: evaluacion.estado,
            reglasActivadas: JSON.stringify(evaluacion.reglasActivadas),
            requisitosPendientes: JSON.stringify(evaluacion.requisitosPendientes),
            advertencias: JSON.stringify(evaluacion.advertencias),
            versionReglas: evaluacion.versionReglas,
            evaluadoEn: new Date(),
            evaluadoPor: ctx.responsable,
            remisionPorBrote: remisionPorBrote ? JSON.stringify(remisionPorBrote) : null,
            notas: toStringOrNull(body.notas),
          },
        });
        await registrarEvento(tx, {
          entidad: "Aislamiento",
          registroId: a.id,
          registroEtiqueta: `${a.microorganismo} · ${caso.nombres} ${caso.apellidos ?? ""}`.trim(),
          broteId: caso.brote?.id ?? null,
          broteCodigo: caso.brote?.codigo ?? null,
          tipoOperacion: "CREACION",
          motivo: ctx.motivo,
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          campos: [
            { campo: "microorganismo", anterior: null, posterior: a.microorganismo, sensible: true },
            { campo: "mecanismoResistencia", anterior: null, posterior: a.mecanismoResistencia, sensible: true },
            { campo: "susceptibilidad", anterior: null, posterior: susceptibilidad.map((s) => `${s.antibiotico}:${s.resultado}`).join(", ") || null, sensible: true },
            { campo: "pruebasDocumentadas", anterior: null, posterior: pruebasDocumentadas.map((p) => `${p.prueba}:${p.resultado}`).join(", ") || null, sensible: true },
            { campo: "estadoEvaluacion", anterior: null, posterior: a.estadoEvaluacion, sensible: false },
            { campo: "versionReglas", anterior: null, posterior: a.versionReglas, sensible: false },
            { campo: "remisionPorBrote", anterior: null, posterior: remisionPorBrote?.motivo ?? null, sensible: true },
          ],
        });
        return a;
      }),
    );

    return ok(presentarAislamiento(creado), { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
