import {
  estadoVital,
  GRUPOS_EDAD,
  grupoEdad,
  sexoRegistrado,
  type DatosDemograficos,
} from "../demografia";

export const CAMPOS_CASO_AGREGADO = {
  broteId: true,
  sexo: true,
  edad: true,
  unidadEdad: true,
  grupoPoblacional: true,
  tipoClasificacion: true,
  diagnosticoIaas: true,
  estadoPaciente: true,
  microorganismo: true,
  tipoMuestra: true,
  perfilResistencia: true,
} as const;

interface CasoAgregado extends DatosDemograficos {
  tipoClasificacion: string;
  grupoPoblacional?: string | null;
  diagnosticoIaas?: string | null;
  microorganismo?: string | null;
  tipoMuestra?: string | null;
  perfilResistencia?: string | null;
}

/** Conteos completos; las categorías largas se acotan e indican cuánto queda fuera. */
export function frecuencias(valores: (string | null | undefined)[]) {
  const conteos = new Map<string, number>();
  for (const valor of valores) {
    const clave = valor?.trim() || "SIN_DATO";
    conteos.set(clave, (conteos.get(clave) ?? 0) + 1);
  }
  const filas = [...conteos].sort((a, b) => b[1] - a[1]);
  return {
    categorias: filas
      .slice(0, 20)
      .map(([valor, cantidad]) => ({ valor: valor.slice(0, 120), cantidad })),
    categoriasOmitidas: Math.max(0, filas.length - 20),
    registrosEnCategoriasOmitidas: filas.slice(20).reduce((n, x) => n + x[1], 0),
  };
}

export function resumirCasos(casos: CasoAgregado[]) {
  const sexo = { M: 0, F: 0, OTRO: 0, SIN_DATO: 0 };
  const vital = { VIVO: 0, FALLECIDO: 0, SIN_DATO: 0 };
  const porSexoYClasificacion = new Map<string, number>();
  for (const c of casos) {
    sexo[sexoRegistrado(c.sexo)]++;
    vital[estadoVital(c.estadoPaciente)]++;
    const clave = `${sexoRegistrado(c.sexo)} / ${["INFECCION", "COLONIZACION"].includes(c.tipoClasificacion) ? c.tipoClasificacion : "PENDIENTE"}`;
    porSexoYClasificacion.set(clave, (porSexoYClasificacion.get(clave) ?? 0) + 1);
  }
  return {
    total: casos.length,
    sexo,
    estadoVital: vital,
    gruposEdad: GRUPOS_EDAD.map((g) => ({
      grupo: g.etiqueta,
      cantidad: casos.filter((c) => grupoEdad(c) === g.valor).length,
    })),
    grupoPoblacional: frecuencias(casos.map((c) => c.grupoPoblacional)),
    clasificacion: frecuencias(casos.map((c) => c.tipoClasificacion)),
    sexoYClasificacion: Object.fromEntries(porSexoYClasificacion),
    diagnosticoIaas: frecuencias(casos.map((c) => c.diagnosticoIaas)),
    estadoPaciente: frecuencias(casos.map((c) => c.estadoPaciente)),
    microorganismoDelCaso: frecuencias(casos.map((c) => c.microorganismo)),
    tipoMuestraDelCaso: frecuencias(casos.map((c) => c.tipoMuestra)),
    perfilResistenciaDelCaso: frecuencias(casos.map((c) => c.perfilResistencia)),
  };
}

/** Solo consultas inequívocas del universo completo; filtros adicionales van al modelo. */
export function responderConteoSexo(
  texto: string,
  perfil: ReturnType<typeof resumirCasos>,
): string | null {
  const s = texto
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[¿?¡!.,]/g, "")
    .trim()
    .replace(/\s+/g, " ");
  const match = s.match(
    /^cuant(?:os (hombres|varones)|as (mujeres)) (?:tengo|hay|tenemos)(?: notificad[oa]s| registrad[oa]s)? en (?:los|todos los) brotes$/,
  );
  if (!match) return null;
  const hombres = !!match[1];
  const cantidad = hombres ? perfil.sexo.M : perfil.sexo.F;
  return `Hay **${cantidad} ${cantidad === 1 ? "caso" : "casos"} con sexo ${hombres ? "masculino" : "femenino"} registrado** en los brotes, de **${perfil.total} casos** vinculados. Incluye todos los años, infecciones, colonizaciones y clasificaciones pendientes; excluye casos y brotes anulados. Se cuentan registros de casos, no personas únicas.${perfil.sexo.SIN_DATO ? ` Hay ${perfil.sexo.SIN_DATO} casos sin sexo válido registrado.` : ""}`;
}
