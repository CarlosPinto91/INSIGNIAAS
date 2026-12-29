[INSIGNIAAS](../../README.md) · [Mapa funcional](../mapa.md) · [Arquitectura](../arquitectura.md) · [API](../api.md)

# Diagnóstico de INSIGNIAAS con Archify

**0 errores, 0 advertencias y 0 observaciones informativas** en [`2288002`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/22880026869fedc6361a6349a17506426f818710). Se mantuvo el resultado de [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564). Archify analizó el código con las mismas reglas y umbrales de la revisión inicial. Las dos ejecuciones finalizaron con código 0.

[**Las 94 correcciones**](hallazgos.md) · [Cobertura de duplicados](#cobertura-de-duplicados) · [Mapa radial](radial.svg) · [Modelo 3D](arbol.stl) · [Visor interactivo](atlas.html) · [Verificación](../verificacion.md#verificación-de-las-94-correcciones)

## Resultado de la corrección

| Medición | Antes [`2eb6706`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/2eb67064c9e00fbd33e9c96c0e6ee64e7881cf6d) | Ahora [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564) |
| --- | ---: | ---: |
| Errores | 0 | 0 |
| Advertencias | 0 | 0 |
| Funciones que alcanzan el umbral informativo | 86 | **0** |
| Módulos con importaciones internas dispersas | 8 | **0** |
| Hallazgos suprimidos | 0 | 0 |
| Complejidad ciclomática máxima | 24 | 14 |
| Profundidad máxima de anidamiento | 5 | 4 |
| Dependencias únicas entre archivos de la aplicación | 760 | 598 |
| Relaciones dirigidas entre módulos | 131 | 131 |
| Pruebas automatizadas aprobadas | 42 | 47 |

Se separaron las validaciones de entrada, los cálculos, la presentación de datos y la construcción de documentos. Ocho módulos ofrecen puntos de entrada compartidos. Los 39 módulos mantienen las mismas relaciones entre sí. El [registro de las correcciones](hallazgos.md) enlaza las funciones originales y actuales.

Las [pruebas de GitHub Actions](https://github.com/CarlosPinto91/INSIGNIAAS/actions/runs/52441649210) pasaron con Node.js 22.13.0 y 24. La [verificación de la aplicación](../verificacion.md#verificación-de-las-94-correcciones) incluye la comparación de resultados, el recorrido por las vistas, la emisión de documentos y la restauración de un respaldo ficticio.

## Mapa radial

[![Mapa radial de los módulos de INSIGNIAAS y sus dependencias](radial.svg)](radial.svg)

Los arcos agrupan **192 archivos** en **39 módulos**. Cada una de las 598 curvas toma el color del archivo que importa al otro. Los trazos exteriores representan funciones y su longitud refleja la complejidad en escala logarítmica. [Consultar el inventario por módulo](hallazgos.md#inventario).

## Modelo 3D

<p align="center"><a href="arbol.stl"><img src="atlas-3d.gif" width="480" alt="Giro del árbol de dependencias de INSIGNIAAS en Atlas 3D"></a></p>

[Abre el árbol en GitHub](arbol.stl) y arrastra para girarlo. Las 30 ramas principales muestran las conexiones dominantes. El modelo conserva las posiciones de los módulos, los archivos y las **1242 funciones** del visor. El STL omite colores, rótulos y conexiones secundarias.

Para buscar una función o seguir sus dependencias, descarga [atlas.html](atlas.html) con **Download raw file**. Abre el archivo en el navegador y elige **Atlas** o **Atlas 3D**. Ambos funcionan sin conexión.

## Alcance y reproducción

[Archify 3.5.0](https://github.com/tt-a1i/archify/tree/4bf3d33a43a7f95e8c0af6c6194eafda4fcc8c87/archify) se ejecutó con Node.js 24.13.1 y el adaptador TypeScript 5.9.3. Analizó 202 archivos sin errores de sintaxis. Tras separar nueve archivos de pruebas y uno generado, midió 39 267 líneas en 192 archivos. La declaración `sites/assets.d.ts` queda fuera del inventario.

Se verificó la ausencia de ciclos en las 131 relaciones entre módulos y en las 669 importaciones internas resueltas de los 202 archivos, incluidas las pruebas y el archivo generado. Las cuatro referencias locales fuera de resolución corresponden a dos hojas de estilo, una fuente y `package.json`.

## Cobertura de duplicados

[GitHub Actions](https://github.com/CarlosPinto91/INSIGNIAAS/actions/workflows/ci.yml) ejecuta ahora las dos comprobaciones en cada revisión. El [control de cobertura](../verificacion.md#archivos-cortos-y-duplicados) exige que la prueba complementaria alcance el 100 % del inventario de archivos fuente de esa revisión.

**Se revisaron los 192 archivos de la aplicación.** En [`2288002`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/22880026869fedc6361a6349a17506426f818710), los ocho archivos que faltaban tenían entre 4 y 49 tokens. Ninguno alcanza el mínimo de 50 y dos solo tienen una línea. Se conservaron los ocho archivos y los umbrales originales.

| Comprobación con jscpd 5.4.3 | Mínimo de tokens | Mínimo de líneas | Archivos confirmados |
| --- | ---: | ---: | ---: |
| Archify, configuración del proyecto | 50 | 5 | 184 de 192 |
| Solo baja el mínimo de líneas | 50 | 1 | 184 de 192 |
| Solo baja el mínimo de tokens | 4 | 5 | 190 de 192 |
| Prueba complementaria | 4 | 1 | **192 de 192** |

Las cuatro ejecuciones usaron los mismos archivos, el modo `weak` y los identificadores exactos. Archify registró **cero bloques duplicados** con los umbrales habituales. Con los mínimos reducidos, jscpd devolvió **18 coincidencias en seis de los ocho archivos revisados**. La más larga tiene ocho tokens. Todas corresponden a sintaxis y fragmentos de declaraciones. No se encontró lógica duplicada que justificara cambiar la aplicación.

### Revisión de los ocho archivos

La columna «Máximo» indica los tokens de la coincidencia más larga que devolvió jscpd para ese archivo. El guion indica que no hubo coincidencias.

| Archivo | Líneas | Tokens | Coincidencias | Máximo | Resultado de la revisión |
| --- | ---: | ---: | ---: | ---: | --- |
| [`postcss.config.mjs`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/postcss.config.mjs) | 5 | 19 | 2 | 4 | Cierres de objetos en la configuración de PostCSS. |
| [`sites/empty.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/sites/empty.ts) | 1 | 4 | 0 | — | Módulo vacío que usa el compilador para resolver `server-only`. |
| [`src/app/api/route.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/src/app/api/route.ts) | 5 | 27 | 5 | 8 | El inicio de `NextResponse.json` se comparte con otras respuestas. El cuerpo del saludo es propio de `GET /api/`. |
| [`src/components/ui/aspect-ratio.tsx`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/src/components/ui/aspect-ratio.tsx) | 9 | 49 | 5 | 7 | Sintaxis de componentes Radix y etiquetas JSX. El componente conserva la proporción solicitada. |
| [`src/hooks/index.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/src/hooks/index.ts) | 12 | 32 | 3 | 4 | Directiva de cliente y sintaxis de reexportación de funciones y tipos. |
| [`src/lib/iaas/curva-chart.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/src/lib/iaas/curva-chart.ts) | 1 | 5 | 0 | — | Reexporta la implementación de las gráficas desde `sites/chart.ts`. |
| [`src/lib/iaas/versiones.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/src/lib/iaas/versiones.ts) | 7 | 23 | 2 | 4 | Palabras reservadas para declarar y exportar constantes de versión. |
| [`src/lib/utils.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/22880026869fedc6361a6349a17506426f818710/src/lib/utils.ts) | 6 | 39 | 1 | 4 | Paréntesis y llaves de cierre. La función `cn` combina clases de estilo. |

La [prueba complementaria](../../tests/archify-duplicados.test.mjs) verifica que jscpd haya informado de todas las rutas seleccionadas por Archify. Después usa TypeScript para buscar la secuencia completa de tokens de cada archivo omitido en los otros 191, incluso entre extensiones diferentes. Ignora espacios y comentarios entre tokens y conserva los identificadores y literales. **No encontró copias completas.**

En una prueba aislada, jscpd contó dos archivos idénticos de cuatro tokens sin señalar la copia. El control de TypeScript sí la detectó. [Ver las pruebas y cómo repetirlas](../verificacion.md#archivos-cortos-y-duplicados).

## Repetir el análisis y reconstruir Atlas

Desde un árbol limpio de [`2288002`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/22880026869fedc6361a6349a17506426f818710), define `ARCHIFY` con la ruta a `bin/archify.mjs` y asegúrate de que `jscpd` esté en el PATH.

```sh
D=docs/diagnostico
node "$ARCHIFY" code-analysis check . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --json --out ../insigniaas-check
node "$ARCHIFY" code-analysis prepare . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --locale en --quality showcase --out ../insigniaas-atlas
```

El identificador de la [configuración de Archify](config.json) usada en las revisiones es `83afe1e59fd63ced247ba6b8e0c6687a8ede32f1b66c54e7a32e554f0e182caa`. En Windows se normalizó el prefijo de ruta larga `//?/` que devuelve jscpd para verificar las rutas. El visor publicado omite el comando de reanálisis con las rutas locales. El SVG y el STL se generaron a partir de los datos y la geometría del visor.


[Informe histórico](https://github.com/CarlosPinto91/INSIGNIAAS/blob/2eb67064c9e00fbd33e9c96c0e6ee64e7881cf6d/docs/diagnostico/README.md) · [Comparar el código](https://github.com/CarlosPinto91/INSIGNIAAS/compare/2eb67064c9e00fbd33e9c96c0e6ee64e7881cf6d...9aa8e6d84093d6c306edc511e60180f326ca9564) · [Volver al proyecto](../../README.md)
