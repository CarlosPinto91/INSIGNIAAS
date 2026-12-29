// Constantes de dominio IAAS - Protocolo INS 2024 (Versión 02)
// Fuente: "Brotes de infecciones asociadas a la atención en salud"

export const ESTADOS_BROTE = [
  {
    value: "SOSPECHA",
    label: "Sospecha",
    color: "amber",
    desc: "Aumento inusitado, nuevo microorganismo o cambio de perfil de resistencia",
  },
  {
    value: "EN_INVESTIGACION",
    label: "En investigación",
    color: "orange",
    desc: "Investigación de brote en curso",
  },
  {
    value: "EN_CONTROL",
    label: "En control",
    color: "teal",
    desc: "Medidas implementadas, sin nuevos casos",
  },
  {
    value: "CERRADO",
    label: "Cerrado",
    color: "emerald",
    desc: "4 semanas sin casos relacionados",
  },
  {
    value: "DESCARTADO",
    label: "Descartado / Pseudobrote",
    color: "zinc",
    desc: "Se demostró pseudobrote o se descartó",
  },
] as const;

export type EstadoBrote = (typeof ESTADOS_BROTE)[number]["value"];

// Componentes de la investigación de brotes (sección 4.2 del protocolo)
export const COMPONENTES_INVESTIGACION = [
  {
    n: 1,
    titulo: "Preparación del estudio",
    desc: "Establecer objetivos, conformar equipo interdisciplinario, definir roles, revisión bibliográfica y fecha de identificación del brote.",
  },
  {
    n: 2,
    titulo: "Reconocimiento del brote",
    desc: "Identificar comportamiento inusual con base en la endemia (Sistema de vigilancia, Whonet), alertas del personal de salud y laboratorio.",
  },
  {
    n: 3,
    titulo: "Implementación de medidas de prevención y control",
    desc: "Bundles: precauciones estándar, higiene de manos, aislamiento, limpieza y desinfección, cultivos de tamizaje, reuniones del equipo.",
  },
  {
    n: 4,
    titulo: "Verificar el diagnóstico",
    desc: "Revisar diagnósticos de los primeros casos, búsqueda activa en historias clínicas, correlación clínica-laboratorio, descartar pseudobrote.",
  },
  {
    n: 5,
    titulo: "Establecer la definición de caso",
    desc: "Estandarizar criterios clínicos, epidemiológicos y microbiológicos en tiempo, lugar y persona. Inicialmente sensible, luego refinada.",
  },
  {
    n: 6,
    titulo: "Búsqueda sistemática de casos",
    desc: "Caracterizar cada caso en la matriz de caracterización (Anexo 1): demográficos, identificación, clínica y factores de riesgo.",
  },
  {
    n: 7,
    titulo: "Epidemiología descriptiva del brote",
    desc: "Descripción en tiempo (curva epidémica), lugar (servicio afectado) y persona. Cálculo de tasa de ataque.",
  },
  {
    n: 8,
    titulo: "Clasificación de muertes en brotes de IAAS",
    desc: "Unidad de análisis de casos fallecidos: muerte asociada (atribuible/no atribuible) o no asociada.",
  },
  {
    n: 9,
    titulo: "Formulación de hipótesis",
    desc: "Describir naturaleza, magnitud y severidad: reservorios, vías de transmisión, factores de riesgo. Trazabilidad de medicamentos si aplica (Anexo 3).",
  },
  {
    n: 10,
    titulo: "Evaluación de hipótesis",
    desc: "Comparar hipótesis con hechos (evidencia clínica, laboratorio, ambiente) o usar epidemiología analítica (casos y controles / cohortes).",
  },
  {
    n: 11,
    titulo: "Refinar la hipótesis y estudios adicionales",
    desc: "Revisar definición de caso, reconsiderar hipótesis y formular nuevas consideraciones cuando los estudios no aclaran la situación.",
  },
  {
    n: 12,
    titulo: "Comparar y conciliar resultados de laboratorio",
    desc: "Muestras de pacientes, personal, superficies y ambientes. Cultivos ambientales solo si la hipótesis es de fuente ambiental.",
  },
  {
    n: 13,
    titulo: "Mantenimiento de la vigilancia",
    desc: "Vigilancia activa post-medidas para determinar eficacia: reducción o cese de casos, o expansión a otros servicios.",
  },
  {
    n: 14,
    titulo: "Comunicación de los hallazgos",
    desc: "Cápsula de información + SITREP por el canal institucional establecido. Difusión: UPGD → municipal → departamental → INS.",
  },
] as const;

// Tipos de SITREP y plazos (sección 5.1, tabla 4)
export const TIPOS_SITREP = [
  {
    value: "CAPSULA",
    label: "Cápsula de información",
    plazo: "Con la notificación inmediata",
    desc: "Resumen preliminar: UPGD, fechas, microorganismo, servicio, afectados, expuestos, muertes, hipótesis y medidas.",
  },
  {
    value: "SITREP_24H",
    label: "SITREP 24 horas",
    plazo: "24 h después de identificada la sospecha",
    desc: "Notificación inmediata de la sospecha de brote al INS.",
  },
  {
    value: "SITREP_72H",
    label: "SITREP 72 horas",
    plazo: "72 h después de identificada la sospecha",
    desc: "Informe preliminar con situación detectada y medidas implementadas.",
  },
  {
    value: "AVANCE",
    label: "SITREP de avance",
    plazo: "Con cada novedad del brote",
    desc: "Nuevos casos, fallecidos o nueva hipótesis. Actualiza el SITREP de 72 horas.",
  },
  {
    value: "CIERRE",
    label: "SITREP de cierre",
    plazo: "Máx. 4 semanas tras el cierre del brote",
    desc: "Cierre: 4 semanas sin nuevos casos relacionados. Incluye anexos de laboratorio.",
  },
] as const;

export type TipoSitrep = (typeof TIPOS_SITREP)[number]["value"];

// Microorganismos frecuentes en brotes IAAS (Colombia) + prioritarios para vigilancia
export const MICROORGANISMOS = [
  "Candida auris",
  "Candida parapsilosis",
  "Candida tropicalis",
  "Klebsiella pneumoniae",
  "Pseudomonas aeruginosa",
  "Acinetobacter baumannii",
  "Burkholderia cepacia",
  "Clostridioides difficile",
  "Staphylococcus aureus",
  "Staphylococcus epidermidis",
  "Enterococcus faecalis",
  "Enterococcus faecium",
  "Escherichia coli",
  "Enterobacter cloacae",
  "Serratia marcescens",
  "Elizabethkingia meningoseptica",
  "Norovirus",
  "Virus respiratorio sincitial",
  "Otro",
];

// Fenotipos de resistencia prioritarios (sección 4.2 - acciones de laboratorio)
export const PERFILES_RESISTENCIA = [
  "SARM (S. aureus resistente a oxacilina)",
  "VRE (Enterococcus resistente a vancomicina)",
  "BLEE (beta-lactamasas de espectro extendido)",
  "Carbapenemasa (KPC, NDM, OXA-48, VIM, IMP)",
  "Resistente a carbapenémicos",
  "Resistente a cefalosporinas de 3ª generación",
  "Resistente a ciprofloxacina",
  "Resistente a piperacilina-tazobactam",
  "Multirresistente (MDR confirmado)",
  "Linezolid resistente",
  "Sin fenotipo de resistencia identificado",
];

export const TIPOS_MICROORGANISMO = [
  { value: "BACTERIA", label: "Bacteria" },
  { value: "HONGO", label: "Hongo / Levadura" },
  { value: "VIRUS", label: "Virus" },
  { value: "PARASITO", label: "Parásito" },
];

export const SERVICIOS = [
  "UCI adultos",
  "UCI neonatal",
  "UCI pediátrica",
  "Unidad de recién nacidos",
  "Hospitalización",
  "Hospitalización pediátrica",
  "Cirugía",
  "Quirófano",
  "Urgencias",
  "Cuidados especiales",
  "Trasplantes",
  "Oncología",
  "Hemodiálisis",
  "Ambulatorio",
  "Consulta externa",
  "Otros servicios",
];

export const DIAGNOSTICOS_IAAS = [
  { value: "ITS", label: "Infección de torrente sanguíneo (ITS)" },
  { value: "NEUMONIA_VM", label: "Neumonía asociada a ventilación mecánica" },
  { value: "IU_SV", label: "Infección urinaria asociada a sonda vesical" },
  { value: "IQ_HERIDA", label: "Infección de herida quirúrgica" },
  { value: "GI", label: "Enfermedad gastrointestinal" },
  { value: "NEUMONIA", label: "Neumonía no asociada a VM" },
  { value: "OTRA", label: "Otra" },
];

export const TIPOS_BROTE = [
  { value: "IAD", label: "Infección asociada a dispositivos (IAD)" },
  { value: "IAPMQ", label: "Infección asociada a procedimientos médico-quirúrgicos (IAPMQ)" },
  { value: "MEDICAMENTOS", label: "Asociado a medicamentos o insumos posiblemente contaminados" },
  { value: "OTRO_EVENTO", label: "Otro evento transmisible intrahospitalario" },
];

export const CRITERIOS_CONFIRMACION = [
  {
    value: "1",
    label: "1. Aumento de IAAS con criterios epidemiológicos de tiempo, lugar y persona",
  },
  {
    value: "2",
    label: "2. Confirmación microbiológica de nuevo germen de relevancia epidemiológica",
  },
  { value: "3", label: "3. Confirmación de perfil de resistencia nuevo en la institución" },
];

export const GRUPOS_POBLACIONALES = [
  { value: "NEONATOS", label: "Neonatos" },
  { value: "NINOS", label: "Niños y niñas" },
  { value: "ADULTOS", label: "Adultos" },
  { value: "ADULTOS_MAYORES", label: "Adultos mayores" },
  { value: "GESTANTES", label: "Gestantes" },
];

export const GRUPOS_POBLACIONALES_CASO = [
  { value: "NEONATO", label: "Neonato" },
  { value: "NINO", label: "Niño/a" },
  { value: "ADULTO", label: "Adulto/a" },
  { value: "ADULTO_MAYOR", label: "Adulto mayor" },
  { value: "GESTANTE", label: "Gestante" },
];

export const DISPOSITIVOS = [
  { value: "VENTILADOR_MECANICO", label: "Ventilador mecánico" },
  { value: "SONDA_VESICAL", label: "Sonda vesical" },
  { value: "CATETER_CENTRAL", label: "Catéter central" },
  { value: "NUTRICION_PARENTERAL", label: "Nutrición parenteral" },
  { value: "HEMODIALISIS", label: "Hemodiálisis" },
];

export const CATEGORIAS_MEDIDA = [
  { value: "PRECAUCIONES_ESTANDAR", label: "Precauciones estándar" },
  { value: "HIGIENE_MANOS", label: "Higiene de manos" },
  { value: "AISLAMIENTO", label: "Aislamiento de pacientes" },
  { value: "COHORTIZACION", label: "Cohortización de pacientes" },
  { value: "LIMPIEZA_DESINFECCION", label: "Limpieza y desinfección de equipos y ambiente" },
  { value: "CULTIVOS_TAMIZAJE", label: "Cultivos de tamizaje" },
  { value: "PRACTICAS_SEGURAS_INYECCION", label: "Prácticas seguras de inyección" },
  { value: "CAPACITACION", label: "Capacitación del personal" },
  { value: "VIGILANCIA_ACTIVA", label: "Vigilancia activa / rondas" },
  { value: "OTRO", label: "Otra" },
];

export const ESTADOS_MEDIDA = [
  { value: "PLANIFICADA", label: "Planificada" },
  { value: "IMPLEMENTADA", label: "Implementada" },
  { value: "EN_SEGUIMIENTO", label: "En seguimiento" },
  { value: "FINALIZADA", label: "Finalizada" },
];

export const TIPOS_MUESTRA = [
  "Sangre (hemocultivo)",
  "Orina (urocultivo)",
  "Aspirado traqueal",
  "Secreción de herida",
  "Catéter",
  "Heces",
  "Exudado faríngeo",
  "Líquido cefalorraquídeo",
  "Cultivo de vigilancia / tamizaje (rectal, axilar, inguinal)",
  "Otra",
];

export const TIPOS_DOCUMENTO = [
  { value: "CC", label: "Cédula de ciudadanía" },
  { value: "TI", label: "Tarjeta de identidad" },
  { value: "RC", label: "Registro civil" },
  { value: "CE", label: "Cédula de extranjería" },
  { value: "PA", label: "Pasaporte" },
  { value: "MS", label: "Menor sin identidad" },
];

// CIERRE MVP — un campo vacío o desconocido NO se convierte en infección ni
// en hospitalización por defecto: queda PENDIENTE y visible.
export const CLASIFICACIONES_CASO = [
  { value: "INFECCION", label: "Infección" },
  { value: "COLONIZACION", label: "Colonización" },
  { value: "PENDIENTE", label: "Pendiente de clasificación" },
] as const;

export const ESTADOS_PACIENTE = [
  { value: "HOSPITALIZADO", label: "Hospitalizado" },
  { value: "EGRESADO", label: "Egresado" },
  { value: "FALLECIDO", label: "Fallecido" },
  { value: "PENDIENTE", label: "Pendiente de información" },
] as const;

export function labelClasificacionCaso(value?: string | null): string {
  return CLASIFICACIONES_CASO.find((c) => c.value === value)?.label ?? value ?? "";
}

export function labelEstadoPaciente(value?: string | null): string {
  return ESTADOS_PACIENTE.find((e) => e.value === value)?.label ?? value ?? "";
}

export const DIAS_CIERRE_BROTE = 28; // 4 semanas sin nuevos casos
export const DIAS_PLAZO_UDA = 30; // 30 días para enviar la unidad de análisis al INS
export const HORAS_NOTIFICACION = 24; // notificación inmediata (SITREP 24h)

export function labelEstadoBrote(estado: string): string {
  return ESTADOS_BROTE.find((e) => e.value === estado)?.label ?? estado;
}

export function labelDiagnosticoIaas(value?: string | null): string {
  return DIAGNOSTICOS_IAAS.find((d) => d.value === value)?.label ?? value ?? "";
}

export function labelGrupoPoblacional(value?: string | null): string {
  return (
    [...GRUPOS_POBLACIONALES, ...GRUPOS_POBLACIONALES_CASO].find((g) => g.value === value)?.label ??
    value ??
    ""
  );
}

export function labelTipoSitrep(value: string): string {
  return TIPOS_SITREP.find((t) => t.value === value)?.label ?? value;
}

export function labelServicio(value?: string | null): string {
  return value ?? "";
}

export function labelCategoriaMedida(value: string): string {
  return CATEGORIAS_MEDIDA.find((c) => c.value === value)?.label ?? value;
}

export function labelDispositivo(value: string): string {
  return DISPOSITIVOS.find((d) => d.value === value)?.label ?? value;
}

export function labelTipoBrote(value?: string | null): string {
  return TIPOS_BROTE.find((t) => t.value === value)?.label ?? value ?? "";
}
