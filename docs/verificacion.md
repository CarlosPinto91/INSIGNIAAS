[INSIGNIAAS](../README.md) · [Arquitectura](arquitectura.md) · [Abrir la aplicación](https://insignias.carlos9106.chatgpt.site)

# Verificación del aplicativo

El repositorio incluye las pruebas del código de INSIGNIAAS. El [ejecutor](../sites/test-analytics.mjs) compila los archivos de prueba con esbuild y los ejecuta con el módulo de pruebas de Node.js. Para los ensayos de la API, sustituye la base y los servicios de IA por [datos y respuestas de prueba](../sites/analytics-fixture.ts).

## Ejecución

Tras instalar las dependencias con `npm ci --ignore-scripts`, ejecuta desde la raíz del proyecto lo siguiente.

```sh
npm run lint
npm run format:check
npm test
npm run typecheck
npm run build
npm run preview
```

El último comando sirve el cliente y la API del Worker en [127.0.0.1:8787](http://127.0.0.1:8787). También se puede compilar y arrancar con `npm start`.

El [flujo de GitHub Actions](../.github/workflows/ci.yml) ejecuta la instalación limpia, el análisis de código, la verificación de formato, las pruebas, los tipos y la compilación en Ubuntu con Node.js 22.13.0 y 24. Se activa al subir cambios, al abrir o actualizar una solicitud de integración y mediante ejecución manual. En paralelo, un tercer trabajo verifica la [cobertura de duplicados](#archivos-cortos-y-duplicados). El flujo tiene permisos de lectura del contenido. El despliegue se mantiene independiente.

| Tarea | Comando | Uso |
| --- | --- | --- |
| Analizar el código | `npm run lint` | Oxlint aplica las reglas de corrección. El comando falla ante un error o una advertencia. |
| Comprobar el formato | `npm run format:check` | Oxfmt revisa los archivos JS y TS, incluida la interfaz TSX, sin escribir. El registro de rutas lo genera la compilación y queda fuera del formato. |
| Aplicar el formato | `npm run format` | Reescribe los archivos que lo necesitan. Revisa el diff y separa el formato de los cambios de comportamiento. |
| Probar con Node.js | `npm test` | Es la ejecución de referencia y funciona sin Bun. |
| Probar con Bun | `npm run test:bun` | Alternativa opcional de desarrollo probada con Bun 1.4.5. Usa aislamiento por archivo y los [alias de prueba](../tsconfig.test.json). No instala paquetes automáticamente. |
| Verificar los tipos al editar | `npm run typecheck:dev` | Genera el cliente de Prisma y reutiliza `.tmp/tscheck.tsbuildinfo` entre ejecuciones. |
| Verificar todos los tipos | `npm run typecheck` | Regenera el cliente y comprueba el proyecto sin usar la caché incremental. Es el control de referencia. |

Al añadir pruebas de la aplicación, guarda cada archivo como `sites/*.test.ts`. Si cambian los alias de base de datos o del asistente, actualiza el ejecutor de Node.js y el archivo de configuración de Bun a la vez para mantener las mismas respuestas simuladas.

## Pruebas automatizadas

La tabla recoge los casos de `npm test`. La prueba de duplicados se ejecuta en un trabajo independiente de GitHub Actions.

| Archivo | Pruebas | Qué comprueba |
| --- | ---: | --- |
| [Calidad de importación](../sites/import-quality.test.ts) | 11 | Fechas imposibles, años bisiestos, filas vacías, duplicados y conciliación de episodios. |
| [Indicadores y consultas](../sites/analytics.test.ts) | 10 | Filtros combinados, denominadores, registros anulados y recuentos directos. |
| [Contexto del asistente](../sites/assistant-limits.test.ts) | 8 | Reducción del contexto tras un 413, cancelación, límites de uso y conservación de la pregunta. También comprueba las tablas y las descargas autorizadas por el contexto. |
| [Descargas y caché](../sites/assistant-performance.test.ts) | 4 | Exportaciones, límites de tamaño, aislamiento de copias y cambio de versión. |
| [Selección de proveedores](../sites/nvidia-router.test.ts) | 2 | Conmutación ante fallos y pausa cuando se agota una cuota. |
| [Regresiones de formularios, importación y respaldos](../sites/regresiones.test.ts) | 12 | Acentos en cabeceras, campos omitidos, fechas, codificaciones, motivos de cambios, claves y archivos de respaldos, parámetros SQL y aislamiento de copias SQLite. |
| **Total** | **47** | **Seis archivos de pruebas.** |

## Archivos cortos y duplicados

El trabajo **Cobertura de duplicados con Archify** del [flujo de verificación](../.github/workflows/ci.yml) se ejecuta una vez con Node.js 24 en cada envío de cambios, solicitud de integración o ejecución manual.

1. Obtiene [Archify 3.5.0](https://github.com/tt-a1i/archify/tree/4bf3d33a43a7f95e8c0af6c6194eafda4fcc8c87/archify) fuera del proyecto y verifica el SHA-256 del paquete de jscpd 5.4.3 antes de extraerlo.
2. Analiza la revisión con las [reglas del repositorio](diagnostico/config.json). Las advertencias y los errores hacen fallar el trabajo. Los informes se guardan en el directorio temporal del ejecutor.
3. Ejecuta la [prueba complementaria](../tests/archify-duplicados.test.mjs) sobre esa misma captura. Compara las rutas de los archivos fuente con las que devolvió jscpd. TypeScript busca copias completas de los módulos cortos en los demás archivos.

El resumen de GitHub Actions muestra los dos recuentos. El **100 %** se refiere a las rutas de código de la aplicación que entran en la comprobación complementaria. El total se calcula en cada revisión y excluye las pruebas y el código generado. El trabajo falla si faltan rutas, si los informes proceden de capturas distintas o si detecta una copia completa de un archivo corto.

En la [primera ejecución integrada](https://github.com/CarlosPinto91/INSIGNIAAS/actions/runs/52444797408/job/162236363831), el análisis estándar incluyó 184 de 192 archivos. La prueba complementaria cubrió los 192. El [informe por archivo](diagnostico/README.md#cobertura-de-duplicados) explica los ocho casos que quedaron por debajo del mínimo habitual.

### Repetir la comprobación

1. Desde una copia limpia del proyecto, ejecuta el [comando `code-analysis check`](diagnostico/README.md#repetir-el-análisis-y-reconstruir-atlas) con la configuración habitual. Conserva `findings.json` y `raw-facts.json` del mismo análisis en `../insigniaas-check`. Para otra ubicación, define `ARCHIFY_CHECK` con la ruta al directorio de resultados.
2. Instala las dependencias con `npm ci --ignore-scripts` si aún no están disponibles. Mantén en el `PATH` la misma versión de `jscpd` registrada por Archify.
3. Ejecuta desde la raíz del proyecto el siguiente comando.

```sh
node --test tests/archify-duplicados.test.mjs
```

La prueba crea un directorio temporal con las fuentes capturadas y lo elimina al finalizar. En ensayos con datos de prueba rechazó un archivo ausente del inventario, una copia de `export {};` y una reexportación repetida entre archivos TS y TSX con un comentario intercalado.

También se verificaron los ocho módulos por separado, incluida la generación de un PNG, la respuesta de `GET /api/` y las versiones de los respaldos. En la instancia aislada se comprobaron las ocho vistas y 57 solicitudes de API con datos ficticios, incluidas la restauración y la rectificación de informes.

## Verificación de las 94 correcciones

En [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564) se conservaron las 42 pruebas anteriores y se añadieron cinco. **Las 47 pasaron** con Node.js 24.13.1 y Bun 1.4.5. Se comprobaron los nombres de los casos para verificar que se ejecutó la misma batería en ambos entornos. [GitHub Actions](https://github.com/CarlosPinto91/INSIGNIAAS/actions/runs/52441649210) completó la instalación limpia y todas las etapas en Node.js 22.13.0 y 24.

- Oxlint con cero advertencias permitidas, Oxfmt, TypeScript completo e incremental y la compilación del cliente y del Worker finalizaron correctamente.
- Se compararon 784 resultados de las dos revisiones con datos sintéticos. Coincidieron 16 pruebas de conversión de fechas y 128 entradas por cada uno de los seis grupos de calidad de importación, descripción sociodemográfica, normalización de tablas, descargas, validación de respaldos y filtros.
- Se completaron 43 solicitudes de API en una instancia aislada. El recorrido incluyó importación, auditoría, documentos PDF, DOCX y XLSX, validación de la copia y restauración. Otras 11 solicitudes comprobaron la rectificación del SITREP y de la cápsula, el rechazo de cambios sin motivo y la conservación exacta de los archivos originales.
- Chrome abrió las ocho vistas, los formularios de brote, caso e IPS, las pestañas de un expediente, los detalles de auditoría y de reportes, el panel del caso y el asistente. Se comprobó la navegación sin errores de consola.
- [Archify](diagnostico/README.md) registró cero errores, advertencias, observaciones y supresiones. El [seguimiento por función y módulo](diagnostico/hallazgos.md) conserva los enlaces a las dos revisiones.

Los recorridos de interfaz y las comparaciones de resultados se ejecutaron aparte de las 47 pruebas automatizadas. Se usaron datos ficticios y se mantuvo la conexión externa del asistente desactivada.

## Verificación de las herramientas

En [`4353559`](https://github.com/CarlosPinto91/INSIGNIAAS/commit/435355902f6cca51435077af3370576024c7dc49), Node.js 24.13.1 y Bun 1.4.5 ejecutaron las mismas **42 pruebas** de seis archivos sin fallos ni omisiones. Se conservaron los 41 casos anteriores y se añadió una prueba de los caracteres admitidos en la cabecera del responsable. [GitHub Actions](https://github.com/CarlosPinto91/INSIGNIAAS/actions/runs/52438462122) completó los controles en ambas versiones de Node.js.

- Oxlint comprobó 199 archivos con 96 reglas y cero advertencias. Oxfmt confirmó el formato de 198 archivos editables.
- Archify terminó con 0 errores, 0 advertencias y 94 observaciones informativas. Las 86 observaciones de complejidad y las 8 de acoplamiento se midieron con la [configuración existente](diagnostico/config.json). El [catálogo y los mapas anteriores](https://github.com/CarlosPinto91/INSIGNIAAS/blob/2eb67064c9e00fbd33e9c96c0e6ee64e7881cf6d/docs/diagnostico/README.md) conservan los enlaces de la revisión que representan.
- En una instancia aislada se verificaron 43 solicitudes de API y otras 13 de consulta, rectificación y descarga de informes. Los originales se conservaron al emitir una versión nueva. Se comprobó la restauración de un respaldo con datos ficticios.
- En Chrome se abrieron las ocho vistas y los formularios de brote, caso e IPS. También se probó la navegación por teclado entre el mapa departamental y el municipal.

## Regresión tras las correcciones de Archify

En la revisión [`5fe5188`](https://github.com/CarlosPinto91/INSIGNIAAS/commit/5fe518872b0e639d159660c3960e36376d4b28bd) pasaron las **41 pruebas** con Node.js 24.13.1, sin fallos ni omisiones. También pasaron la comprobación de tipos y la compilación del cliente y del Worker. [Ver el diagnóstico de Archify](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/docs/diagnostico/README.md).

Se realizaron aparte **43 solicitudes** al Worker compilado en una instancia aislada con datos ficticios. Se comprobaron tanto respuestas satisfactorias como rechazos esperados.

| Recorrido | Resultado observado |
| --- | --- |
| Crear y editar registros | El servidor rechazó fechas inválidas, conservó los valores previos al editar y exigió un motivo en las bajas comprobadas. |
| Importar un CSV de dos filas | La vista previa conservó el número de casos. La ejecución importó una fila y omitió la otra. |
| Descargar documentos | Se verificó la firma del PDF y la estructura de los documentos Word y Excel. Una nueva descarga del mismo SITREP en Word devolvió los mismos bytes. |
| Restaurar una copia | Se generó, descargó y validó el respaldo. La restauración sin motivo se rechazó. Tras editar una nota, la restauración con motivo recuperó el valor anterior. |
| Navegar en Chrome | Se abrieron las ocho vistas, el formulario de un nuevo brote y las pestañas de casos, curva, medidas y SITREP. No se registraron errores de consola ni respuestas de error de la API durante el recorrido. |

El servidor de prueba utilizó almacenamiento aislado. No se consultaron datos de producción ni proveedores externos de IA.

## Comprobaciones con una instalación vacía

Estas comprobaciones ejercitan el servidor local y la interfaz. Se realizan aparte de las 47 pruebas automatizadas.

1. Abre **Panel principal**. Comprueba que los recuentos empiezan en cero y que la tasa aparece sin dato.
2. Recorre **Brotes**, **Casos IAAS**, **Importar del sistema de vigilancia**, **Alertas**, **Indicadores**, **IPS** e **Historial y respaldos**. Comprueba que cargan sin errores del servidor.
3. Prepara un CSV ficticio con dos filas e incluye una fecha de inicio de síntomas imposible en una de ellas. Abre la vista previa, revisa el hallazgo y sal sin confirmar la carga. La lista de casos debe seguir vacía.
4. Reinicia el servidor sin cambiar la carpeta `.local/`. La instalación debe conservar el identificador del conjunto de datos.

En la verificación local se abrieron las ocho vistas y se revisaron las respuestas del panel, las alertas, los indicadores, las instituciones, los brotes, los casos y los metadatos. La vista previa identificó la fila inválida sin crear casos.

## Recorrido con datos ficticios

En una instalación aislada se creó una IPS de práctica, se abrió un brote con 40 expuestos y se importaron los seis registros de la [guía de uso](guia.md). Estas son las observaciones de la prueba en la interfaz.

| Comprobación | Resultado observado |
| --- | --- |
| Abrir el brote y consultar **Curva epidémica** | Cuatro infecciones, una colonización y un registro pendiente. Se mostraron cinco registros clasificados en la curva y una tasa de ataque del 10 %. |
| Aplicar **Edad mínima** de 60 años en **Indicadores** | Tres registros, dos infecciones y una colonización. La interfaz indicó que faltaba el desglose de expuestos y ocultó la tasa. |
| Preguntar en una conversación nueva cuántas mujeres hay en los brotes y solicitar todos los casos en Excel | El chat informó de tres registros con sexo femenino entre seis vinculados y mostró el botón de descarga. Ambas solicitudes se resolvieron sin un proveedor de IA. |
| Generar el SITREP de 24 horas y revisar **Reportes emitidos** | Se archivó la versión 1 del documento de Word. El estado de envío quedó en borrador. No se envió ningún informe. |

Las pruebas automatizadas de integración con modelos usan respuestas controladas. El recorrido local se hizo sin credenciales de proveedores externos. Esta verificación no mide su disponibilidad real, la capacidad bajo carga ni el rendimiento clínico del prototipo.
