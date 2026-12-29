import { parsearFecha, toStringOrNull } from "./api-helpers";

export const CAMPOS_FECHA_FILA = [
  "fechaNacimiento",
  "fechaIngresoIps",
  "fechaIngresoServicio",
  "fechaInicioSintomas",
  "fechaTomaMuestra",
  "fechaDefuncion",
] as const;
export const ETIQUETAS_FECHA: Record<string, string> = {
  fechaNacimiento: "Fecha de nacimiento",
  fechaIngresoIps: "Fecha de ingreso a la IPS",
  fechaIngresoServicio: "Fecha de ingreso al servicio",
  fechaInicioSintomas: "Fecha de inicio de síntomas",
  fechaTomaMuestra: "Fecha de toma de muestra",
  fechaDefuncion: "Fecha de defunción",
};
const ETIQUETAS_VARIABLE: Record<string, string> = {
  ...ETIQUETAS_FECHA,
  nombres: "Nombres del paciente",
  numeroDocumento: "Número de documento",
  sivigilaId: "ID del sistema de vigilancia",
  tipoClasificacion: "Clasificación del caso",
  microorganismo: "Microorganismo",
  edad: "Edad",
  estadoPaciente: "Estado del paciente",
};
export type CategoriaCalidad =
  | "DATOS_INCOMPLETOS"
  | "FECHAS"
  | "DUPLICADOS"
  | "CLASIFICACION"
  | "OTROS";
export interface VariableCalidad {
  campo: string;
  etiqueta: string;
  tipo: "Fecha" | "Clasificación clínica" | "Número" | "Texto";
  columna: string | null;
  valor: string;
  fechaInterpretada: string | null;
  generado?: boolean;
}
export interface HallazgoCalidad {
  fila: number;
  campo: string;
  nivel: "ERROR" | "ADVERTENCIA";
  categoria: CategoriaCalidad;
  mensaje: string;
  variables: VariableCalidad[];
  accion: string;
  filaSeOmitira: boolean;
}
export interface InformeCalidad {
  totalFilas: number;
  filasOmitidas: number;
  filasConAdvertencias: number;
  filasSinHallazgos: number;
  clasificacionesPendientes: number;
  totalHallazgos: number;
  hallazgos: HallazgoCalidad[];
  limiteHallazgos: number;
  porCategoria: Record<CategoriaCalidad, number>;
  camposSinEvaluar: string[];
  mapeoAplicado: Record<string, string>;
  clasificacionDefault: string;
  prefijoAplicado: string;
}
export interface CasoConciliacion {
  sivigilaId: string | null;
  fuente: string;
  numeroDocumento: string | null;
  fechaInicioSintomas: Date | null;
  microorganismo: string | null;
}
export function numeroFila(fila: Record<string, unknown>, indice: number) {
  return typeof fila.__rowNum__ === "number" ? fila.__rowNum__ + 1 : indice + 2;
}
export function normalizarClasificacionImportada(v: string | null, defecto: string): string {
  if (!v) return defecto;
  const s = v.trim().toUpperCase();
  if (s.startsWith("INF")) return "INFECCION";
  if (s.startsWith("COL")) return "COLONIZACION";
  return "PENDIENTE";
}
function normalizarTextoClave(v: string | null): string {
  return (v ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}
function fechaIsoDia(d: Date | null): string {
  return d && !isNaN(d.getTime()) ? d.toISOString().slice(0, 10) : "";
}
export function claveCompuesta(
  doc: string | null,
  fecha: Date | null,
  micro: string | null,
): string {
  return `${normalizarTextoClave(doc)}|${fechaIsoDia(fecha)}|${normalizarTextoClave(micro)}`;
}
export function claveLegible(doc: string | null, fecha: Date | null, micro: string | null): string {
  return `documento ${doc?.trim() || "(sin documento)"} · ${fechaIsoDia(fecha) || "(sin fecha de síntomas)"} · ${micro?.trim() || "(sin microorganismo)"}`;
}

/** Solo lectura. Los errores coinciden con las omisiones del importador; las advertencias requieren revisión humana. */
export function analizarCalidad(
  filas: Record<string, unknown>[],
  mapeo: Record<string, string>,
  existentes: CasoConciliacion[],
  opciones: { clasificacionDefault?: string; prefijo?: string; ahora?: Date } = {},
): InformeCalidad {
  const defecto = ["INFECCION", "COLONIZACION", "PENDIENTE"].includes(
    opciones.clasificacionDefault ?? "",
  )
    ? opciones.clasificacionDefault!
    : "PENDIENTE";
  const informe: InformeCalidad = {
    totalFilas: filas.length,
    filasOmitidas: 0,
    filasConAdvertencias: 0,
    filasSinHallazgos: 0,
    clasificacionesPendientes: 0,
    totalHallazgos: 0,
    hallazgos: [],
    limiteHallazgos: 200,
    porCategoria: { DATOS_INCOMPLETOS: 0, FECHAS: 0, DUPLICADOS: 0, CLASIFICACION: 0, OTROS: 0 },
    camposSinEvaluar: [
      ...CAMPOS_FECHA_FILA,
      "nombres",
      "numeroDocumento",
      "sivigilaId",
      "tipoClasificacion",
      "microorganismo",
    ].filter((campo) => !mapeo[campo]),
    mapeoAplicado: { ...mapeo },
    clasificacionDefault: defecto,
    prefijoAplicado: opciones.prefijo?.trim() ?? "",
  };
  const ids = new Set(
    existentes.flatMap((c) => (c.sivigilaId ? [c.sivigilaId.trim().toLowerCase()] : [])),
  );
  const episodios = new Set(
    existentes
      .filter((c) => c.fuente === "SIVIGILA" && c.numeroDocumento?.trim())
      .map((c) => claveCompuesta(c.numeroDocumento, c.fechaInicioSintomas, c.microorganismo)),
  );
  const idsArchivo = new Map<string, number>(),
    episodiosArchivo = new Map<string, number>();
  const hoy = (opciones.ahora ?? new Date()).toISOString().slice(0, 10);
  filas.forEach((fila, indice) => {
    const n = numeroFila(fila, indice);
    const val = (campo: string) => (mapeo[campo] ? fila[mapeo[campo]] : null);
    const txt = (campo: string) => toStringOrNull(val(campo));
    const hallazgos: HallazgoCalidad[] = [];
    const add = (
      campo: string,
      categoria: CategoriaCalidad,
      mensaje: string,
      nivel: HallazgoCalidad["nivel"] = "ADVERTENCIA",
      accion?: string,
    ) => {
      const variables: VariableCalidad[] = campo.split(" / ").map((c) => {
        const esFecha = c in ETIQUETAS_FECHA;
        const raw = val(c);
        const valorParaInforme = () =>
          c === "sivigilaId" && !txt(c) && opciones.prefijo?.trim()
            ? `${opciones.prefijo.trim()}-${indice + 1}`
            : raw instanceof Date
              ? isNaN(raw.getTime())
                ? "Fecha inválida"
                : raw.toISOString()
              : (txt(c) ?? "Sin dato");

        const parsed = esFecha ? parsearFecha(raw) : null;
        const iso = parsed?.estado === "ok" ? fechaIsoDia(parsed.fecha) : null;
        return {
          campo: c,
          etiqueta: ETIQUETAS_VARIABLE[c] ?? c,
          tipo: esFecha
            ? "Fecha"
            : c === "tipoClasificacion"
              ? "Clasificación clínica"
              : c === "edad"
                ? "Número"
                : "Texto",
          columna: mapeo[c] || null,
          valor: valorParaInforme(),
          generado: c === "sivigilaId" && !txt(c) && Boolean(opciones.prefijo?.trim()),
          fechaInterpretada: iso ? iso.split("-").reverse().join("/") : null,
        };
      });
      const acciones: Record<CategoriaCalidad, string> = {
        FECHAS:
          "Confirme las columnas de fecha en el mapeo. Consulte la fuente y corrija el Excel si hay un error; si las fechas son correctas, conserve el dato y revise el contexto del caso.",
        CLASIFICACION:
          "Revise la columna asignada a Clasificación del caso. El investigador debe determinar Infección o Colonización con la información del caso. Si aún no puede decidir, conserve Pendiente de revisión.",
        DATOS_INCOMPLETOS:
          "Compruebe que la variable esté asignada a la columna correcta. Complete el dato disponible en el Excel y vuelva a cargarlo; no invente datos faltantes.",
        DUPLICADOS:
          "Compare el identificador y el episodio con el registro señalado. Quite la fila si está repetida; si corresponde a otro episodio, corrija los datos de identificación según la fuente y vuelva a cargar el archivo.",
        OTROS:
          "Revise la columna asignada y corrija el valor en el Excel según la fuente antes de volver a cargarlo.",
      };
      hallazgos.push({
        fila: n,
        campo,
        categoria,
        nivel,
        mensaje,
        variables,
        accion: accion ?? acciones[categoria],
        filaSeOmitira: false,
      });
    };
    const nombre = txt("nombres"),
      doc = txt("numeroDocumento");
    const revisarIdentificacion = () => {
      if (!nombre && !doc)
        add(
          "nombres / numeroDocumento",
          "DATOS_INCOMPLETOS",
          "Sin nombre ni documento. Complete al menos uno para registrar la fila.",
          "ERROR",
        );
      else if (!nombre || !doc)
        add(
          !nombre ? "nombres" : "numeroDocumento",
          "DATOS_INCOMPLETOS",
          "Identificación incompleta: revise el nombre y el documento.",
        );
    };

    revisarIdentificacion();
    const fechas: Record<string, Date | null> = {};
    function comprobarFechas() {
      for (const campo of CAMPOS_FECHA_FILA) {
        const parsed = parsearFecha(val(campo));
        fechas[campo] = parsed.estado === "ok" ? parsed.fecha : null;
        if (parsed.estado === "invalida")
          add(
            campo,
            "FECHAS",
            `${ETIQUETAS_FECHA[campo]} inválida: ${parsed.razon}.`,
            "ERROR",
            "Confirme que la columna mapeada contiene esta fecha. Corrija el valor en el Excel con una fecha real (día/mes/año) y vuelva a cargarlo para incluir la fila.",
          );
        if (parsed.estado === "ok" && fechaIsoDia(parsed.fecha) > hoy)
          add(campo, "FECHAS", `${ETIQUETAS_FECHA[campo]} está en el futuro. Confirme la fecha.`);
      }
      const posterior = (a: string, b: string, mensaje: string, accion?: string) => {
        if (fechas[a] && fechas[b] && fechaIsoDia(fechas[a]) > fechaIsoDia(fechas[b]))
          add(`${a} / ${b}`, "FECHAS", mensaje, "ADVERTENCIA", accion);
      };
      for (const campo of CAMPOS_FECHA_FILA.filter((c) => c !== "fechaNacimiento")) {
        posterior(
          "fechaNacimiento",
          campo,
          `Nacimiento posterior a ${ETIQUETAS_FECHA[campo].toLowerCase()}. Revise la secuencia.`,
        );
      }
      posterior(
        "fechaIngresoIps",
        "fechaIngresoServicio",
        "La fecha de ingreso al servicio es anterior a la fecha de ingreso a la IPS.",
      );
      posterior(
        "fechaInicioSintomas",
        "fechaTomaMuestra",
        "La fecha de toma de muestra es anterior a la fecha de inicio de síntomas. Se está comparando el orden de estas dos fechas.",
        "Confirme que cada columna esté asignada a la fecha correcta. Si hay un error de registro, corrija el Excel y vuelva a cargarlo. Si ambas fechas son correctas, verifique en la fuente el motivo de la muestra previa (por ejemplo, tamizaje) y conserve los datos; no cambie la clasificación solo por esta advertencia.",
      );
      for (const campo of ["fechaIngresoIps", "fechaIngresoServicio", "fechaInicioSintomas"]) {
        posterior(
          campo,
          "fechaDefuncion",
          `Defunción anterior a ${ETIQUETAS_FECHA[campo].toLowerCase()}. Revise la secuencia.`,
        );
      }
    }
    comprobarFechas();
    function comprobarDatos() {
      for (const campo of ["fechaInicioSintomas", "microorganismo"]) {
        if (mapeo[campo] && !txt(campo))
          add(
            campo,
            "DATOS_INCOMPLETOS",
            `${campo === "microorganismo" ? "Microorganismo" : "Inicio de síntomas"} sin dato. Complete o confirme si aplica.`,
          );
      }
      if (txt("estadoPaciente")?.toUpperCase().startsWith("FALL") && !txt("fechaDefuncion"))
        add("fechaDefuncion", "DATOS_INCOMPLETOS", "Paciente fallecido sin fecha de defunción.");
      if (txt("edad") && (!Number.isFinite(Number(val("edad"))) || Number(val("edad")) < 0))
        add("edad", "OTROS", "Edad no numérica o negativa. Revise el dato.");
    }
    comprobarDatos();
    const clasificacion = normalizarClasificacionImportada(txt("tipoClasificacion"), defecto);
    const revisarClasificacion = () => {
      if (clasificacion === "PENDIENTE")
        add(
          "tipoClasificacion",
          "CLASIFICACION",
          !mapeo.tipoClasificacion
            ? "No se ha asignado una columna a Clasificación del caso. Se aplicará Pendiente de revisión."
            : !txt("tipoClasificacion")
              ? "La celda de clasificación está vacía. Se aplicará Pendiente de revisión."
              : txt("tipoClasificacion")?.toUpperCase().startsWith("PEND")
                ? "El archivo indica que la clasificación del caso está pendiente de revisión."
                : "El valor no se reconoce como Infección, Colonización o Pendiente. Quedará pendiente de revisión.",
        );
    };

    revisarClasificacion();
    function detectarDuplicados() {
      // Solo las filas registrables aportan claves: igual que en la ejecución.
      if (!hallazgos.some((h) => h.nivel === "ERROR")) {
        const clavesDeFila = () => {
          const id = (
            txt("sivigilaId") ??
            (opciones.prefijo ? `${opciones.prefijo.trim()}-${indice + 1}` : "")
          )
            ?.trim()
            .toLowerCase();
          const episodio = doc
            ? claveCompuesta(doc, fechas.fechaInicioSintomas, txt("microorganismo"))
            : "";
          return { id, episodio };
        };

        const { id, episodio } = clavesDeFila();
        const buscarCoincidencia = () => {
          const repetida =
            (id ? idsArchivo.get(id) : undefined) ??
            (episodio ? episodiosArchivo.get(episodio) : undefined);
          const campoDuplicado =
            id && (idsArchivo.has(id) || ids.has(id))
              ? "sivigilaId"
              : "numeroDocumento / fechaInicioSintomas / microorganismo";
          return { repetida, campoDuplicado };
        };

        const { repetida, campoDuplicado } = buscarCoincidencia();
        if (repetida !== undefined)
          add(
            campoDuplicado,
            "DUPLICADOS",
            `Coincide con la fila ${repetida} del archivo según las variables indicadas. Se omitirá para no duplicar casos.`,
            "ERROR",
          );
        else if ((id && ids.has(id)) || (episodio && episodios.has(episodio)))
          add(
            campoDuplicado,
            "DUPLICADOS",
            "Ya existe un caso con el mismo identificador o episodio en el sistema según las variables indicadas. Se omitirá.",
            "ERROR",
          );
        else {
          if (id) idsArchivo.set(id, n);
          if (episodio) episodiosArchivo.set(episodio, n);
        }
      }
    }
    detectarDuplicados();
    const filaSeOmitira = hallazgos.some((h) => h.nivel === "ERROR");
    for (const h of hallazgos) h.filaSeOmitira = filaSeOmitira;
    if (filaSeOmitira) informe.filasOmitidas++;
    else {
      if (clasificacion === "PENDIENTE") informe.clasificacionesPendientes++;
      if (hallazgos.length) informe.filasConAdvertencias++;
      else informe.filasSinHallazgos++;
    }
    for (const categoria of new Set(hallazgos.map((h) => h.categoria)))
      informe.porCategoria[categoria]++;
    informe.totalHallazgos += hallazgos.length;
    informe.hallazgos.push(
      ...hallazgos.slice(0, Math.max(0, informe.limiteHallazgos - informe.hallazgos.length)),
    );
  });
  return informe;
}
