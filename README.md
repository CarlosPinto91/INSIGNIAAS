<p align="center">
  <a href="https://insignias.carlos9106.chatgpt.site"><img src="recursos/expediente-iaas.webp" width="100%" alt="Abrir INSIGNIAAS. 14 componentes de la investigación de IAAS en un solo expediente. Las fichas de casos forman una curva epidémica."></a>
</p>

<p align="center"><strong>INvestigación y Seguimiento Inteligente para la Gestión y coNtrol de brotes de IAAS</strong></p>

<p align="center">
  <strong><a href="https://insignias.carlos9106.chatgpt.site">Abrir INSIGNIAAS</a></strong> &nbsp; · &nbsp;
  <a href="#cómo-se-investiga-un-brote">Guía de uso</a> &nbsp; · &nbsp;
  <a href="#asistente-de-ia">Asistente de IA</a> &nbsp; · &nbsp;
  <a href="docs/mapa.md">Mapa de la aplicación</a> &nbsp; · &nbsp;
  <a href="docs/arquitectura.md">Arquitectura</a> &nbsp; · &nbsp;
  <a href="docs/diagnostico/README.md">Diagnóstico</a> &nbsp; · &nbsp;
  <a href="#ejecutar-en-local">Ejecutar en local</a>
</p>

Desarrollé **INSIGNIAAS** para que un equipo de vigilancia pueda investigar un brote de infecciones asociadas a la atención en salud (IAAS) desde la primera sospecha hasta el cierre. En el **Panel principal** puede ver qué brotes siguen activos, cuántos casos se han registrado y qué plazos requieren atención.

Al abrir un brote, el equipo encuentra en un mismo expediente la definición de caso, el número de personas expuestas, los resultados de laboratorio y las medidas de control. Si aparece un caso nuevo, puede revisar cuándo empezaron los síntomas, contrastar el hallazgo con la hipótesis de contagio y actualizar el informe de situación. Cada emisión conserva los datos que la sustentaron, incluso si después cambia la clasificación de un caso. Desde el mismo expediente, el equipo puede pedirle al **asistente de IA** que resuma los casos o localice un informe por su código de brote.

## Cómo se investiga un brote

En **Brotes**, abre el expediente y entra en **Componentes**. Ahí puedes marcar el avance de los **14 componentes de la investigación** y guardar evidencias o notas en cada uno. Esta guía los agrupa en seis etapas. El [asistente de IA](#asistente-de-ia) está disponible en todas ellas.

| Etapa | Cómo se trabaja en INSIGNIAAS |
| --- | --- |
| **1. Reconocer el brote** | Busca la institución prestadora de servicios de salud en **IPS**. En **Brotes → Nuevo brote**, registra la fecha de identificación, el servicio y el número de expuestos. En **Componentes**, anota qué motivó la investigación. |
| **2. Documentar las medidas de control** | En **Medidas → Nueva medida**, registra la acción, quién la ejecuta y cuándo empieza. Actualiza el estado y la efectividad a medida que el equipo hace seguimiento. |
| **3. Definir y buscar casos** | Contrasta los diagnósticos con los resultados de laboratorio. En **Editar**, documenta la definición de caso. Crea o vincula registros en **Casos**. Si usas **Importar del sistema de vigilancia**, revisa las columnas, los duplicados y el brote de destino. |
| **4. Describir el brote** | En **Curva epidémica**, compara infecciones y colonizaciones por fecha de inicio de síntomas. En **Indicadores**, filtra por población y ubica los brotes según el municipio de la IPS. Si hubo fallecimientos, documenta su análisis en **Muertes (UDA)**. |
| **5. Contrastar la hipótesis** | Revisa los aislamientos en **Casos IAAS** y contrástalos con los servicios y fechas de los casos. En **Editar**, actualiza la hipótesis de contagio y su estado. Usa **Trazabilidad** para documentar medicamentos o insumos bajo investigación. |
| **6. Mantener la vigilancia e informar** | Revisa **Alertas** y los casos nuevos. En **SITREP**, verifica las cifras y genera el informe de situación de 24 horas, 72 horas, avance o cierre. Registra el envío por separado. Pide al **asistente de IA** que localice el informe y comprueba la versión en **Reportes emitidos**. |

**Un expediente de ejemplo.** De seis registros ficticios, cuatro corresponden a infecciones, uno a colonización y uno sigue pendiente de clasificación. La curva muestra los cinco registros clasificados. El aviso amarillo explica por qué las cifras siguen siendo provisionales.

[![Expediente ficticio con cuatro infecciones, una colonización, un caso pendiente y la curva por inicio de síntomas.](recursos/expediente.png)](recursos/expediente.png)

[Reproducir este recorrido paso a paso en local](docs/guia.md)

## Asistente de IA

Abre el **botón de chat** de la esquina inferior derecha desde cualquiera de las ocho vistas. Puedes consultar recuentos, pedir un resumen de un brote o buscar un informe sin salir de la pantalla en la que estás trabajando.

| Pregunta o solicitud | Qué hace el asistente |
| --- | --- |
| «¿Cuántas mujeres hay en los brotes?» | En una conversación nueva, el servidor cuenta los casos vinculados a brotes. En el ejemplo encuentra **3 de 6 registros** con sexo femenino. Una persona puede figurar en más de un registro. |
| «Resume los casos y los SITREP del brote BR-2026-001» | Con un proveedor de IA configurado, el modelo puede resumir las clasificaciones y el estado de envío de los informes disponibles. Comprueba el resumen en el expediente. |
| «Descarga todos los casos en Excel» | Ofrece un botón para descargar la matriz completa. La aplicación también comprueba los documentos que propone un modelo antes de mostrar sus enlaces. |

Los recuentos directos y la descarga completa funcionan sin credenciales de IA. Para los resúmenes se necesita un proveedor configurado. Evita incluir datos personales en las preguntas.

[Ver la conversación de ejemplo](recursos/asistente.png) · [Seguir el recorrido de una consulta](docs/arquitectura.md#asistente-de-ia)

## Mapa de la aplicación

Puedes abrir el mismo expediente desde **Brotes**, la tabla del **Panel principal**, un caso vinculado, una alerta con brote o el detalle de **Indicadores**. Las flechas muestran estos accesos y el paso entre **Importar** y **Casos IAAS**. Las líneas punteadas indican qué vistas comparten información con el expediente.

[![Mapa de INSIGNIAAS con las ocho vistas, las ocho pestañas de Brotes y el asistente de IA.](recursos/mapa-insigniaas.svg)](docs/mapa.md)

[**Explorar el mapa completo**](docs/mapa.md) · [Arquitectura del Worker](docs/arquitectura.md) · [39 rutas de API](docs/api.md) · [12 modelos de datos](docs/mapa.md#modelo-de-datos)

### Diagnóstico del código con Archify

Archify registró **0 errores, 0 advertencias y 0 observaciones informativas** en [`9aa8e6d`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/9aa8e6d84093d6c306edc511e60180f326ca9564). Consulta las [94 correcciones](docs/diagnostico/hallazgos.md) y las [47 pruebas automatizadas](docs/verificacion.md#verificación-de-las-94-correcciones). La [comprobación complementaria de duplicados](docs/diagnostico/README.md#cobertura-de-duplicados) cubrió los 192 archivos de la aplicación, incluidos los ocho más cortos.

El mapa radial conecta **192 archivos** de **39 módulos**. El árbol 3D muestra dónde se agrupan las **1242 funciones**. Pulsa cada imagen para ampliar el mapa o girar el modelo en GitHub.

<p align="center">
  <a href="docs/diagnostico/radial.svg"><img src="docs/diagnostico/radial.svg" width="53%" alt="Mapa radial de INSIGNIAAS con los 39 módulos y sus dependencias"></a>
  <a href="docs/diagnostico/arbol.stl"><img src="docs/diagnostico/atlas-3d.gif" width="43.4%" alt="Modelo de las dependencias de INSIGNIAAS en Atlas 3D"></a>
</p>

[**Leer el diagnóstico**](docs/diagnostico/README.md) · [Mapa radial](docs/diagnostico/radial.svg) · [Modelo 3D](docs/diagnostico/arbol.stl) · [Seguimiento de las 94 correcciones](docs/diagnostico/hallazgos.md)

## Ejecutar en local

Con **Git y Node.js 24** instalados, abre una terminal y ejecuta los siguientes comandos.

```sh
git clone https://github.com/CarlosPinto91/INSIGNIAAS.git
cd INSIGNIAAS
npm ci --ignore-scripts
npm start
```

Abre [http://127.0.0.1:8787](http://127.0.0.1:8787). La primera ejecución crea el esquema vacío. Los siguientes arranques conservan los datos en `.local/`. El servidor local usa Miniflare y funciona sin una cuenta de Cloudflare. Las consultas a proveedores externos de IA están desactivadas por defecto.

> [!IMPORTANT]
> El entorno local es un prototipo de uso individual. Utiliza únicamente datos ficticios. Los controles de acceso del sitio original pertenecen al alojamiento. Esta copia no incorpora ese inicio de sesión.

### Verificar el código

[GitHub Actions](https://github.com/CarlosPinto91/INSIGNIAAS/actions/workflows/ci.yml) ejecuta estos controles con Node.js 22.13.0 y 24. En paralelo, Archify y la [prueba de duplicados](docs/verificacion.md#archivos-cortos-y-duplicados) comprueban que el análisis cubra el 100 % de los archivos de la aplicación seleccionados en cada revisión.

```sh
npm run lint
npm run format:check
npm test
npm run typecheck
npm run build
```

Durante el desarrollo puedes usar `npm run typecheck:dev` y, si ya tienes Bun instalado, `npm run test:bun`. Consulta [las pruebas y el formato](docs/verificacion.md#ejecución) antes de enviar cambios.

---

<sub>Proyecto personal. No representa una posición institucional. [Créditos de la cartografía y las fuentes](docs/arquitectura.md#créditos).</sub>
