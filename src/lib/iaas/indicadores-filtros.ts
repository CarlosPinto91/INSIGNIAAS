import {
  edadEnAnios,
  estadoVital,
  GRUPOS_EDAD,
  grupoEdad,
  sexoRegistrado,
  type DatosDemograficos,
} from "./demografia";

export interface FiltrosIndicadores {
  sexo: string;
  edadMin: string;
  edadMax: string;
  grupoEdad: string;
  estadoVital: string;
  departamento: string;
  municipio: string;
  broteId: string;
  ipsId: string;
}
export const FILTROS_VACIOS: FiltrosIndicadores = {
  sexo: "",
  edadMin: "",
  edadMax: "",
  grupoEdad: "",
  estadoVital: "",
  departamento: "",
  municipio: "",
  broteId: "",
  ipsId: "",
};

function validarFiltroEdad(f: FiltrosIndicadores) {
  for (const valor of [f.edadMin, f.edadMax]) {
    if (valor && (!/^\d+$/.test(valor) || Number(valor) > 150))
      throw new Error("Las edades deben estar entre 0 y 150 años cumplidos (números enteros).");
  }
  if (f.edadMin && f.edadMax && Number(f.edadMin) > Number(f.edadMax))
    throw new Error("La edad mínima no puede superar la máxima.");
  if (f.grupoEdad === "SIN_DATO" && (f.edadMin || f.edadMax))
    throw new Error("Para buscar edades desconocidas, retire el rango de edad.");
}

export function leerFiltrosIndicadores(params: URLSearchParams): FiltrosIndicadores {
  const f = { ...FILTROS_VACIOS };
  for (const k of Object.keys(f) as (keyof FiltrosIndicadores)[]) {
    f[k] = params.get(k)?.trim() ?? "";
    if (f[k].length > 160) throw new Error("El valor de un filtro es demasiado largo.");
  }
  for (const [valor, opciones] of [
    [f.sexo, ["M", "F", "OTRO", "SIN_DATO"]],
    [f.estadoVital, ["VIVO", "FALLECIDO", "SIN_DATO"]],
    [f.grupoEdad, GRUPOS_EDAD.map((g) => g.valor)],
  ] as [string, readonly string[]][]) {
    if (valor && !opciones.includes(valor))
      throw new Error("Seleccione una opción válida para el filtro.");
  }
  validarFiltroEdad(f);
  return f;
}

export function tieneFiltroDeCasos(f: FiltrosIndicadores): boolean {
  return Boolean(f.sexo || f.edadMin || f.edadMax || f.grupoEdad || f.estadoVital);
}

export function coincideCaso(c: DatosDemograficos, f: FiltrosIndicadores): boolean {
  if (f.sexo && sexoRegistrado(c.sexo) !== f.sexo) return false;
  if (f.estadoVital && estadoVital(c.estadoPaciente) !== f.estadoVital) return false;
  if (f.grupoEdad && grupoEdad(c) !== f.grupoEdad) return false;
  const edad = edadEnAnios(c);
  // Límites inclusivos en años cumplidos: hasta 4 incluye a quien aún no ha cumplido 5.
  if ((f.edadMin || f.edadMax) && edad === null) return false;
  if (f.edadMin && Math.floor(edad!) < Number(f.edadMin)) return false;
  if (f.edadMax && Math.floor(edad!) > Number(f.edadMax)) return false;
  return true;
}

export interface BroteFiltrable {
  id: string;
  codigo: string;
  ips: { id: string; nombre: string; departamento: string; municipio: string };
  casos: (DatosDemograficos & { id: string })[];
  udas: { casoId: string | null }[];
}

export function filtrarBrotes<T extends BroteFiltrable>(brotes: T[], f: FiltrosIndicadores): T[] {
  const filtrandoCasos = tieneFiltroDeCasos(f);
  return brotes
    .filter(
      (b) =>
        (!f.departamento || b.ips.departamento === f.departamento) &&
        (!f.municipio || b.ips.municipio === f.municipio) &&
        (!f.ipsId || b.ips.id === f.ipsId) &&
        (!f.broteId || b.id === f.broteId),
    )
    .map((b) => {
      const casos = b.casos.filter((c) => coincideCaso(c, f));
      const ids = new Set(casos.map((c) => c.id));
      return { ...b, casos, udas: b.udas.filter((u) => u.casoId && ids.has(u.casoId)) };
    })
    .filter((b) => !filtrandoCasos || b.casos.length > 0) as T[];
}

export function opcionesIndicadores(brotes: BroteFiltrable[], _f: FiltrosIndicadores) {
  return {
    ips: [...new Map(brotes.map((b) => [b.ips.id, b.ips])).values()].sort((a, b) =>
      a.nombre.localeCompare(b.nombre),
    ),
    brotes: brotes
      .map((b) => ({ id: b.id, codigo: b.codigo, ipsId: b.ips.id }))
      .sort((a, b) => a.codigo.localeCompare(b.codigo)),
  };
}
