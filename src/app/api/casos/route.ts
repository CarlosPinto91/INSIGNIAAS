import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toDate, toInt, toStringOrNull, erroresFechas } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

/** Fechas de calendario del caso con su etiqueta legible para los errores */
const FECHAS_CASO: Array<[campo: string, etiqueta: string]> = [
  ["fechaNacimiento", "fecha de nacimiento"],
  ["fechaIngresoIps", "fecha de ingreso a la IPS"],
  ["fechaIngresoServicio", "fecha de ingreso al servicio"],
  ["fechaInicioSintomas", "fecha de inicio de síntomas"],
  ["fechaTomaMuestra", "fecha de toma de muestra"],
  ["fechaDefuncion", "fecha de defunción"],
];

/** Valida los 6 campos de fecha del body (estricto: rechaza fechas imposibles) */
function validarFechasCaso(body: Record<string, unknown>): string[] {
  const campos: Record<string, unknown> = {};
  for (const [campo, etiqueta] of FECHAS_CASO) campos[etiqueta] = body[campo];
  return erroresFechas(campos);
}

/** tipoClasificacion: valor reconocido o PENDIENTE (nunca se inventa INFECCION) */
function normalizarClasificacionCaso(v: unknown, fallback: string): string {
  const s = toStringOrNull(v);
  if (s === null) return fallback;
  return s === "INFECCION" || s === "COLONIZACION" || s === "PENDIENTE" ? s : "PENDIENTE";
}

/** estadoPaciente: valor reconocido o PENDIENTE (nunca se inventa HOSPITALIZADO) */
function normalizarEstadoCaso(v: unknown, fallback: string): string {
  const s = toStringOrNull(v);
  if (s === null) return fallback;
  return s === "HOSPITALIZADO" || s === "EGRESADO" || s === "FALLECIDO" || s === "PENDIENTE" ? s : "PENDIENTE";
}

// GET /api/casos - listar casos del CONJUNTO ACTIVO (matriz de caracterización)
// Query: broteId, ipsId, q, fuente, sinBrote, tipoClasificacion, estadoPaciente,
//        etiquetaIns (POSIBLE_REMISION|EVALUACION_INCOMPLETA|SIN_CRITERIO|FUERA_ALCANCE),
//        mostrarAnulados=true para ver bajas lógicas
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const broteId = sp.get("broteId");
    const ipsId = sp.get("ipsId");
    const q = sp.get("q");
    const fuente = sp.get("fuente");
    const sinBrote = sp.get("sinBrote") === "true";
    const tipoClasificacion = sp.get("tipoClasificacion");
    const estadoPaciente = sp.get("estadoPaciente");
    const etiquetaIns = sp.get("etiquetaIns");
    const mostrarAnulados = sp.get("mostrarAnulados") === "true";

    const casos = await db.caso.findMany({
      where: {
        ...(mostrarAnulados ? {} : { anulado: false }),
        ...(broteId ? { broteId } : {}),
        ...(ipsId ? { ipsId } : {}),
        ...(fuente ? { fuente } : {}),
        ...(sinBrote ? { broteId: null } : {}),
        ...(tipoClasificacion ? { tipoClasificacion } : {}),
        ...(estadoPaciente ? { estadoPaciente } : {}),
        // Etiqueta de remisión de aislamientos al INS (badge del listado)
        ...(etiquetaIns ? { aislamientos: { some: { estadoEvaluacion: etiquetaIns } } } : {}),
        ...(q
          ? {
              OR: [
                { nombres: { contains: q } },
                { apellidos: { contains: q } },
                { numeroDocumento: { contains: q } },
                { sivigilaId: { contains: q } },
                { microorganismo: { contains: q } },
              ],
            }
          : {}),
      },
      include: {
        ips: { select: { id: true, nombre: true, municipio: true } },
        brote: { select: { id: true, codigo: true, estado: true, microorganismo: true } },
        // Ligero: solo lo necesario para el badge de etiqueta INS del listado
        aislamientos: { select: { id: true, estadoEvaluacion: true, microorganismo: true } },
      },
      orderBy: { createdAt: "desc" },
    });
    return ok(casos);
  } catch (e) {
    return serverError(e);
  }
}

// POST /api/casos - crear caso (manual) con evento de auditoría coordinado
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "Caso", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const nombres = toStringOrNull(body.nombres);
    if (!nombres) return bad("El nombre del paciente es obligatorio");

    // Fechas estrictas: una fecha imposible (31/02/2026...) se rechaza con
    // mensaje legible ANTES de escribir nada (no se normaliza en silencio)
    const erroresFecha = validarFechasCaso(body);
    if (erroresFecha.length > 0) return bad(`Fechas inválidas: ${erroresFecha.join("; ")}`);

    const broteId = toStringOrNull(body.broteId);
    let broteRef: { id: string; codigo: string } | null = null;
    if (broteId) {
      const brote = await db.brote.findUnique({ where: { id: broteId } });
      if (!brote) return bad("El brote indicado no existe");
      broteRef = { id: brote.id, codigo: brote.codigo };
    }

    const caso = await conCandado(() =>
      db.$transaction(async (tx) => {
        const creado = await tx.caso.create({
          data: {
            broteId,
            ipsId: toStringOrNull(body.ipsId),
            sivigilaId: toStringOrNull(body.sivigilaId),
            semanaEpidemiologica: toInt(body.semanaEpidemiologica),
            fuente: toStringOrNull(body.fuente) ?? "MANUAL",
            nombres,
            apellidos: toStringOrNull(body.apellidos),
            tipoDocumento: toStringOrNull(body.tipoDocumento),
            numeroDocumento: toStringOrNull(body.numeroDocumento),
            fechaNacimiento: toDate(body.fechaNacimiento),
            edad: toInt(body.edad),
            unidadEdad: toStringOrNull(body.unidadEdad),
            sexo: toStringOrNull(body.sexo),
            grupoPoblacional: toStringOrNull(body.grupoPoblacional),
            municipioResidencia: toStringOrNull(body.municipioResidencia),
            servicioDiagnostico: toStringOrNull(body.servicioDiagnostico),
            servicio48h: toStringOrNull(body.servicio48h),
            fechaIngresoIps: toDate(body.fechaIngresoIps),
            fechaIngresoServicio: toDate(body.fechaIngresoServicio),
            diagnosticoBase: toStringOrNull(body.diagnosticoBase),
            fechaInicioSintomas: toDate(body.fechaInicioSintomas),
            fechaTomaMuestra: toDate(body.fechaTomaMuestra),
            microorganismo: toStringOrNull(body.microorganismo),
            tipoMuestra: toStringOrNull(body.tipoMuestra),
            diagnosticoIaas: toStringOrNull(body.diagnosticoIaas),
            tipoClasificacion: normalizarClasificacionCaso(body.tipoClasificacion, "PENDIENTE"),
            clasificacionIaas: toStringOrNull(body.clasificacionIaas),
            esCasoIndice: Boolean(body.esCasoIndice),
            esCasoPrimario: Boolean(body.esCasoPrimario),
            perfilResistencia: toStringOrNull(body.perfilResistencia),
            procedimientosInvasivos: Array.isArray(body.procedimientosInvasivos)
              ? JSON.stringify(body.procedimientosInvasivos)
              : toStringOrNull(body.procedimientosInvasivos),
            dispositivos: Array.isArray(body.dispositivos) ? JSON.stringify(body.dispositivos) : toStringOrNull(body.dispositivos),
            medicamentosComunes: toStringOrNull(body.medicamentosComunes),
            antibioticos: toStringOrNull(body.antibioticos),
            comorbilidades: toStringOrNull(body.comorbilidades),
            estadoPaciente: normalizarEstadoCaso(body.estadoPaciente, "PENDIENTE"),
            fechaDefuncion: toDate(body.fechaDefuncion),
            notas: toStringOrNull(body.notas),
          },
          include: {
            ips: { select: { id: true, nombre: true, municipio: true } },
            brote: { select: { id: true, codigo: true, estado: true, microorganismo: true } },
          },
        });
        await registrarEvento(tx, {
          entidad: "Caso",
          registroId: creado.id,
          registroEtiqueta: `${creado.nombres} ${creado.apellidos ?? ""}`.trim(),
          broteId: broteRef?.id ?? null,
          broteCodigo: broteRef?.codigo ?? null,
          tipoOperacion: "CREACION",
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          motivo: ctx.motivo,
          campos: [
            { campo: "fuente", anterior: null, posterior: creado.fuente, sensible: false },
            { campo: "tipoClasificacion", anterior: null, posterior: creado.tipoClasificacion, sensible: true },
            { campo: "estadoPaciente", anterior: null, posterior: creado.estadoPaciente, sensible: true },
            { campo: "broteId", anterior: null, posterior: creado.broteId, sensible: true },
          ],
        });
        return creado;
      }),
    );
    return ok(caso, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
