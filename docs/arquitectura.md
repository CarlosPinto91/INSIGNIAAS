[INSIGNIAAS](../README.md) · [Pruebas](verificacion.md) · [Abrir la aplicación](https://insignias.carlos9106.chatgpt.site)

# Ingeniería de un expediente de brote

Un mismo expediente tiene que responder preguntas sobre momentos distintos. ¿Qué sabemos hoy del brote? ¿Qué sabíamos cuando se emitió el informe? ¿Qué pasa si dos personas corrigen los datos al mismo tiempo?

En la versión 11 del aplicativo, la interfaz agrupa **8 vistas**. El servidor expone **39 rutas de API** y el esquema de Prisma organiza **12 modelos**. El diagrama resume qué parte del sistema mantiene el estado entre peticiones.

![La interfaz React consulta un Worker que utiliza Prisma y SQLite. D1 identifica la versión activa y R2 conserva los archivos.](../recursos/arquitectura.svg)

El [cliente](../sites/client.tsx) monta las vistas de React y TypeScript. [Vite](../vite.config.ts) compila el cliente y [esbuild](../sites/build.mjs) empaqueta el Worker y sus módulos WebAssembly. El [registro de rutas](../sites/routes.generated.ts) vincula cada petición con los módulos de [la API](../src/app/api/).

El [esquema de Prisma](../prisma/schema.prisma) vincula instituciones prestadoras de servicios de salud (IPS), brotes, casos, aislamientos, medidas de control e informes. El modelo también incluye los eventos de auditoría y los documentos emitidos.

## Importación

Al cargar una hoja de Excel, el equipo puede revisar la correspondencia entre columnas y variables antes de escribir en el expediente. La vista previa distingue errores que impiden importar una fila de advertencias que requieren revisión.

| Ejemplo ficticio | Comportamiento del importador |
| --- | --- |
| La fecha es el 31 de febrero | Omite la fila e indica el campo que se debe corregir. |
| Una fecha de toma de muestra precede al inicio de síntomas | Señala la secuencia para revisión. Esta advertencia por sí sola permite conservar la fila. |
| Un identificador se repite con espacios o diferencias de mayúsculas | Normaliza el identificador y lo contrasta con la base y el propio lote. |
| La clasificación es irreconocible | Mantiene el registro pendiente de clasificación. |

**Distinguir personas y episodios.** Cuando falta el identificador de vigilancia, el importador puede contrastar la combinación de documento, fecha de inicio de síntomas y microorganismo. Si falta el documento, descarta esa vía de comparación. Así evita unir episodios solo porque coinciden dos campos. La conciliación depende de la calidad de los identificadores disponibles.

Cada carga vincula los registros con un lote y guarda un resumen de lo que se incorporó y lo que se omitió. El informe de calidad limita a 200 los hallazgos que muestra en detalle y conserva los recuentos completos.

## Indicadores

El servidor distingue los filtros que seleccionan brotes completos de los que seleccionan casos dentro de cada brote.

- **Territorio, institución o brote.** La selección conserva el total de expuestos de cada brote incluido.
- **Edad, sexo o estado vital.** La selección cambia los casos que entran en el cálculo. El sistema vuelve a contar esos registros y conserva solo las unidades de análisis vinculadas. El total de expuestos del brote deja de servir como denominador del subgrupo.

La tasa de ataque del aplicativo se calcula como **100 × infecciones / personas expuestas**. Una clasificación pendiente queda separada de las infecciones y de las colonizaciones. El cálculo actual excluye los casos y brotes anulados.

### Dos brotes de distinto tamaño

| Brote simulado | Infecciones | Expuestos | Tasa de ataque |
| --- | ---: | ---: | ---: |
| Norte | 4 | 40 | 10 % |
| Sur | 3 | 10 | 30 % |
| **Conjunto** | **7** | **50** | **14 %** |

Para el conjunto se suman los recuentos antes de dividir. El promedio simple de los porcentajes daría 20 % y asignaría el mismo peso a grupos de tamaños distintos. Si se pierde el total de expuestos de Sur, el sistema conserva el 10 % de Norte y deja el indicador conjunto sin calcular.

En el [módulo de indicadores](../src/lib/iaas/indicadores.ts), `null` indica que faltan datos para obtener la tasa. Una tasa del 0 % requiere un denominador válido y cero infecciones. Las [pruebas de la API](../sites/analytics.test.ts) comprueban qué pasa al seleccionar un subgrupo.

## Persistencia

El [servidor](../sites/storage.ts) abre el expediente SQLite en memoria mediante **WebAssembly**. Un [adaptador](../sites/sql-adapter.ts) permite usar Prisma con esa conexión. Cada petición trabaja con su propia copia.

- **D1** conserva la revisión y un manifiesto que indica cuáles son los objetos vigentes.
- **R2** almacena las copias del expediente y los archivos bajo claves independientes.

### Qué ocurre al guardar

1. Dos solicitudes leen la misma revisión en D1 y preparan sus cambios por separado.
2. Cada una guarda en R2 los objetos nuevos que necesita.
3. Cada solicitud intenta cambiar el manifiesto en D1 con la condición de que la revisión leída siga vigente. La primera que cumple la condición incrementa la revisión.
4. Si la actualización afecta a cero filas, la segunda solicitud intenta retirar sus objetos nuevos y devuelve **HTTP 409**. Para guardar ese cambio hay que revisar la versión actual y volver a aplicarlo.

Este patrón se conoce como **control de concurrencia optimista**. La operación condicional protege el cambio de referencia en D1. La escritura en R2 ocurre antes, de modo que un fallo entre ambos pasos puede dejar objetos sin referencia. La comparación cubre solicitudes que leyeron la misma revisión durante el procesamiento. Por sí sola no detecta que alguien dejó un formulario abierto antes de iniciar su petición.

### Coste y límites

| Decisión | Ventaja | Coste |
| --- | --- | --- |
| Una copia de SQLite por petición | Aísla las conexiones y permite reutilizar las consultas existentes. | El consumo de memoria depende del tamaño del expediente. La publicación admite hasta 20 MiB por expediente. |
| Caché de una copia de hasta 2 MiB por instancia | Evita volver a descargar los mismos bytes de R2. | Cada petición sigue consultando D1 para comprobar qué versión corresponde. |
| Una revisión para el expediente completo | Simplifica la confirmación de un conjunto de cambios y archivos. | Dos escrituras pueden entrar en conflicto aunque cambien registros distintos. Las versiones acumuladas ocupan espacio. |

El servidor mide el tiempo de procesamiento mediante `Server-Timing`. Para evaluar otro volumen de trabajo habría que medir latencia, memoria y frecuencia de conflictos con expedientes representativos. La [verificación](verificacion.md) se centró en el comportamiento funcional.

## Informes

El informe de situación, o **SITREP**, tiene dos usos. Para recuperar lo que se comunicó en un corte anterior, la descarga de Word entrega los bytes de la emisión activa archivada. Para trabajar con los datos actuales, el PDF se genera en el momento de la consulta.

Si se rectifica una emisión, el sistema conserva el original y registra la relación entre versiones en la auditoría. También calcula una huella SHA-256 del archivo y la vuelve a comprobar al descargarlo. Son controles distintos. La huella permite comparar el contenido y el historial explica el cambio.

## Asistente

El servidor puede resolver una pregunta inicial y concreta como «¿Cuántas mujeres hay en los brotes?» con un recuento directo de los registros. Si hay un filtro adicional o mensajes previos, evita ese atajo para conservar el contexto de la pregunta.

En las consultas que requieren un modelo, el servidor prepara resúmenes con campos seleccionados y acota el historial. Si el proveedor rechaza la petición por tamaño (`413`), hace un intento adicional con menos contexto. Ante un límite de solicitudes (`429`), aplica una pausa y puede pasar a otro proveedor.

**Una propuesta de descarga pasa por el servidor.** Para un SITREP se comprueban el identificador contra los informes del contexto y el formato solicitado. El servidor construye el enlace de una acción válida y descarta referencias desconocidas o repetidas. Los indicadores numéricos se calculan en la aplicación, independientemente del texto que genere el modelo.

## Ejecución local

El [servidor local](../sites/local.mjs) ejecuta el Worker compilado en Miniflare. La primera vez genera el esquema SQLite a partir del modelo de Prisma e inicializa las versiones locales de D1 y R2. Al reiniciar conserva el manifiesto existente. La carpeta `.local/` queda fuera de Git.

La copia pública excluye el manifiesto de alojamiento, los identificadores del despliegue, las credenciales, los respaldos, los datos de inicialización y el libro de ejemplo. La cabecera identifica la instancia local y el importador permite seleccionar un archivo propio. El entorno local escucha en la dirección de bucle local y carece del control de acceso de Sites. Utiliza solo datos ficticios y no expongas ese servidor a Internet.

### Configurar un proveedor de IA

Por defecto, el proceso local no pasa credenciales de IA al Worker. Para habilitarlo, define `INSIGNIAAS_IA_LOCAL=1` y la variable del proveedor en el entorno del proceso antes de arrancar. Por ejemplo, el adaptador de Groq lee `GROQ_API_KEY` y admite `GROQ_MODEL` como opción. Las demás opciones se encuentran en la [configuración de proveedores](../src/lib/iaas/asistente/proveedores.server.ts).

Las consultas que utilizan un proveedor externo pueden transmitir la pregunta, el historial y el contexto preparado por el asistente. Mantén las credenciales fuera del repositorio. Las pruebas de la aplicación funcionan sin ellas.

## Créditos

La [cartografía](../public/maps/) procede del Marco Geoestadístico Nacional 2025 del DANE, con [simplificación de Yachay Julian Tolosa Bello](https://github.com/ytolosa/mapas-colombia) bajo [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Los archivos incluyen las fuentes y las adaptaciones. La portada usa una versión simplificada de los límites departamentales, sin datos de brotes.

La interfaz utiliza Geist y Geist Mono. El repositorio incluye Noto Sans con su [licencia SIL Open Font License](../sites/OFL.txt).

[Volver al proyecto](../README.md) · [Qué se probó y cómo repetirlo](verificacion.md)
