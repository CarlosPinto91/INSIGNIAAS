import assert from "node:assert/strict";
import test from "node:test";
import { camposCaso, validarFechasCaso } from "@/app/api/casos/campos";
import { camposBrote } from "@/app/api/brotes/campos";
import { camposUda } from "@/app/api/udas/campos";
import { leerLibro } from "@/app/api/importaciones/leer";
import { actualizarRegistro, darDeBaja } from "@/app/api/mutaciones";
import {
  ENTIDADES_DATOS,
  ESQUEMA_DATOS_VERSION,
  FORMATO_RESPALDO_VERSION,
} from "@/lib/iaas/respaldo/constantes";
import { validarRespaldo } from "@/lib/iaas/respaldo/validar";
import { sha256hex } from "@/lib/iaas/respaldo/formato";
import { SqliteAdapter } from "./sql-adapter";
import { normalizarNombreResponsable } from "@/components/iaas/historial/formato";

test("El responsable conserva acentos y el límite de Latin-1 en las cabeceras", () => {
  assert.equal(normalizarNombreResponsable("  Muñoz — Pérez …  "), "Muñoz - Pérez ...");
  assert.equal(normalizarNombreResponsable("ÁÿĀ📝Z"), "ÁÿZ");
  assert.equal(normalizarNombreResponsable("‘Díaz’\u00A0“López”"), "'Díaz' \"López\"");
});

test("Alta y edición conservan la diferencia entre omitir un campo y escribir false", () => {
  const previo = {
    tipoClasificacion: "COLONIZACION",
    estadoPaciente: "EGRESADO",
    esCasoIndice: true,
    esCasoPrimario: true,
  };
  const alta = camposCaso({});
  assert.equal(alta.tipoClasificacion, "PENDIENTE");
  assert.equal(alta.estadoPaciente, "PENDIENTE");
  assert.equal(alta.esCasoIndice, false);
  const editado = camposCaso({ esCasoIndice: false, dispositivos: ["ejemplo"] }, previo);
  assert.equal(editado.esCasoIndice, false);
  assert.equal(editado.esCasoPrimario, true);
  assert.equal(editado.tipoClasificacion, previo.tipoClasificacion);
  assert.equal(editado.estadoPaciente, previo.estadoPaciente);
  assert.equal(editado.dispositivos, '["ejemplo"]');
  assert.equal(camposCaso({ estadoPaciente: "otro" }, previo).estadoPaciente, "PENDIENTE");
});

test("Las dos rutas de casos validan los seis campos de fecha antes de convertirlos", () => {
  const claves = [
    "fechaNacimiento",
    "fechaIngresoIps",
    "fechaIngresoServicio",
    "fechaInicioSintomas",
    "fechaTomaMuestra",
    "fechaDefuncion",
  ];
  const cuerpo = (fecha: string) => Object.fromEntries(claves.map((campo) => [campo, fecha]));
  assert.equal(validarFechasCaso(cuerpo("29/02/2025")).length, 6);
  assert.deepEqual(validarFechasCaso(cuerpo("2024-02-29")), []);
  assert.equal(
    camposCaso(cuerpo("29/02/2024")).fechaNacimiento?.toISOString(),
    "2024-02-29T00:00:00.000Z",
  );
});

test("Los valores previos del brote y la UDA solo se usan al editar", () => {
  assert.equal(camposBrote({}).esPseudobrote, false);
  assert.equal(camposBrote({}, true).esPseudobrote, true);
  assert.equal(camposBrote({ esPseudobrote: false }, true).esPseudobrote, false);
  const anterior = { clasificacion: "ASOCIADA", envioAislamientoIns: true };
  assert.equal(camposUda({}).clasificacion, "NO_ASOCIADA");
  assert.equal(camposUda({}, anterior).clasificacion, "ASOCIADA");
  assert.equal(camposUda({}, anterior).envioAislamientoIns, true);
  assert.equal(camposUda({ envioAislamientoIns: false }, anterior).envioAislamientoIns, false);
});

test("Vista previa y ejecución aceptan los cuatro separadores y conservan texto y acentos", () => {
  for (const sep of [";", "|", "\t", ","]) {
    for (const codificacion of ["utf8", "latin1"] as const) {
      const bytes = Buffer.from(`id${sep}nombre\r\n001${sep}Práctica`, codificacion);
      const libro = leerLibro(bytes, "prueba.csv");
      const hoja = libro.Sheets[libro.SheetNames[0]];
      assert.equal(hoja.A2.v, "001");
      assert.equal(hoja.B2.v, "Práctica");
    }
  }
});

test("Edición y baja respetan los datos del formulario y las cabeceras de auditoría", async () => {
  const headers = {
    "x-responsable": encodeURIComponent("Equipo de práctica"),
    "x-motivo": encodeURIComponent("Corrección de ejemplo"),
  };
  const url = "https://example.test/api/casos/c1";
  const edicion = new Request(url, {
    method: "PUT",
    headers,
    body: JSON.stringify({ motivo: " Motivo del formulario " }),
  });
  const respuesta = await actualizarRegistro(edicion, "c1", "Caso", async (body, ctx) =>
    Response.json({ body, ctx }),
  );
  assert.deepEqual((await respuesta.json()).ctx, {
    responsable: "Equipo de práctica",
    motivo: "Motivo del formulario",
  });
  const baja = new Request(url, { method: "DELETE", headers });
  const resultado = await darDeBaja(baja, "c1", "Caso", "ANULACION", async (ctx) =>
    Response.json(ctx),
  );
  assert.deepEqual(await resultado.json(), {
    responsable: "Equipo de práctica",
    motivo: "Corrección de ejemplo",
  });
});

function respaldoVacio() {
  const datos = Object.fromEntries(ENTIDADES_DATOS.map((nombre) => [nombre, []]));
  return {
    formato: { tipo: "vigiaas-respaldo", version: FORMATO_RESPALDO_VERSION },
    metadatos: {
      backupId: "demo",
      datasetIdOrigen: "ejemplo",
      esquemaVersion: ESQUEMA_DATOS_VERSION,
      fechaGeneracion: "2026-01-01T00:00:00Z",
    },
    datos,
    archivos: [],
    manifiesto: {
      conteos: Object.fromEntries(ENTIDADES_DATOS.map((nombre) => [nombre, 0])),
      checksumGlobalSha256: sha256hex(Buffer.from(JSON.stringify(datos))),
    },
  };
}

test("El validador admite un conjunto vacío y detecta cambios en el manifiesto sin modificar la entrada", () => {
  const respaldo = respaldoVacio();
  const copia = structuredClone(respaldo);
  const resultado = validarRespaldo(respaldo);
  assert.deepEqual(resultado.errores, []);
  assert.equal(resultado.valido, true);
  assert.deepEqual(respaldo, copia);
  respaldo.manifiesto.conteos.casos = 3;
  assert.equal(validarRespaldo(respaldo).valido, false);
});

test("Un formato futuro, una colección ausente o una referencia sin destino impiden restaurar", () => {
  const respaldo = respaldoVacio();
  const futuro = {
    ...respaldo,
    formato: { ...respaldo.formato, version: FORMATO_RESPALDO_VERSION + 1 },
  };
  assert.equal(validarRespaldo(futuro).valido, false);
  const { casos, ...datos } = respaldo.datos;
  assert.ok(
    validarRespaldo({ ...respaldo, datos }).errores.some((e) => e.codigo === "FALTA_COLECCION"),
  );
  const invalido = { ...datos, casos: [...casos, { id: "c1", broteId: "ausente" }] };
  const resultado = validarRespaldo({ ...respaldo, datos: invalido });
  assert.ok(resultado.errores.some((e) => e.entidad === "casos" && e.mensaje.includes("ausente")));
});

test("Cada copia de SQLite usa el destino de su solicitud y reactiva las claves externas", async () => {
  const escrituras: string[] = [];
  const sentencias: string[] = [];
  const sqlite = {
    exec: () => [],
    run: (sql: string) => sentencias.push(sql),
    export: () => new Uint8Array([1, 2]),
  };
  const adaptador = new SqliteAdapter(sqlite, async (ruta, contenido) => {
    escrituras.push(ruta);
    assert.deepEqual([...contenido], [1, 2]);
  });
  await adaptador.queryRaw({ sql: "VACUUM INTO 'db/respaldo/ejemplo''1.db'" });
  assert.deepEqual(escrituras, ["db/respaldo/ejemplo'1.db"]);
  assert.deepEqual(sentencias, ["PRAGMA foreign_keys=ON", "PRAGMA foreign_keys=ON"]);
});

test("El respaldo informa claves repetidas y tipos inválidos en el mismo lote", () => {
  const base = respaldoVacio();
  const ips = { id: "ejemplo", codigo: "demo", municipio: "Ciudad", nombre: "Ejemplo" };
  const datos = { ...base.datos, ips: [ips, { ...ips, nombre: 42 }] };
  const errores = validarRespaldo({ ...base, datos }).errores;
  for (const codigo of ["ID_DUPLICADO", "CLAVE_NATURAL_DUPLICADA", "TIPO_INVALIDO"]) {
    assert.ok(
      errores.some((e) => e.codigo === codigo && e.entidad === "ips"),
      codigo,
    );
  }
});

test("La revisión de archivos continúa tras un archivo vacío y comprueba tamaño e integridad", () => {
  const base = respaldoVacio();
  const archivo = {
    id: "a1",
    nombreArchivo: "prueba.txt",
    contenidoB64: "",
    tamanoBytes: 5,
    checksumSha256: "0".repeat(64),
  };
  const archivos = [archivo, { ...archivo, contenidoB64: Buffer.from("abc").toString("base64") }];
  const resultado = validarRespaldo({ ...base, archivos });
  assert.equal(resultado.valido, false);
  for (const codigo of [
    "ARCHIVO_VACIO",
    "ARCHIVO_DUPLICADO",
    "ARCHIVO_CHECKSUM",
    "ARCHIVO_TAMANO",
  ]) {
    assert.ok(
      resultado.errores.some((e) => e.codigo === codigo),
      codigo,
    );
  }
  assert.equal(resultado.advertencias.filter((e) => e.codigo === "ARCHIVO_SIN_REPORTE").length, 2);
  assert.equal(resultado.archivos.bytesTotales, 3);
});

test("SQLite conserva el orden, los tipos y los nulos al vincular los parámetros", async () => {
  let vinculados: unknown[] = [];
  let liberada = false;
  const sqlite = {
    exec: () => [],
    run: () => {},
    prepare: () => ({
      bind: (args: unknown[]) => {
        vinculados = args;
      },
      getColumnNames: () => [],
      step: () => false,
      free: () => {
        liberada = true;
      },
    }),
  };
  const adaptador = new SqliteAdapter(sqlite, async () => {});
  const fecha = "2026-01-02T00:00:00Z";
  await adaptador.queryRaw({
    sql: "SELECT ?, ?, ?, ?, ?, ?, ?, ?",
    args: [null, fecha, "AQI=", true, false, BigInt(15), "1.25", "001"],
    argTypes: ["int", "datetime", "bytes", "boolean", "boolean", "bigint", "decimal", "string"].map(
      (scalarType) => ({ scalarType }),
    ),
  });
  assert.deepEqual(vinculados, [
    null,
    Date.parse(fecha),
    new Uint8Array([1, 2]),
    1,
    0,
    15,
    1.25,
    "001",
  ]);
  assert.equal(liberada, true);
});
