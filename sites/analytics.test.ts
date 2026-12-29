import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/indicadores/route";
import { POST } from "../src/app/api/asistente/route";
import { construirContextoDatos } from "../src/lib/iaas/asistente/contexto";
import {
  responderConteoSexo,
  resumirCasos,
  frecuencias,
} from "../src/lib/iaas/asistente/agregados";
import { edadEnAnios, grupoEdad, estadoVital, sexoRegistrado } from "../src/lib/iaas/demografia";
import { FILTROS_VACIOS, leerFiltrosIndicadores } from "../src/lib/iaas/indicadores-filtros";
import { llamadasModelo, ultimoPrompt, consultas } from "./analytics-fixture";

async function indicadores(query = "") {
  const url = "http://demo/api/indicadores?anio=2026&" + query;
  const r = await GET({ nextUrl: new URL(url) } as any);
  assert.equal(r.status, 200);
  return r.json();
}
test("edades y estados desconocidos no se inventan; límites de grupos", () => {
  assert.equal(edadEnAnios({ edad: 10 }), null);
  assert.equal(edadEnAnios({ edad: 11, unidadEdad: "MESES" }), 11 / 12);
  assert.equal(grupoEdad({ edad: 20, unidadEdad: "DIAS" }), "MENOR_1");
  for (const [edad, esperado] of [
    [1, "1_4"],
    [5, "5_14"],
    [15, "15_29"],
    [30, "30_44"],
    [45, "45_59"],
    [60, "60_MAS"],
  ] as const)
    assert.equal(grupoEdad({ edad, unidadEdad: "ANIOS" }), esperado);
  assert.equal(estadoVital("PENDIENTE"), "SIN_DATO");
  assert.equal(estadoVital("EGRESADO"), "VIVO");
  assert.equal(sexoRegistrado(null), "SIN_DATO");
  assert.equal(sexoRegistrado("masculino"), "M");
});
test("valida rangos invertidos, negativos, fraccionarios y opciones falsas", () => {
  for (const query of [
    "edadMin=10&edadMax=2",
    "edadMin=-1",
    "edadMax=151",
    "edadMin=NaN",
    "edadMin=1.2",
    "sexo=INVALIDO",
    "grupoEdad=SIN_DATO&edadMin=0",
  ])
    assert.throws(() => leerFiltrosIndicadores(new URLSearchParams(query)), query);
  assert.deepEqual(leerFiltrosIndicadores(new URLSearchParams()), FILTROS_VACIOS);
});
test("sin filtros conserva brotes vacíos; excluye UDAs de casos anulados", async () => {
  const d = await indicadores();
  assert.equal(d.global.totalBrotes, 3);
  assert.equal(d.seleccion.casos, 4);
  assert.equal(d.global.totalExpuestos, 300);
  assert.equal(d.global.totalMuertesAtribuibles, 1);
  assert.equal(d.porBrote.find((b: any) => b.id === "b1").muertesAtribuibles, 0);
});
test("sexo filtra todos los agregados, no usa expuestos del brote como subgrupo", async () => {
  const d = await indicadores("sexo=M");
  assert.equal(d.seleccion.casos, 1);
  assert.equal(d.global.totalBrotes, 1);
  assert.equal(d.global.totalInfectados, 1);
  assert.equal(d.global.totalExpuestos, null);
  assert.equal(d.global.tasaAtaqueGlobal, null);
  assert.equal(d.global.letalidadGlobal, null);
  assert.equal(d.porBrote[0].expuestos, null);
  assert.equal(d.porBrote[0].letalidadAtribuible, null);
  assert.equal(d.microorganismos[0].expuestos, null);
  assert.equal(d.porIps[0].casos, 1);
  assert.equal(d.porMes[8].brotes, 1);
  assert.equal(d.servicios[0].cantidad, 1);
});
test("combina grupo, rango, sexo, estado vital, territorio, IPS y brote", async () => {
  const d = await indicadores(
    "sexo=F&grupoEdad=60_MAS&edadMin=65&edadMax=75&estadoVital=FALLECIDO&departamento=Antioquia&municipio=Medell%C3%ADn&ipsId=i2&broteId=b2",
  );
  assert.equal(d.seleccion.casos, 1);
  assert.equal(d.global.totalFallecidos, 1);
  assert.equal(d.global.totalMuertesAtribuibles, 1);
  assert.equal(d.porBrote[0].codigo, "BR-DEMO-002");
  const vacio = await indicadores("sexo=M&departamento=Antioquia");
  assert.equal(vacio.global.totalBrotes, 0);
  assert.equal(vacio.porBrote.length, 0);
  assert.equal((await indicadores("grupoEdad=MENOR_1")).seleccion.casos, 2);
  assert.equal((await indicadores("edadMin=0&edadMax=0")).seleccion.casos, 2);
  assert.equal((await indicadores("estadoVital=VIVO")).seleccion.casos, 2);
  assert.equal((await indicadores("sexo=SIN_DATO")).seleccion.casos, 1);
  const territorio = await indicadores("departamento=Antioquia");
  assert.equal(territorio.global.totalExpuestos, 100);
  assert.equal(territorio.opciones.ips.length, 3); // catálogo no desaparece al filtrar
});
test("la API rechaza filtros inválidos y años inválidos sin ignorarlos", async () => {
  for (const query of ["anio=2026&edadMin=90&edadMax=10", "anio=oops", "anio=2026&sexo=X"]) {
    assert.equal((await GET({ nextUrl: new URL("http://demo?" + query) } as any)).status, 400);
  }
});
test("contexto demográfico completo, pendientes, microbiología separada y proyección sin identificadores personales", async () => {
  const c = await construirContextoDatos();
  assert.equal(c.resumen.casos.total, 5);
  assert.equal(c.resumen.casos.pendientes, 2);
  assert.equal(c.perfiles.todosLosCasos.sexo.M, 2);
  assert.equal(c.perfiles.casosEnBrotes.sexo.M, 1);
  assert.equal(c.perfiles.casosEnBrotes.sexo.SIN_DATO, 1);
  assert.equal(c.perfiles.casosEnBrotes.total, 4);
  assert.equal(c.resumen.aislamientos.total, 2);
  assert.equal(c.brotes[0].perfilCasos.diagnosticoIaas.categorias[1].valor, "ITS");
  const query = consultas.find((x) => x[0] === "caso")[1];
  for (const key of [
    "id",
    "nombres",
    "apellidos",
    "numeroDocumento",
    "fechaNacimiento",
    "notas",
    "diagnosticoBase",
  ])
    assert.equal(query.select[key], undefined);
  assert.deepEqual(query.where.OR, [{ broteId: null }, { brote: { anulado: false } }]);
  assert.deepEqual(consultas.find((x) => x[0] === "aislamiento")[1].where.caso.OR, query.where.OR);
  assert(!JSON.stringify(c).includes("c1"));
});
test("categorías limitadas conservan conteos omitidos explícitos", () => {
  const f = frecuencias(Array.from({ length: 25 }, (_, i) => "x" + i));
  assert.equal(f.categorias.length, 20);
  assert.equal(f.registrosEnCategoriasOmitidas, 5);
});
test("pregunta exacta de hombres responde sin proveedor; filtros adicionales no se pierden", async () => {
  const p = resumirCasos([]);
  for (const text of [
    "cuantos hombres tengo notificados en los brotes de 2026",
    "cuantos hombres tengo notificados en los brotes excepto cerrados",
    "no me digas cuantos hombres tengo en los brotes",
  ])
    assert.equal(responderConteoSexo(text, p), null);
  const r = await POST(
    new Request("http://demo/api/asistente", {
      method: "POST",
      body: JSON.stringify({
        mensajes: [{ rol: "usuario", texto: "cuantos hombres tengo notificados en los brotes?" }],
      }),
    }),
  );
  assert.equal(r.status, 200);
  assert.match((await r.json()).respuesta, /\*\*1 caso con sexo masculino registrado\*\*/);
  assert.equal(llamadasModelo, 0);
});
test("conversación previa o filtros usan contexto y alcance ampliados", async () => {
  const r = await POST(
    new Request("http://demo/api/asistente", {
      method: "POST",
      body: JSON.stringify({
        mensajes: [
          { rol: "usuario", texto: "Solo los de Meta" },
          { rol: "asistente", texto: "No puedo responder" },
          { rol: "usuario", texto: "cuantos hombres tengo notificados en los brotes?" },
        ],
      }),
    }),
  );
  assert.equal(r.status, 200);
  assert.equal(llamadasModelo, 1);
  assert.match(ultimoPrompt, /SÍ ESTÁN DENTRO DEL ALCANCE/);
  assert.match(ultimoPrompt, /casosEnBrotes/);
});
