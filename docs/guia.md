[INSIGNIAAS](../README.md) · [Arquitectura](arquitectura.md) · [Abrir la aplicación](https://insignias.carlos9106.chatgpt.site)

# Investigar un brote en INSIGNIAAS

Este ejercicio recorre un expediente desde la primera sospecha hasta la consulta del informe archivado. Las capturas proceden de la [instalación local](../README.md#ejecutar-en-local) con una IPS de práctica y seis registros ficticios.

> Usa una base local vacía para repetir el ejemplo. Los códigos y recuentos pueden variar si hay otros brotes. Las fechas sirven para reproducir las pantallas de 2026.

## 1. Abrir la investigación

En **IPS → Nueva IPS**, escribe `PRUEBA01` como código, *IPS de práctica* como nombre, *Villavicencio* como municipio y *Meta* como departamento. Pulsa **Registrar IPS**.

En **Brotes → Nuevo brote**, elige esa IPS. Indica el **21 de diciembre de 2026** como fecha de identificación, registra **40** en **Número de expuestos** y escribe un motivo del cambio. Pulsa **Crear brote** y abre la fila que acaba de aparecer.

La pestaña **Resumen** reúne los datos del brote. En **Componentes**, registra en las notas qué llamó la atención del equipo y qué necesita verificar. La barra de avance se actualiza al marcar los componentes completados. Puedes volver a ellos durante toda la investigación.

## 2. Registrar y seguir las medidas

En la pestaña **Medidas**, selecciona **Nueva medida**. Elige la categoría, describe la acción y registra el responsable, el estado y la fecha de inicio. Pulsa **Registrar medida**. Cuando el equipo vuelva a evaluar la intervención, podrá actualizar su efectividad y registrar la fecha de fin.

Para reconstruir qué ocurrió después de una medida, compara la fecha en que comenzó con los nuevos inicios de síntomas en **Curva epidémica**. La valoración de efectividad queda a cargo del equipo.

## 3. Definir, buscar y vincular casos

En el encabezado del expediente, pulsa **Editar** y completa **Definición de caso**. En la pestaña **Casos** puedes usar **Crear caso** o **Agregar caso existente**. Para practicar la carga de los seis registros juntos, guarda el siguiente texto en un archivo llamado `ejercicio.csv`.

```csv
id,nombre,sexo,edad,fecha_inicio_sintomas,clasificacion
PRUEBA01,Ejemplo 1,F,36,18/12/2026,INFECCION
PRUEBA02,Ejemplo 2,M,68,18/12/2026,INFECCION
PRUEBA03,Ejemplo 3,F,48,19/12/2026,INFECCION
PRUEBA04,Ejemplo 4,M,71,19/12/2026,INFECCION
PRUEBA05,Ejemplo 5,F,65,20/12/2026,COLONIZACION
PRUEBA06,Ejemplo 6,M,54,20/12/2026,PENDIENTE
```

Abre **Importar del sistema de vigilancia** y pulsa **Seleccionar archivo**. Revisa el informe de calidad. Una fecha imposible impide incorporar la fila. Una advertencia, como una toma de muestra anterior al inicio de síntomas, permite revisar el registro antes de decidir.

![Vista inicial del importador en una instalación vacía.](../recursos/importacion.png)

Pulsa **Revisar mapeo y continuar**, comprueba a qué campo corresponde cada columna y elige **Continuar**. En este ejercicio, selecciona la IPS y el brote que creaste como destino de todo el lote. Escribe el motivo de la carga. Si cambiaste las opciones, pulsa **Actualizar informe con las opciones actuales**.

Antes de pulsar **Importar 6 casos**, comprueba que los seis pertenecen al mismo brote. Al terminar, revisa los recuentos de filas importadas y omitidas. En **Ver casos importados** podrás comprobar las clasificaciones.

## 4. Leer la curva y los indicadores

Vuelve a **Brotes**, abre el expediente y elige **Curva epidémica**. El 18 y el 19 de diciembre hay dos infecciones por día. El 20 aparece una colonización. El sexto registro sigue pendiente de clasificación y el expediente muestra el aviso **Indicadores provisionales**.

![Curva epidémica y resumen del expediente de práctica.](../recursos/expediente.png)

En **Indicadores**, selecciona el año 2026 y comprueba la tasa de ataque. Las cuatro infecciones entre 40 personas expuestas dan un 10 %. Escribe **60** en **Edad mínima** y pulsa **Aplicar filtros**. Quedan tres registros, dos con infección y uno con colonización. La aplicación deja la tasa sin calcular porque desconoce cuántas personas expuestas tenían esa edad o más.

Pulsa **Limpiar filtros**. En el mapa, selecciona Meta para ver sus municipios. El brote figura en Villavicencio por la ubicación de la IPS. Si un expediente incluye fallecimientos, la pestaña **Muertes (UDA)** permite registrar la unidad de análisis y su clasificación.

## 5. Revisar los hallazgos y la hipótesis

En **Casos IAAS**, abre **Ver detalle** para consultar los aislamientos del caso. **Registrar aislamiento** permite documentar la muestra, las fechas, el microorganismo y los resultados disponibles. En el ejercicio no se cargaron resultados de laboratorio.

En el expediente, pulsa **Editar** para actualizar **Hipótesis de contagio** y **Estado de la hipótesis**. Guarda en **Componentes** los hallazgos que respaldan la hipótesis y los que obligan a revisarla. Si la investigación incluye medicamentos o insumos, **Trazabilidad** reúne su información.

## 6. Dar seguimiento y recuperar lo informado

En **Alertas**, revisa los avisos de notificación, informes y cierre. En la pestaña **SITREP** del brote, consulta **Verificar antes de emitir**. Comprueba el total de casos, la disponibilidad de denominadores y el responsable registrado.

Pulsa **Generar SITREP**, elige **SITREP 24 horas**, añade una nota de prueba y selecciona **Generar y descargar**. El documento de Word queda archivado. El estado del envío sigue en **Borrador** hasta que se registra un envío real. Para este ejercicio deja el borrador sin enviar.

En **Historial y respaldos → Reportes emitidos**, busca el código del brote. Allí puedes consultar la versión del informe y los datos conservados al emitirlo. Si cambia la clasificación del sexto registro, esa primera emisión seguirá mostrando las cifras de su fecha de corte.

## Consultar al asistente desde cualquier vista

Abre el chat en la esquina inferior derecha. Con una conversación nueva, pregunta **«¿Cuántas mujeres hay en los brotes?»**. En la base de práctica aparecen tres registros con sexo femenino de seis casos vinculados. El recuento abarca todos los años y excluye los casos y brotes anulados. Después pide **«Descarga todos los casos en Excel»** para obtener el botón de descarga.

<p align="center"><img src="../recursos/asistente.png" width="448" alt="El chat responde con tres de seis registros y ofrece la descarga completa de casos en Excel."></p>

Si tienes un [proveedor de IA configurado](arquitectura.md#configurar-un-proveedor-de-ia), puedes pedir un resumen de las clasificaciones o buscar el SITREP de un brote por su código. El modelo recibe una selección de datos. Verifica las cifras en **Indicadores** y los informes en **Reportes emitidos**. Evita incluir datos personales en el chat.

[Volver al proyecto](../README.md) · [Cómo procesa la consulta el servidor](arquitectura.md#asistente-de-ia)
