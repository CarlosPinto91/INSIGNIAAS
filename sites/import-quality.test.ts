import { test } from "node:test";
import assert from "node:assert/strict";
import { analizarCalidad } from "../src/lib/iaas/importacion-calidad";

const map = Object.fromEntries(
  [
    "nombres",
    "numeroDocumento",
    "sivigilaId",
    "tipoClasificacion",
    "fechaNacimiento",
    "fechaIngresoIps",
    "fechaIngresoServicio",
    "fechaInicioSintomas",
    "fechaTomaMuestra",
    "fechaDefuncion",
    "microorganismo",
    "edad",
  ].map((k) => [k, k]),
);
const base = {
  nombres: "DEMO",
  numeroDocumento: "DEMO-1",
  tipoClasificacion: "INFECCION",
  fechaInicioSintomas: "20/09/2026",
  microorganismo: "DEMO",
};
const check = (rows: Record<string, unknown>[], mapping = map) =>
  analizarCalidad(rows, mapping, [], { ahora: new Date("2026-09-24T12:00:00Z") });

test("fechas imposibles se omiten, bisiestos y seriales Excel son válidos", () => {
  const result = check([
    { ...base, fechaInicioSintomas: "31/02/2026" },
    { ...base, numeroDocumento: "2", fechaInicioSintomas: "29/02/2024" },
    { ...base, numeroDocumento: "3", fechaInicioSintomas: 45000 },
  ]);
  assert.equal(result.filasOmitidas, 1);
  assert.equal(result.filasSinHallazgos, 2);
});
test("cronología y fechas futuras son advertencias, no decisiones clínicas automáticas", () => {
  const result = check([
    {
      ...base,
      fechaIngresoIps: "20/09/2026",
      fechaIngresoServicio: "18/09/2026",
      fechaTomaMuestra: "19/09/2026",
      fechaDefuncion: "01/01/2099",
    },
  ]);
  assert.equal(result.filasOmitidas, 0);
  assert.equal(result.filasConAdvertencias, 1);
  assert.equal(result.porCategoria.FECHAS, 1);
  assert.equal(result.hallazgos.length, 3);
});
test("sin nombre ni documento se omite; clasificación ausente permanece pendiente", () => {
  const result = check([
    { ...base, nombres: "", numeroDocumento: "" },
    { ...base, tipoClasificacion: "" },
  ]);
  assert.equal(result.filasOmitidas, 1);
  assert.equal(result.clasificacionesPendientes, 1);
});
test("normaliza identificadores, concilia base y no fusiona episodios diferentes", () => {
  const result = analizarCalidad(
    [
      { ...base, sivigilaId: " EXISTENTE " },
      { ...base },
      { ...base, fechaInicioSintomas: "21/09/2026" },
      { ...base, numeroDocumento: " DEMO-1 ", microorganismo: "démo" },
    ],
    map,
    [
      {
        sivigilaId: "existente",
        fuente: "MANUAL",
        numeroDocumento: null,
        fechaInicioSintomas: null,
        microorganismo: null,
      },
    ],
  );
  assert.equal(result.filasOmitidas, 2);
  assert.equal(result.porCategoria.DUPLICADOS, 2);
});
test("fila inválida no bloquea su versión corregida en el mismo archivo", () => {
  const result = check([
    { ...base, sivigilaId: "1", fechaInicioSintomas: "31/02/2026" },
    { ...base, sivigilaId: "1" },
  ]);
  assert.equal(result.filasOmitidas, 1);
  assert.equal(result.porCategoria.DUPLICADOS, 0);
});
test("respeta fila física Excel, incluso con líneas vacías intermedias", () => {
  const row = { ...base, fechaInicioSintomas: "31/02/2026" };
  Object.defineProperty(row, "__rowNum__", { value: 8 });
  assert.equal(check([row]).hallazgos[0].fila, 9);
});
test("no anuncia evaluación completa con columnas sin reconocer", () => {
  const result = check([{ nombre_extra: "DEMO" }], {});
  assert.equal(result.filasOmitidas, 1);
  assert(result.camposSinEvaluar.includes("fechaInicioSintomas"));
});
test("limita el detalle sin truncar los conteos de filas", () => {
  const result = check(Array.from({ length: 250 }, () => ({ nombres: "", numeroDocumento: "" })));
  assert.equal(result.filasOmitidas, 250);
  assert.equal(result.hallazgos.length, 200);
  assert(result.totalHallazgos > 200);
});

test("cada fecha muestra variable, columna realmente mapeada y valor interpretado", () => {
  const result = check(
    [{ nombre: "DEMO", doc: "1", inicio: "20/09/2026", muestra: "19/09/2026" }],
    {
      nombres: "nombre",
      numeroDocumento: "doc",
      fechaInicioSintomas: "inicio",
      fechaTomaMuestra: "muestra",
    },
  );
  const h = result.hallazgos.find((h) => h.campo === "fechaInicioSintomas / fechaTomaMuestra")!;
  assert.deepEqual(
    h.variables.map((v) => [v.etiqueta, v.tipo, v.columna, v.fechaInterpretada]),
    [
      ["Fecha de inicio de síntomas", "Fecha", "inicio", "20/09/2026"],
      ["Fecha de toma de muestra", "Fecha", "muestra", "19/09/2026"],
    ],
  );
  assert(h.accion.includes("mape") || h.accion.includes("columna"));
  assert.equal(h.filaSeOmitira, false);
});
test("una advertencia indica si otro error de la misma fila impide registrarla", () => {
  const result = check([
    { ...base, tipoClasificacion: "PENDIENTE", fechaInicioSintomas: "31/02/2026" },
  ]);
  const h = result.hallazgos.find((h) => h.categoria === "CLASIFICACION")!;
  assert.equal(h.variables[0].tipo, "Clasificación clínica");
  assert.equal(h.variables[0].valor, "PENDIENTE");
  assert.equal(h.filaSeOmitira, true);
});
test("el informe conserva el mapeo y opciones revisados, incluso sin columna", () => {
  const mapping = { nombres: "nom", numeroDocumento: "doc" };
  const result = analizarCalidad([{ nom: "DEMO", doc: "1" }], mapping, [], {
    clasificacionDefault: "PENDIENTE",
    prefijo: " TEST ",
  });
  mapping.nombres = "otro";
  assert.equal(result.mapeoAplicado.nombres, "nom");
  assert.equal(result.prefijoAplicado, "TEST");
  assert.equal(result.clasificacionDefault, "PENDIENTE");
  const h = result.hallazgos.find((h) => h.categoria === "CLASIFICACION")!;
  assert.equal(h.variables[0].columna, null);
  assert(h.mensaje.includes("No se ha asignado una columna"));
});
