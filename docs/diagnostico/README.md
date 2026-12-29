[INSIGNIAAS](../../README.md) · [Mapa funcional](../mapa.md) · [Arquitectura](../arquitectura.md) · [API](../api.md)

# Diagnóstico de INSIGNIAAS con Archify

**0 errores, 0 advertencias y 0 observaciones informativas** en [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564). Archify analizó el código con las mismas reglas y umbrales de la revisión inicial. Las dos ejecuciones finalizaron con código 0.

[**Las 94 correcciones**](hallazgos.md) · [Mapa radial](radial.svg) · [Modelo 3D](arbol.stl) · [Visor interactivo](atlas.html) · [Verificación](../verificacion.md#verificación-de-las-94-correcciones)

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

[Archify 3.5.0](https://github.com/tt-a1i/archify/tree/4bf3d33a43a7f95e8c0af6c6194eafda4fcc8c87/archify) se ejecutó con Node.js 24.13.1 y el adaptador TypeScript 5.9.3. Analizó 201 archivos sin errores de sintaxis. Tras separar ocho archivos de pruebas y uno generado, midió 39 267 líneas en 192 archivos. La declaración `sites/assets.d.ts` queda fuera del inventario.

Se verificó la ausencia de ciclos en las 131 relaciones entre módulos y en las 669 importaciones internas resueltas de los 201 archivos, incluidas las pruebas y el archivo generado. Las cuatro referencias locales fuera de resolución corresponden a dos hojas de estilo, una fuente y `package.json`.

**Cobertura de duplicados.** jscpd 5.4.3 confirmó la comparación de **184 de 192 archivos** en modo `weak`, con identificadores exactos y mínimos de 50 tokens y 5 líneas. El resultado de cero bloques repetidos se limita a esa cobertura.

<details>
<summary>Ocho archivos sin confirmación de jscpd</summary>

- [`postcss.config.mjs`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/postcss.config.mjs)
- [`sites/empty.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/sites/empty.ts)
- [`src/app/api/route.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/src/app/api/route.ts)
- [`src/components/ui/aspect-ratio.tsx`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/src/components/ui/aspect-ratio.tsx)
- [`src/hooks/index.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/src/hooks/index.ts)
- [`src/lib/iaas/curva-chart.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/src/lib/iaas/curva-chart.ts)
- [`src/lib/iaas/versiones.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/src/lib/iaas/versiones.ts)
- [`src/lib/utils.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/9aa8e6d84093d6c306edc511e60180f326ca9564/src/lib/utils.ts)

</details>

<details>
<summary>Repetir el análisis y reconstruir Atlas</summary>

Desde un árbol limpio de [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564), define `ARCHIFY` con la ruta a `bin/archify.mjs` y asegúrate de que `jscpd` esté en el PATH.

```sh
D=docs/diagnostico
node "$ARCHIFY" code-analysis check . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --json --out ../insigniaas-check
node "$ARCHIFY" code-analysis prepare . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --locale en --quality showcase --out ../insigniaas-atlas
```

El identificador de la [configuración](config.json) de las dos ejecuciones es `83afe1e59fd63ced247ba6b8e0c6687a8ede32f1b66c54e7a32e554f0e182caa`. En Windows se normalizó el prefijo de ruta larga `//?/` que devuelve jscpd para verificar las rutas. El visor publicado omite el comando de reanálisis con las rutas locales. El SVG y el STL se generaron a partir de los datos y la geometría del visor.

</details>

[Informe histórico](https://github.com/CarlosPinto91/INSIGNIAAS/blob/2eb67064c9e00fbd33e9c96c0e6ee64e7881cf6d/docs/diagnostico/README.md) · [Comparar el código](https://github.com/CarlosPinto91/INSIGNIAAS/compare/2eb67064c9e00fbd33e9c96c0e6ee64e7881cf6d...9aa8e6d84093d6c306edc511e60180f326ca9564) · [Volver al proyecto](../../README.md)
