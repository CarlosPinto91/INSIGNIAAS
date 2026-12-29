import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { conCandado } from "@/lib/iaas/respaldo/candado";
import { bad, serverError } from "@/lib/iaas/api-helpers";
import {
  contextoDePeticion,
  entradaFormulario,
  ErrorMotivoRequerido,
  registrarIntentoFallido,
} from "@/lib/iaas/auditoria";

export {
  cambioFormulario,
  calcularDiff,
  contextoDePeticion,
  entradaFormulario,
  registrarEvento,
  registrarIntentoFallido,
} from "@/lib/iaas/auditoria";

/** Mantiene el bloqueo hasta que se confirma o revierte la transacción y su auditoría. */
export function conTransaccion<T>(accion: (tx: Prisma.TransactionClient) => Promise<T>) {
  return conCandado(() => db.$transaction(accion));
}

type Contexto = ReturnType<typeof contextoDePeticion>;
export type RutaPorId = { params: Promise<{ id: string }> };

export async function actualizarRegistro(
  req: Request,
  id: string,
  entidad: string,
  actualizar: (body: Awaited<ReturnType<Request["json"]>>, ctx: Contexto) => Promise<Response>,
  avisoMotivo?: string,
) {
  const entrada = entradaFormulario(entidad, "ACTUALIZACION", null, id);
  try {
    const body = await req.json();
    const ctx = contextoDePeticion(req, body);
    entrada.responsable = ctx.responsable;
    return await actualizar(body, ctx);
  } catch (e) {
    if (avisoMotivo && e instanceof ErrorMotivoRequerido) return bad(e.message + avisoMotivo);
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

export async function darDeBaja(
  req: Request,
  id: string,
  entidad: string,
  tipo: "ANULACION" | "BAJA_FISICA",
  eliminar: (ctx: Contexto) => Promise<Response>,
) {
  const entrada = entradaFormulario(entidad, tipo, null, id);
  try {
    const ctx = contextoDePeticion(req);
    entrada.responsable = ctx.responsable;
    return await eliminar(ctx);
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

export const avisoCambio = " Registre el motivo del cambio e intente de nuevo.";
