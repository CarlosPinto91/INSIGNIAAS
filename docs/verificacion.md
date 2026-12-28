[INSIGNIAAS](../README.md) · [Arquitectura](arquitectura.md) · [Abrir la aplicación](https://insignias.carlos9106.chatgpt.site)

# Verificación del aplicativo

El repositorio incluye las pruebas del código de INSIGNIAAS. El [ejecutor](../sites/test-analytics.mjs) compila los archivos de prueba con esbuild y los ejecuta con el módulo de pruebas de Node.js. Para los ensayos de la API, sustituye la base y los servicios de IA por [datos y respuestas de prueba](../sites/analytics-fixture.ts).

## Ejecución

Tras instalar las dependencias con `npm ci --ignore-scripts`, ejecuta desde la raíz del proyecto lo siguiente.

```sh
npm test
npm run typecheck
npm run build
npm run preview
```

El último comando sirve el cliente y la API del Worker en [127.0.0.1:8787](http://127.0.0.1:8787). También se puede compilar y arrancar con `npm start`.

## Pruebas automatizadas

| Archivo | Pruebas | Qué comprueba |
| --- | ---: | --- |
| [Calidad de importación](../sites/import-quality.test.ts) | 11 | Fechas imposibles, años bisiestos, filas vacías, duplicados y conciliación de episodios. |
| [Indicadores y consultas](../sites/analytics.test.ts) | 10 | Filtros combinados, denominadores, registros anulados y recuentos directos. |
| [Contexto del asistente](../sites/assistant-limits.test.ts) | 6 | Reducción del contexto tras un 413, cancelación, límites de uso y conservación de la pregunta. |
| [Descargas y caché](../sites/assistant-performance.test.ts) | 4 | Exportaciones, límites de tamaño, aislamiento de copias y cambio de versión. |
| [Selección de proveedores](../sites/nvidia-router.test.ts) | 2 | Conmutación ante fallos y pausa cuando se agota una cuota. |
| **Total** | **33** | **Cinco archivos de pruebas.** |

En la revisión con Node.js 24 se ejecutaron las 33 pruebas tanto en el código de origen como en la copia pública. Las dos ejecuciones terminaron sin fallos. También se completaron la comprobación de tipos y la compilación del cliente y del Worker de esta copia.

## Comprobaciones con una instalación vacía

Estas comprobaciones ejercitan el servidor local y la interfaz. Se realizan aparte de las 33 pruebas automatizadas.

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
