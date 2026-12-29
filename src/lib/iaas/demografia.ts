/** Convenciones compartidas por Indicadores y el asistente: nunca inferir datos ausentes. */
export interface DatosDemograficos {
  sexo?: string | null;
  edad?: number | null;
  unidadEdad?: string | null;
  estadoPaciente?: string | null;
}

export const GRUPOS_EDAD = [
  { valor: "MENOR_1", etiqueta: "Menores de 1 año" },
  { valor: "1_4", etiqueta: "1 a 4 años" },
  { valor: "5_14", etiqueta: "5 a 14 años" },
  { valor: "15_29", etiqueta: "15 a 29 años" },
  { valor: "30_44", etiqueta: "30 a 44 años" },
  { valor: "45_59", etiqueta: "45 a 59 años" },
  { valor: "60_MAS", etiqueta: "60 años o más" },
  { valor: "SIN_DATO", etiqueta: "Sin edad o unidad válida" },
] as const;

export function sexoRegistrado(sexo?: string | null): "M" | "F" | "OTRO" | "SIN_DATO" {
  const valor = sexo?.trim().toUpperCase();
  if (["M", "MASCULINO", "HOMBRE"].includes(valor ?? "")) return "M";
  if (["F", "FEMENINO", "MUJER"].includes(valor ?? "")) return "F";
  if (["OTRO", "INTERSEXUAL", "I"].includes(valor ?? "")) return "OTRO";
  return "SIN_DATO";
}

export function edadEnAnios(c: DatosDemograficos): number | null {
  if (c.edad == null || !Number.isFinite(c.edad) || c.edad < 0) return null;
  switch (c.unidadEdad?.toUpperCase()) {
    case "ANIOS":
      return c.edad;
    case "MESES":
      return c.edad / 12;
    case "DIAS":
      return c.edad / 365.25;
    default:
      return null;
  }
}

export function grupoEdad(c: DatosDemograficos): string {
  const edad = edadEnAnios(c);
  if (edad === null) return "SIN_DATO";
  if (edad < 1) return "MENOR_1";
  if (edad < 5) return "1_4";
  if (edad < 15) return "5_14";
  if (edad < 30) return "15_29";
  if (edad < 45) return "30_44";
  if (edad < 60) return "45_59";
  return "60_MAS";
}

export function estadoVital(estado?: string | null): "VIVO" | "FALLECIDO" | "SIN_DATO" {
  if (estado === "FALLECIDO") return "FALLECIDO";
  if (estado === "HOSPITALIZADO" || estado === "EGRESADO") return "VIVO";
  return "SIN_DATO";
}
