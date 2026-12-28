// Empaqueta la misma simulación en un solo HTML para usarla sin conexión.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const leer = nombre => readFileSync(new URL('../demo/' + nombre, import.meta.url), 'utf8');
let html = leer('index.html');
for (const archivo of ['estilos.css', 'modelo.js', 'vista.js']) {
  const estilo = archivo.endsWith('.css');
  const marca = estilo
    ? '<link rel="stylesheet" href="' + archivo + '">'
    : '<script src="' + archivo + '"></script>';
  const etiqueta = estilo ? 'style' : 'script';
  if (!html.includes(marca)) throw new Error('Falta la referencia a ' + archivo);
  html = html.replace(marca, () => '<' + etiqueta + '>\n' + leer(archivo) + '</' + etiqueta + '>');
}
const destino = new URL('../dist/', import.meta.url);
mkdirSync(destino, { recursive: true });
writeFileSync(new URL('INSIGNIAAS.html', destino), html);
console.log('Archivo generado en dist/INSIGNIAAS.html');
