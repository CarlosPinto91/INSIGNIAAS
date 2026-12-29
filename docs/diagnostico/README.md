[INSIGNIAAS](../../README.md) · [Mapa funcional](../mapa.md) · [Arquitectura](../arquitectura.md) · [API](../api.md)

# Diagnóstico de INSIGNIAAS con Archify

**0 errores y 0 advertencias** en [`5fe5188`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/5fe518872b0e639d159660c3960e36376d4b28bd). Las [96 observaciones informativas](hallazgos.md) incluyen 88 funciones y 8 módulos. Archify terminó con código de salida 0. No se silenció ni se aceptó ningún hallazgo.

[**Mapa radial**](radial.svg) · [**Modelo 3D**](arbol.stl) · [**Visor interactivo**](atlas.html) · [**Pruebas de regresión**](../verificacion.md#regresión-tras-las-correcciones-de-archify)

## Resultado de la corrección

| Indicador | [Revisión anterior](https://github.com/CarlosPinto91/INSIGNIAAS/blob/60ae8c167ced9685e42c6a2f83730e2f0b5bb203/docs/diagnostico/README.md) | [Revisión actual](https://github.com/CarlosPinto91/INSIGNIAAS/commit/5fe518872b0e639d159660c3960e36376d4b28bd) |
| --- | ---: | ---: |
| Errores por ciclos entre módulos | 2 | **0** |
| Advertencias por ciclos entre módulos | 2 | **0** |
| Advertencias por exceso de dependencias entrantes y salientes | 1 | **0** |
| Advertencias por complejidad o anidamiento | 34 | **0** |
| Advertencias por pares de bloques repetidos | 131 | **0** |
| **Total de advertencias** | **168** | **0** |
| Observaciones informativas | 41 | 96 |
| Pruebas automatizadas aprobadas | 33 | 41 |

El número de funciones pasó de 989 a 1120 al separar tareas que antes se evaluaban juntas. Algunas de las nuevas funciones y otras que bajaron de nivel siguen alcanzando el umbral informativo. Por ejemplo, la complejidad de [`validarRespaldo`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/validar.ts#L217-L612) pasó de 134 a 18. Archify ahora mide por separado las verificaciones de archivos, campos, manifiesto y unicidad. El máximo del proyecto es 24 y el nivel de advertencia comienza en 25 o en 6 niveles de anidamiento.

### Qué cambió en el código

- **Dependencias.** El estado de navegación y las funciones de auditoría del cliente se comparten desde [`hooks`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/5fe518872b0e639d159660c3960e36376d4b28bd/src/hooks). Las [versiones](../../src/lib/iaas/versiones.ts) y el [contexto de solicitud](../../src/lib/solicitud.ts) se definen por separado. El [almacenamiento](../../sites/storage.ts) proporciona al adaptador SQL el destino de la copia.
- **Formularios e importación.** Crear y editar un caso usan las mismas [reglas de fechas y conversión](../../src/app/api/casos/campos.ts). La vista previa y la importación usan el mismo [lector de archivos](../../src/app/api/importaciones/leer.ts). Las [operaciones de edición y baja](../../src/app/api/mutaciones.ts) comparten el manejo de la auditoría y los errores.
- **Interfaz e informes.** Las vistas reutilizan [campos de formulario](../../src/components/iaas/formularios.tsx) y [controles](../../src/components/ui/controles.ts). Los informes comparten [operaciones de emisión](../../src/lib/iaas/emisiones.ts). Se mantuvieron las rutas de la API, el esquema de Prisma y las dependencias del proyecto.

La [verificación](../verificacion.md#regresión-tras-las-correcciones-de-archify) incluyó las ocho vistas, 43 solicitudes a una instancia aislada y la restauración de un respaldo. El análisis estructural y esas pruebas no garantizan que todos los flujos estén libres de defectos.

## Mapa radial

[![Mapa de dependencias. La interfaz y la infraestructura se sitúan a la izquierda. La API y la lógica de negocio se sitúan a la derecha.](radial.svg)](radial.svg)

Los arcos agrupan **188 archivos** en **39 módulos**. Las 752 curvas toman el color del archivo que importa al otro. Cada trazo exterior representa una función y su longitud refleja la complejidad en escala logarítmica. Los 88 puntos celestes señalan las [funciones con observaciones](hallazgos.md#complejidad). Las [8 observaciones de acoplamiento](hallazgos.md#acoplamiento) se refieren a módulos completos.

El grupo **Datos · SQL** tiene 13 módulos dependientes directos. Le siguen **UI · Hooks** con 12 y **API · Base** y **UI · Controles** con 11 cada uno. Conviene revisar esos consumidores al modificar sus interfaces. [Ver el inventario por módulo](hallazgos.md#inventario).

## Modelo 3D

<p align="center"><a href="arbol.stl"><img src="atlas-3d.gif" width="480" alt="Giro del árbol de dependencias de INSIGNIAAS en Atlas 3D"></a></p>

[Abre el árbol en GitHub](arbol.stl) y arrastra para girarlo. Sus 30 ramas principales representan las conexiones dominantes. La malla conserva las posiciones de los módulos, los archivos y las 1120 funciones del visor de Archify. La base y los tallos facilitan la lectura en GitHub. La vista STL omite colores, rótulos y conexiones secundarias.

Para buscar una función o seguir sus dependencias, descarga [atlas.html](atlas.html) con **Download raw file** y abre el archivo en el navegador. Funciona sin conexión. Elige **Atlas**, **Atlas 3D** o **All 96 findings**. El visor original está en inglés.

## Alcance y reproducción

Se usaron [Archify 3.5.0](https://github.com/tt-a1i/archify/tree/4bf3d33a43a7f95e8c0af6c6194eafda4fcc8c87/archify), Node.js 24.13.1 y el adaptador TypeScript 5.9.3. Archify leyó 197 archivos versionados sin errores de análisis sintáctico. Tras separar 8 de pruebas y 1 generado, midió 32 739 líneas en 188 archivos. El inventario no incluye la declaración `sites/assets.d.ts`.

El grafo de 39 módulos contiene 131 relaciones dirigidas. Una comprobación adicional ordenó los 197 archivos usando sus 823 importaciones internas resueltas, incluidas las pruebas y el archivo generado. Ambos grafos se pudieron ordenar sin ciclos. Quedaron fuera de la resolución de dependencias dos hojas de estilo, una fuente y `package.json`. Las cuatro reglas de separación entre capas no registraron infracciones.

**Cobertura de duplicados.** jscpd 5.4.3 confirmó la comparación de **179 de 188 archivos** en modo `weak`, con identificadores exactos y mínimos de 50 tokens y 5 líneas. El resultado de cero pares repetidos se limita a esa cobertura.

<details>
<summary>9 archivos sin confirmación de jscpd</summary>

- [`postcss.config.mjs`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/postcss.config.mjs#L1)
- [`sites/empty.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/sites/empty.ts#L1)
- [`sites/next-server.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/sites/next-server.ts#L1)
- [`src/app/api/route.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/route.ts#L1)
- [`src/components/ui/aspect-ratio.tsx`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/ui/aspect-ratio.tsx#L1)
- [`src/lib/iaas/curva-chart.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/curva-chart.ts#L1)
- [`src/lib/iaas/versiones.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/versiones.ts#L1)
- [`src/lib/utils.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/utils.ts#L1)
- [`vite.config.ts`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/vite.config.ts#L1)

</details>

<details>
<summary>Repetir el análisis y comparar configuraciones</summary>

Desde la raíz de la revisión [`5fe5188`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/5fe518872b0e639d159660c3960e36376d4b28bd), define `ARCHIFY` con la ruta a `bin/archify.mjs` y asegúrate de que `jscpd` esté en el PATH.

```sh
D=docs/diagnostico
node "$ARCHIFY" code-analysis check . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --json --out ../insigniaas-check
node "$ARCHIFY" code-analysis prepare . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --locale en --quality showcase --out ../insigniaas-atlas
```

La [configuración vigente](config.json) mantiene las reglas, exclusiones y umbrales. Actualiza la ruta del contexto del servidor y retira tres referencias a rutas antiguas. Al repetir `check` con la [configuración anterior](https://github.com/CarlosPinto91/INSIGNIAAS/blob/60ae8c167ced9685e42c6a2f83730e2f0b5bb203/docs/diagnostico/config.json) se obtuvieron los mismos 96 diagnósticos, con los mismos identificadores y evidencias. Archify validó las referencias de los 96 resultados contra los archivos de la revisión.

En Windows se normalizó el prefijo de ruta larga `//?/` en la salida de jscpd antes de verificar las rutas. La copia pública de Atlas omite el comando de reanálisis que contenía rutas locales. El SVG y el STL proceden de los datos y la geometría del visor.

</details>

[Informe anterior](https://github.com/CarlosPinto91/INSIGNIAAS/blob/60ae8c167ced9685e42c6a2f83730e2f0b5bb203/docs/diagnostico/README.md) · [Cambios de código](https://github.com/CarlosPinto91/INSIGNIAAS/commit/5fe518872b0e639d159660c3960e36376d4b28bd) · [Volver al proyecto](../../README.md)
