// ============================================================================
// CIERRE MVP — Etiqueta de posible remisión de aislamientos al INS
// ============================================================================
// Fuente: INS, marzo de 2026, «Criterios para el envío de aislamientos
// bacterianos y de levaduras del género Candida y géneros relacionados,
// recuperados en IAAS para confirmación de mecanismos de resistencia y
// perfiles de resistencia».
// URL oficial:
// https://www.ins.gov.co/BibliotecaDigital/criterios-para-envio-de-aislamientos-bacterianos-y-levaduras-del-genero-candida-y-generos-relacionados-recuperados-en-iaas-para-confirmacion-de-mecanismos-de-ra-2026.pdf
// Copia local verificada (PDF entregado por el usuario):
// docs/fuentes/INS-2026-criterios-envio-aislamientos.pdf (+ imágenes de los
// flujogramas 6, 7 y 8 y mapeo de reglas en docs/fuentes/README.md).
//
// ALCANCE AUTOMÁTICO DE ESTA ENTREGA (cerrado): reglas pertinentes de los
// FLUJOGRAMAS 6, 7 Y 8 PARA ENTEROBACTERALES, verificadas página a página
// contra el PDF oficial (flujograma 6 = otras metodologías; 7 = carbapenemasas
// en Enterobacterales; 8 = co-producciones). Los demás criterios del documento
// (vigilancia micótica, selección por porcentajes, logística de envío, otros
// grupos de microorganismos, flujogramas 9-14) NO se automatizaron: requieren
// consulta y registro humano.
//
// Esta evaluación es una AYUDA DE REVISIÓN con el Laboratorio de Salud
// Pública (LSP): no es una orden de envío ni una confirmación de mecanismo
// de resistencia. La ruta institucional (UPGD → LSP departamental → INS) y
// las condiciones de muestreo se conservan como advertencias para revisión.
//
// HISTORIA DE VERSIONES DEL MOTOR:
// - v1 (2026.03-flujo7-8-entb-v1): implementada sin acceso al PDF completo
//   (sitio del INS inaccesible desde el entorno); reglas inferidas de
//   fragmentos indexados y de la versión previa del instrumento.
// - v2 (2026.03-flujo6-7-8-entb-v2): VERIFICADA contra el PDF oficial
//   entregado por el usuario. Correcciones principales: (a) el flujograma 7
//   exige el perfil de cefalosporinas de 3ª/4ª generación junto al I/R a
//   carbapenémicos (dos vías de entrada, incluida la del posible OXA por
//   «hidrólisis baja» en aislamientos sensibles a cefalosporinas con EDTA/SMA
//   y APB negativos); (b) el flujograma 8 se implementa con sus cuatro
//   columnas exactas (co-productor confirmado EDTA+/APB+ con envío del 100 %;
//   sospechosos con aztreonam R + BLEE− o ceftazidima-avibactam R + BLEE− con
//   envío del 10 %); (c) las pruebas moleculares/inmunocromatografía y las
//   fenotípicas positivas se citan por el flujograma 6 (5 %/10 %) y no por el
//   7; (d) la condición de Proteus/Morganella/Providencia se cita como nota
//   al pie del flujograma 10 aplicada por analogía a la entrada del 7; (e)
//   condiciones de muestra/servicio/antigüedad de la sección 1.1 y de los
//   criterios generales (orina solo por sonda/suprapúbica/urostomía/
//   nefrostomía; servicios excluidos; fecha de toma ≤ 2 meses).
// ============================================================================

// ---------------------------------------------------------------------------
// Versión del motor de reglas (determinista)
// ---------------------------------------------------------------------------
export const VERSION_REGLAS = "2026.03-flujo6-7-8-entb-v2";

export const FUENTE_REMISION_INS = {
  institucion: "Instituto Nacional de Salud (INS)",
  titulo:
    "Criterios para el envío de aislamientos bacterianos y de levaduras del género Candida y géneros relacionados, recuperados en IAAS para confirmación de mecanismos de resistencia y perfiles de resistencia",
  fecha: "Marzo de 2026",
  url: "https://www.ins.gov.co/BibliotecaDigital/criterios-para-envio-de-aislamientos-bacterianos-y-levaduras-del-genero-candida-y-generos-relacionados-recuperados-en-iaas-para-confirmacion-de-mecanismos-de-ra-2026.pdf",
  copiaLocal: "docs/fuentes/INS-2026-criterios-envio-aislamientos.pdf",
  alcanceAutomatico: "Flujogramas 6, 7 y 8 — Enterobacterales (verificados contra el PDF oficial)",
} as const;

// ---------------------------------------------------------------------------
// Estados visibles de la evaluación
// ---------------------------------------------------------------------------
export const ESTADOS_EVALUACION = [
  {
    value: "POSIBLE_REMISION",
    etiqueta: "Posible remisión al INS: revisar con LSP",
    descripcion:
      "Al menos una regla implementada de los flujogramas 6/7/8 se activó con la evidencia registrada. Requiere revisión del laboratorio de salud pública; NO es una orden de envío.",
  },
  {
    value: "EVALUACION_INCOMPLETA",
    etiqueta: "Evaluación incompleta",
    descripcion:
      "Falta información requerida por las reglas (identificación, resultados de susceptibilidad o pruebas documentadas). Sin evidencia suficiente no se activa ninguna etiqueta.",
  },
  {
    value: "SIN_CRITERIO",
    etiqueta: "Sin criterio identificado en las reglas implementadas",
    descripcion:
      "La información registrada está completa para el alcance automatizado y ninguna regla se activó. Esto NO afirma que el aislamiento no requiera envío: los demás criterios del documento son de consulta y registro humano.",
  },
  {
    value: "FUERA_ALCANCE",
    etiqueta: "Fuera del alcance automático: revisión manual",
    descripcion:
      "El microorganismo no pertenece al grupo cubierto por las reglas automatizadas (Enterobacterales). Consulte el documento fuente y registre la decisión manualmente.",
  },
] as const;

export type EstadoEvaluacion = (typeof ESTADOS_EVALUACION)[number]["value"];

export function etiquetaEstadoEvaluacion(value: string): string {
  return ESTADOS_EVALUACION.find((e) => e.value === value)?.etiqueta ?? value;
}

/** Versión corta de la etiqueta para columnas de tabla, chips y contextos compactos. */
export function etiquetaInsCorta(estado: string): string {
  switch (estado) {
    case "POSIBLE_REMISION":
      return "Posible remisión";
    case "EVALUACION_INCOMPLETA":
      return "Evaluación incompleta";
    case "SIN_CRITERIO":
      return "Sin criterio";
    case "FUERA_ALCANCE":
      return "Fuera de alcance";
    default:
      return estado;
  }
}

export function descripcionEstadoEvaluacion(value: string): string {
  return ESTADOS_EVALUACION.find((e) => e.value === value)?.descripcion ?? "";
}

// ---------------------------------------------------------------------------
// Datos de entrada del aislamiento (los que exigen las reglas)
// ---------------------------------------------------------------------------
export interface ResultadoSusceptibilidad {
  antibiotico: string;
  resultado: "S" | "I" | "R"; // procede del laboratorio; SIN conversor CIM→categoría
  cim?: string; // opcional, informativo
}

export interface PruebaDocumentada {
  prueba: string; // mCIM, eCIM, EDTA/SMA, APB, BLEE, PCR blaKPC, inmunocromatografía...
  resultado: "POSITIVO" | "NEGATIVO";
  detalle?: string;
}

export interface EntradaEvaluacion {
  microorganismo: string;
  metodoIdentificacion?: string | null;
  tipoMuestra?: string | null;
  servicio?: string | null;
  /** Fecha de toma de muestra (criterio general: no mayor a dos meses para el envío al INS). */
  fechaTomaMuestra?: Date | string | null;
  susceptibilidad: ResultadoSusceptibilidad[];
  pruebasDocumentadas: PruebaDocumentada[];
  mecanismoResistencia?: string | null;
}

export interface ReglaActivada {
  reglaId: string;
  flujograma: "6" | "7" | "8";
  descripcion: string;
  evidencia: string;
}

export interface ResultadoEvaluacion {
  estado: EstadoEvaluacion;
  reglasActivadas: ReglaActivada[];
  requisitosPendientes: string[];
  advertencias: string[];
  versionReglas: string;
}

// ---------------------------------------------------------------------------
// Taxonomía y antibióticos de las reglas
// ---------------------------------------------------------------------------

/** Géneros de Enterobacterales reconocidos por las reglas automatizadas. */
const GENEROS_ENTEROBACTERALES = [
  "escherichia",
  "klebsiella",
  "enterobacter",
  "serratia",
  "proteus",
  "morganella",
  "providencia",
  "citrobacter",
  "salmonella",
  "shigella",
  "yersinia",
  "hafnia",
  "edwardsiella",
  "pantoea",
  "kluyvera",
  "raoultella",
  "ewingella",
  "cedecea",
  "leclercia",
  "cronobacter",
  "plesiomonas",
  "moellerella",
  "trabulsiella",
  "kosakonia",
  "lelliottia",
  "pluralibacter",
];

/**
 * Géneros con resistencia intrínseca a imipenem. La condición exacta
 * («además del resultado I/R para imipenem, debe presentar I/R para ertapenem
 * y/o meropenem») es la nota al pie 1 del FLUJOGRAMA 10 del documento
 * (ceftazidima-avibactam); se aplica aquí por analogía a la condición de
 * entrada del flujograma 7 («resistente o intermedio a uno o más
 * carbapenémicos») para no activar la etiqueta por resistencia intrínseca.
 */
const GENEROS_IMIPENEM_INTRINSECO = ["proteus", "morganella", "providencia"];

/** Carbapenémicos evaluados por la regla principal del flujograma 7. */
const CARBAPENEMICOS = ["imipenem", "meropenem", "ertapenem"];

/**
 * Cefalosporinas de 3ª y 4ª generación evaluadas por la condición de entrada
 * del flujograma 7 (3ª: ceftriaxona, cefotaxima, ceftazidima; 4ª: cefepime).
 */
const CEFALOSPORINAS_3_4 = ["ceftriaxona", "cefotaxima", "ceftazidima", "cefepime"];

/** Mecanismos concretos de carbapenemasa reconocidos (flujogramas 7 y 8). */
export const MECANISMOS_CARBAPENEMASA = [
  "KPC",
  "NDM",
  "OXA-48",
  "OXA-48-like",
  "VIM",
  "IMP",
] as const;

/** Clasificación de cada mecanismo según las cajas de reporte del flujograma 7. */
const CLASE_MECANISMO: Record<string, string> = {
  KPC: "carbapenemasa Serina Clase A",
  NDM: "metalobetalactamasa (MBL)",
  VIM: "metalobetalactamasa (MBL)",
  IMP: "metalobetalactamasa (MBL)",
  "OXA-48": "carbapenemasa Clase D (OXA)",
  "OXA-48-like": "carbapenemasa Clase D (OXA)",
};

/** Antibióticos ofrecidos en la captura manual (S/I/R del laboratorio). */
export const ANTIBIOTICOS_SUSCEPTIBILIDAD = [
  "Imipenem",
  "Meropenem",
  "Ertapenem",
  "Ceftazidima",
  "Ceftazidima-avibactam",
  "Ceftriaxona",
  "Cefotaxima",
  "Cefepime",
  "Piperacilina-tazobactam",
  "Aztreonam",
  "Amikacina",
  "Gentamicina",
  "Ciprofloxacina",
  "Trimetoprim-sulfametoxazol",
  "Colistina",
  "Tigeciclina",
] as const;

/**
 * Pruebas documentadas ofrecidas en la captura manual, con la terminología
 * del documento (flujogramas 6, 7 y 8). Las etiquetas antiguas de la v1
 * («Sinergia con EDTA», «Sinergia con ácido borónico», etc.) siguen siendo
 * reconocidas por el motor al re-evaluar registros existentes.
 */
export const PRUEBAS_DOCUMENTADAS_OPCIONES = [
  "EDTA/SMA (inhibidor — metalobetalactamasa)",
  "APB (ácido fenilborónico — serina Clase A)",
  "BLEE (betalactamasa de espectro extendido, criterios CLSI)",
  "mCIM (método modificado de inactivación de carbapenémicos)",
  "eCIM (con EDTA — diferenciación de MBL)",
  "PCR blaKPC",
  "PCR blaNDM",
  "PCR blaOXA-48-like",
  "PCR blaVIM",
  "PCR blaIMP",
  "Inmunocromatografía CARBA (KPC/NDM/OXA-48/VIM/IMP)",
  "CarbaNP (colorimétrica)",
  "Test de Hodges modificado",
  "Otra prueba documentada",
] as const;

/** Muestras de sitio estéril (condición de la regla de envío por resistencia, §1.1). */
const MUESTRAS_SITIO_ESTERIL = [
  "sangre",
  "hemocultivo",
  "líquido cefalorraquídeo",
  "licuor",
  "lcr",
  "líquido peritoneal",
  "líquido pleural",
  "líquido articular",
  "líquido amniótico",
  "aspirado pulmonar protegido",
  "catéter",
  "punta de catéter",
  "biopsia",
  "tejido",
  "hueso",
];

/** Muestras de tamizaje/vigilancia (NO son de sitio estéril). */
const MUESTRAS_TAMIZAJE = [
  "tamizaje",
  "cultivo de vigilancia",
  "rectal",
  "axilar",
  "inguinal",
  "hisopado rectal",
  "hisopado axilar",
  "hisopado inguinal",
  "surveillance",
];

/** Servicios excluidos de la vigilancia de carbapenemasas (§1.1). */
const SERVICIOS_EXCLUIDOS = ["consulta externa", "ambulatorio", "particulares", "urgencias"];

/** Colecciones de orina aceptadas (§1.1): sonda, suprapúbica, urostomía, nefrostomía. */
const ORINA_ACEPTADA = [
  "sonda",
  "cateterismo",
  "catéter",
  "suprapúbic",
  "suprapubic",
  "urostom",
  "nefrostom",
];

// ---------------------------------------------------------------------------
// Presentación de un aislamiento persistido (JSONs crudos → parseados)
// ---------------------------------------------------------------------------
export interface AislamientoCrudo {
  id: string;
  casoId: string;
  microorganismo: string;
  metodoIdentificacion: string | null;
  tipoMuestra: string | null;
  fechaTomaMuestra: Date | string | null;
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
  evaluadoEn: Date | string | null;
  evaluadoPor: string | null;
  remisionPorBrote: string | null;
  registroEnvio: string | null;
  notas: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
}

function parsearJsonArreglo(json?: string | null): unknown[] {
  if (!json) return [];
  try {
    const v = JSON.parse(json);
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}

export function parsearJsonObjeto(json?: string | null): Record<string, unknown> | null {
  if (!json) return null;
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Convierte un registro Aislamiento de Prisma (campos JSON como texto) en la
 * forma que consume la interfaz: listas parseadas + etiqueta legible.
 */
export function presentarAislamientoCrudo(a: AislamientoCrudo) {
  return {
    ...a,
    susceptibilidad: parsearSusceptibilidad(a.susceptibilidad),
    pruebasDocumentadas: parsearPruebas(a.pruebasDocumentadas),
    ...metadatosAislamiento(a),
  };
}

/** Parseo seguro de los JSON del aislamiento (blanquealista por forma). */
function objetosRegistrados(json?: string | null) {
  return parsearJsonArreglo(json).filter(
    (x): x is Record<string, unknown> => !!x && typeof x === "object",
  );
}

export function metadatosAislamiento(a: AislamientoCrudo) {
  const rb = parsearJsonObjeto(a.remisionPorBrote);
  const envio = parsearJsonObjeto(a.registroEnvio);
  return {
    reglasActivadas: parsearJsonArreglo(a.reglasActivadas) as unknown as ReglaActivada[],
    requisitosPendientes: parsearJsonArreglo(a.requisitosPendientes).filter(
      (x): x is string => typeof x === "string",
    ),
    advertencias: parsearJsonArreglo(a.advertencias).filter(
      (x): x is string => typeof x === "string",
    ),
    estadoEvaluacionEtiqueta: etiquetaEstadoEvaluacion(a.estadoEvaluacion),
    remisionPorBrote:
      rb && typeof rb.motivo === "string"
        ? (rb as { motivo: string; evidencia?: string; fuente?: string })
        : null,
    registroEnvio: envio
      ? (envio as { fecha?: string; responsable?: string; destino?: string; notas?: string })
      : null,
  };
}

export function parsearSusceptibilidad(json?: string | null): ResultadoSusceptibilidad[] {
  return objetosRegistrados(json)
    .filter(
      (x) =>
        typeof x.antibiotico === "string" &&
        (x.resultado === "S" || x.resultado === "I" || x.resultado === "R"),
    )
    .map((x) => ({
      antibiotico: String(x.antibiotico),
      resultado: x.resultado as "S" | "I" | "R",
      ...(typeof x.cim === "string" && x.cim.trim() !== "" ? { cim: x.cim } : {}),
    }));
}

export function parsearPruebas(json?: string | null): PruebaDocumentada[] {
  return objetosRegistrados(json)
    .filter(
      (x) =>
        typeof x.prueba === "string" && (x.resultado === "POSITIVO" || x.resultado === "NEGATIVO"),
    )
    .map((x) => ({
      prueba: String(x.prueba),
      resultado: x.resultado as "POSITIVO" | "NEGATIVO",
      ...(typeof x.detalle === "string" && x.detalle.trim() !== "" ? { detalle: x.detalle } : {}),
    }));
}

/** ¿El microorganismo pertenece a Enterobacterales (según el género del nombre)? */
function esEnterobacteria(microorganismo: string): boolean {
  const nombre = microorganismo.trim().toLowerCase();
  return GENEROS_ENTEROBACTERALES.some(
    (g) =>
      nombre.startsWith(g + " ") ||
      nombre === g ||
      nombre.startsWith(g + "·") ||
      nombre.startsWith(g + ":"),
  );
}

function generoDe(microorganismo: string): string {
  return microorganismo.trim().toLowerCase().split(/\s+/)[0] ?? "";
}

/** ¿La muestra es de un sitio estéril / invasora? null = sin especificar. */
function muestraSitioEsteril(tipoMuestra?: string | null): boolean | null {
  if (!tipoMuestra || !tipoMuestra.trim()) return null;
  const m = tipoMuestra.trim().toLowerCase();
  if (MUESTRAS_TAMIZAJE.some((t) => m.includes(t))) return false;
  if (MUESTRAS_SITIO_ESTERIL.some((t) => m.includes(t))) return true;
  return null;
}

/** Resultado S/I/R de un antibiótico (primera coincidencia, insensible a acentos). */
function resultadoDe(sus: ResultadoSusceptibilidad[], antibiotico: string): "S" | "I" | "R" | null {
  const normalizar = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]/g, "");
  const objetivo = normalizar(antibiotico);
  const encontro = sus.find((x) => {
    const n = normalizar(x.antibiotico);
    return n === objetivo || n.includes(objetivo) || objetivo.includes(n);
  });
  return encontro ? encontro.resultado : null;
}

// ---------------------------------------------------------------------------
// Clasificación de las pruebas documentadas (terminología v1 y v2-compatible)
// ---------------------------------------------------------------------------

/** Pruebas basadas en EDTA (EDTA/SMA, sinergia con EDTA, eCIM): diferencian MBL. */
const RE_EDTA = /edta|(^|[^a-z])sma([^a-z]|$)/i;
/** Pruebas basadas en APB (ácido fenilborónico): diferencian serina Clase A. */
const RE_APB = /apb|boron/i;
/** Prueba de BLEE (betalactamasa de espectro extendido, criterios CLSI). */
const RE_BLEE = /blee|espectro extendido/i;
/** Pruebas moleculares o inmunocromatografía (flujograma 6, rama derecha). */
const RE_MOLECULAR = /pcr|amplificaci|inmunocromat/i;
/** Pruebas fenotípicas/colorimétricas de tamizaje (flujograma 6, rama izquierda). */
const RE_FENOTIPICA = /mcim|carbanp|colorimet|hodges/i;

interface EstadoPrueba {
  positivo: boolean;
  negativo: boolean;
  etiquetas: string[];
}

function clasificarPruebas(pruebas: PruebaDocumentada[], re: RegExp): EstadoPrueba {
  const estado: EstadoPrueba = { positivo: false, negativo: false, etiquetas: [] };
  for (const p of pruebas) {
    if (!re.test(p.prueba)) continue;
    estado.etiquetas.push(`${p.prueba}: ${p.resultado}${p.detalle ? ` (${p.detalle})` : ""}`);
    if (p.resultado === "POSITIVO") estado.positivo = true;
    if (p.resultado === "NEGATIVO") estado.negativo = true;
  }
  return estado;
}

/** Une fragmentos de evidencia no vacíos con separador legible. */
function unirEvidencia(partes: (string | undefined | null)[]): string {
  return partes.filter((p): p is string => !!p && p.trim() !== "").join(" · ");
}

/** Antigüedad de la fecha de toma de muestra en días (null si no hay fecha válida). */
function antiguedadDias(fecha?: Date | string | null, referencia = new Date()): number | null {
  if (!fecha) return null;
  const d = fecha instanceof Date ? fecha : new Date(fecha);
  if (isNaN(d.getTime())) return null;
  const dias = (referencia.getTime() - d.getTime()) / (24 * 3600 * 1000);
  return Math.floor(dias);
}

// ---------------------------------------------------------------------------
// Motor determinista: flujogramas 6, 7 y 8 para Enterobacterales
// ---------------------------------------------------------------------------
export function evaluarRemisionIns(entrada: EntradaEvaluacion): ResultadoEvaluacion {
  const requisitos: string[] = [];
  const advertencias: string[] = [];

  const advertenciasBase = () => {
    advertencias.push(
      "Ruta institucional de revisión: UPGD → Laboratorio de Salud Pública departamental/distrital → INS. La etiqueta NO ordena el envío directo.",
    );
    advertencias.push(
      "Diligenciar completamente la ficha de resistencia bacteriana (Anexo 1 del documento) con los resultados de las pruebas para detección de carbapenemasas del LSP y de la UPGD; la información debe coincidir con SIVILAB-LabMuestras (perfil 313).",
    );
  };

  // 0) Identificación del microorganismo
  const micro = (entrada.microorganismo ?? "").trim();
  if (!micro) {
    return {
      estado: "EVALUACION_INCOMPLETA",
      reglasActivadas: [],
      requisitosPendientes: ["Falta la identificación del microorganismo del aislamiento."],
      advertencias: [],
      versionReglas: VERSION_REGLAS,
    };
  }

  // 1) ¿Pertenece al alcance automatizado (Enterobacterales)?
  if (!esEnterobacteria(micro)) {
    return {
      estado: "FUERA_ALCANCE",
      reglasActivadas: [],
      requisitosPendientes: [
        `«${micro}» no pertenece a Enterobacterales, único grupo cubierto por las reglas automatizadas (flujogramas 6, 7 y 8). Consulte el documento fuente para los criterios aplicables y registre la decisión manualmente.`,
      ],
      advertencias: [
        "La ausencia de criterio de resistencia NO descarta una remisión por investigación de brote: si aplica, regístrela como motivo manual con evidencia y fuente.",
      ],
      versionReglas: VERSION_REGLAS,
    };
  }

  // 2) Condiciones de muestra, servicio y antigüedad (§1.1 y criterios
  //    generales — advertencias de revisión, no compuertas)
  const sitioEsteril = muestraSitioEsteril(entrada.tipoMuestra);
  function comprobarContexto() {
    const tipoMuestraTxt = (entrada.tipoMuestra ?? "").trim().toLowerCase();
    if (sitioEsteril === false) {
      advertencias.push(
        `Muestra registrada («${entrada.tipoMuestra}»): las reglas automatizadas aplican a aislamientos de muestras invasoras (sitios estériles). Un aislamiento de tamizaje/vigilancia requiere criterio del LSP (p. ej. remisión por investigación de brote).`,
      );
    } else if (sitioEsteril === null && tipoMuestraTxt !== "") {
      advertencias.push(
        "Muestra sin clasificar como sitio estéril: confirme si proviene de un sitio estéril (muestras invasoras) durante la revisión con el LSP (§1.1 del documento).",
      );
    }
    if (
      tipoMuestraTxt.includes("orina") &&
      !ORINA_ACEPTADA.some((o) => tipoMuestraTxt.includes(o))
    ) {
      advertencias.push(
        "Orina: el INS solo recibe aislamientos de orina tomada con sonda (permanente o cateterismo), punción suprapúbica, urostomía o nefrostomía; la orina por micción espontánea o chorro medio NO se recibe para la vigilancia de carbapenemasas (§1.1). Especifique el método de colección.",
      );
    }
    const servicioTxt = (entrada.servicio ?? "").trim().toLowerCase();
    if (servicioTxt !== "" && SERVICIOS_EXCLUIDOS.some((s) => servicioTxt.includes(s))) {
      advertencias.push(
        `Servicio registrado («${entrada.servicio}»): §1.1 excluye los aislamientos de consulta externa, ambulatorio, particulares y urgencias de la vigilancia de carbapenemasas. Verifique el servicio donde se ubica el paciente.`,
      );
    }
    const antiguedad = antiguedadDias(entrada.fechaTomaMuestra);
    if (antiguedad !== null && antiguedad > 60) {
      advertencias.push(
        `Fecha de toma de muestra con más de dos meses (${antiguedad} días): el INS solo recibe aislamientos con fecha de toma no mayor a dos meses al envío (criterios generales del documento). Verifique la vigencia antes de remitir.`,
      );
    }
  }
  comprobarContexto();

  const reglas: ReglaActivada[] = [];

  // 3) Clasificación de las pruebas documentadas
  const edta = clasificarPruebas(entrada.pruebasDocumentadas, RE_EDTA);
  const apb = clasificarPruebas(entrada.pruebasDocumentadas, RE_APB);
  const blee = clasificarPruebas(entrada.pruebasDocumentadas, RE_BLEE);
  const moleculares = clasificarPruebas(
    entrada.pruebasDocumentadas.filter((p) => RE_MOLECULAR.test(p.prueba)),
    /.*/,
  );
  const fenotipicas = clasificarPruebas(
    entrada.pruebasDocumentadas.filter((p) => RE_FENOTIPICA.test(p.prueba)),
    /.*/,
  );

  function comprobarConsistencia() {
    // Resultados contradictorios de una misma clase de prueba → advertencia.
    for (const [nombre, estado] of [
      ["EDTA/SMA-eCIM", edta],
      ["APB", apb],
      ["BLEE", blee],
    ] as const) {
      if (estado.positivo && estado.negativo) {
        advertencias.push(
          `Resultados contradictorios registrados para pruebas de ${nombre} (POSITIVO y NEGATIVO): verifique con el laboratorio antes de usar la clasificación.`,
        );
      }
    }
  }
  comprobarConsistencia();

  // 4) Susceptibilidad: carbapenémicos y cefalosporinas de 3ª/4ª generación
  const susCarbapenemicos = CARBAPENEMICOS.map((a) => ({
    antibiotico: a,
    resultado: resultadoDe(entrada.susceptibilidad, a),
  }));
  const conResultados = susCarbapenemicos.filter((x) => x.resultado !== null);
  const genero = generoDe(micro);
  const intrinsecoImipenem = GENEROS_IMIPENEM_INTRINSECO.includes(genero);

  const imipenem = susCarbapenemicos.find((x) => x.antibiotico === "imipenem")?.resultado ?? null;
  const meropenem = susCarbapenemicos.find((x) => x.antibiotico === "meropenem")?.resultado ?? null;
  const ertapenem = susCarbapenemicos.find((x) => x.antibiotico === "ertapenem")?.resultado ?? null;

  const esNoSusceptible = (r: "S" | "I" | "R" | null) => r === "I" || r === "R";
  let carbNoSusceptible = false;
  let evidenciaCarb: string[] = [];

  function revisarResultados() {
    if (intrinsecoImipenem) {
      // Nota al pie 1 del flujograma 10, aplicada por analogía a la entrada
      // del flujograma 7: en Proteus, Morganella y Providencia la resistencia
      // intrínseca a imipenem NO basta; debe presentar además I/R para
      // ertapenem y/o meropenem.
      const otros = [
        ...(ertapenem ? [`ertapenem: ${ertapenem}`] : []),
        ...(meropenem ? [`meropenem: ${meropenem}`] : []),
      ];
      const condicion = esNoSusceptible(ertapenem) || esNoSusceptible(meropenem);
      if (condicion) {
        carbNoSusceptible = true;
        evidenciaCarb = [
          `${genero} sp. presenta I/R para ${otros.filter((o) => esNoSusceptible(o.split(": ")[1] as "I" | "R")).join(" y ")}`,
          "Condición de la nota al pie 1 del flujograma 10 (aplicada por analogía a la entrada del flujograma 7) para géneros con resistencia intrínseca a imipenem: I/R adicional para ertapenem y/o meropenem.",
        ];
      } else if (imipenem) {
        requisitos.push(
          `${genero} sp. tiene resistencia intrínseca a imipenem: se requiere además I/R para ertapenem y/o meropenem (nota al pie 1 del flujograma 10, aplicada a la entrada del flujograma 7).`,
        );
      }
    } else {
      const noSusceptibles = susCarbapenemicos.filter((x) => esNoSusceptible(x.resultado));
      if (noSusceptibles.length > 0) {
        carbNoSusceptible = true;
        evidenciaCarb = noSusceptibles.map((x) => `${x.antibiotico}: ${x.resultado}`);
      }
    }
  }
  revisarResultados();

  // Cefalosporinas de 3ª/4ª generación (condición de entrada del flujograma 7)
  const susCefalosporinas = CEFALOSPORINAS_3_4.map((a) => ({
    antibiotico: a,
    resultado: resultadoDe(entrada.susceptibilidad, a),
  }));
  const cefalosResistentes = susCefalosporinas.filter((x) => x.resultado === "R");
  const cefalosProbadas = susCefalosporinas.filter((x) => x.resultado !== null);
  const cefalosTodasSensibles =
    cefalosProbadas.length > 0 && cefalosProbadas.every((x) => x.resultado === "S");
  const cefazAvi = resultadoDe(entrada.susceptibilidad, "ceftazidima-avibactam");
  const aztreonam = resultadoDe(entrada.susceptibilidad, "aztreonam");

  function revisarPruebasDocumentadas() {
    // 5) REGLAS DEL FLUJOGRAMA 6 — otras metodologías (criterios generales §1)
    if (moleculares.positivo) {
      reglas.push({
        reglaId: "ENTB-PCR-POS",
        flujograma: "6",
        descripcion:
          "Aislamiento de Enterobacterales procesado por técnica de amplificación de ácidos nucleicos o inmunocromatografía con resultado POSITIVO: remisión según el flujograma 6 (UPGD → LSP el 5 % de los aislamientos mensuales; LSP → INS el 10 %). El LSP no requiere confirmar la carbapenemasa en este caso.",
        evidencia: moleculares.etiquetas.join("; "),
      });
    }
    if (fenotipicas.positivo) {
      const diferenciacion: string[] = [];
      if (edta.positivo)
        diferenciacion.push("EDTA/eCIM positivo: reportar como productor de metalobetalactamasa");
      else if (edta.negativo)
        diferenciacion.push("EDTA/eCIM negativo: reportar como productor de serincarbapenemasa");
      reglas.push({
        reglaId: "ENTB-FEN-POS",
        flujograma: "6",
        descripcion:
          "Prueba fenotípica/colorimétrica POSITIVA (mCIM, CarbaNP u otra): productor de carbapenemasa. El LSP debe diferenciar el tipo (metalo o serina) con EDTA/SMA-APB o eCIM (flujograma 6 y criterios generales); envío UPGD → LSP 10 % y LSP → INS 10 % de los aislamientos mensuales.",
        evidencia: [fenotipicas.etiquetas.join("; "), ...diferenciacion].join(" · "),
      });
      if (!edta.positivo && !edta.negativo) {
        requisitos.push(
          "Prueba fenotípica positiva sin diferenciación del tipo de carbapenemasa: registre EDTA/SMA (o eCIM) para clasificar metalo vs serina (flujograma 6).",
        );
      }
    }
  }
  revisarPruebasDocumentadas();

  // 6) Mecanismo CONCRETO documentado (KPC, NDM, OXA-48, VIM, IMP).
  //    Un texto que ENUMERA varios mecanismos (p. ej. el perfil genérico
  //    «Carbapenemasa (KPC, NDM, OXA-48, VIM, IMP)») NO es un mecanismo
  //    concreto: solo cuando aparece exactamente UN mecanismo se considera
  //    asignación documentada.
  const mecanismo = (entrada.mecanismoResistencia ?? "").trim();
  const mecanismosMencionados = MECANISMOS_CARBAPENEMASA.filter((m) =>
    mecanismo.toUpperCase().includes(m.toUpperCase()),
  );
  const esEnumeracionGenerica = mecanismosMencionados.length >= 2;
  const mecanismoConcreto = esEnumeracionGenerica ? undefined : mecanismosMencionados[0];
  if (mecanismoConcreto) {
    const clase = CLASE_MECANISMO[mecanismoConcreto] ?? "carbapenemasa";
    reglas.push({
      reglaId: "ENTB-MEC-DOC",
      flujograma: "7",
      descripcion: `Mecanismo de resistencia documentado (${mecanismoConcreto} — ${clase} según las cajas de reporte del flujograma 7): aislamiento candidato a remisión para confirmación por el INS.`,
      evidencia: `Mecanismo registrado: ${mecanismo}`,
    });
  }

  function evaluarViaPrincipal() {
    // 7) REGLAS DEL FLUJOGRAMA 7 — carbapenemasas en Enterobacterales
    //    Vía principal: resistente a cefalosporinas de 3ª/4ª generación E
    //    intermedio/resistente a uno o más carbapenémicos.
    if (carbNoSusceptible && cefalosResistentes.length > 0) {
      const clasificacion: string[] = [];
      if (edta.positivo && apb.positivo) {
        clasificacion.push(
          "EDTA/SMA + y APB +: reportar como aislamiento co-productor de carbapenemasas serina y MBL (flujograma 8, columna 1)",
        );
      } else if (edta.positivo) {
        clasificacion.push(
          "EDTA/SMA positivo: reportar como productor de metalobetalactamasa «MBL»",
        );
      } else if (apb.positivo) {
        clasificacion.push(
          "EDTA/SMA negativo con APB positivo: reportar como productor de carbapenemasa Serina Clase A",
        );
      } else if (edta.negativo && apb.negativo) {
        if (cefazAvi === "S") {
          clasificacion.push(
            "EDTA/SMA − y APB − con ceftazidima-avibactam sensible: reportar como productor de carbapenemasa Clase D (OXA)",
          );
        } else if (cefazAvi === "R") {
          clasificacion.push(
            "EDTA/SMA − y APB − con ceftazidima-avibactam resistente: reportar como posible co-productor de carbapenemasas serina y MBL (flujograma 8)",
          );
        } else {
          clasificacion.push(
            "EDTA/SMA − y APB −: falta el resultado de ceftazidima-avibactam para completar la clasificación (rama del flujograma 7)",
          );
          requisitos.push(
            "Registrar el resultado de ceftazidima-avibactam: con EDTA/SMA y APB negativos, el flujograma 7 clasifica según ceftazidima-avibactam (sensible → Clase D (OXA); resistente → posible co-productor serina y MBL).",
          );
        }
      } else {
        requisitos.push(
          "Registrar las pruebas de EDTA/SMA y APB del LSP (flujograma 7): determinan el mecanismo a reportar en la ficha de envío (MBL / Serina Clase A / Clase D / co-productor).",
        );
      }
      reglas.push({
        reglaId: "ENTB-FLUJO7-VIA-PRINCIPAL",
        flujograma: "7",
        descripcion:
          "Enterobacteria resistente a cefalosporinas de 3ª/4ª generación e intermedia o resistente a uno o más carbapenémicos: entra a la vía principal del flujograma 7 (clasificación con EDTA/SMA y APB). Candidato a remisión: LSP e INS confirman el 10 % de los aislamientos mensuales seleccionados aleatoriamente (de diferentes UPGD; los relacionados con brote se rigen por la matriz de caracterización).",
        evidencia: unirEvidencia([
          `Cefalosporinas 3ª/4ª: ${cefalosResistentes.map((x) => `${x.antibiotico}: R`).join(", ")}`,
          `Carbapenémicos: ${evidenciaCarb.join("; ")}`,
          ...clasificacion,
        ]),
      });
    }
  }
  evaluarViaPrincipal();

  function evaluarViaAlternativa() {
    //    Vía del posible OXA por «hidrólisis baja»: sensible a cefalosporinas
    //    de 3ª/4ª generación, I/R a carbapenémicos y EDTA/SMA y APB negativos.
    if (carbNoSusceptible && cefalosTodasSensibles && edta.negativo && apb.negativo) {
      reglas.push({
        reglaId: "ENTB-FLUJO7-OXA-HIDROLISIS-BAJA",
        flujograma: "7",
        descripcion:
          "Enterobacteria sensible a cefalosporinas de 3ª/4ª generación, intermedia o resistente a carbapenémicos y con EDTA/SMA y APB negativos: posible carbapenemasa Clase D (OXA) por «hidrólisis baja de carbapenémicos» (flujograma 7). Enviar al LSP para confirmación.",
        evidencia: unirEvidencia([
          `Cefalosporinas 3ª/4ª probadas: ${cefalosProbadas.map((x) => `${x.antibiotico}: ${x.resultado}`).join(", ")}`,
          `Carbapenémicos: ${evidenciaCarb.join("; ")}`,
          edta.etiquetas.join("; "),
          apb.etiquetas.join("; "),
        ]),
      });
    }
  }
  evaluarViaAlternativa();

  function revisarReglasComplementarias() {
    // 8) REGLAS DEL FLUJOGRAMA 8 — co-producciones de carbapenemasas
    //    Columna 1: EDTA + y APB + → co-productor confirmado (envío del 100 %).
    if (edta.positivo && apb.positivo) {
      reglas.push({
        reglaId: "ENTB-FLUJO8-COPRODUCTOR",
        flujograma: "8",
        descripcion:
          "EDTA/SMA positivo y APB positivo: reportar como aislamiento co-productor de carbapenemasas serina y MBL (flujograma 8, columna 1). Se envían TODOS los aislamientos con este resultado al LSP y al INS para confirmación (no aplica la selección del 10 %).",
        evidencia: unirEvidencia([
          "Inhibidores:",
          edta.etiquetas.join("; "),
          apb.etiquetas.join("; "),
        ]),
      });
    }
    //    Columna 2: EDTA + , APB −, aztreonam resistente y BLEE negativa.
    const evidenciaInhibidores = (resultado: string) =>
      unirEvidencia([
        resultado,
        blee.etiquetas.join("; "),
        "Inhibidores:",
        edta.etiquetas.join("; "),
        apb.etiquetas.join("; "),
      ]);

    if (edta.positivo && apb.negativo && aztreonam === "R" && blee.negativo) {
      reglas.push({
        reglaId: "ENTB-FLUJO8-SOSPECHA-ATM",
        flujograma: "8",
        descripcion:
          "EDTA/SMA positivo, APB negativo, aztreonam resistente y BLEE negativa (criterios CLSI): aislamiento sospechoso de co-producción de carbapenemasas serina y MBL (flujograma 8, columna 2). Envío del 10 % de los aislamientos mensuales seleccionados aleatoriamente que no estén relacionados con un brote.",
        evidencia: evidenciaInhibidores("Aztreonam: R"),
      });
    }
    //    Columnas 3 y 4: EDTA −, con APB − (col. 3) o APB + (col. 4),
    //    ceftazidima-avibactam resistente y BLEE negativa.
    if (edta.negativo && cefazAvi === "R" && blee.negativo && (apb.negativo || apb.positivo)) {
      reglas.push({
        reglaId: "ENTB-FLUJO8-SOSPECHA-CZA",
        flujograma: "8",
        descripcion: `EDTA/SMA negativo, APB ${apb.positivo ? "positivo" : "negativo"}, ceftazidima-avibactam resistente y BLEE negativa: aislamiento sospechoso de co-producción de carbapenemasas serina y MBL (flujograma 8, columna ${apb.positivo ? "4" : "3"}). Envío del 10 % de los aislamientos mensuales seleccionados aleatoriamente que no estén relacionados con un brote.`,
        evidencia: evidenciaInhibidores("Ceftazidima-avibactam: R"),
      });
    }
  }
  revisarReglasComplementarias();
  const revisarPendientesApb = () => {
    if (edta.negativo && cefazAvi === "R" && blee.negativo && !apb.negativo && !apb.positivo) {
      requisitos.push(
        "Falta el resultado de APB para ubicar la columna del flujograma 8 (EDTA/SMA negativo con ceftazidima-avibactam resistente y BLEE negativa: columna 3 si APB −, columna 4 si APB +).",
      );
    }
    if (edta.positivo && !apb.positivo && !apb.negativo) {
      requisitos.push(
        "EDTA/SMA positivo sin resultado de APB: regístrelo para ubicar la columna del flujograma 8 (columna 1 si APB + → co-productor; columna 2 si APB − con aztreonam R y BLEE − → sospechoso).",
      );
    }
  };

  const revisarPendientesAztreonam = () => {
    if (edta.positivo && apb.negativo && aztreonam === null) {
      requisitos.push(
        "EDTA/SMA positivo con APB negativo: registre el resultado de aztreonam y de BLEE (criterios CLSI) para evaluar la sospecha de co-producción serina y MBL (flujograma 8, columna 2).",
      );
    } else if (
      edta.positivo &&
      apb.negativo &&
      aztreonam === "R" &&
      !blee.negativo &&
      !blee.positivo
    ) {
      requisitos.push(
        "Aztreonam resistente con EDTA/SMA positivo y APB negativo: registre BLEE (criterios CLSI) para completar la evaluación de co-producción (flujograma 8, columna 2).",
      );
    }
  };

  function registrarRequisitosPendientes() {
    revisarPendientesApb();
    revisarPendientesAztreonam();
    if (
      edta.negativo &&
      cefazAvi === "R" &&
      !blee.negativo &&
      !blee.positivo &&
      (apb.negativo || apb.positivo)
    ) {
      requisitos.push(
        "Ceftazidima-avibactam resistente con EDTA/SMA negativo: registre BLEE para completar la evaluación de co-producción (flujograma 8, columnas 3-4).",
      );
    }
  }
  registrarRequisitosPendientes();

  // 9) Estado final
  if (reglas.length > 0) {
    advertenciasBase();
    if (sitioEsteril === false) {
      advertencias.push(
        "Advertencia adicional: la muestra registrada no es de sitio estéril; la decisión de remitir corresponde al LSP según el criterio aplicable.",
      );
    }
    return {
      estado: "POSIBLE_REMISION",
      reglasActivadas: reglas,
      requisitosPendientes: requisitos,
      advertencias,
      versionReglas: VERSION_REGLAS,
    };
  }

  const comprobarResultados = () => {
    // Sin reglas activadas: ¿está la información completa para el alcance?
    if (conResultados.length === 0 && entrada.pruebasDocumentadas.length === 0 && !mecanismo) {
      requisitos.push(
        "Sin resultados de susceptibilidad ni pruebas documentadas registradas para este aislamiento.",
      );
    }
    if (carbNoSusceptible && cefalosProbadas.length === 0) {
      requisitos.push(
        "I/R a carbapenémicos sin resultados de cefalosporinas de 3ª/4ª generación (ceftriaxona, cefotaxima, ceftazidima, cefepime): el flujograma 7 exige el perfil de cefalosporinas para ubicar la vía (resistente → vía principal; sensible → posible OXA por hidrólisis baja).",
      );
    }
    if (
      carbNoSusceptible &&
      cefalosResistentes.length === 0 &&
      !cefalosTodasSensibles &&
      cefalosProbadas.some((x) => x.resultado === "I")
    ) {
      requisitos.push(
        "I/R a carbapenémicos con cefalosporinas de 3ª/4ª intermedias: el flujograma 7 documenta las vías para cefalosporinas resistentes (vía principal) o sensibles (hidrólisis baja); este perfil requiere revisión manual con el LSP.",
      );
    }
  };

  function comprobarDatosFaltantes() {
    comprobarResultados();
    if (carbNoSusceptible && cefalosTodasSensibles && (edta.positivo || apb.positivo)) {
      requisitos.push(
        "Aislamiento sensible a cefalosporinas de 3ª/4ª con I/R a carbapenémicos e inhibidor positivo: perfil fuera de las cajas documentadas del flujograma 7 (la vía de hidrólisis baja exige EDTA/SMA y APB negativos). Revisión manual con el LSP.",
      );
    }
    if (
      carbNoSusceptible &&
      cefalosTodasSensibles &&
      !(edta.negativo && apb.negativo) &&
      !(edta.positivo || apb.positivo)
    ) {
      requisitos.push(
        "Aislamiento sensible a cefalosporinas de 3ª/4ª con I/R a carbapenémicos: registre EDTA/SMA y APB (la vía del flujograma 7 para este perfil concluye en posible carbapenemasa Clase D (OXA) por hidrólisis baja cuando ambos son negativos).",
      );
    }
    if (mecanismo && !mecanismoConcreto && entrada.pruebasDocumentadas.length === 0) {
      // Perfil genérico (p. ej. «Carbapenemasa (KPC, NDM, OXA-48, VIM, IMP)»)
      // sin mecanismo concreto ni pruebas: evidencia insuficiente.
      requisitos.push(
        `El mecanismo registrado («${mecanismo}») es genérico: no permite asignar un mecanismo concreto ni demostrar un criterio de remisión. Registre el mecanismo específico o las pruebas documentadas correspondientes.`,
      );
    }
  }
  comprobarDatosFaltantes();
  const pruebasNegativas = entrada.pruebasDocumentadas.filter((p) => p.resultado === "NEGATIVO");
  const resultadoSinReglas = (): ResultadoEvaluacion => {
    if (pruebasNegativas.length > 0 && conResultados.length === 0) {
      requisitos.push(
        `Pruebas documentadas NEGATIVAS (${pruebasNegativas.map((p) => p.prueba).join(", ")}) sin resultados de susceptibilidad a carbapenémicos: complete la información del antibiograma.`,
      );
    }

    if (requisitos.length > 0) {
      return {
        estado: "EVALUACION_INCOMPLETA",
        reglasActivadas: [],
        requisitosPendientes: requisitos,
        advertencias,
        versionReglas: VERSION_REGLAS,
      };
    }
    // Información completa para el alcance automatizado y sin coincidencias:
    // NO se afirma que el aislamiento no requiera envío.
    advertenciasBase();
    if (pruebasNegativas.length > 0) {
      advertencias.push(
        `Pruebas documentadas negativas: ${pruebasNegativas.map((p) => p.prueba).join(", ")}. La negatividad de las pruebas implementadas no descarta otros criterios del documento fuente.`,
      );
    }
    return {
      estado: "SIN_CRITERIO",
      reglasActivadas: [],
      requisitosPendientes: [],
      advertencias,
      versionReglas: VERSION_REGLAS,
    };
  };

  return resultadoSinReglas();
}

/** Resumen por caso (para listado y filtro): la peor etiqueta de sus aislamientos. */
export function resumenEstadosAislamientos(estados: string[]): string | null {
  if (estados.length === 0) return null;
  const orden: Record<string, number> = {
    POSIBLE_REMISION: 0,
    EVALUACION_INCOMPLETA: 1,
    FUERA_ALCANCE: 2,
    SIN_CRITERIO: 3,
  };
  const peor = [...estados].sort((a, b) => (orden[a] ?? 9) - (orden[b] ?? 9))[0];
  return peor ?? null;
}
