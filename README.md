<p align="center">
  <a href="https://insignias.carlos9106.chatgpt.site"><img src="recursos/expediente-iaas.webp" width="100%" alt="Abrir INSIGNIAAS. INvestigación y Seguimiento Inteligente para la Gestión y coNtrol de brotes de IAAS"></a>
</p>

<p align="center">
  <strong><a href="https://insignias.carlos9106.chatgpt.site">Abrir INSIGNIAAS</a></strong> &nbsp; · &nbsp;
  <a href="#cómo-se-investiga-un-brote">Guía de uso</a> &nbsp; · &nbsp;
  <a href="#asistente-de-ia">Asistente de IA</a> &nbsp; · &nbsp;
  <a href="#arquitectura-del-worker">Arquitectura del Worker</a> &nbsp; · &nbsp;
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

**INSIGNIAAS en menos de 40 segundos.** Sigue un brote con seis casos ficticios desde el panel principal hasta la consulta al asistente. Las ventanas «Guía visual» del video explican qué puedes hacer en cada una de las ocho secciones.

https://github.com/user-attachments/assets/3ece86f6-790e-461e-9a3e-5bfa22b71ed1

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

## Arquitectura del Worker

El **Worker de Cloudflare** carga INSIGNIAAS en tu navegador y dirige cada solicitud, desde abrir un brote hasta guardar un caso.

**Toca un bloque o pasa el cursor sobre él.** El mapa destaca sus conexiones y explica su función en la parte inferior.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: "#090d11"
    lineColor: "#68c3ae"
    primaryTextColor: "#f3f8fb"
    darkMode: true
  block:
    padding: 36
  themeCSS: |
    .block { touch-action:manipulation; user-select:none; }
    .composite {
      transform-origin:center;
      transform-box:fill-box;
      transform:translateY(-24px) scale(1.035,1.095);
      rx:27px; ry:27px;
    }
    .node rect:not(.composite) { rx:22px; ry:22px; stroke-width:2px; }
    .node:not(.default,.cabecera,.lectura) { cursor:pointer; }
    .node .label { pointer-events:none; }
    .nodeLabel p {
      margin:0; width:184px; height:140px;
      display:flex; flex-direction:column; justify-content:center;
      text-align:left; font:500 20px/1.25 system-ui,sans-serif;
    }
    :is(svg[viewBox] .block) .node:not(.default,.lectura) .label { transform:translate(-141px,-107px) scale(1.53); }
    .nodeLabel i { font:500 15px/24px ui-monospace,monospace; text-align:right; margin-bottom:10px; }
    .nodeLabel b { font-size:25px; font-weight:650; letter-spacing:-.55px; color:#f0f6fa; }
    .nodeLabel em { font-size:17px; font-weight:450; font-style:normal; color:#bacbd4; margin-top:3px; }
    .cabecera i { text-align:left; letter-spacing:1.9px; text-transform:uppercase; }
    .cabecera i:before { content:""; display:inline-block; width:19px; height:2px; margin:0 8px 4px 0; background:currentColor; }
    .cabecera b { font-size:26px; line-height:1.19; }
    .node:not(.cabecera) i:before {
      content:""; float:left; width:24px; height:24px;
      transform-origin:left center; scale:1.24; background:currentColor;
    }
    .lectura .nodeLabel p { width:1140px; white-space:normal; }
    :is(svg[viewBox] .block) .lectura .label { transform:translate(-704px,-70px); }
    .lectura b { display:none; font-size:32px; }
    .lectura strong { font-weight:650; }
    .lectura em { display:block; font-size:27px; line-height:1.32; letter-spacing:0; margin-top:8px; }
    .flowchart-link { stroke:#6ec3ae; stroke-width:3px; }
    .flowchart-link[data-id*="-datos"] { stroke:#deb181; }
    .flowchart-link[data-id$="-chat-ia"] { stroke:#bdaaf8; stroke-dasharray:7 5; }
    .flowchart-link[data-id$="-pruebas-web"] { stroke:#97adbf; stroke-dasharray:3 5; }
    marker { overflow:visible; }
    marker .arrowMarkerPath { fill:#b2cbd1; transform-box:fill-box; transform-origin:right center; transform:scale(1.4); }
    .node.mint { --tone:#78e8ce; }
    .node.mint rect.basic { stroke:#43786f; }
    .node.ice { --tone:#8ecdfb; }
    .node.ice rect.basic { stroke:#446883; }
    .node.sand { --tone:#ffca95; }
    .node.sand rect.basic { stroke:#806343; }
    .node.violet { --tone:#bdaaf8; }
    .node.violet rect.basic { stroke:#695d86; }
    .node.gray { --tone:#abb9c5; }
    .node.gray rect.basic { stroke:#526373; }
    [id$="-web"] i:before { clip-path:path(evenodd,"M2 4H22V18H13V20H16V22H8V20H11V18H2Z M4 6H20V16H4Z M7 8H12V10H7Z M14 8H17V10H14Z M7 12H15V14H7Z"); }
    [id$="-worker"] i:before { clip-path:path(evenodd,"M12 1L22 6.5V17.5L12 23L2 17.5V6.5Z M12 3L3.8 7.5V16.5L12 21L20.2 16.5V7.5Z M6 11H9L11 5.8L13.2 14L14.2 11H18V13H15.4L13.2 18.8L10.8 10.8L10 13H6Z"); }
    [id$="-api"] i:before { clip-path:path(evenodd,"M9 3V5H5V19H9V21H5Q3 21 3 19V5Q3 3 5 3Z M15 3H19Q21 3 21 5V19Q21 21 19 21H15V19H19V5H15Z M7 11H15L12 8L13.4 6.6L18.8 12L13.4 17.4L12 16L15 13H7Z"); }
    [id$="-datos"] i:before { clip-path:path(evenodd,"M2 3H10L13 6H22V21H2Z M4 5H9.3L12.3 8H20V9H4Z M4 11H20V19H4Z M11 12H13V14H15V16H13V18H11V16H9V14H11Z"); }
    [id$="-d1"] i:before { clip-path:path(evenodd,"M3 5C3 .2 21 .2 21 5V19C21 24 3 24 3 19Z M5 5C5 2.5 19 2.5 19 5C19 7.5 5 7.5 5 5Z M5 7.5Q12 10.2 19 7.5V12C19 14.5 5 14.5 5 12Z M5 14.5Q12 17.2 19 14.5V19C19 21.5 5 21.5 5 19Z"); }
    [id$="-r2"] i:before { clip-path:path(evenodd,"M2 3H22V10H20L19 22H5L4 10H2Z M4 5H20V8H4Z M6 10H18L17.2 20H6.8Z M9 13H15V15H9Z"); }
    [id$="-analisis"] i:before { clip-path:path(evenodd,"M3 2H5V19H22V21H3Z M8 10H10V17H8Z M13 4H15V17H13Z M18 8H20V17H18Z"); }
    [id$="-chat"] i:before { clip-path:path(evenodd,"M3 20V6Q3 3 6 3H18Q21 3 21 6V15Q21 18 18 18H9L3 22Z M5 18L8 16H18Q19 16 19 15V6Q19 5 18 5H6Q5 5 5 6Z M8 8H16V10H8Z M8 12H13V14H8Z"); }
    [id$="-ia"] i:before { clip-path:path(evenodd,"M10 3Q11 12 19 13Q11 15 10 23Q9 15 1 13Q9 12 10 3Z M10 9Q9 12 6 13Q9 14 10 17Q11 14 14 13Q11 12 10 9Z M18 1H20V4H23V6H20V9H18V6H15V4H18Z"); }
    [id$="-pruebas"] i:before { clip-path:path(evenodd,"M4 4H8V1H16V4H20V22H4Z M6 6H8V7H16V6H18V20H6Z M10 3H14V5H10Z M7.5 13L9 11.5L11 13.5L15 9.5L16.5 11L11 16.5Z"); }
    .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) [id$="-worker"] rect.basic, .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) rect.basic { stroke:var(--tone); stroke-width:3px; filter:drop-shadow(0 0 13px #52e2c22b); }
    .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) .lectura b:nth-child(2),
    [id$="-web"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(1),
    [id$="-worker"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(2),
    [id$="-api"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(3),
    [id$="-datos"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(4),
    [id$="-d1"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(5),
    [id$="-r2"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(6),
    [id$="-analisis"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(7),
    [id$="-chat"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(8),
    [id$="-ia"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(9),
    [id$="-pruebas"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(10) { display:block; }
    .lectura b:nth-child(2) strong, .lectura b:nth-child(3) strong { color:#78e8ce; }
    .lectura b:nth-child(1) strong, .lectura b:nth-child(7) strong { color:#8ecdfb; }
    .lectura b:nth-child(4) strong, .lectura b:nth-child(5) strong, .lectura b:nth-child(6) strong { color:#ffca95; }
    .lectura b:nth-child(8) strong, .lectura b:nth-child(9) strong { color:#bdaaf8; }
    .lectura b:nth-child(10) strong { color:#abb9c5; }
    .block:has(:where(.node:not(.default,.cabecera,.lectura)):is(:hover,:active,:focus-within)) .flowchart-link { opacity:.26; }
    .block:has([id$="-web"]:is(:hover,:active,:focus-within)) [data-id*="-web"],
    .block:has([id$="-worker"]:is(:hover,:active,:focus-within)) [data-id*="-worker"],
    .block:has([id$="-api"]:is(:hover,:active,:focus-within)) [data-id*="-api"],
    .block:has([id$="-datos"]:is(:hover,:active,:focus-within)) [data-id*="-datos"],
    .block:has([id$="-d1"]:is(:hover,:active,:focus-within)) [data-id*="-d1"],
    .block:has([id$="-r2"]:is(:hover,:active,:focus-within)) [data-id*="-r2"],
    .block:has([id$="-analisis"]:is(:hover,:active,:focus-within)) [data-id*="-analisis"],
    .block:has([id$="-chat"]:is(:hover,:active,:focus-within)) [data-id*="-chat"],
    .block:has([id$="-ia"]:is(:hover,:active,:focus-within)) [data-id*="-ia"],
    .block:has([id$="-pruebas"]:is(:hover,:active,:focus-within)) [data-id*="-pruebas"] { opacity:1; stroke-width:5px; }
    @media (max-device-width:1199px) {
      .nodeLabel p { height:206px; }
      :is(svg[viewBox] .block) .node:not(.default,.lectura) .label { transform:translate(-141px,-158px) scale(1.53); }
      .composite { transform:translateY(10px) scale(1.01,1.27); }
      .node:not(.cabecera,.lectura) .nodeLabel p { text-align:center; align-items:center; }
      .node:not(.cabecera) .nodeLabel i { font-size:0; line-height:1; margin-bottom:42px; }
      .node:not(.cabecera) i:before { transform-origin:center; scale:2.32; }
      .node:not(.lectura) .nodeLabel em { display:none; }
      .nodeLabel b { font-family:Arial,sans-serif; font-size:35px; letter-spacing:-1.3px; }
      .cabecera b { font-size:31px; letter-spacing:-.7px; }
      .cabecera i { font-size:24px; letter-spacing:.6px; margin-bottom:14px; }
      .cabecera i:before { display:none; }
      .flowchart-link { stroke-width:6px; }
      marker .arrowMarkerPath { transform:scale(2.8); }
      :is(svg[viewBox] .block) .node:not(.default,.cabecera,.lectura):is(:hover,:active) .label { transform:translate(-151px,-169px) scale(1.64); }
      .node:not(.default,.cabecera,.lectura):is(:hover,:active) rect.basic { transform-box:fill-box; transform-origin:center; transform:scale(1.045); }
      .node rect:not(.composite) { stroke-width:3px; }
      .block .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) rect.basic { stroke-width:5px; }
      .lectura .nodeLabel p { width:1050px; }
      :is(svg[viewBox] .block) .lectura .label { transform:translate(-718px,-103px); }
      .lectura em { font-size:38px; }
      .lectura b { font:600 46px/1.2 system-ui,sans-serif; }
    }
    @media (max-device-width:586px) {
      .composite { transform:translateY(74px) scale(1,1.49); }
      :is(svg[viewBox] .block) .lectura rect.basic { transform-box:fill-box; transform-origin:center top; transform:scaleY(1.94); }
      .lectura .nodeLabel p { width:400px; }
      :is(svg[viewBox] .block) .lectura .label { transform:translate(-714px,-112px) scale(2.26); }
      .lectura b { font:600 26px/1.17 system-ui,sans-serif; letter-spacing:-.57px; }
      .lectura em { font-size:24px; line-height:1.25; }
    }
    @media (max-device-width:426px) {
      .composite { transform:translateY(106px) scale(1,1.62); }
      :is(svg[viewBox] .block) .lectura rect.basic { transform:scaleY(2.25); }
      .lectura .nodeLabel p { width:335px; }
      :is(svg[viewBox] .block) .lectura .label { transform:translate(-718px,-93px) scale(2.46); }
    }
    @media (max-device-width:356px) {
      .composite { transform:translateY(151px) scale(1,1.8); }
      :is(svg[viewBox] .block) .lectura rect.basic { transform:scaleY(2.59); }
      .lectura .nodeLabel p { width:273px; }
      :is(svg[viewBox] .block) .lectura .label { transform:translate(-718px,-98px) scale(2.93); }
    }
---
block-beta
    columns 1
    block:plano
        columns 4
        titulo["<i>Floorplan</i><b>Del panel<br/>al expediente</b>"]
        ia["<i>09</i><b>IA opcional</b><em>Proveedores</em>"]
        chat["<i>08</i><b>Asistente</b><em>Consultas</em>"]
        d1["<i>05</i><b>D1</b><em>Revisión actual</em>"]
        web["<i>01</i><b>Pantallas</b><em>8 vistas</em>"]
        worker["<i>02</i><b>Worker</b><em>Cloudflare</em>"]
        api["<i>03</i><b>API</b><em>39 rutas</em>"]
        datos["<i>04</i><b>Expediente</b><em>En memoria</em>"]
        pruebas["<i>10</i><b>Pruebas</b><em>Verificación</em>"]
        space
        analisis["<i>07</i><b>Análisis</b><em>Cifras e informes</em>"]
        r2["<i>06</i><b>R2</b><em>Archivos</em>"]
        ficha["<b><strong>01 · Ocho vistas</strong><em>Elige un brote en el panel para consultar sus casos, medidas e informes.</em></b><b><strong>02 · Worker de Cloudflare</strong><em>Muestra la aplicación y dirige cada petición a la ruta que le corresponde.</em></b><b><strong>03 · 39 rutas de la API</strong><em>Permiten 54 acciones, como abrir un brote o guardar un caso.</em></b><b><strong>04 · Una copia temporal</strong><em>Cada consulta o edición usa una copia del expediente en memoria.</em></b><b><strong>05 · D1 · Revisión vigente</strong><em>Indica qué versión abrir y evita que una edición sobrescriba otra.</em></b><b><strong>06 · R2 · Almacenamiento</strong><em>Conserva las versiones del expediente y los archivos adjuntos.</em></b><b><strong>07 · Cifras e informes</strong><em>Usa los casos para calcular indicadores, trazar la curva y preparar informes.</em></b><b><strong>08 · Asistente</strong><em>Responde preguntas sobre el brote y prepara descargas desde el chat.</em></b><b><strong>09 · IA opcional</strong><em>Ayuda a redactar respuestas. El chat puede contar casos sin usar IA.</em></b><b><strong>10 · Pruebas automáticas</strong><em>GitHub revisa el código, ejecuta las pruebas y compila la aplicación.</em></b>"]:4
    end
    web --> worker
    worker --> api
    api --> datos
    datos --> d1
    datos --> r2
    api --> analisis
    api --> chat
    chat -.-> ia
    pruebas -.-> web
    style plano fill:#090d11,stroke:#212e35
    classDef cabecera fill:transparent,stroke:transparent,color:#78e8ce
    classDef lectura fill:#10191f,stroke:#2c414a,color:#ecf3f6
    class titulo cabecera
    class ficha lectura
    classDef mint fill:#132524,color:#78e8ce
    class worker,api mint
    classDef ice fill:#121f2b,color:#8ecdfb
    class web,analisis ice
    classDef sand fill:#231f1a,color:#ffca95
    class datos,d1,r2 sand
    classDef violet fill:#1f1c2c,color:#bdaaf8
    class chat,ia violet
    classDef gray fill:#161e24,color:#abb9c5
    class pruebas gray
```

<details>
<summary><strong>Vistas</strong> · Explora las ocho pantallas</summary>

<details>
<summary>Panel principal</summary>

Revisa los brotes activos, los casos de cada semana y los plazos pendientes. Elige un brote en la tabla para abrir su expediente.

</details>

<details>
<summary>Brotes</summary>

En el expediente puedes consultar los casos, registrar medidas, revisar la curva epidémica y preparar el informe de situación. La lista de 14 componentes muestra qué falta por documentar.

</details>

<details>
<summary>Casos IAAS</summary>

Abre la ficha de una persona, revisa la clasificación del caso y registra los resultados de laboratorio. Si el caso está vinculado a un brote, puedes ir a su expediente.

</details>

<details>
<summary>Importar del sistema de vigilancia</summary>

Revisa los errores y posibles duplicados antes de confirmar la importación. Después puedes consultar los registros en **Casos IAAS**.

</details>

<details>
<summary>Alertas</summary>

Identifica los plazos que requieren atención y abre el brote asociado para revisar qué está pendiente.

</details>

<details>
<summary>Indicadores</summary>

Compara cifras por periodo, población o institución. Desde el detalle de un indicador puedes consultar los brotes incluidos en el cálculo.

</details>

<details>
<summary>IPS</summary>

Consulta y actualiza el directorio de instituciones prestadoras de servicios de salud que se utiliza al registrar un brote.

</details>

<details>
<summary>Historial y respaldos</summary>

Revisa los cambios del expediente, recupera versiones de los informes y consulta los puntos de recuperación disponibles.

</details>

</details>

<details>
<summary><strong>Recorrido</strong> · Sigue un brote en siete pasos</summary>

1. **Eliges un brote.** En el panel principal, seleccionas una fila de la tabla de seguimiento.
2. **El navegador envía la solicitud.** El Worker recibe el identificador del brote que elegiste.
3. **El Worker elige una ruta.** De las 39 rutas de la API, usa la que permite consultar un brote.
4. **D1 identifica la versión vigente.** INSIGNIAAS sabe así qué versión de la base de datos debe abrir.
5. **R2 entrega esa versión.** La aplicación abre una copia temporal en memoria. Consultarla deja intacto el original.
6. **Ves los resultados.** El expediente reúne los casos, la curva epidémica, las medidas y los informes del brote.
7. **Guardas una edición.** R2 conserva la nueva versión. D1 la marca como vigente solo si nadie guardó otra mientras editabas.

</details>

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

[GitHub Actions](https://github.com/CarlosPinto91/INSIGNIAAS/actions/workflows/ci.yml) ejecuta estos controles con Node.js 22.13.0 y 24.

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
