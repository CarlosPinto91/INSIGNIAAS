"use client";

// ============================================================================
// QUINTA REFORMA — Responsable registrado (cliente)
// ============================================================================
// La aplicación local NO tiene autenticación: el "responsable registrado" es
// un nombre declarado por quien usa la aplicación, NO una identidad
// autenticada ni una firma digital. Se envía con cada operación confirmada.

import { create } from "zustand";
import { persist } from "zustand/middleware";

interface ResponsableState {
  responsable: string;
  setResponsable: (v: string) => void;
}

export const useResponsableStore = create<ResponsableState>()(
  persist(
    (set) => ({
      responsable: "",
      setResponsable: (responsable) => set({ responsable }),
    }),
    { name: "vigiaas.responsable" },
  ),
);

/** Cabeceras de trazabilidad para peticiones de modificación */
export function cabecerasAudit(
  responsable: string,
  motivo?: string | null,
): Record<string, string> {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  // Las cabeceras HTTP solo aceptan ISO-8859-1: se codifican para conservar
  // acentos y signos tipográficos (el servidor las decodifica).
  if (responsable.trim() !== "") h["x-responsable"] = encodeURIComponent(responsable.trim());
  if (motivo && motivo.trim() !== "") h["x-motivo"] = encodeURIComponent(motivo.trim());
  return h;
}

/** fetch con responsable/motivo incorporados (cuerpo JSON o FormData) */
export async function fetchAudit(
  url: string,
  method: string,
  opts: { responsable: string; motivo?: string | null; body?: unknown; formData?: FormData },
): Promise<Response> {
  const headers: Record<string, string> = {};
  // Las cabeceras HTTP solo aceptan ISO-8859-1: se codifican (el servidor decodifica)
  if (opts.responsable.trim() !== "")
    headers["x-responsable"] = encodeURIComponent(opts.responsable.trim());
  if (opts.motivo && opts.motivo.trim() !== "")
    headers["x-motivo"] = encodeURIComponent(opts.motivo.trim());

  if (opts.formData) {
    // FormData: responsable y motivo viajan como campos del formulario
    if (opts.responsable.trim() !== "")
      opts.formData.append("responsable", opts.responsable.trim());
    if (opts.motivo && opts.motivo.trim() !== "")
      opts.formData.append("motivo", opts.motivo.trim());
    return fetch(url, { method, headers, body: opts.formData });
  }

  const body = { ...(opts.body as Record<string, unknown> | undefined) };
  if (opts.responsable.trim() !== "") body.responsable = opts.responsable.trim();
  if (opts.motivo && opts.motivo.trim() !== "") body.motivo = opts.motivo.trim();
  return fetch(url, {
    method,
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

/** Lee el error de una respuesta JSON de la API */
export async function leerError(r: Response): Promise<string> {
  try {
    const j = await r.json();
    return j.error ?? `Error ${r.status}`;
  } catch {
    return `Error ${r.status}`;
  }
}

/** Una operación confirmada puede terminar sin cuerpo JSON. */
export async function leerConfirmacion(r: Response) {
  if (!r.ok) throw new Error(await leerError(r));
  return r.json().catch(() => null);
}

export async function cambiarBroteCaso<T extends { id: string }>(
  caso: T,
  broteId: string | null,
  responsable: string,
  motivo: string,
) {
  // El PUT sustituye también los campos omitidos. Siempre se conserva el caso completo.
  const r = await fetchAudit(`/api/casos/${caso.id}`, "PUT", {
    responsable,
    motivo,
    body: { ...caso, broteId },
  });
  return leerConfirmacion(r);
}

export async function bajaConAviso(url: string, responsable: string, motivo: string) {
  const r = await fetchAudit(url, "DELETE", { responsable, motivo });
  if (!r.ok) throw new Error(await leerError(r));
  return (await r.json()) as { anulado?: boolean; eliminado?: boolean; aviso?: string };
}
