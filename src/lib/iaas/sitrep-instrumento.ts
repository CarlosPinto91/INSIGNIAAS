// Instrumento SITREP — Anexo 2 del Protocolo de Vigilancia en Salud Pública
// "Brotes de infecciones asociadas a la atención en salud" (INS, versión 02,
// julio 2024): "Estructura Formatos de Reporte de Situación (SITREP)".
//
// Definición ÚNICA y compartida de apartados, términos y orden del formato,
// utilizada por:
//   - el formulario de generación/edición (sitreps-panel.tsx),
//   - el exportador Word oficial (api/export/sitrep/[sitrepId]),
//   - la versión de trabajo en PDF (lib/iaas/pdf-sitrep.ts),
//   - la validación de la API (/api/sitreps).
//
// NOTA SOBRE LA NUMERACIÓN: el Anexo 2 original numera sus apartados
// 1, 2 (A–E), 4, 5 y 6 (el número 3 no existe en el documento fuente).
// Se reproduce fielmente ese orden y esa numeración.
//
// Los apartados automáticos se construyen con los datos del expediente
// (casos, indicadores, medidas, UDA, trazabilidades): este instrumento NO
// sustituye el contenido epidemiológico del brote, solo lo organiza con los
// términos del Anexo 2 y añade los campos manuales que el formato exige.

// ---------------------------------------------------------------------------
// Tipos de reporte del instrumento (encabezado del Anexo 2: "Reporte de
// situación de 24 horas, 72 horas, avance o cierre (elegir una de las 3
// opciones)"). La cápsula de información no hace parte de este select: se
// emite con su propio documento desde el panel.
// ---------------------------------------------------------------------------
export const TIPOS_REPORTE_SITREP = [
  {
    value: "SITREP_24H",
    encabezado: "Reporte de situación de 24 horas",
    plazo: "24 h después de identificada la sospecha",
    desc: "Notificación inmediata de la sospecha de brote al INS.",
  },
  {
    value: "SITREP_72H",
    encabezado: "Reporte de situación de 72 horas",
    plazo: "72 h después de identificada la sospecha",
    desc: "Informe preliminar con situación detectada y medidas implementadas.",
  },
  {
    value: "AVANCE",
    encabezado: "Reporte de situación de avance",
    plazo: "Con cada novedad del brote",
    desc: "Nuevos casos, fallecidos o nueva hipótesis. Actualiza el SITREP de 72 horas.",
  },
  {
    value: "CIERRE",
    encabezado: "Reporte de situación de cierre",
    plazo: "Máx. 4 semanas tras el cierre del brote",
    desc: "Cierre: 4 semanas sin nuevos casos relacionados. Incluye anexos de laboratorio.",
  },
] as const;

export function encabezadoTipoSitrep(tipo: string): string {
  return TIPOS_REPORTE_SITREP.find((t) => t.value === tipo)?.encabezado ?? tipo;
}

/** ¿Es un reporte preliminar? (en ellos los apartados pendientes se dejan explícitos) */
export function esReportePreliminar(tipo: string): boolean {
  return tipo === "SITREP_24H" || tipo === "SITREP_72H";
}

// ---------------------------------------------------------------------------
// Campos manuales del instrumento (Sitrep.contenido, columna JSON existente)
// ---------------------------------------------------------------------------
export interface SitrepContenido {
  // Encabezado
  equipoIps: string; // Equipo que realiza el informe en la IPS
  horaInforme: string; // Hora de informe (hora militar, HHMM)
  // 1. Detalles de la situación
  elaboradoPor: string;
  telefonoContacto: string;
  correoContacto: string;
  // 2.A Antecedentes
  identificacionBrote: string; // cómo y fechas en las que se identificó y reportó
  caracteristicasMicroorganismo: string; // fuente, reservorio, vías, incubación, mortalidad, bibliografía (≤10 líneas)
  // 2.B Situación/información actual
  georreferenciacion: string;
  complementoSociodemografico: string;
  refinamientoHipotesis: string;
  resultadosLaboratorio: string;
  mantenimientoVigilancia: string;
  socializacion: string;
  // 2.D Pendientes / 2.E Necesidades
  pendientes: string;
  necesidades: string;
  // 4. Otras actividades
  otrasActividades: string;
  // 6. Revisión y aprobación
  revisadoPor: string;
  revisadoFechaHora: string;
  revisadoCargo: string;
  aprobadoPor: string;
  aprobadoFechaHora: string;
  aprobadoCargo: string;
}

export const CLAVES_CONTENIDO = [
  "equipoIps",
  "horaInforme",
  "elaboradoPor",
  "telefonoContacto",
  "correoContacto",
  "identificacionBrote",
  "caracteristicasMicroorganismo",
  "georreferenciacion",
  "complementoSociodemografico",
  "refinamientoHipotesis",
  "resultadosLaboratorio",
  "mantenimientoVigilancia",
  "socializacion",
  "pendientes",
  "necesidades",
  "otrasActividades",
  "revisadoPor",
  "revisadoFechaHora",
  "revisadoCargo",
  "aprobadoPor",
  "aprobadoFechaHora",
  "aprobadoCargo",
] as const satisfies readonly (keyof SitrepContenido)[];

const LIMITE_CAMPO = 4000;

export function contenidoVacio(): SitrepContenido {
  return {
    equipoIps: "",
    horaInforme: "",
    elaboradoPor: "",
    telefonoContacto: "",
    correoContacto: "",
    identificacionBrote: "",
    caracteristicasMicroorganismo: "",
    georreferenciacion: "",
    complementoSociodemografico: "",
    refinamientoHipotesis: "",
    resultadosLaboratorio: "",
    mantenimientoVigilancia: "",
    socializacion: "",
    pendientes: "",
    necesidades: "",
    otrasActividades: "",
    revisadoPor: "",
    revisadoFechaHora: "",
    revisadoCargo: "",
    aprobadoPor: "",
    aprobadoFechaHora: "",
    aprobadoCargo: "",
  };
}

/** Parseo seguro del JSON de Sitrep.contenido (blanquealista de claves). */
export function parseContenidoSitrep(json: string | null | undefined): SitrepContenido {
  const base = contenidoVacio();
  if (!json) return base;
  let crudo: unknown;
  try {
    crudo = JSON.parse(json);
  } catch {
    return base;
  }
  if (!crudo || typeof crudo !== "object") return base;
  const origen = crudo as Record<string, unknown>;
  for (const clave of CLAVES_CONTENIDO) {
    const v = origen[clave];
    if (typeof v === "string") {
      const limpio = v.trim().slice(0, LIMITE_CAMPO);
      (base as unknown as Record<string, string>)[clave] = limpio;
    }
  }
  return base;
}

/** Hora militar HHMM a partir de una fecha (para "Hora de informe"). */
export function horaMilitar(d: Date = new Date()): string {
  return `${String(d.getHours()).padStart(2, "0")}${String(d.getMinutes()).padStart(2, "0")}`;
}

/** Fecha en formato DD-MM-AAAA como lo pide el encabezado del Anexo 2. */
export function fechaDdMmAaaa(d: Date | string | null | undefined): string {
  if (!d) return "";
  const f = new Date(d);
  if (isNaN(f.getTime())) return "";
  return `${String(f.getDate()).padStart(2, "0")}-${String(f.getMonth() + 1).padStart(2, "0")}-${f.getFullYear()}`;
}

// ---------------------------------------------------------------------------
// Metadatos de los campos para el formulario (etiquetas = términos del Anexo 2)
// ---------------------------------------------------------------------------
export interface CampoInstrumento {
  clave: keyof SitrepContenido;
  etiqueta: string;
  ayuda: string;
  filas: number; // 1 => Input, >1 => Textarea
}

export interface ApartadoInstrumento {
  id: string;
  titulo: string;
  descripcion: string;
  automatico?: string; // qué se incluye automáticamente desde el expediente
  campos: CampoInstrumento[];
}

export const APARTADOS_INSTRUMENTO: ApartadoInstrumento[] = [
  {
    id: "encabezado",
    titulo: "Encabezado del informe",
    descripcion: "Identificación de la IPS y del reporte (Anexo 2, tabla de encabezado).",
    automatico:
      "Logo (referencia), nombre de la IPS, municipio y nivel de complejidad; tipo de reporte; situación en seguimiento con el microorganismo; fecha de generación.",
    campos: [
      {
        clave: "equipoIps",
        etiqueta: "Equipo que realiza el informe en la IPS",
        ayuda: "Equipo que diligencia el reporte en la institución.",
        filas: 1,
      },
      {
        clave: "horaInforme",
        etiqueta: "Hora de informe (hora militar)",
        ayuda: "HHMM, p. ej. 1430. Se sugiere la hora actual de generación.",
        filas: 1,
      },
    ],
  },
  {
    id: "1",
    titulo: "1. Detalles de la situación",
    descripcion: "Responsable que elabora el informe.",
    campos: [
      {
        clave: "elaboradoPor",
        etiqueta: "Elaborado por",
        ayuda: "Nombre de quien elabora el informe.",
        filas: 1,
      },
      {
        clave: "telefonoContacto",
        etiqueta: "Teléfono de contacto",
        ayuda: "Teléfono de contacto del elaborador.",
        filas: 1,
      },
      {
        clave: "correoContacto",
        etiqueta: "Correo electrónico",
        ayuda: "Correo electrónico de contacto.",
        filas: 1,
      },
    ],
  },
  {
    id: "2A",
    titulo: "2. Situación — A. Antecedentes",
    descripcion:
      "Identificación del brote, características del microorganismo, criterio de configuración y endemia.",
    automatico:
      "Fechas de identificación y reporte del brote; microorganismo, tipo y perfil de resistencia registrados; criterio de configuración (aumento inusitado / microorganismo nuevo / perfil de resistencia nuevo); gráfica de endemia según los casos del expediente.",
    campos: [
      {
        clave: "identificacionBrote",
        etiqueta: "Identificación del brote",
        ayuda:
          "Describa cómo y las fechas en las que se identificó y reportó el brote (las fechas registradas se incluyen solas).",
        filas: 4,
      },
      {
        clave: "caracteristicasMicroorganismo",
        etiqueta: "Características del microorganismo",
        ayuda:
          "Fuente, reservorio, vías de transmisión, período de incubación, tasa de mortalidad y revisión de bibliografía de brotes previos (outbreak-database.com). No debe pasar de 10 líneas.",
        filas: 6,
      },
    ],
  },
  {
    id: "2B",
    titulo: "2. Situación — B. Situación/información actual",
    descripcion:
      "Situación actual: curva, georreferenciación, descripción de casos, definición, hipótesis, conteos, tasas, evaluación, laboratorio, vigilancia y socialización.",
    automatico:
      "Curva epidémica (infectados en rojo y colonizados en azul); descripción sociodemográfica (sexo, edad, clínica y factores de riesgo en común); definición de caso e hipótesis del expediente; expuestos, infectados, colonizados y muertes; tasas de ataque, mortalidad y letalidad; conteo de aislamientos remitidos al laboratorio de referencia.",
    campos: [
      {
        clave: "georreferenciacion",
        etiqueta: "Georreferenciación",
        ayuda:
          "Mapa o descripción de la ubicación de los casos en el servicio (la distribución de casos por servicio se incluye sola).",
        filas: 4,
      },
      {
        clave: "complementoSociodemografico",
        etiqueta: "Descripción sociodemográfica (complemento)",
        ayuda:
          "Complemento narrativo de la descripción automática: clínica, diagnóstico de ingreso al servicio y variables que considere pertinentes.",
        filas: 5,
      },
      {
        clave: "refinamientoHipotesis",
        etiqueta: "Refinamiento y evaluación de la hipótesis",
        ayuda:
          "¿La hipótesis planteada inicialmente corresponde con la que se cierra el brote, se debe replantear? ¿Existe una nueva posible fuente asociada? ¿Se procesan muestras ambientales o de medicamentos o insumos?",
        filas: 5,
      },
      {
        clave: "resultadosLaboratorio",
        etiqueta: "Comparar con resultados de laboratorio. Análisis de clonalidad",
        ayuda:
          "¿Los aislamientos remitidos al laboratorio departamental/distrital fueron clonales? ¿Se trata del mismo microorganismo confirmado en género y especie? Si es una especie diferente, reportar el ajuste.",
        filas: 5,
      },
      {
        clave: "mantenimientoVigilancia",
        etiqueta: "Mantenimiento de la vigilancia y comunicación de los hallazgos",
        ayuda:
          "Vigilancia activa posterior a las medidas: ¿las medidas de control detuvieron el brote? ¿Fueron suficientes, se implementaron adecuadamente, hay más de una fuente de contagio?",
        filas: 4,
      },
      {
        clave: "socializacion",
        etiqueta: "Socializar a las partes involucradas",
        ayuda:
          "Socialización al personal de la situación que se presenta y qué se está haciendo para controlarla.",
        filas: 3,
      },
    ],
  },
  {
    id: "2C",
    titulo:
      "2. Situación — C. Actividades realizadas en control de situación y recomendaciones generadas",
    descripcion:
      "Tabla de medidas de prevención y control con responsable, fecha de ejecución, método de verificación y cumplido SÍ/NO.",
    automatico:
      "Tabla construida con las medidas registradas en el expediente (pestaña Medidas) y la fecha y hora de corte de este reporte. Complete en cada medida el método de verificación y el cumplimiento.",
    campos: [],
  },
  {
    id: "2D",
    titulo: "2. Situación — D. Pendientes",
    descripcion:
      "Gestión pendiente de investigación de campo, laboratorio y muestras, entre otras.",
    automatico:
      "El reporte añade de forma explícita los pendientes detectados en los datos del expediente.",
    campos: [
      {
        clave: "pendientes",
        etiqueta: "Pendientes",
        ayuda:
          "Describa la gestión pendiente de investigación de campo, laboratorio y muestras, entre otras, que se encuentre realizando el equipo en terreno.",
        filas: 5,
      },
    ],
  },
  {
    id: "2E",
    titulo: "2. Situación — E. Necesidades (recursos humanos y físicos)",
    descripcion: "Necesidades de recursos humanos y físicos.",
    campos: [
      {
        clave: "necesidades",
        etiqueta: "Necesidades",
        ayuda: "Recursos humanos y físicos requeridos.",
        filas: 3,
      },
    ],
  },
  {
    id: "4",
    titulo: "4. Otras actividades",
    descripcion:
      "Reuniones, mesas de trabajo, unidades de análisis y actividades de gestión puntuales.",
    automatico:
      "Se incluye el conteo de unidades de análisis de muertes (UDA) diligenciadas en el expediente.",
    campos: [
      {
        clave: "otrasActividades",
        etiqueta: "Otras actividades",
        ayuda:
          "Incluya actividades como reuniones, mesas de trabajo, unidades de análisis, etc. En la IPS, por ejemplo, reuniones con equipos de trabajo interdisciplinar y tomadores de decisión.",
        filas: 4,
      },
    ],
  },
  {
    id: "5",
    titulo: "5. Conclusiones — Cápsula de brote",
    descripcion:
      "Las conclusiones se establecen en la cápsula de brote, que resume las variables de importancia de la situación.",
    automatico:
      "Cápsula completa construida con los datos del expediente: microorganismo, perfil de resistencia, muestra, servicio(s), fechas, infectados por tipo de infección, colonizados, expuestos, tasas, muertes, hipótesis y medidas de control. No requiere campos manuales.",
    campos: [],
  },
  {
    id: "6",
    titulo: "6. Revisión y aprobación",
    descripcion: "Firmas de revisión y aprobación del informe.",
    campos: [
      {
        clave: "revisadoPor",
        etiqueta: "Revisado por",
        ayuda: "Nombre de quien revisa.",
        filas: 1,
      },
      {
        clave: "revisadoFechaHora",
        etiqueta: "Fecha y hora (revisión)",
        ayuda: "Fecha y hora de la revisión.",
        filas: 1,
      },
      {
        clave: "revisadoCargo",
        etiqueta: "Cargo (revisión)",
        ayuda: "Cargo de quien revisa.",
        filas: 1,
      },
      {
        clave: "aprobadoPor",
        etiqueta: "Aprobado por",
        ayuda: "Nombre de quien aprueba.",
        filas: 1,
      },
      {
        clave: "aprobadoFechaHora",
        etiqueta: "Fecha y hora (aprobación)",
        ayuda: "Fecha y hora de la aprobación.",
        filas: 1,
      },
      {
        clave: "aprobadoCargo",
        etiqueta: "Cargo (aprobación)",
        ayuda: "Cargo de quien aprueba.",
        filas: 1,
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Datos del expediente que alimentan los apartados automáticos
// (compatibles con Caso de Prisma en servidor y CasoBrote ISO en cliente)
// ---------------------------------------------------------------------------
export interface CasoInstrumento {
  sexo?: string | null;
  edad?: number | null;
  unidadEdad?: string | null;
  grupoPoblacional?: string | null;
  diagnosticoBase?: string | null;
  diagnosticoIaas?: string | null;
  tipoClasificacion: string;
  estadoPaciente: string;
  servicioDiagnostico?: string | null;
  servicio48h?: string | null;
  fechaInicioSintomas?: Date | string | null;
  dispositivos?: string | null;
  procedimientosInvasivos?: string | null;
}

export interface MedidaInstrumento {
  descripcion: string;
  responsable?: string | null;
  fechaInicio?: Date | string | null;
  metodoVerificacion?: string | null;
  cumplido?: boolean | null;
}

export interface UdaInstrumento {
  clasificacion: string;
  envioAislamientoIns?: boolean;
}

export interface BroteInstrumento {
  codigo: string;
  microorganismo?: string | null;
  tipoMicroorganismo?: string | null;
  perfilResistencia?: string | null;
  tipoMuestra?: string | null;
  servicioPrincipal?: string | null;
  serviciosAfectadosArr?: string[];
  criterioConfirmacion?: string | null;
  fechaInicio?: Date | string | null;
  fechaIdentificacion?: Date | string | null;
  fechaNotificacion?: Date | string | null;
  fechaUltimoCaso?: Date | string | null;
  numeroExpuestos?: number | null;
  definicionCaso?: string | null;
  hipotesis?: string | null;
  casos: CasoInstrumento[];
  medidas: MedidaInstrumento[];
  udas: UdaInstrumento[];
}

function plural(n: number, singular: string, pluralTxt?: string): string {
  return `${n} ${n === 1 ? singular : (pluralTxt ?? `${singular}s`)}`;
}

function parsearListaJson(s?: string | null): string[] {
  if (!s) return [];
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [];
  } catch {
    return [];
  }
}

/** Etiqueta legible del tipo de IAAS (mismo vocabulario del sistema). */
function etiquetaTipoIaas(v?: string | null): string {
  const mapa: Record<string, string> = {
    ITS: "infección de torrente sanguíneo",
    NEUMONIA_VM: "neumonía asociada a ventilación mecánica",
    IU_SV: "infección urinaria asociada a sonda vesical",
    IQ_HERIDA: "infección de herida quirúrgica",
    GI: "enfermedad gastrointestinal",
    NEUMONIA: "neumonía no asociada a VM",
    OTRA: "otra IAAS",
  };
  return (v && mapa[v]) || v || "tipo de IAAS sin especificar";
}

/** Distribución de casos por servicio (o "Sin servicio" si falta el dato). */
export function resumenServicios(
  casos: CasoInstrumento[],
): { servicio: string; infectados: number; colonizados: number; total: number }[] {
  const mapa = new Map<string, { infectados: number; colonizados: number }>();
  for (const c of casos) {
    const servicio =
      (c.servicioDiagnostico ?? c.servicio48h ?? "").trim() || "Servicio sin especificar";
    const actual = mapa.get(servicio) ?? { infectados: 0, colonizados: 0 };
    if (c.tipoClasificacion === "INFECCION") actual.infectados++;
    else actual.colonizados++;
    mapa.set(servicio, actual);
  }
  return [...mapa.entries()]
    .map(([servicio, v]) => ({ servicio, ...v, total: v.infectados + v.colonizados }))
    .sort((a, b) => b.total - a.total || a.servicio.localeCompare(b.servicio));
}

/** Distribución de infectados por tipo de IAAS (cápsula: "Infectados y tipo de infección"). */
export function resumenTiposInfeccion(casos: CasoInstrumento[]): { tipo: string; casos: number }[] {
  const mapa = new Map<string, number>();
  for (const c of casos) {
    if (c.tipoClasificacion !== "INFECCION") continue;
    const tipo = etiquetaTipoIaas(c.diagnosticoIaas);
    mapa.set(tipo, (mapa.get(tipo) ?? 0) + 1);
  }
  return [...mapa.entries()]
    .map(([tipo, n]) => ({ tipo, casos: n }))
    .sort((a, b) => b.casos - a.casos);
}

/** Mediana de un arreglo de números. */
function mediana(vals: number[]): number | null {
  if (vals.length === 0) return null;
  const o = [...vals].sort((a, b) => a - b);
  const m = Math.floor(o.length / 2);
  return o.length % 2 === 1 ? o[m] : Math.round((o[m - 1] + o[m]) / 2);
}

/**
 * Descripción sociodemográfica automática (sexo y edad, clínica y factores de
 * riesgo en común) construida con los casos del expediente.
 */
export function descripcionSociodemograficaAuto(casos: CasoInstrumento[]): string {
  if (casos.length === 0) return "Sin casos vinculados al brote en el corte del reporte.";
  const partes: string[] = [];

  const describirIngresos = () => {
    const ingresos = new Map<string, number>();
    for (const c of casos) {
      const dx = (c.diagnosticoBase ?? "").trim();
      if (dx) ingresos.set(dx, (ingresos.get(dx) ?? 0) + 1);
    }
    const dxTop = [...ingresos.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    if (dxTop.length > 0) {
      partes.push(
        `Diagnóstico de ingreso al servicio más frecuente: ${dxTop.map(([dx, n]) => `${dx} (${n})`).join(", ")}.`,
      );
    }
  };

  const describirEdades = () => {
    const anos = casos
      .filter(
        (c) => c.edad !== null && c.edad !== undefined && (c.unidadEdad ?? "ANIOS") === "ANIOS",
      )
      .map((c) => c.edad as number);
    const otrasUnidades = casos.filter(
      (c) => c.edad !== null && c.edad !== undefined && c.unidadEdad && c.unidadEdad !== "ANIOS",
    );
    if (anos.length > 0) {
      const med = mediana(anos);
      partes.push(
        `Edad (años cumplidos en ${plural(anos.length, "caso")}): mediana ${med}, rango ${Math.min(...anos)}–${Math.max(...anos)}.`,
      );
    }
    if (otrasUnidades.length > 0) {
      const unidad = otrasUnidades[0].unidadEdad === "MESES" ? "meses" : "días";
      const valores = otrasUnidades.map((c) => c.edad as number);
      partes.push(
        `${plural(otrasUnidades.length, "caso")} con edad en ${unidad} (rango ${Math.min(...valores)}–${Math.max(...valores)}).`,
      );
    }
  };

  const conSexo = casos.filter((c) => c.sexo === "M" || c.sexo === "F");
  if (conSexo.length > 0) {
    const m = conSexo.filter((c) => c.sexo === "M").length;
    const f = conSexo.length - m;
    partes.push(
      `Sexo y edad de los casos: ${plural(casos.length, "caso")} (${plural(m, "hombre")} / ${plural(f, "mujer")}${conSexo.length < casos.length ? "; " + plural(casos.length - conSexo.length, "caso") + " sin sexo registrado" : ""}).`,
    );
    describirEdades();
  }

  const infectados = casos.filter((c) => c.tipoClasificacion === "INFECCION");
  const tipos = resumenTiposInfeccion(casos);
  if (tipos.length > 0) {
    partes.push(
      `Clínica: ${plural(infectados.length, "caso")} con infección (${tipos.map((t) => `${t.casos} ${t.tipo}`).join(", ")}) y ${plural(casos.length - infectados.length, "colonizado")} sin evidencia de enfermedad.`,
    );
  }

  describirIngresos();

  const conteoDispositivos = new Map<string, number>();
  for (const c of casos) {
    const lista = [
      ...parsearListaJson(c.dispositivos),
      ...parsearListaJson(c.procedimientosInvasivos),
    ];
    for (const d of lista) conteoDispositivos.set(d, (conteoDispositivos.get(d) ?? 0) + 1);
  }
  const dispositivosTop = [...conteoDispositivos.entries()]
    .sort((a, b) => b[1] - a[1])
    .filter(([, n]) => n > 1)
    .slice(0, 5);
  if (dispositivosTop.length > 0) {
    partes.push(
      `Factores de riesgo en común (dispositivos y procedimientos invasivos): ${dispositivosTop.map(([d, n]) => `${d.replace(/_/g, " ").toLowerCase()} (${n})`).join(", ")}.`,
    );
  }

  return partes.join(" ");
}

/**
 * Pendientes detectados en los datos del expediente (apartado 2.D y marcado
 * explícito de apartados pendientes en reportes preliminares).
 *
 * El objeto `ind` acepta (opcionalmente) los conteos del cierre MVP:
 * fallecidos pendientes de clasificación en unidad de análisis y casos sin
 * clasificar — cuando están presentes y son > 0 se informan como pendientes.
 */
export function pendientesDetectados(
  brote: BroteInstrumento,
  ind: {
    expuestos: number | null;
    fallecidosPendientesClasificacion?: number;
    sinClasificar?: number;
  },
): string[] {
  const pend: string[] = [];
  const sinFecha = brote.casos.filter((c) => !c.fechaInicioSintomas).length;
  if (sinFecha > 0)
    pend.push(
      `${plural(sinFecha, "caso")} sin fecha de inicio de síntomas: curva epidémica y endemia incompletas.`,
    );
  const fallecidosPend = ind.fallecidosPendientesClasificacion ?? 0;
  if (fallecidosPend > 0) {
    pend.push(
      `${fallecidosPend} fallecido(s) pendiente(s) de clasificación en unidad de análisis (mortalidad y letalidad provisionales).`,
    );
  }
  const sinClasificar = ind.sinClasificar ?? 0;
  if (sinClasificar > 0) pend.push(`${sinClasificar} caso(s) con clasificación pendiente.`);
  const revisarDatosBrote = () => {
    if (ind.expuestos === null || ind.expuestos === 0)
      pend.push("Número de expuestos sin dato: tasas de ataque y mortalidad sin denominador.");
    if (!brote.definicionCaso?.trim()) pend.push("Definición de caso del brote sin documentar.");
    if (!brote.hipotesis?.trim()) pend.push("Hipótesis de brote sin formular.");
    if (!brote.fechaIdentificacion) pend.push("Fecha de identificación del brote sin registrar.");
    if (!brote.fechaNotificacion)
      pend.push("Fecha de notificación a la Entidad Territorial sin registrar.");
  };

  revisarDatosBrote();
  if (brote.medidas.length === 0)
    pend.push("Sin medidas de prevención y control registradas en el expediente.");
  else {
    const sinVerificar = brote.medidas.filter((m) => !m.metodoVerificacion?.trim()).length;
    const sinCumplido = brote.medidas.filter(
      (m) => m.cumplido === null || m.cumplido === undefined,
    ).length;
    if (sinVerificar > 0)
      pend.push(`${plural(sinVerificar, "medida")} sin método de verificación de cumplimiento.`);
    if (sinCumplido > 0)
      pend.push(
        `${plural(sinCumplido, "medida")} sin verificación de cumplimiento (Cumplido SÍ/NO).`,
      );
  }
  const servicios = resumenServicios(brote.casos);
  if (servicios.length > 1 && ind.expuestos !== null && ind.expuestos > 0) {
    pend.push(
      "Brote con más de un servicio involucrado: completar la tasa de ataque por servicio cuando se disponga del número de expuestos por servicio.",
    );
  }
  return pend;
}

/** Campos del instrumento sin diligenciar (para marcarlos PENDIENTE en el reporte). */
export function camposPendientes(
  c: SitrepContenido,
): { clave: keyof SitrepContenido; etiqueta: string }[] {
  const pend: { clave: keyof SitrepContenido; etiqueta: string }[] = [];
  for (const apartado of APARTADOS_INSTRUMENTO) {
    for (const campo of apartado.campos) {
      if (!(c[campo.clave] ?? "").trim())
        pend.push({ clave: campo.clave, etiqueta: campo.etiqueta });
    }
  }
  return pend;
}

/** Texto estándar de apartado pendiente en el documento exportado. */
export function textoPendiente(queFalta: string): string {
  return `PENDIENTE — ${queFalta}`;
}

/** Las tres situaciones de configuración de la sospecha de brote (Anexo 2, apartado 2.A). */
export const OPCIONES_CONFIGURACION_BROTE = [
  { value: "1", texto: "1. Aumento inusitado de pacientes infectados por el microorganismo." },
  { value: "2", texto: "2. Aparición de un microorganismo nuevo en la IPS." },
  { value: "3", texto: "3. Aparición de un perfil de resistencia bacteriana nuevo en la IPS." },
] as const;

export function textoCriterioConfiguracion(criterio?: string | null): {
  seleccionado: string | null;
  todas: string[];
} {
  return {
    seleccionado: OPCIONES_CONFIGURACION_BROTE.find((o) => o.value === criterio)?.texto ?? null,
    todas: OPCIONES_CONFIGURACION_BROTE.map((o) => o.texto),
  };
}

/** Filas de la cápsula de brote (apartado 5. Conclusiones del Anexo 2). */
export function filasCapsula(
  brote: BroteInstrumento,
  ind: {
    infectados: number;
    colonizados: number;
    fallecidos: number;
    muertesAsociadas: number;
    muertesAtribuibles: number;
    tasaAtaque: number | null;
    mortalidad: number | null;
    letalidadAtribuible: number | null;
  },
  fmtFecha: (d: Date | string | null | undefined) => string,
): [string, string][] {
  const servicios = resumenServicios(brote.casos);
  const tiposInfeccion = resumenTiposInfeccion(brote.casos);
  const expuestos = brote.numeroExpuestos;

  const describirServicios = () => {
    const servicioTexto =
      servicios.length <= 1
        ? (brote.servicioPrincipal ?? servicios[0]?.servicio ?? "Sin dato")
        : `${brote.servicioPrincipal ?? "Varios servicios"} — casos por servicio: ${servicios.map((s) => `${s.servicio}: ${s.total} (${s.infectados} infectados, ${s.colonizados} colonizados)`).join("; ")}`;
    return servicioTexto;
  };

  const servicioTexto = describirServicios();

  const infectadosTexto =
    tiposInfeccion.length <= 1
      ? String(ind.infectados)
      : `${ind.infectados} — por tipo de IAAS: ${tiposInfeccion.map((t) => `${t.casos} ${t.tipo}`).join(", ")}`;

  const tasaAtaqueTexto =
    ind.tasaAtaque !== null
      ? `(infectados/expuestos) × 100 = (${ind.infectados}/${expuestos}) × 100 = ${ind.tasaAtaque.toFixed(1)} % (tasa global)` +
        (servicios.length > 1
          ? ". Brote con más de un servicio: calcular la tasa de ataque por servicio cuando se disponga de los expuestos por servicio."
          : "")
      : "Sin dato (número de expuestos sin registrar)";

  return [
    ["Microorganismo", brote.microorganismo ?? "En estudio"],
    ["Perfil de resistencia", brote.perfilResistencia ?? "Sin dato"],
    ["Muestra", brote.tipoMuestra ?? "Sin dato"],
    ["Servicio involucrado", servicioTexto],
    [
      "Fecha inicio",
      `${fmtFecha(brote.fechaInicio)} (fecha de inicio de síntomas del caso índice)`,
    ],
    ["Fecha de identificación", fmtFecha(brote.fechaIdentificacion)],
    ["Fecha notificación", fmtFecha(brote.fechaNotificacion)],
    [
      "Fecha de último caso",
      `${fmtFecha(brote.fechaUltimoCaso)} (presentado hasta el corte de generación de este SITREP)`,
    ],
    ["Infectados y tipo de infección", infectadosTexto],
    [
      "Colonizados",
      `${ind.colonizados} (casos relacionados al contagio del microorganismo sin evidencia de enfermedad)`,
    ],
    [
      "Número de expuestos",
      expuestos !== null && expuestos !== undefined
        ? String(expuestos)
        : "Sin dato (considerar la fuente de contagio para establecer los expuestos)",
    ],
    ["Tasas de ataque", tasaAtaqueTexto],
    [
      "Muertos",
      `Total de fallecidos: ${ind.fallecidos}; muertes asociadas: ${ind.muertesAsociadas}; muertes atribuidas: ${ind.muertesAtribuibles}`,
    ],
    [
      "Tasa de mortalidad",
      ind.mortalidad !== null
        ? `(muertes asociadas/total de expuestos del brote) = (${ind.muertesAsociadas}/${expuestos}) = ${ind.mortalidad.toFixed(1)} %`
        : "Sin dato (número de expuestos sin registrar)",
    ],
    [
      "Muertes atribuidas",
      `${ind.muertesAtribuibles} (casos fallecidos clasificados como muertes atribuidas a la infección por el microorganismo en unidad de análisis)`,
    ],
    [
      "Tasa de letalidad",
      ind.letalidadAtribuible !== null
        ? `(muertes atribuidas/total de infectados del brote) = (${ind.muertesAtribuibles}/${ind.infectados}) = ${ind.letalidadAtribuible.toFixed(1)} %`
        : "Sin dato (sin infectados registrados)",
    ],
    ["Hipótesis", brote.hipotesis?.trim() || "Fuente probable de contagio pendiente de formular"],
  ];
}

// ---------------------------------------------------------------------------
// CIERRE MVP — Verificar antes de emitir y avisos honestos de la curva
// ---------------------------------------------------------------------------

/** Resumen legible de las emisiones activas del brote (anexos disponibles). */
export function resumirAnexosDisponibles(emisiones: { tipo: string }[]): string[] {
  const orden = ["SITREP", "CAPSULA", "MATRIZ", "UDA"];
  const etiquetas: Record<string, string> = {
    SITREP: "SITREP",
    CAPSULA: "cápsula",
    MATRIZ: "matriz",
    UDA: "UDA",
  };
  const conteo = new Map<string, number>();
  for (const e of emisiones) conteo.set(e.tipo, (conteo.get(e.tipo) ?? 0) + 1);
  const partes: string[] = [];
  for (const t of orden) {
    const n = conteo.get(t);
    if (n) partes.push(`${n} ${etiquetas[t] ?? t}`);
  }
  for (const [t, n] of conteo) {
    if (!orden.includes(t)) partes.push(`${n} ${t}`);
  }
  return partes;
}

/**
 * Nota honesta bajo la gráfica de la curva epidémica: cuántos casos se
 * graficaron y por cuántos se excluyeron (solo términos con valor > 0).
 * Devuelve null cuando no hay casos activos que informar.
 */
export function notaCurvaEpidemica(
  detalle: { graficados: number; excluidosSinFecha: number; excluidosClasificacion: number },
  totalCasosActivos: number,
): string | null {
  if (detalle.graficados > 0) {
    const partes = [`Casos graficados: ${detalle.graficados}`];
    if (detalle.excluidosSinFecha > 0)
      partes.push(`Excluidos sin fecha de inicio de síntomas: ${detalle.excluidosSinFecha}`);
    if (detalle.excluidosClasificacion > 0)
      partes.push(
        `Excluidos por clasificación pendiente o desconocida: ${detalle.excluidosClasificacion}`,
      );
    return partes.join(" · ");
  }
  if (totalCasosActivos > 0) {
    const motivos: string[] = [];
    if (detalle.excluidosSinFecha > 0)
      motivos.push(`${detalle.excluidosSinFecha} caso(s) sin fecha de inicio de síntomas`);
    if (detalle.excluidosClasificacion > 0)
      motivos.push(
        `${detalle.excluidosClasificacion} caso(s) con clasificación pendiente o desconocida`,
      );
    return `Casos graficados: 0 — no es posible construir la curva epidémica: ${motivos.join(" y ")}.`;
  }
  return null;
}

export interface VerificarAntesDeEmitirExtra {
  casosAnulados: number;
  fechasInvalidas: number;
  responsable: string | null;
  anexosDisponibles: string[];
}

/**
 * "Verificar antes de emitir": resumen del expediente al corte (universo
 * activo, exclusiones conservadas en el historial, denominadores, pendientes,
 * anexos y responsable) que se integra al reporte para que quien emite
 * confirme las condiciones del documento antes de enviarlo.
 */
export function construirVerificarAntesDeEmitir(
  brote: BroteInstrumento,
  ind: {
    expuestos: number | null;
    fallecidosPendientesClasificacion: number;
    sinClasificar: number;
    provisional: boolean;
    notasProvisional: string[];
  },
  extra: VerificarAntesDeEmitirExtra,
): { titulo: string; filas: [string, string][] } {
  const sinDenominador =
    ind.expuestos === null || ind.expuestos === undefined || ind.expuestos === 0;
  const filas: [string, string][] = [
    ["Brote", brote.codigo],
    ["Corte del reporte", new Date().toISOString()],
    ["Casos incluidos", String(brote.casos.length)],
    [
      "Casos excluidos por anulación",
      extra.casosAnulados > 0 ? `${extra.casosAnulados} (conservados en el historial)` : "0",
    ],
    [
      "Fechas inválidas detectadas",
      extra.fechasInvalidas === 0
        ? "0"
        : `${extra.fechasInvalidas} — ADVERTENCIA: hay fechas de inicio de síntomas inválidas; revisar antes de emitir`,
    ],
    [
      "Denominadores faltantes",
      sinDenominador ? "Sí — número de expuestos sin registrar: tasas no calculables" : "No",
    ],
    [
      "Fallecidos pendientes de clasificación",
      `${ind.fallecidosPendientesClasificacion}${ind.fallecidosPendientesClasificacion > 0 ? " (mortalidad y letalidad provisionales)" : ""}`,
    ],
    [
      "Anexos disponibles",
      extra.anexosDisponibles.length > 0
        ? extra.anexosDisponibles.join(", ")
        : "Ninguno registrado",
    ],
    [
      "Responsable registrado",
      extra.responsable && extra.responsable.trim() !== "" ? extra.responsable : "(no registrado)",
    ],
  ];
  return { titulo: "Verificar antes de emitir", filas };
}
