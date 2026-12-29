[INSIGNIAAS](../README.md) · [Guía de uso](guia.md) · [Arquitectura](arquitectura.md) · [Rutas de API](api.md) · [Diagramas de Archify](#diagramas-de-archify)

# Mapa de INSIGNIAAS

Para investigar un brote, abre su expediente en **Brotes**. Si ya tienes un caso vinculado o una alerta con código de brote, puedes entrar desde ese registro. Para consultar qué se informó en una fecha anterior, ve a **Historial y respaldos → Reportes emitidos**.

[![Mapa de la aplicación con las ocho vistas, el asistente y las pestañas de un expediente.](../recursos/mapa-insigniaas.svg)](../recursos/mapa-insigniaas.svg)

[Ocho vistas](#vistas) · [Expediente](#expediente-de-brote) · [14 componentes](#componentes-de-investigación) · [Historial](#historial-y-respaldos) · [Asistente](#asistente-de-ia) · [Datos](#modelo-de-datos)

## Vistas

El [menú de la aplicación](../src/app/page.tsx#L61-L129) cambia la vista dentro de una sola página. Al [abrir un brote](../src/hooks/ui-store.ts) se selecciona **Brotes** y se conserva el identificador del expediente. Las flechas del mapa destacan los accesos al expediente y el paso entre la matriz y el importador. Los nombres de la primera columna abren el código de cada pantalla.

| Vista | Qué puedes hacer | API |
| --- | --- | --- |
| [Panel principal](../src/components/iaas/dashboard/dashboard-view.tsx) | Revisar actividad y alertas. Abrir un brote reciente desde su fila. | [Resumen](api.md#consultas-y-asistente) |
| [Brotes](../src/components/iaas/brotes/brotes-view.tsx) | Buscar un brote, [registrarlo](../src/components/iaas/brotes/brote-form.tsx) para una IPS o entrar en sus [ocho pestañas](#expediente-de-brote). | [Expedientes](api.md#instituciones-y-brotes) |
| [Casos IAAS](../src/components/iaas/casos/casos-view.tsx) | Filtrar la matriz, abrir la [ficha](../src/components/iaas/casos/caso-detalle.tsx), registrar [aislamientos](../src/components/iaas/casos/caso-aislamientos.tsx) y revisar la remisión al INS. | [Casos y laboratorio](api.md#casos-y-laboratorio) |
| [Importar del sistema de vigilancia](../src/components/iaas/import/import-view.tsx) | Cargar Excel, CSV o TXT. Revisar columnas, [calidad](../src/components/iaas/import/informe-calidad.tsx) y duplicados. Confirmar el lote y consultar los casos incorporados. | [Importación](api.md#importación) |
| [Alertas](../src/components/iaas/alertas/alertas-view.tsx) | Filtrar por gravedad. Revisar notificación, envío de SITREP, análisis de muertes y cierre. | [Plazos](api.md#consultas-y-asistente) |
| [Indicadores](../src/components/iaas/indicadores/indicadores-view.tsx) | Aplicar [filtros](../src/components/iaas/indicadores/filtros-indicadores.tsx), comparar brotes, consultar el [mapa territorial](../src/components/iaas/indicadores/mapa-brotes.tsx) y abrir un expediente desde la tabla. | [Indicadores](api.md#consultas-y-asistente) |
| [IPS](../src/components/iaas/ips/ips-view.tsx) | Registrar, editar o desactivar instituciones prestadoras de servicios de salud. | [Directorio](api.md#instituciones-y-brotes) |
| [Historial y respaldos](../src/components/iaas/historial/historial-view.tsx) | Revisar cambios y emisiones o recuperar el conjunto de datos desde sus [cinco pestañas](#historial-y-respaldos). | [Auditoría](api.md#emisiones-y-auditoría) y [respaldos](api.md#respaldos-y-recuperación) |

<details>
<summary><strong>Desplegar el árbol de navegación completo</strong></summary>

[![Árbol de navegación de las vistas, sus pestañas y el chat transversal.](../recursos/navegacion.svg)](../recursos/navegacion.svg)

</details>

## Expediente de brote

Al crear el brote, el servidor comprueba la IPS y [crea los catorce componentes](../src/app/api/brotes/route.ts#L114-L169). Al abrirlo, [una consulta](../src/app/api/brotes/%5Bid%5D/route.ts#L17-L57) reúne los registros vinculados y calcula la curva y los indicadores. La cabecera permite [descargar la matriz o la cápsula](../src/components/iaas/brotes/brote-detail.tsx#L355-L368).

| Pestaña | Función | Datos principales |
| --- | --- | --- |
| [Resumen](../src/components/iaas/brotes/brote-detail.tsx#L151-L280) | Revisar institución, fechas, agente, servicio, expuestos, definición de caso e hipótesis. | `Brote`, `Ips` |
| [Componentes](../src/components/iaas/brotes/checklist-panel.tsx) | Marcar el avance y guardar notas para cada componente. | `ChecklistItem` |
| [Casos](../src/components/iaas/brotes/casos-brote-panel.tsx) | [Crear o editar](../src/components/iaas/brotes/brote-caso-dialog.tsx) un caso, vincularlo al brote o retirarlo de ese expediente. | `Caso` |
| [Curva epidémica](../src/components/iaas/brotes/curva-epidemica.tsx) | Ver infecciones y colonizaciones por inicio de síntomas. Consultar los registros excluidos por falta de fecha o clasificación. | `Caso` |
| [Medidas](../src/components/iaas/brotes/medidas-panel.tsx) | Registrar la intervención, su responsable, fechas, seguimiento y efectividad. | `MedidaControl` |
| [SITREP](../src/components/iaas/brotes/sitreps-panel.tsx) | Preparar informes de situación de 24 horas, 72 horas, avance o cierre. Registrar el envío por separado. | `Sitrep`, `ReporteEmitido` |
| [Muertes (UDA)](../src/components/iaas/brotes/uda-panel.tsx) | Elaborar la unidad de análisis de un caso fallecido y vinculado al brote. Solo se admite una por caso. | `Uda`, `Caso` |
| [Trazabilidad](../src/components/iaas/brotes/trazabilidad-panel.tsx) | Identificar productos investigados, lotes, fabricantes y casos que recibieron el medicamento o insumo. | `Trazabilidad` |

### Componentes de investigación

Los [componentes del expediente](../src/lib/iaas/constants.ts#L40-L111) se agrupan aquí según las seis etapas de la [guía de investigación](../README.md#cómo-se-investiga-un-brote).

| Etapa | Componentes que se registran |
| --- | --- |
| Reconocer el brote | **1.** Preparación del estudio · **2.** Reconocimiento del brote |
| Documentar las medidas | **3.** Implementación de medidas de prevención y control |
| Definir y buscar casos | **4.** Verificar el diagnóstico · **5.** Establecer la definición de caso · **6.** Búsqueda sistemática de casos |
| Describir el brote | **7.** Epidemiología descriptiva del brote · **8.** Clasificación de muertes en brotes de IAAS |
| Contrastar la hipótesis | **9.** Formulación de hipótesis · **10.** Evaluación de hipótesis · **11.** Refinar la hipótesis y estudios adicionales · **12.** Comparar y conciliar resultados de laboratorio |
| Mantener la vigilancia e informar | **13.** Mantenimiento de la vigilancia · **14.** Comunicación de los hallazgos |

## Historial y respaldos

| Pestaña | Qué permite comprobar |
| --- | --- |
| [Historial de cambios](../src/components/iaas/historial/tab-auditoria.tsx) | Qué se modificó, qué responsable se registró y qué cambios se guardaron en una misma operación. |
| [Respaldo y restauración](../src/components/iaas/historial/tab-respaldo.tsx) | Cuál es el conjunto activo, cómo generar una copia y qué cambiaría al restaurar un archivo validado. |
| [Recuperación](../src/components/iaas/historial/tab-recuperacion.tsx) | Qué contiene un punto anterior y cómo se compara con el conjunto actual antes de confirmar. |
| [Reportes emitidos](../src/components/iaas/historial/tab-reportes.tsx) | Qué versión se emitió y cómo descargarla, rectificarla o anularla sin perder el original. |
| [Límites de protección de datos](../src/components/iaas/historial/tab-limites.tsx) | Qué controles ofrece el prototipo y cuáles siguen pendientes, entre ellos la autenticación local. |

**¿Qué archivo representa el corte que se informó?** Para un SITREP, el Word recupera la emisión activa y el PDF se genera con los datos actuales. Para una versión anterior, descarga su archivo desde **Reportes emitidos**. La [API de exportación](api.md#exportaciones) también genera la cápsula, la matriz de Excel y el documento de la UDA.

## Asistente de IA

El [chat](../src/components/iaas/asistente/asistente-panel.tsx) se abre sobre cualquiera de las ocho vistas. El [servidor](../src/app/api/asistente/route.ts#L165-L201) puede entregar directamente el enlace a la matriz completa o resolver una primera pregunta simple sobre el recuento por sexo de casos vinculados. Para otras consultas prepara el contexto, prueba los proveedores configurados y valida las [acciones de descarga](../src/lib/iaas/asistente/contexto.ts#L399-L487).

[Ver el recorrido de una consulta y qué se comparte con los proveedores](arquitectura.md#asistente-de-ia)

## Modelo de datos

El [esquema de Prisma](../prisma/schema.prisma) contiene **12 modelos, 212 campos escalares y 10 relaciones**. Cada brote pertenece a una IPS. Un caso puede existir sin brote y tener varios aislamientos. Su unidad de análisis, si existe, enlaza tanto con el caso como con el brote.

| Grupo | Modelos | Relación |
| --- | --- | --- |
| Instituciones y expedientes | [Ips](../prisma/schema.prisma#L16), [Brote](../prisma/schema.prisma#L34) | Una institución puede agrupar varios brotes. |
| Casos y hallazgos | [Caso](../prisma/schema.prisma#L81), [Aislamiento](../prisma/schema.prisma#L156), [Uda](../prisma/schema.prisma#L256) | Los vínculos del caso con IPS y brote admiten valores nulos. La UDA exige un caso único. |
| Investigación | [ChecklistItem](../prisma/schema.prisma#L242), [MedidaControl](../prisma/schema.prisma#L222), [Sitrep](../prisma/schema.prisma#L205), [Trazabilidad](../prisma/schema.prisma#L280) | Cada registro depende del brote. La combinación de brote y componente es única. |
| Historial | [MetaDataset](../prisma/schema.prisma#L303), [EventoAuditoria](../prisma/schema.prisma#L317), [ReporteEmitido](../prisma/schema.prisma#L343) | Conservan la generación del conjunto, los cambios y los archivos. Las referencias históricas se guardan sin claves foráneas. |

<details>
<summary><strong>Ver los 212 campos, sus tipos, claves y relaciones</strong></summary>

El signo `?` indica que el campo admite un valor nulo. Las líneas representan las relaciones declaradas en Prisma. En `ChecklistItem` la restricción única se aplica al par `broteId` y `componente`.

[![Modelo entidad-relación de INSIGNIAAS. La zona de historial conserva los registros independientes del expediente activo.](../recursos/datos.svg)](../recursos/datos.svg)

</details>

[Ampliar el esquema](../recursos/datos.svg) · [Seguir una escritura en D1 y R2](arquitectura.md#persistencia)

## Diagramas de Archify

Para seguir las dependencias de la revisión [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564), abre el [diagnóstico de INSIGNIAAS](diagnostico/README.md), el [mapa radial](diagnostico/radial.svg), el [modelo 3D](diagnostico/arbol.stl) o el [seguimiento de las 94 correcciones](diagnostico/hallazgos.md).

Para ver un diagrama aquí, usa la columna **Ver en GitHub**. Para buscar elementos y seguir conexiones, abre el archivo de la columna **Visor interactivo**, pulsa el botón de descarga de GitHub (↓ **Download raw file**) y abre el HTML en tu navegador. El visor funciona sin conexión. Los enlaces al código abren GitHub.

| Diagrama | Ver en GitHub | Visor interactivo | Fuente editable |
| --- | --- | --- | --- |
| Vistas, expediente y chat | [Árbol](../recursos/navegacion.svg) | [vistas.html](mapas/vistas.html) | [vistas.json](mapas/vistas.json) |
| Cliente, Worker y almacenamiento | [Arquitectura](../recursos/arquitectura.svg) | [sistema.html](mapas/sistema.html) | [sistema.json](mapas/sistema.json) |
| Modelos y relaciones de Prisma | [Esquema](../recursos/datos.svg) | [datos.html](mapas/datos.html) | [datos.json](mapas/datos.json) |

Los tres diagramas se prepararon con [Archify 3.5.0](https://github.com/tt-a1i/archify/tree/4bf3d33a43a7f95e8c0af6c6194eafda4fcc8c87/archify). Sus referencias apuntan a la [revisión del código analizada](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9e229ad6d8fa3e4bf5cc81854fb6b34c6ca4881d). Para editar una copia en el visor, pulsa `Mayús + E`.

[Volver al proyecto](../README.md) · [Seguir un ejemplo con datos ficticios](guia.md) · [Ver las 54 operaciones de la API](api.md)
