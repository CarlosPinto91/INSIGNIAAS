"use client";

import { create } from "zustand";

export type Vista =
  | "dashboard"
  | "brotes"
  | "casos"
  | "importar"
  | "alertas"
  | "indicadores"
  | "ips"
  | "historial";

interface UiState {
  vista: Vista;
  broteActivoId: string | null;
  setVista: (v: Vista) => void;
  abrirBrote: (id: string) => void;
  cerrarBroteDetalle: () => void;
}

/** Estado global de navegación (permite enlaces profundos desde dashboard/alertas) */
export const useUiStore = create<UiState>((set) => ({
  vista: "dashboard",
  broteActivoId: null,
  setVista: (vista) => set({ vista }),
  abrirBrote: (id) => set({ vista: "brotes", broteActivoId: id }),
  cerrarBroteDetalle: () => set({ broteActivoId: null }),
}));
