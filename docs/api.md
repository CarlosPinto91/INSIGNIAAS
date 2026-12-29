[INSIGNIAAS](../README.md) · [Mapa de la aplicación](mapa.md) · [Arquitectura](arquitectura.md) · [Modelo de datos](mapa.md#modelo-de-datos)

# Rutas de la API de INSIGNIAAS

El [Worker](../sites/worker.ts#L6-L44) despacha **39 rutas y 54 operaciones**. Una misma ruta puede aceptar varios métodos. Cada método de las tablas enlaza con la función que lo implementa. Los nombres entre corchetes representan parámetros de la URL.

[Consultas y asistente](#consultas-y-asistente) · [Instituciones y brotes](#instituciones-y-brotes) · [Casos y laboratorio](#casos-y-laboratorio) · [Importación](#importación) · [Seguimiento del brote](#seguimiento-del-brote) · [Exportaciones](#exportaciones) · [Emisiones y auditoría](#emisiones-y-auditoría) · [Respaldos y recuperación](#respaldos-y-recuperación)

El [proceso de compilación](../sites/build.mjs#L6-L36) genera el [registro de rutas](../sites/routes.generated.ts) a partir de los módulos de la API. Hay 20 operaciones con `GET`, 17 con `POST`, 9 con `PUT` y 8 con `DELETE`.

> **Al descargar documentos**, algunas rutas `GET` también archivan una emisión. Para recuperar exactamente una versión anterior, usa [Reportes emitidos](#emisiones-y-auditoría) y el identificador de la emisión.

## Consultas y asistente

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/` | [`GET`](../src/app/api/route.ts#L3) | Devuelve el saludo de la ruta raíz. El Worker requiere la barra final de `/api/`. |
| `/api/dashboard` | [`GET`](../src/app/api/dashboard/route.ts#L11) | Reúne brotes recientes, totales, series semanales y alertas del panel. |
| `/api/alertas` | [`GET`](../src/app/api/alertas/route.ts#L22) | Comprueba notificación, envío de informes, cierre, análisis de muertes y sospechas pendientes. |
| `/api/indicadores` | [`GET`](../src/app/api/indicadores/route.ts#L18) | Filtra brotes y casos por año y criterios de la vista. Calcula los agregados y el detalle por brote. |
| `/api/asistente` | [`POST`](../src/app/api/asistente/route.ts#L135) | Valida los mensajes. Resuelve solicitudes directas o consulta un modelo y verifica las descargas sugeridas. |

## Instituciones y brotes

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/ips` | [`GET`](../src/app/api/ips/route.ts#L13) · [`POST`](../src/app/api/ips/route.ts#L28) | Lista las IPS o crea una con código único. El filtro `soloActivas` limita la selección. |
| `/api/ips/[id]` | [`PUT`](../src/app/api/ips/%5Bid%5D/route.ts#L9) · [`DELETE`](../src/app/api/ips/%5Bid%5D/route.ts#L51) | Edita la IPS. Al darle de baja, la desactiva si tiene casos o brotes asociados. Sin vínculos puede eliminarla. |
| `/api/brotes` | [`GET`](../src/app/api/brotes/route.ts#L21) · [`POST`](../src/app/api/brotes/route.ts#L114) | Busca brotes o crea un expediente con IPS, código y catorce componentes de investigación. |
| `/api/brotes/[id]` | [`GET`](../src/app/api/brotes/%5Bid%5D/route.ts#L17) · [`PUT`](../src/app/api/brotes/%5Bid%5D/route.ts#L74) · [`DELETE`](../src/app/api/brotes/%5Bid%5D/route.ts#L125) | Lee el expediente con curva e indicadores, lo actualiza o tramita su baja. Con registros dependientes conserva la investigación mediante anulación. |
| `/api/checklist/[id]` | [`PUT`](../src/app/api/checklist/%5Bid%5D/route.ts#L8) | Actualiza la marca de avance o las notas de un componente del brote. |

## Casos y laboratorio

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/casos` | [`GET`](../src/app/api/casos/route.ts#L17) · [`POST`](../src/app/api/casos/route.ts#L68) | Filtra la matriz o registra un caso. La búsqueda admite casos sin brote. |
| `/api/casos/[id]` | [`GET`](../src/app/api/casos/%5Bid%5D/route.ts#L11) · [`PUT`](../src/app/api/casos/%5Bid%5D/route.ts#L49) · [`DELETE`](../src/app/api/casos/%5Bid%5D/route.ts#L111) | Consulta la ficha, edita sus datos o el vínculo con un brote, o anula el caso con motivo. |
| `/api/aislamientos` | [`POST`](../src/app/api/aislamientos/route.ts#L172) | Registra un hallazgo de un caso y evalúa los criterios de remisión. |
| `/api/aislamientos/[id]` | [`PUT`](../src/app/api/aislamientos/%5Bid%5D/route.ts#L57) · [`DELETE`](../src/app/api/aislamientos/%5Bid%5D/route.ts#L318) | Modifica el hallazgo, registra la remisión o el envío, o elimina el aislamiento con motivo. |

## Importación

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/importaciones/preview` | [`POST`](../src/app/api/importaciones/preview/route.ts#L115) | Lee la primera hoja o archivo de texto. Sugiere columnas, devuelve hasta ocho filas de muestra y evalúa la calidad. |
| `/api/importaciones/ejecutar` | [`POST`](../src/app/api/importaciones/ejecutar/route.ts#L32) | Comprueba los destinos, concilia duplicados, incorpora los casos admitidos y registra el resumen de la carga. |

## Seguimiento del brote

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/medidas` | [`POST`](../src/app/api/medidas/route.ts#L13) | Añade una medida de control al brote. |
| `/api/medidas/[id]` | [`PUT`](../src/app/api/medidas/%5Bid%5D/route.ts#L8) · [`DELETE`](../src/app/api/medidas/%5Bid%5D/route.ts#L52) | Actualiza el seguimiento de una medida o la elimina. |
| `/api/sitreps` | [`POST`](../src/app/api/sitreps/route.ts#L14) | Guarda el tipo y el contenido de un informe de situación. El envío se registra después. |
| `/api/sitreps/[id]` | [`PUT`](../src/app/api/sitreps/%5Bid%5D/route.ts#L10) · [`DELETE`](../src/app/api/sitreps/%5Bid%5D/route.ts#L86) | Actualiza el informe y el estado de envío o elimina el registro de trabajo. |
| `/api/udas` | [`POST`](../src/app/api/udas/route.ts#L14) | Crea una unidad de análisis para un caso fallecido, vinculado a un brote y sin otra UDA. |
| `/api/udas/[id]` | [`PUT`](../src/app/api/udas/%5Bid%5D/route.ts#L17) · [`DELETE`](../src/app/api/udas/%5Bid%5D/route.ts#L59) | Actualiza la clasificación y el análisis o elimina la unidad. |
| `/api/trazabilidades` | [`POST`](../src/app/api/trazabilidades/route.ts#L14) | Registra el medicamento o insumo investigado en el brote. |
| `/api/trazabilidades/[id]` | [`PUT`](../src/app/api/trazabilidades/%5Bid%5D/route.ts#L16) · [`DELETE`](../src/app/api/trazabilidades/%5Bid%5D/route.ts#L49) | Edita los datos del producto y los casos receptores o elimina el registro. |

## Exportaciones

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/export/capsula/[broteId]` | [`GET`](../src/app/api/export/capsula/%5BbroteId%5D/route.ts#L33) | Entrega la cápsula de Word. Genera otra versión si la huella del brote ya no coincide con la emisión activa. |
| `/api/export/matriz/[broteId]` | [`GET`](../src/app/api/export/matriz/%5BbroteId%5D/route.ts#L124) | Genera la matriz de Excel. Por brote contrasta la huella y conserva versiones. El valor `all` descarga la matriz global. |
| `/api/export/sitrep/[sitrepId]` | [`GET`](../src/app/api/export/sitrep/%5BsitrepId%5D/route.ts#L60) | Entrega el Word archivado o crea la emisión si falta. Con `?formato=pdf` genera una copia de trabajo actual. |
| `/api/export/uda/[udaId]` | [`GET`](../src/app/api/export/uda/%5BudaId%5D/route.ts#L32) | Recupera el documento de Word de la UDA o guarda la primera emisión disponible. |

## Emisiones y auditoría

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/reportes-emitidos` | [`GET`](../src/app/api/reportes-emitidos/route.ts#L7) | Lista las emisiones con filtros y paginación. |
| `/api/reportes-emitidos/[id]/descargar` | [`GET`](../src/app/api/reportes-emitidos/%5Bid%5D/descargar/route.ts#L10) | Comprueba la huella SHA-256 y entrega los bytes conservados de la versión seleccionada. |
| `/api/reportes-emitidos/[id]/rectificar` | [`POST`](../src/app/api/reportes-emitidos/%5Bid%5D/rectificar/route.ts#L11) | Regenera el documento y enlaza la versión nueva con la rectificada. |
| `/api/reportes-emitidos/[id]/anular` | [`POST`](../src/app/api/reportes-emitidos/%5Bid%5D/anular/route.ts#L16) | Marca la emisión como anulada y registra el motivo sin borrar el archivo histórico. |
| `/api/auditoria` | [`GET`](../src/app/api/auditoria/route.ts#L9) | Consulta el historial de operaciones con filtros y paginación. |

## Respaldos y recuperación

| Ruta | Métodos | Comportamiento |
| --- | --- | --- |
| `/api/meta` | [`GET`](../src/app/api/meta/route.ts#L19) | Consulta el conjunto activo, generación, versiones, integridad, último respaldo y puntos de recuperación. |
| `/api/respaldos` | [`GET`](../src/app/api/respaldos/route.ts#L7) · [`POST`](../src/app/api/respaldos/route.ts#L33) | Lista los respaldos generados o crea una copia completa con su enlace de descarga. |
| `/api/respaldos/[id]/descargar` | [`GET`](../src/app/api/respaldos/%5Bid%5D/descargar/route.ts#L8) | Recupera el archivo de respaldo y registra el inicio de la descarga. |
| `/api/respaldos/validar` | [`POST`](../src/app/api/respaldos/validar/route.ts#L17) | Evalúa el contenido y su efecto sobre los registros actuales. Prepara el archivo y calcula su huella. |
| `/api/respaldos/restaurar` | [`POST`](../src/app/api/respaldos/restaurar/route.ts#L17) | Verifica la huella confirmada y el motivo antes de aplicar el respaldo validado. |
| `/api/respaldos/recuperar` | [`GET`](../src/app/api/respaldos/recuperar/route.ts#L100) · [`POST`](../src/app/api/respaldos/recuperar/route.ts#L17) | Lista los puntos guardados. La misma ruta admite la consulta previa y la recuperación con confirmación y motivo. |

## Respuestas del Worker

Antes de ejecutar la operación, el [Worker](../sites/worker.ts#L6-L44) comprueba el origen declarado y el tamaño anunciado en las solicitudes distintas de `GET` y `HEAD`. Rechaza un origen ajeno con **403** y un cuerpo anunciado superior a 20 MiB con **413**. Una ruta desconocida devuelve **404** y un método sin función asociada devuelve **405**.

Una [escritura concurrente](../sites/storage.ts#L92-L123) puede devolver **409** si la revisión ya cambió. En ese caso, vuelve a leer el expediente antes de guardar. Los controladores también pueden devolver errores propios de cada operación.

[Volver al mapa](mapa.md) · [Cómo se guardan los cambios](arquitectura.md#persistencia)
