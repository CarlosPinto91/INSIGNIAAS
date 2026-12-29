import { camposCaso, validarFechasCaso, relacionesCaso } from "./campos";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toInt, toStringOrNull } from "@/lib/iaas/api-helpers";
import {
  entradaFormulario,
  registrarEvento,
  registrarIntentoFallido,
  contextoDePeticion,
} from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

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
  const entrada = entradaFormulario("Caso", "CREACION", ctx.responsable);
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
            ...camposCaso(body),
          },
          include: relacionesCaso,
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
            {
              campo: "tipoClasificacion",
              anterior: null,
              posterior: creado.tipoClasificacion,
              sensible: true,
            },
            {
              campo: "estadoPaciente",
              anterior: null,
              posterior: creado.estadoPaciente,
              sensible: true,
            },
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
