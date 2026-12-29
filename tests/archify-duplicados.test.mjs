// Verificación complementaria sobre la captura de Archify, independiente de la compilación.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import test from "node:test";
import ts from "typescript";

const captura = resolve(process.env.ARCHIFY_CHECK ?? "../insigniaas-check");
const leer = (dir, nombre) => JSON.parse(readFileSync(join(dir, nombre), "utf8"));

function comparar(fuentes, { engine, settings }) {
  const temporal = mkdtempSync(join(tmpdir(), "insigniaas-duplicados-"));
  try {
    const raiz = realpathSync(temporal);
    const origen = join(raiz, "fuentes");
    const ejecutar = (...args) => execFileSync("jscpd", args, { cwd: raiz, encoding: "utf8" });
    assert.equal(ejecutar("--version").trim(), `jscpd ${engine.version}`);
    for (const { path, sourceText } of fuentes) {
      const destino = resolve(origen, path);
      assert.ok(destino.startsWith(origen + sep) && !path.split(/[\\/]/).includes(".."));
      mkdirSync(dirname(destino), { recursive: true });
      writeFileSync(destino, sourceText, { flag: "wx" });
    }

    // Conservar modo e identificadores. Cuatro tokens incluyen incluso «export {};».
    writeFileSync(join(raiz, "config.json"), "{}");
    ejecutar(
      "--config",
      "config.json",
      "--no-gitignore",
      "--absolute",
      "--workers",
      "1",
      "--silent",
      "--no-tips",
      "--reporters",
      "json",
      "--output",
      "informe",
      "--summary",
      "--summary-top",
      String(fuentes.length),
      "--mode",
      "weak",
      "--min-tokens",
      "4",
      "--min-lines",
      "1",
      "--max-gap-lines",
      "0",
      "--max-size",
      String(settings.maxFileBytes),
      "--max-lines",
      String(settings.maxFileBytes + 1),
      origen,
    );
    const { summary, statistics, duplicates } = leer(raiz, "informe/jscpd-report.json");
    assert.equal(statistics.total.sources, fuentes.length);
    assert.equal(statistics.total.clones, duplicates.length);
    // El binario de Windows mezcla barras normales e inversas con el prefijo de ruta larga.
    const ruta = (p) =>
      relative(origen, p.replace(/^[\\/]{2}\?[\\/](?=[a-z]:[\\/])/i, ""))
        .split(sep)
        .join("/");
    const archivos = new Map(summary.files.map((f) => [ruta(f.path), f]));
    assert.deepEqual(new Set(archivos.keys()), new Set(fuentes.map((f) => f.path)));
    return { archivos, duplicates, ruta };
  } finally {
    rmSync(temporal, { recursive: true, force: true });
  }
}

// El inventario de jscpd confirma qué archivos leyó. Para detectar también una copia
// de pocas palabras, contrastamos la secuencia íntegra entre los tres formatos.
function secuencia({ path, sourceText }) {
  const fuente = ts.createSourceFile(path, sourceText, ts.ScriptTarget.Latest);
  const tokens = [];
  function visitar(nodo) {
    if (ts.isJSDoc(nodo)) return;
    if (!ts.isToken(nodo)) {
      nodo.getChildren(fuente).forEach(visitar);
    } else if (nodo.kind !== ts.SyntaxKind.EndOfFileToken && nodo.getWidth(fuente) > 0) {
      tokens.push(JSON.stringify(nodo.getText(fuente)));
    }
  }
  visitar(fuente);
  // Cada línea codifica un token completo, incluidos los literales multilínea.
  return "\n" + tokens.join("\n") + "\n";
}

test("La comprobación adicional cubre el inventario y descarta copias de los archivos cortos", (t) => {
  const informe = leer(captura, "findings.json");
  const datos = leer(captura, "raw-facts.json");
  assert.ok(datos.repository.snapshotId);
  assert.equal(datos.repository.snapshotId, informe.repository.snapshotId);
  const { settings, coverage } = informe.analysis.duplicates;
  assert.equal(settings.identifiers, "exact");
  assert.equal(settings.mode, "weak");
  assert.deepEqual(informe.analysis.coverage.parseErrors, []);
  const fuentes = datos.files.filter((f) => f.role === "source");
  assert.ok(fuentes.length > 0);
  const seleccion = new Set(coverage.selected);
  assert.deepEqual(seleccion, new Set(fuentes.map((f) => f.path)));
  assert.deepEqual(
    seleccion,
    new Set([...coverage.analyzed, ...coverage.omitted.map((o) => o.file)]),
  );
  const resultado = comparar(fuentes, informe.analysis.duplicates);
  const { archivos } = resultado;
  t.diagnostic(
    `Archify / jscpd: ${coverage.analyzed.length} de ${seleccion.size}. Comprobación adicional: ${archivos.size} de ${seleccion.size}.`,
  );

  if (coverage.omitted.length) {
    comprobarArchivosCortos(t, fuentes, informe.analysis.duplicates, resultado);
  }

  if (process.env.GITHUB_STEP_SUMMARY) {
    const porcentaje = (100 * archivos.size) / seleccion.size;
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        "### Cobertura de duplicados",
        "",
        "| Comprobación | Archivos de la aplicación |",
        "| --- | ---: |",
        `| Archify con jscpd | ${coverage.analyzed.length} de ${seleccion.size} |`,
        `| Prueba complementaria | ${archivos.size} de ${seleccion.size} (**${porcentaje} %**) |`,
        "",
        `TypeScript revisó ${coverage.omitted.length} archivos cortos.`,
        "",
      ].join("\n"),
    );
  }
});

function comprobarArchivosCortos(
  t,
  fuentes,
  { settings, coverage },
  { archivos, duplicates, ruta },
) {
  const secuencias = new Map(fuentes.map((fuente) => [fuente.path, secuencia(fuente)]));
  const coincidencias = new Map(coverage.omitted.map(({ file }) => [file, []]));
  for (const { firstFile, secondFile, tokens } of duplicates) {
    const par = new Set([ruta(firstFile.name), ruta(secondFile.name)]);
    for (const nombre of par) {
      assert.ok(archivos.has(nombre), nombre);
      coincidencias.get(nombre)?.push(tokens);
    }
  }
  for (const { file, reason } of coverage.omitted) {
    const { tokens, lines } = archivos.get(file);
    assert.equal(reason, "not-reported-by-engine", file);
    assert.ok(
      tokens < settings.minTokens || lines < settings.minLines,
      `Omisión sin explicar en ${file}`,
    );
    const pares = coincidencias.get(file);
    const maximo = pares.reduce((a, b) => Math.max(a, b), 0);
    t.diagnostic(
      `${file} · ${tokens} tokens · ${pares.length} coincidencias · máximo ${maximo} tokens`,
    );
    assert.ok(maximo < tokens, `jscpd encontró una copia completa de ${file}`);
    const original = secuencias.get(file);
    for (const [otraRuta, contenido] of secuencias) {
      if (otraRuta !== file) {
        assert.ok(!contenido.includes(original), `Copia completa de ${file} en ${otraRuta}`);
      }
    }
  }
}
