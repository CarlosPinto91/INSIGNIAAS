[INSIGNIAAS](../../README.md) · [Mapa funcional](../mapa.md) · [Arquitectura](../arquitectura.md) · [API](../api.md)

# Diagnóstico de INSIGNIAAS con Archify

[**Mapa radial**](radial.svg) · [**Girar el modelo 3D**](arbol.stl) · [**211 hallazgos**](hallazgos.md) · [**Visor interactivo**](atlas.html)

**La primera revisión debería centrarse en los respaldos y la captura de casos.** Una sola función concentra 134 rutas independientes al validar un respaldo. Dos controladores mantienen por separado las mismas reglas de fechas y clasificación de casos. Si solo se actualiza uno, crear y editar un caso podrían dar resultados distintos.

En la revisión [`56d6c8d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/56d6c8de99ab19b1d6bd3580a8e88b526dda5967), las **33 pruebas pasaron** y se compilaron el cliente y el Worker. Archify marcó **dos errores** por dependencias circulares entre grupos de código. Al seguir las importaciones de archivo a archivo, **ninguna cadena volvió a su punto de partida**. [Ver la comprobación](#ciclos).

## Mapa radial

[![Mapa radial con las vistas y la infraestructura a la izquierda y la API y la lógica de negocio a la derecha. Las funciones con advertencia aparecen en rojo.](radial.svg)](radial.svg)

Cada arco identifica uno de los **36 módulos**. Las marcas interiores representan **174 archivos**. Las **736 curvas** unen los archivos que importan código entre sí y toman el color del origen. El ancho de un haz depende de cuántas conexiones se superponen. Entre Brotes y los controles de interfaz hay 82 importaciones, y entre Historial y esos controles hay 46.

Los **989 trazos exteriores** representan funciones. Su longitud aumenta en escala logarítmica con la complejidad. Los puntos rojos indican 34 advertencias y los celestes, 33 avisos informativos de complejidad o anidamiento. Las demás reglas se consultan en el [catálogo completo](hallazgos.md).

## Modelo 3D

<p align="center"><a href="arbol.stl"><img src="atlas-3d.gif" width="480" alt="Giro del árbol de dependencias de INSIGNIAAS en la vista Atlas 3D de Archify"></a></p>

**[Abrir la malla 3D en GitHub](arbol.stl)** y arrastrar para girarla. El árbol conserva las posiciones de los 36 módulos, los 174 archivos y las 989 funciones de Atlas 3D. Las 29 ramas principales muestran la estructura dominante. Las esferas de las funciones crecen con su complejidad. La base y los tallos se añadieron para que los puntos se distingan en el [visor STL de GitHub](https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files#3d-file-viewer). El STL simplifica las conexiones y omite rótulos y colores.

Para buscar un archivo, seleccionar una función o ver las conexiones secundarias, abre [atlas.html](atlas.html), pulsa **Download raw file** en GitHub y abre el HTML en el navegador. Funciona sin conexión. Los controles de Archify están en inglés. Elige **Atlas** para el mapa radial, **Atlas 3D** para el árbol original o **All 211 findings** para el detalle. La animación muestra la vista original en rotación.

## Qué encontró Archify

| Regla | Errores | Advertencias | Informativos |
| --- | ---: | ---: | ---: |
| [Ciclos entre grupos](hallazgos.md#ciclos-entre-grupos) | 2 | 2 | 0 |
| Ciclos entre archivos | 0 | 0 | 0 |
| [Módulos con muchas entradas y salidas](hallazgos.md#acoplamiento) | 0 | 1 | 0 |
| [Concentración de dependencias](hallazgos.md#acoplamiento) | 0 | 0 | 2 |
| [Acceso directo a archivos internos](hallazgos.md#acoplamiento) | 0 | 0 | 6 |
| Límites entre capas | 0 | 0 | 0 |
| [Complejidad y anidamiento](hallazgos.md#complejidad) | 0 | 34 | 33 |
| [Pares de bloques repetidos](hallazgos.md#duplicados) | 0 | 131 | 0 |
| **Total · 211** | **2** | **168** | **41** |

El control `code-analysis check` terminó con código **1**. El umbral `warning` incluye los 2 errores y las 168 advertencias. Ningún resultado se aceptó o silenció. Los 211 hallazgos son señales para revisar y pueden solaparse. La coincidencia de dos fragmentos, por ejemplo, no demuestra por sí sola que deban compartir implementación.

## Prioridades de revisión

| Orden | Evidencia | Primer cambio que conviene evaluar | Cómo comprobarlo |
| --- | --- | --- | --- |
| 1 · Respaldos | [`validarRespaldo`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/respaldo/validar.ts#L217-L579) alcanza una complejidad de 134 en 363 líneas. | Separar las comprobaciones de versión, referencias y manifiesto. | Fijar ejemplos sintéticos válidos, incompatibles y con archivos ausentes. Comparar errores, migraciones y recuentos antes y después. |
| 2 · Casos | [Alta](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/casos/%5Bid%5D/route.ts#L6-L40) y [edición](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/casos/route.ts#L5-L42) comparten 221 tokens en fechas, clasificación y estado. | Extraer las reglas comunes y conservar los valores predeterminados propios de cada operación. | Probar fechas imposibles, campos omitidos y valores desconocidos por ambas rutas. |
| 3 · Laboratorio | [`evaluarRemisionIns`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/remision-ins.ts#L469-L838) alcanza 116 en 370 líneas. | Aislar cada grupo de condiciones y conservar el orden de evaluación. | Comparar estado, requisitos, advertencias y versión de reglas con los resultados actuales. |
| 4 · Importación | [Vista previa](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/importaciones/preview/route.ts#L67-L83) y [ejecución](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/importaciones/ejecutar/route.ts#L69-L85) repiten 159 tokens al abrir el archivo. El [`POST`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/importaciones/ejecutar/route.ts#L20-L331) alcanza 80. | Compartir la detección del separador y la lectura de la hoja. | Usar los mismos archivos ficticios con comas, punto y coma, tabulaciones y barras. Contrastar columnas y filas leídas. |
| 5 · SITREP | [`generarSitrepDoc`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/export/sitrep/%5BsitrepId%5D/route.ts#L120-L621) y [`generarSitrepPdf`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/pdf-sitrep.ts#L426-L780) alcanzan 93 y 85 respectivamente. | Separar la preparación de datos del diseño específico de cada formato. | Comparar totales, secciones, fechas y versión del mismo informe en DOCX y PDF. |
| 6 · Vistas | [`CasosView`](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/components/iaas/casos/casos-view.tsx#L77-L760) alcanza 80 en 684 líneas. Los tipos de [Casos](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/components/iaas/casos/tipos.ts#L24-L63) y [Brotes](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/components/iaas/brotes/tipos.ts#L90-L129) comparten 221 tokens. | Revisar qué campos tienen el mismo contrato antes de extraer un tipo común. | Verificar filtros, apertura del expediente, edición y regreso a la lista. |

El orden propuesto combina la dificultad de probar el código y las consecuencias de que dos operaciones se comporten de forma distinta. El diagnóstico conserva la aplicación tal como se analizó.

## Ciclos

**Auditoría ↔ Respaldos.** [Auditoría](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/auditoria.ts#L19) lee las versiones de [constantes.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/respaldo/constantes.ts#L9). En sentido contrario, [generar.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/respaldo/generar.ts#L15) y [restaurar.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/respaldo/restaurar.ts#L30) importan auditoría. El archivo de constantes solo importa `package.json`. Conviene distinguir el contrato de versiones de la generación y restauración antes de mover código.

**Sesión ↔ SQL.** El recorrido es [storage.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/storage.ts#L2) → [sql-adapter.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/sql-adapter.ts#L2) → [files.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/files.ts#L1) → [context.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/context.ts#L1). También [db.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/db.ts#L2) utiliza el contexto. El grupo de sesión reúne el contexto y la inicialización del almacenamiento. Separarlos en el análisis permite distinguir qué parte depende de SQL.

Los dos ciclos mixtos involucran al cliente y sus vistas, y a los controles y sus *hooks*. Por ejemplo, [toaster.tsx](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/components/ui/toaster.tsx#L3) usa el *hook* de notificaciones. La importación de vuelta en [use-toast.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/hooks/use-toast.ts#L6) solo incluye tipos de `toast.tsx`. [Comparar las cuatro rutas](hallazgos.md#ciclos-entre-grupos).

**Comprobación independiente.** Se ordenaron topológicamente los 182 archivos capturados usando las 798 importaciones internas resueltas, incluidas las de pruebas y código generado. El ordenamiento terminó sin ciclos. Esta comprobación abarca las importaciones que pudo resolver el análisis estático.

## Qué puede afectar a más módulos

- **Cliente** recibe dependencias de 10 módulos e importa otros 12. Antes de modificar su estado compartido conviene probar la navegación entre vistas y la apertura del asistente.
- **API · Base** tiene 21 dependientes directos o indirectos de 35 posibles. **Dominio** tiene 18. Ninguno importa otro grupo del proyecto. Un cambio en sus contratos merece pruebas en los consumidores.
- **UI · Controles** recibe 228 importaciones de 12 módulos hacia 23 de sus 48 archivos. La importación individual de controles puede ser intencional. Conviene documentar qué componentes son públicos antes de imponer un único punto de entrada.

[Consultar las entradas, salidas y tamaños de los 36 módulos](hallazgos.md#inventario)

## Código y arquitectura en ejecución

El [diagrama del sistema](../mapas/sistema.json) representa solicitudes y servicios. El mapa radial representa dependencias de código. La [asignación de módulos](componentes.json) asocia 33 grupos a 7 de los 11 componentes. D1, R2, los recursos estáticos y los proveedores de IA carecen de grupo propio. Dominio, Entorno e Indicadores quedan fuera del diagrama de ejecución. Sus tres hallazgos se incluyen en el total.

Hay siete direcciones de importación que el diagrama de ejecución no dibuja. Por ejemplo, las cinco de **Interfaz → API** corresponden a tres importaciones de la biblioteca de Laboratorio y dos de Calidad. Esas bibliotecas se agruparon con la API para comparar los dibujos. Los archivos están en `src/lib` y las cuatro reglas entre capas no registraron infracciones.

| Dependencia de código | Importaciones | Evidencia |
| --- | ---: | --- |
| Informes → API | 17 | [src/app/api/export/capsula/\[broteId\]/route.ts · 1](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/export/capsula/%5BbroteId%5D/route.ts#L1) |
| API → Sesión | 7 | [src/app/api/meta/route.ts · 8](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/meta/route.ts#L8) |
| Interfaz → API | 5 | [src/components/iaas/casos/caso-aislamientos.tsx · 36](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/components/iaas/casos/caso-aislamientos.tsx#L36) |
| Asistente → API | 2 | [src/app/api/asistente/route.ts · 3](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/asistente/route.ts#L3) |
| SQL → Sesión | 2 | [sites/sql-adapter.ts · 2](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/sql-adapter.ts#L2) |
| Asistente → Sesión | 1 | [src/lib/iaas/asistente/proveedores.server.ts · 1](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/asistente/proveedores.server.ts#L1) |
| Asistente → SQL | 1 | [src/lib/iaas/asistente/contexto.ts · 10](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/asistente/contexto.ts#L10) |

El registro de rutas se genera automáticamente y queda fuera del mapa radial. Para seguir las solicitudes HTTP, consulta las [39 rutas y 54 operaciones](../api.md).

## Alcance y reproducción

- **Fuente.** [Revisión analizada](https://github.com/CarlosPinto91/INSIGNIAAS/tree/56d6c8de99ab19b1d6bd3580a8e88b526dda5967) con [Archify 3.5.0](https://github.com/tt-a1i/archify/tree/4bf3d33a43a7f95e8c0af6c6194eafda4fcc8c87/archify), Node.js 24.13.1 y el adaptador TypeScript 5.9.3. Se analizaron archivos TS, TSX y MJS sin errores de sintaxis. Quedó fuera la declaración `sites/assets.d.ts`. De 182 archivos capturados, se excluyeron 7 de pruebas y 1 generado para medir **174 archivos y 33 229 líneas**.
- **Criterios.** Los 36 grupos funcionales y las cuatro restricciones sobre cinco capas son decisiones explícitas de este diagnóstico. Pueden revisarse en [config.json](config.json). El recuento de ciclos entre grupos depende de esa agrupación.
- **Resolución.** De 1 101 referencias, 798 se resolvieron en el repositorio, 299 eran externas y 4 apuntaban a una fuente tipográfica, dos hojas de estilo y `package.json`. Las 736 conexiones del mapa corresponden a pares de archivos del conjunto analizado. Hay 120 relaciones dirigidas entre grupos distintos.
- **Duplicados.** jscpd 5.4.3 comparó identificadores exactos en modo `weak` con un mínimo de 50 tokens y 5 líneas. Informó cobertura de **166 de 174** archivos. En Windows se normalizó temporalmente el prefijo de rutas largas `//?/` al leer su salida. Se mantuvieron las comprobaciones de rutas y posiciones.
- **Verificación.** `prepare` tardó 29,06 s y `check`, 12,93 s en el equipo de análisis. Ambos produjeron los mismos hallazgos. `task --require-valid` contrastó los 211 identificadores y 415 ubicaciones con la revisión analizada. En una copia limpia pasaron `npm test` (33 de 33), `npm run typecheck` y `npm run build`. Los tiempos miden el análisis, no el rendimiento de la aplicación.

<details>
<summary>Ocho archivos sin cobertura confirmada de duplicados</summary>

El motor no los enumeró en su resultado. La ausencia de pares en estos archivos queda sin comprobar.

[postcss.config.mjs](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/postcss.config.mjs#L1), [sites/empty.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/empty.ts#L1), [sites/next-server.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/sites/next-server.ts#L1), [src/app/api/route.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/app/api/route.ts#L1), [src/components/ui/aspect-ratio.tsx](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/components/ui/aspect-ratio.tsx#L1), [src/lib/iaas/curva-chart.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/iaas/curva-chart.ts#L1), [src/lib/utils.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/src/lib/utils.ts#L1), [vite.config.ts](https://github.com/CarlosPinto91/INSIGNIAAS/blob/56d6c8de99ab19b1d6bd3580a8e88b526dda5967/vite.config.ts#L1).

</details>

<details>
<summary>Comandos para repetir el análisis</summary>

Usa la revisión analizada, los dos JSON de esta carpeta, el diagrama del sistema y el ejecutable `jscpd` en el PATH. Desde la raíz del repositorio, define `ARCHIFY` con la ruta a `bin/archify.mjs` y `D` con la carpeta de los dos JSON.

```sh
node "$ARCHIFY" code-analysis prepare . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --locale en --quality showcase --out ./atlas
node "$ARCHIFY" code-analysis check . --language ts --config "$D/config.json" --ir docs/mapas/sistema.json --map "$D/componentes.json" --json --out ./check
```

Si el motor de Windows devuelve el prefijo de ruta larga, normalízalo antes de comparar las rutas con el inventario de Archify. El visor publicado omite la orden de reanálisis que contenía rutas locales. El SVG en español y el STL se elaboraron a partir de los datos y la geometría del visor.

</details>

El análisis se limita a la estructura del código. No evalúa la exactitud clínica, la seguridad integral ni el comportamiento de servicios en producción.

[Volver al mapa radial](#mapa-radial) · [Ver todos los hallazgos](hallazgos.md) · [Volver al proyecto](../../README.md)
