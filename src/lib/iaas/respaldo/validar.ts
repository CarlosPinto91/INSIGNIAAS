// ============================================================================
// QUINTA REFORMA — Validación de respaldos SIN modificar la base
// ============================================================================
// Todo archivo seleccionado se trata como una entrada NO CONFIABLE, aunque
// aparentemente proceda de la misma aplicación. La validación es una función
// pura: no escribe en la base de datos.

import {
  CLAVES_NATURALES_UNICAS,
  ENTIDADES_DATOS,
  ETIQUETA_ENTIDAD,
  ESQUEMA_DATOS_VERSION,
  FORMATO_RESPALDO_VERSION,
  RELACIONES_ACTIVAS,
  type NombreEntidad,
} from "./constantes";
import { sha256hex } from "./formato";

export type Compatibilidad = "COMPATIBLE" | "MIGRABLE" | "INCOMPATIBLE";

export interface ProblemaValidacion {
  codigo: string;
  mensaje: string;
  entidad?: string;
  registroId?: string;
}

export interface MigracionPlanificada {
  desde: number;
  hacia: number;
  descripcion: string;
}

export interface ResultadoValidacion {
  valido: boolean;
  compatibilidad: Compatibilidad;
  errores: ProblemaValidacion[];
  advertencias: ProblemaValidacion[];
  migraciones: MigracionPlanificada[];
  conteos: Record<string, number>;
  metadatos: {
    backupId?: string;
    datasetIdOrigen?: string;
    generacionOrigen?: number;
    fechaGeneracion?: string;
    formatoVersion?: number;
    esquemaVersion?: number;
    appVersionGeneradora?: string;
    descripcion?: string;
  };
  archivos: { total: number; bytesTotales: number };
}

// ---------------------------------------------------------------------------
// Mapas de tipos por entidad: [campo, tipo esperado, obligatorio]
// ---------------------------------------------------------------------------
type EspecCampo = {
  campo: string;
  tipo: "string" | "number" | "boolean" | "fecha";
  obligatorio?: boolean;
};

const ESPEC_ENTIDADES: Record<NombreEntidad, EspecCampo[]> = {
  ips: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "codigo", tipo: "string", obligatorio: true },
    { campo: "nombre", tipo: "string", obligatorio: true },
    { campo: "municipio", tipo: "string", obligatorio: true },
    { campo: "nivel", tipo: "string" },
    { campo: "caracter", tipo: "string" },
    { campo: "tieneUci", tipo: "boolean" },
    { campo: "activo", tipo: "boolean" },
  ],
  brotes: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "codigo", tipo: "string", obligatorio: true },
    { campo: "ipsId", tipo: "string", obligatorio: true },
    { campo: "estado", tipo: "string", obligatorio: true },
    { campo: "esPseudobrote", tipo: "boolean" },
    { campo: "numeroExpuestos", tipo: "number" },
    { campo: "fechaIdentificacion", tipo: "fecha" },
    { campo: "fechaNotificacion", tipo: "fecha" },
    { campo: "fechaInicio", tipo: "fecha" },
    { campo: "fechaCierre", tipo: "fecha" },
  ],
  casos: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "nombres", tipo: "string", obligatorio: true },
    { campo: "fuente", tipo: "string", obligatorio: true },
    { campo: "tipoClasificacion", tipo: "string", obligatorio: true },
    { campo: "estadoPaciente", tipo: "string", obligatorio: true },
    { campo: "edad", tipo: "number" },
    { campo: "semanaEpidemiologica", tipo: "number" },
    { campo: "esCasoIndice", tipo: "boolean" },
    { campo: "anulado", tipo: "boolean" },
    { campo: "fechaNacimiento", tipo: "fecha" },
    { campo: "fechaInicioSintomas", tipo: "fecha" },
    { campo: "fechaDefuncion", tipo: "fecha" },
  ],
  aislamientos: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "casoId", tipo: "string", obligatorio: true },
    { campo: "microorganismo", tipo: "string", obligatorio: true },
    { campo: "estadoEvaluacion", tipo: "string", obligatorio: true },
    { campo: "fechaTomaMuestra", tipo: "fecha" },
    { campo: "evaluadoEn", tipo: "fecha" },
  ],
  sitreps: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "broteId", tipo: "string", obligatorio: true },
    { campo: "tipo", tipo: "string", obligatorio: true },
    { campo: "enviado", tipo: "boolean" },
    { campo: "fechaGenerado", tipo: "fecha" },
    { campo: "fechaEnvio", tipo: "fecha" },
  ],
  medidas: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "broteId", tipo: "string", obligatorio: true },
    { campo: "categoria", tipo: "string", obligatorio: true },
    { campo: "descripcion", tipo: "string", obligatorio: true },
    { campo: "estado", tipo: "string", obligatorio: true },
    { campo: "cumplido", tipo: "boolean" },
  ],
  checklist: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "broteId", tipo: "string", obligatorio: true },
    { campo: "componente", tipo: "number", obligatorio: true },
    { campo: "completado", tipo: "boolean" },
  ],
  udas: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "casoId", tipo: "string", obligatorio: true },
    { campo: "broteId", tipo: "string", obligatorio: true },
    { campo: "clasificacion", tipo: "string", obligatorio: true },
  ],
  trazabilidades: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "broteId", tipo: "string", obligatorio: true },
    { campo: "tipo", tipo: "string", obligatorio: true },
    { campo: "nombre", tipo: "string", obligatorio: true },
  ],
  reportesEmitidos: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "tipo", tipo: "string", obligatorio: true },
    { campo: "titulo", tipo: "string", obligatorio: true },
    { campo: "nombreArchivo", tipo: "string", obligatorio: true },
    { campo: "mimeType", tipo: "string", obligatorio: true },
    { campo: "tamanoBytes", tipo: "number", obligatorio: true },
    { campo: "contenidoB64", tipo: "string", obligatorio: true },
    { campo: "checksumSha256", tipo: "string", obligatorio: true },
    { campo: "estado", tipo: "string", obligatorio: true },
    { campo: "emitidoPor", tipo: "string", obligatorio: true },
    { campo: "version", tipo: "number", obligatorio: true },
    { campo: "generacion", tipo: "number", obligatorio: true },
  ],
  auditoria: [
    { campo: "id", tipo: "string", obligatorio: true },
    { campo: "operacionId", tipo: "string", obligatorio: true },
    { campo: "entidad", tipo: "string", obligatorio: true },
    { campo: "tipoOperacion", tipo: "string", obligatorio: true },
    { campo: "responsable", tipo: "string", obligatorio: true },
    { campo: "procedencia", tipo: "string", obligatorio: true },
    { campo: "generacion", tipo: "number", obligatorio: true },
    { campo: "resultado", tipo: "string", obligatorio: true },
    { campo: "createdAt", tipo: "fecha", obligatorio: true },
  ],
};

const CAMPOS_CONOCIDOS: Record<NombreEntidad, Set<string>> = {
  ips: new Set([
    "id",
    "codigo",
    "nombre",
    "municipio",
    "departamento",
    "nivel",
    "caracter",
    "tieneUci",
    "activo",
    "createdAt",
    "updatedAt",
  ]),
  brotes: new Set([
    "id",
    "codigo",
    "ipsId",
    "estado",
    "fechaIdentificacion",
    "fechaNotificacion",
    "fechaInicio",
    "fechaUltimoCaso",
    "fechaCierre",
    "servicioPrincipal",
    "serviciosAfectados",
    "microorganismo",
    "tipoMicroorganismo",
    "perfilResistencia",
    "tipoMuestra",
    "tipoBrote",
    "criterioConfirmacion",
    "esPseudobrote",
    "grupoPoblacional",
    "numeroExpuestos",
    "definicionCaso",
    "hipotesis",
    "hipotesisEstado",
    "notas",
    "anulado",
    "motivoAnulacion",
    "anuladoAt",
    "anuladoPor",
    "createdAt",
    "updatedAt",
  ]),
  casos: new Set([
    "id",
    "broteId",
    "ipsId",
    "sivigilaId",
    "semanaEpidemiologica",
    "fuente",
    "nombres",
    "apellidos",
    "tipoDocumento",
    "numeroDocumento",
    "fechaNacimiento",
    "edad",
    "unidadEdad",
    "sexo",
    "grupoPoblacional",
    "municipioResidencia",
    "servicioDiagnostico",
    "servicio48h",
    "fechaIngresoIps",
    "fechaIngresoServicio",
    "diagnosticoBase",
    "fechaInicioSintomas",
    "fechaTomaMuestra",
    "microorganismo",
    "tipoMuestra",
    "diagnosticoIaas",
    "tipoClasificacion",
    "clasificacionIaas",
    "esCasoIndice",
    "esCasoPrimario",
    "perfilResistencia",
    "procedimientosInvasivos",
    "dispositivos",
    "medicamentosComunes",
    "antibioticos",
    "comorbilidades",
    "estadoPaciente",
    "fechaDefuncion",
    "anulado",
    "motivoAnulacion",
    "anuladoAt",
    "anuladoPor",
    "notas",
    "createdAt",
    "updatedAt",
  ]),
  aislamientos: new Set([
    "id",
    "casoId",
    "microorganismo",
    "metodoIdentificacion",
    "tipoMuestra",
    "fechaTomaMuestra",
    "servicio",
    "numeroAislamiento",
    "susceptibilidad",
    "pruebasDocumentadas",
    "mecanismoResistencia",
    "estadoEvaluacion",
    "reglasActivadas",
    "requisitosPendientes",
    "advertencias",
    "versionReglas",
    "evaluadoEn",
    "evaluadoPor",
    "remisionPorBrote",
    "registroEnvio",
    "notas",
    "createdAt",
    "updatedAt",
  ]),
  sitreps: new Set([
    "id",
    "broteId",
    "tipo",
    "fechaGenerado",
    "fechaEnvio",
    "enviado",
    "destinatario",
    "contenido",
    "notas",
    "createdAt",
    "updatedAt",
  ]),
  medidas: new Set([
    "id",
    "broteId",
    "categoria",
    "descripcion",
    "responsable",
    "fechaInicio",
    "fechaFin",
    "estado",
    "efectividad",
    "metodoVerificacion",
    "cumplido",
    "createdAt",
    "updatedAt",
  ]),
  checklist: new Set(["id", "broteId", "componente", "completado", "fechaCompletado", "notas"]),
  udas: new Set([
    "id",
    "casoId",
    "broteId",
    "clasificacion",
    "cuadroClinico",
    "fechaProbableExposicion",
    "aislamientos",
    "antibiograma",
    "antibioticosDetalle",
    "antibioticoInicio",
    "antibioticoFin",
    "envioAislamientoIns",
    "causasDefuncion",
    "analisis",
    "fechaEnvio",
    "createdAt",
    "updatedAt",
  ]),
  trazabilidades: new Set([
    "id",
    "broteId",
    "tipo",
    "nombre",
    "lote",
    "marcaFabricante",
    "fechaVencimiento",
    "proveedor",
    "casosReciben",
    "observaciones",
    "createdAt",
    "updatedAt",
  ]),
  reportesEmitidos: new Set([
    "id",
    "tipo",
    "referenciaId",
    "referenciaTipo",
    "referenciaEtiqueta",
    "broteCodigo",
    "titulo",
    "nombreArchivo",
    "mimeType",
    "tamanoBytes",
    "contenidoB64",
    "checksumSha256",
    "instantanea",
    "version",
    "rectificaAId",
    "estado",
    "motivoAnulacion",
    "emitidoPor",
    "generacion",
    "createdAt",
  ]),
  auditoria: new Set([
    "id",
    "operacionId",
    "entidad",
    "registroId",
    "registroEtiqueta",
    "broteId",
    "broteCodigo",
    "tipoOperacion",
    "campos",
    "motivo",
    "responsable",
    "procedencia",
    "generacion",
    "resultado",
    "detalleError",
    "createdAt",
  ]),
};

function esFechaValida(v: unknown): boolean {
  if (typeof v !== "string" || v.trim() === "") return false;
  const d = new Date(v);
  return !isNaN(d.getTime());
}

/**
 * Valida un objeto de respaldo (ya parseado de JSON). NO escribe nada.
 * Los ERRORES impiden continuar; las ADVERTENCIAS explican su efecto y
 * pueden permitir continuar.
 */
export function validarRespaldo(crudo: unknown): ResultadoValidacion {
  const errores: ProblemaValidacion[] = [];
  const advertencias: ProblemaValidacion[] = [];
  const migraciones: MigracionPlanificada[] = [];

  const resultado: ResultadoValidacion = {
    valido: false,
    compatibilidad: "INCOMPATIBLE",
    errores,
    advertencias,
    migraciones,
    conteos: {},
    metadatos: {},
    archivos: { total: 0, bytesTotales: 0 },
  };

  // --- Estructura raíz -----------------------------------------------------
  if (typeof crudo !== "object" || crudo === null || Array.isArray(crudo)) {
    errores.push({
      codigo: "ESTRUCTURA_RAIZ",
      mensaje: "El archivo no es un objeto JSON de respaldo válido.",
    });
    return resultado;
  }
  const obj = crudo as Record<string, unknown>;

  const leerVersionFormato = () => {
    if (obj.formato === undefined || typeof obj.formato !== "object" || obj.formato === null) {
      errores.push({
        codigo: "FALTA_FORMATO",
        mensaje: "Falta el bloque 'formato' del contenedor.",
      });
      return null;
    }
    const formato = obj.formato as Record<string, unknown>;
    if (formato.tipo !== "vigiaas-respaldo") {
      errores.push({
        codigo: "TIPO_FORMATO",
        mensaje: `El tipo de contenedor '${String(formato.tipo)}' no es 'vigiaas-respaldo'.`,
      });
      return null;
    }
    const versionFormato = Number(formato.version);
    if (!Number.isInteger(versionFormato) || versionFormato < 1) {
      errores.push({
        codigo: "VERSION_FORMATO_INVALIDA",
        mensaje: "La versión del formato de respaldo no es un entero válido.",
      });
      return null;
    }

    // --- Versiones: futura incompatible, antigua con migración documentada ----
    if (versionFormato > FORMATO_RESPALDO_VERSION) {
      errores.push({
        codigo: "VERSION_FUTURA",
        mensaje: `El respaldo usa la versión ${versionFormato} del formato y esta aplicación solo comprende hasta la ${FORMATO_RESPALDO_VERSION}. La restauración se detiene SIN modificar la base.`,
      });
      return null;
    }
    if (versionFormato < FORMATO_RESPALDO_VERSION) {
      // v1 es la primera versión: no existe ruta de migración documentada
      errores.push({
        codigo: "VERSION_ANTIGUA_SIN_MIGRACION",
        mensaje: `El respaldo usa la versión ${versionFormato} del formato y no hay una migración documentada hacia la ${FORMATO_RESPALDO_VERSION}.`,
      });
      return null;
    }
    return versionFormato;
  };

  const versionLeida = leerVersionFormato();
  if (versionLeida === null) return resultado;
  const versionFormato = versionLeida;

  resultado.compatibilidad = "COMPATIBLE";

  // --- Metadatos ------------------------------------------------------------
  if (typeof obj.metadatos !== "object" || obj.metadatos === null) {
    errores.push({
      codigo: "FALTAN_METADATOS",
      mensaje: "Falta el bloque 'metadatos' del respaldo.",
    });
    return resultado;
  }
  const meta = obj.metadatos as Record<string, unknown>;
  function validarMetadatos() {
    resultado.metadatos = {
      backupId: typeof meta.backupId === "string" ? meta.backupId : undefined,
      datasetIdOrigen: typeof meta.datasetIdOrigen === "string" ? meta.datasetIdOrigen : undefined,
      generacionOrigen:
        typeof meta.generacionOrigen === "number" ? meta.generacionOrigen : undefined,
      fechaGeneracion: typeof meta.fechaGeneracion === "string" ? meta.fechaGeneracion : undefined,
      formatoVersion: versionFormato,
      esquemaVersion: typeof meta.esquemaVersion === "number" ? meta.esquemaVersion : undefined,
      appVersionGeneradora:
        typeof meta.appVersionGeneradora === "string" ? meta.appVersionGeneradora : undefined,
      descripcion: typeof meta.descripcion === "string" ? meta.descripcion : undefined,
    };
    if (!resultado.metadatos.backupId)
      errores.push({
        codigo: "FALTA_BACKUP_ID",
        mensaje: "El respaldo no tiene identificador de respaldo (backupId).",
      });
    if (!resultado.metadatos.datasetIdOrigen)
      errores.push({
        codigo: "FALTA_DATASET_ID",
        mensaje: "El respaldo no declara el identificador del conjunto de datos de origen.",
      });
    if (!esFechaValida(meta.fechaGeneracion))
      errores.push({
        codigo: "FECHA_GENERACION_INVALIDA",
        mensaje: "La fecha de generación del respaldo no es válida.",
      });
    if (typeof meta.esquemaVersion !== "number") {
      errores.push({
        codigo: "FALTA_ESQUEMA_VERSION",
        mensaje: "El respaldo no declara la versión del esquema de datos.",
      });
    } else if (meta.esquemaVersion > ESQUEMA_DATOS_VERSION) {
      errores.push({
        codigo: "ESQUEMA_FUTURO",
        mensaje: `El respaldo fue generado con esquema de datos versión ${meta.esquemaVersion} y esta aplicación comprende hasta la ${ESQUEMA_DATOS_VERSION}.`,
      });
    } else if (meta.esquemaVersion < ESQUEMA_DATOS_VERSION) {
      migraciones.push({
        desde: meta.esquemaVersion,
        hacia: ESQUEMA_DATOS_VERSION,
        descripcion:
          "Migración documentada de esquema aplicada sobre una copia de trabajo durante la restauración (los campos nuevos toman valores por defecto; el archivo original se conserva).",
      });
      resultado.compatibilidad = "MIGRABLE";
    }
  }
  validarMetadatos();

  // --- Datos ----------------------------------------------------------------
  if (typeof obj.datos !== "object" || obj.datos === null) {
    errores.push({ codigo: "FALTAN_DATOS", mensaje: "Falta el bloque 'datos' del respaldo." });
    return resultado;
  }
  const datos = obj.datos as Record<string, unknown>;

  function validarEntidadesConocidas() {
    // Entidades desconocidas → incompatibles (no se ignoran silenciosamente)
    const clavesConocidas = new Set<string>(["metaDataset", ...ENTIDADES_DATOS]);
    for (const clave of Object.keys(datos)) {
      if (!clavesConocidas.has(clave)) {
        errores.push({
          codigo: "ENTIDAD_DESCONOCIDA",
          mensaje: `El bloque 'datos' contiene la colección '${clave}' que esta versión no sabe interpretar.`,
        });
      }
    }
  }
  validarEntidadesConocidas();

  // Colecciones presentes y como arreglos
  const colecciones: Partial<Record<NombreEntidad, Record<string, unknown>[]>> = {};
  const esquemaRespaldo = typeof meta.esquemaVersion === "number" ? meta.esquemaVersion : 0;
  function leerColecciones() {
    for (const nombre of ENTIDADES_DATOS) {
      const valor = datos[nombre];
      if (valor === undefined) {
        // Migración v1→v2: la colección 'aislamientos' no existía en el esquema v1;
        // se interpreta como vacía (la migración ya se anunció arriba como MIGRABLE).
        if (nombre === "aislamientos" && esquemaRespaldo < 2) {
          colecciones[nombre] = [];
          resultado.conteos[nombre] = 0;
          continue;
        }
        errores.push({
          codigo: "FALTA_COLECCION",
          mensaje: `Falta la colección '${nombre}' en el bloque de datos.`,
        });
        continue;
      }
      if (!Array.isArray(valor)) {
        errores.push({
          codigo: "COLECCION_INVALIDA",
          mensaje: `La colección '${nombre}' no es un arreglo.`,
        });
        continue;
      }
      colecciones[nombre] = valor as Record<string, unknown>[];
      resultado.conteos[nombre] = (valor as unknown[]).length;
    }
  }
  leerColecciones();

  function validarOrigen() {
    // metaDataset embebido
    if (typeof datos.metaDataset === "object" && datos.metaDataset !== null) {
      const md = datos.metaDataset as Record<string, unknown>;
      if (typeof md.datasetId !== "string" || md.datasetId === "") {
        advertencias.push({
          codigo: "META_DATASET_INCOMPLETO",
          mensaje:
            "El metadato del conjunto embebido no declara datasetId; se conservará el actual.",
        });
      }
    } else {
      advertencias.push({
        codigo: "SIN_META_DATASET",
        mensaje: "El respaldo no incluye metadatos del conjunto embebidos.",
      });
    }
  }
  validarOrigen();

  function validarCampos() {
    // --- Tipos, campos obligatorios, fechas, campos desconocidos --------------
    for (const nombre of ENTIDADES_DATOS) {
      const regs = colecciones[nombre];
      if (!regs) continue;
      const espec = ESPEC_ENTIDADES[nombre];
      const conocidos = CAMPOS_CONOCIDOS[nombre];
      const desconocidosPorCampo = new Map<string, number>();
      const validarRegistro = (reg: Record<string, unknown>, etiqueta: string) => {
        for (const esp of espec) {
          const v = reg[esp.campo];
          if (v === null || v === undefined) {
            if (esp.obligatorio) {
              errores.push({
                codigo: "CAMPO_OBLIGATORIO",
                entidad: nombre,
                mensaje: `${etiqueta}: falta el campo obligatorio '${esp.campo}'.`,
              });
            }
            continue;
          }
          validarTipoCampo(esp, v, etiqueta);
        }
      };

      const validarTipoCampo = (esp: (typeof espec)[number], v: unknown, etiqueta: string) => {
        switch (esp.tipo) {
          case "string":
            if (typeof v !== "string") {
              errores.push({
                codigo: "TIPO_INVALIDO",
                entidad: nombre,
                mensaje: `${etiqueta}: el campo '${esp.campo}' debe ser texto y es ${typeof v}. No se convierten valores desconocidos.`,
              });
            }
            break;
          case "number":
            if (typeof v !== "number" || !Number.isFinite(v)) {
              errores.push({
                codigo: "TIPO_INVALIDO",
                entidad: nombre,
                mensaje: `${etiqueta}: el campo '${esp.campo}' debe ser numérico y es '${typeof v}'. No se convierte null en cero ni texto en número.`,
              });
            }
            break;
          case "boolean":
            if (typeof v !== "boolean") {
              errores.push({
                codigo: "TIPO_INVALIDO",
                entidad: nombre,
                mensaje: `${etiqueta}: el campo '${esp.campo}' debe ser booleano.`,
              });
            }
            break;
          case "fecha":
            if (!esFechaValida(v)) {
              errores.push({
                codigo: "FECHA_INVALIDA",
                entidad: nombre,
                mensaje: `${etiqueta}: el campo '${esp.campo}' no es una fecha ISO válida ('${String(v)}').`,
              });
            }
            break;
        }
      };

      for (let i = 0; i < regs.length; i++) {
        const reg = regs[i];
        const etiqueta = `${ETIQUETA_ENTIDAD[nombre]} · registro ${i + 1}`;
        validarRegistro(reg, etiqueta);
        for (const clave of Object.keys(reg)) {
          if (!conocidos.has(clave)) {
            desconocidosPorCampo.set(clave, (desconocidosPorCampo.get(clave) ?? 0) + 1);
          }
        }
      }
      for (const [campo, n] of desconocidosPorCampo) {
        advertencias.push({
          codigo: "CAMPOS_DESCONOCIDOS",
          entidad: nombre,
          mensaje: `${ETIQUETA_ENTIDAD[nombre]}: el campo '${campo}' aparece en ${n} registro(s) y no existe en esta versión del esquema; se descartará de forma documentada (migración v1).`,
        });
      }
    }
  }
  validarCampos();

  function validarUnicidad() {
    // --- Identificadores únicos por alcance del modelo -------------------------
    for (const nombre of ENTIDADES_DATOS) {
      const regs = colecciones[nombre];
      if (!regs) continue;
      const vistos = new Set<string>();
      for (let i = 0; i < regs.length; i++) {
        const id = regs[i].id;
        if (typeof id !== "string" || id === "") continue;
        if (vistos.has(id)) {
          errores.push({
            codigo: "ID_DUPLICADO",
            entidad: nombre,
            registroId: id,
            mensaje: `${ETIQUETA_ENTIDAD[nombre]}: el identificador '${id}' está duplicado (registros ${[
              ...regs.keys(),
            ]
              .filter((j) => regs[j].id === id)
              .map((j) => j + 1)
              .join(
                ", ",
              )}). El respaldo se RECHAZA antes de escribir para evitar sobrescritura silenciosa.`,
          });
        }
        vistos.add(id);
      }
      const validarClavesNaturales = () => {
        // Claves naturales únicas
        const naturales = CLAVES_NATURALES_UNICAS[nombre];
        if (naturales) {
          for (const clave of naturales) {
            const vistosClave = new Map<string, number>();
            for (const reg of regs) {
              const v = reg[clave];
              if (typeof v === "string" && v !== "") {
                vistosClave.set(v, (vistosClave.get(v) ?? 0) + 1);
              }
            }
            for (const [valor, n] of vistosClave) {
              if (n > 1) {
                errores.push({
                  codigo: "CLAVE_NATURAL_DUPLICADA",
                  entidad: nombre,
                  mensaje: `${ETIQUETA_ENTIDAD[nombre]}: la clave natural '${clave}' = '${valor}' aparece ${n} veces. El respaldo se rechaza.`,
                });
              }
            }
          }
        }
      };

      validarClavesNaturales();
    }
  }
  validarUnicidad();

  function validarRelaciones() {
    // --- Relaciones activas vs. referencias históricas -------------------------
    const idsPorEntidad = new Map<NombreEntidad, Set<string>>();
    for (const nombre of ENTIDADES_DATOS) {
      idsPorEntidad.set(
        nombre,
        new Set((colecciones[nombre] ?? []).map((r) => String(r.id ?? "")).filter((s) => s !== "")),
      );
    }
    for (const rel of RELACIONES_ACTIVAS) {
      const regs = colecciones[rel.entidad] ?? [];
      const objetivos = idsPorEntidad.get(rel.objetivo) ?? new Set<string>();
      for (let i = 0; i < regs.length; i++) {
        const v = regs[i][rel.campo];
        if (v === null || v === undefined || v === "") continue; // relación opcional
        if (!objetivos.has(String(v))) {
          errores.push({
            codigo: "RELACION_ACTIVA_INVALIDA",
            entidad: rel.entidad,
            registroId: String(regs[i].id ?? ""),
            mensaje: `${ETIQUETA_ENTIDAD[rel.entidad]} · registro ${i + 1}: el vínculo activo ${rel.campo}='${String(v)}' no existe en ${ETIQUETA_ENTIDAD[rel.objetivo]}.`,
          });
        }
      }
    }
  }
  validarRelaciones();

  // Reportes emitidos: sus referencias son HISTÓRICAS y pueden apuntar a
  // registros que ya no están activos, SIEMPRE que conserven su instantánea.
  const reportes = colecciones.reportesEmitidos ?? [];
  function validarReferenciasHistoricas() {
    for (let i = 0; i < reportes.length; i++) {
      const rep = reportes[i];
      const tieneInstantanea =
        typeof rep.instantanea === "string" &&
        rep.instantanea.trim() !== "" &&
        rep.instantanea.trim() !== "{}";
      if (rep.referenciaId && !tieneInstantanea) {
        advertencias.push({
          codigo: "REPORTE_SIN_INSTANTANEA",
          entidad: "reportesEmitidos",
          registroId: String(rep.id ?? ""),
          mensaje: `Reporte emitido '${String(rep.titulo ?? rep.id)}': referencia histórica sin instantánea verificable; permanecerá identificado como histórico sin cifras reconstruidas.`,
        });
      }
    }
  }
  validarReferenciasHistoricas();

  function validarManifiesto() {
    // --- Manifiesto: correspondencia con el contenido ---------------------------
    if (typeof obj.manifiesto !== "object" || obj.manifiesto === null) {
      advertencias.push({
        codigo: "SIN_MANIFIESTO",
        mensaje: "El respaldo no incluye manifiesto; no se pudo contrastar conteos declarados.",
      });
    } else {
      const man = obj.manifiesto as Record<string, unknown>;
      const validarConteosManifiesto = () => {
        if (typeof man.conteos === "object" && man.conteos !== null) {
          for (const [entidad, declarado] of Object.entries(
            man.conteos as Record<string, unknown>,
          )) {
            const real =
              resultado.conteos[entidad] ??
              (entidad === "archivos"
                ? Array.isArray(obj.archivos)
                  ? obj.archivos.length
                  : 0
                : undefined);
            if (typeof declarado === "number" && typeof real === "number" && declarado !== real) {
              errores.push({
                codigo: "MANIFIESTO_CONTEO",
                entidad,
                mensaje: `El manifiesto declara ${declarado} registros de '${entidad}' pero el contenido trae ${real}.`,
              });
            }
          }
        }
      };

      validarConteosManifiesto();
      if (typeof man.checksumGlobalSha256 === "string" && man.checksumGlobalSha256 !== "") {
        const recalculado = sha256hex(JSON.stringify(datos));
        if (recalculado !== man.checksumGlobalSha256) {
          errores.push({
            codigo: "CHECKSUM_DATOS",
            mensaje:
              "El resumen del bloque de datos no coincide con el manifiesto: el contenido fue alterado o está corrupto.",
          });
        }
      }
    }
  }
  validarManifiesto();

  function validarArchivos() {
    // --- Archivos declarados vs. incluidos --------------------------------------
    const archivosCrudos = obj.archivos;
    if (!Array.isArray(archivosCrudos)) {
      if (reportes.length > 0) {
        errores.push({
          codigo: "FALTAN_ARCHIVOS",
          mensaje: "El respaldo declara reportes emitidos pero no incluye el bloque de archivos.",
        });
      }
    } else {
      resultado.archivos.total = archivosCrudos.length;
      const idsReportes = new Set(reportes.map((r) => String(r.id ?? "")));
      const idsArchivos = new Set<string>();
      const validarContenidoArchivo = (a: Record<string, unknown>, id: string) => {
        const b64 = typeof a.contenidoB64 === "string" ? a.contenidoB64 : "";
        if (b64 === "") {
          errores.push({
            codigo: "ARCHIVO_VACIO",
            mensaje: `El archivo '${String(a.nombreArchivo ?? id)}' está declarado sin contenido (no es un respaldo completo).`,
          });
          return;
        }
        let bytes: Buffer;
        try {
          bytes = Buffer.from(b64, "base64");
        } catch {
          errores.push({
            codigo: "ARCHIVO_CORRUPTO",
            mensaje: `El archivo '${String(a.nombreArchivo ?? id)}' tiene una codificación base64 inválida.`,
          });
          return;
        }
        resultado.archivos.bytesTotales += bytes.length;
        const checksum = sha256hex(bytes);
        if (
          typeof a.checksumSha256 === "string" &&
          a.checksumSha256 !== "" &&
          checksum !== a.checksumSha256
        ) {
          errores.push({
            codigo: "ARCHIVO_CHECKSUM",
            mensaje: `El archivo '${String(a.nombreArchivo ?? id)}' no coincide con su resumen declarado: contenido alterado o corrupto.`,
          });
        }
        if (typeof a.tamanoBytes === "number" && a.tamanoBytes !== bytes.length) {
          errores.push({
            codigo: "ARCHIVO_TAMANO",
            mensaje: `El archivo '${String(a.nombreArchivo ?? id)}' declara ${a.tamanoBytes} bytes pero contiene ${bytes.length}.`,
          });
        }
      };

      for (let i = 0; i < archivosCrudos.length; i++) {
        const a = archivosCrudos[i] as Record<string, unknown>;
        const id = String(a.id ?? "");
        if (idsArchivos.has(id)) {
          errores.push({
            codigo: "ARCHIVO_DUPLICADO",
            mensaje: `El bloque de archivos contiene el id '${id}' más de una vez.`,
          });
        }
        idsArchivos.add(id);
        if (!idsReportes.has(id)) {
          advertencias.push({
            codigo: "ARCHIVO_SIN_REPORTE",
            mensaje: `El archivo '${String(a.nombreArchivo ?? id)}' no corresponde a ningún reporte emitido declarado.`,
          });
        }
        validarContenidoArchivo(a, id);
      }
      function validarArchivosDeReportes() {
        // Todo reporte emitido debe tener su archivo incluido
        for (const rep of reportes) {
          const id = String(rep.id ?? "");
          if (id !== "" && !idsArchivos.has(id)) {
            errores.push({
              codigo: "REPORTE_SIN_ARCHIVO",
              entidad: "reportesEmitidos",
              registroId: id,
              mensaje: `El reporte emitido '${String(rep.titulo ?? id)}' declara un archivo que NO viene incluido en el respaldo.`,
            });
          }
        }
      }
      validarArchivosDeReportes();
    }
  }
  validarArchivos();

  resultado.valido = errores.length === 0;
  return resultado;
}
