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

El **Worker de Cloudflare** carga INSIGNIAAS en tu navegador y dirige cada solicitud. **Toca un bloque para ampliarlo** y elige un componente para ver qué hace. Pulsa **Volver al mapa** para explorar otro bloque.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: "#080d14"
    lineColor: "#8da7bd"
    primaryTextColor: "#f0f6fb"
    darkMode: true
  block:
    padding: 36
  themeCSS: |
    .block { touch-action:manipulation; user-select:none; }
    .composite {
      transform-origin:center; transform-box:fill-box;
      transform:translateY(-26px) scale(1.046,1.11);
      rx:32px; ry:32px;
    }
    .node:not(.default,.lectura,.cabecera) { cursor:pointer; }
    .node .label { pointer-events:none; }
    .node rect:not(.composite) { rx:26px; ry:26px; stroke-width:2.1px; }
    .node:not(.default,.lectura,.cabecera) rect.basic { fill:var(--face); stroke:var(--rim); }
    .nodeLabel p {
      margin:0; width:184px; height:148px; display:flex;
      flex-direction:column; justify-content:center; align-items:center;
      font:500 20px/1.23 system-ui,sans-serif; color:#f0f6fa;
    }
    :is(svg[viewBox] .block) .node:not(.default,.lectura) .label { transform:translate(-140px,-112px) scale(1.52); }
    .nodeLabel i { display:grid; place-items:center; width:46px; height:46px; color:var(--ink); border-radius:15px; margin-bottom:10px; background:color-mix(in srgb,var(--ink) 11%,transparent); }
    .nodeLabel i:before { content:""; width:24px; height:24px; background:currentColor; zoom:1.19; }
    .nodeLabel b { font-size:24px; font-weight:650; letter-spacing:-.7px; }
    .nodeLabel em { font-size:16.5px; font-weight:450; font-style:normal; color:#b8c8d6; margin-top:4px; }
    .cabecera i { width:132px; height:45px; background:none; color:#68edd0; }
    .cabecera i:before { width:118px; height:42px; zoom:1; clip-path:polygon(0 51%,30% 51%,36% 31%,41% 51%,46% 51%,51% 0,58% 84%,63% 42%,67% 51%,100% 51%,100% 58%,66% 58%,64% 55%,57% 100%,51% 30%,48% 58%,39% 58%,36% 46%,32% 58%,0 58%); }
    .cabecera b { font-size:21px; letter-spacing:.7px; }
    .cabecera em { color:#8fa7b8; }
    .lectura .nodeLabel p { width:1190px; align-items:flex-start; text-align:left; white-space:normal; }
    :is(svg[viewBox] .block) .lectura .label { transform:translate(-704px,-74px); }
    .lectura b { display:none; flex-direction:column; align-items:flex-start; --ink:#68edd0; }
    .lectura strong { font-size:34px; font-weight:670; color:#f0f6fa; }
    .lectura em { font-size:26px; line-height:1.25; letter-spacing:0; margin-top:6px; }
    .lectura em + em { font:550 24px/1.3 ui-monospace,monospace; letter-spacing:0; margin-top:12px; color:var(--ink); }
    .flowchart-link { stroke:#6ddfc8; stroke-width:4px; }
    .flowchart-link:is([data-id$="-api-chat"],[data-id$="-chat-ia"]) { stroke:#bda3ff; }
    .flowchart-link:is([data-id$="-datos-d1"],[data-id$="-datos-r2"]) { stroke:#e9bc82; }
    .flowchart-link:is([data-id$="-api-analisis"],[data-id$="-analisis-informes"],[data-id$="-pruebas-web"]) { stroke:#81b6eb; }
    marker { overflow:visible; }
    marker .arrowMarkerPath { fill:#c0dbe0; transform-box:fill-box; transform-origin:right center; transform:scale(1.55); }
    @media (min-device-width:1200px) {
      :is(svg[viewBox] .block) .node:not(.default,.cabecera,.lectura) rect.basic { transform-box:fill-box; transform-origin:center; transform:scale(.94,.945); }
      .flowchart-link { transform-box:fill-box; transform-origin:center; transform:scaleX(1.59); }
      .flowchart-link:is([data-id$="-api-analisis"],[data-id$="-api-chat"],[data-id$="-pruebas-web"],[data-id$="-datos-d1"],[data-id$="-datos-r2"]) { transform:scaleY(1.34); }
    }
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
    [id$="-informes"] i:before { clip-path:path(evenodd,"M4 1H14L20 7V23H4Z M6 3H13V9H18V21H6Z M15 5L17 7H15Z M8 11H16V13H8Z M8 15H16V17H8Z"); }
    .node.mint { --ink:#68edd0; --face:#10242a; --rim:#357573; }
    .lectura b:nth-child(2),
    .lectura b:nth-child(3),
    .lectura b:nth-child(4),
    .lectura b:nth-child(5) { --ink:#68edd0; }
    .node.purple { --ink:#c3acff; --face:#191829; --rim:#514469; }
    .lectura b:nth-child(10),
    .lectura b:nth-child(11) { --ink:#c3acff; }
    .node.blue { --ink:#8ac9ff; --face:#101d2b; --rim:#2c4a64; }
    .lectura b:nth-child(8),
    .lectura b:nth-child(9),
    .lectura b:nth-child(12) { --ink:#8ac9ff; }
    .node.gold { --ink:#ffca8c; --face:#211e1c; --rim:#5f4c38; }
    .lectura b:nth-child(6),
    .lectura b:nth-child(7) { --ink:#ffca8c; }
    .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) .lectura b:first-child,
    .node[id$="-web"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(2),
    .node[id$="-worker"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(3),
    .node[id$="-api"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(4),
    .node[id$="-datos"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(5),
    .node[id$="-d1"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(6),
    .node[id$="-r2"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(7),
    .node[id$="-analisis"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(8),
    .node[id$="-informes"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(9),
    .node[id$="-chat"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(10),
    .node[id$="-ia"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(11),
    .node[id$="-pruebas"]:is(:hover,:active,:focus-within) ~ .lectura b:nth-child(12) { display:flex; }
    .block:has(:where(.node:not(.default,.cabecera,.lectura)):is(:hover,:active,:focus-within)) .flowchart-link { opacity:.13; }
    .block:has(:where(.node:not(.default,.cabecera,.lectura)):is(:hover,:active,:focus-within)) .node:not(.default,.lectura,.cabecera) { opacity:.46; }
    .block:has(.node[id$="-web"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],[data-id$="-web-worker"]) { opacity:1; }
    .block:has(.node[id$="-worker"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],[data-id$="-web-worker"],[data-id$="-worker-api"]) { opacity:1; }
    .block:has(.node[id$="-api"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-datos"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-datos"]) { opacity:1; }
    .block:has(.node[id$="-datos"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-datos"],.node[id$="-d1"],.node[id$="-r2"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-datos"],[data-id$="-datos-d1"],[data-id$="-datos-r2"]) { opacity:1; }
    .block:has(.node[id$="-d1"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-datos"],.node[id$="-d1"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-datos"],[data-id$="-datos-d1"]) { opacity:1; }
    .block:has(.node[id$="-r2"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-datos"],.node[id$="-r2"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-datos"],[data-id$="-datos-r2"]) { opacity:1; }
    .block:has(.node[id$="-analisis"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-analisis"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-analisis"]) { opacity:1; }
    .block:has(.node[id$="-informes"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-analisis"],.node[id$="-informes"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-analisis"],[data-id$="-analisis-informes"]) { opacity:1; }
    .block:has(.node[id$="-chat"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-chat"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-chat"]) { opacity:1; }
    .block:has(.node[id$="-ia"]:is(:hover,:active,:focus-within)) :is(.node[id$="-web"],.node[id$="-worker"],.node[id$="-api"],.node[id$="-chat"],.node[id$="-ia"],[data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-chat"],[data-id$="-chat-ia"]) { opacity:1; }
    .block:has(.node[id$="-pruebas"]:is(:hover,:active,:focus-within)) :is(.node[id$="-pruebas"],.node[id$="-web"],[data-id$="-pruebas-web"]) { opacity:1; }
    .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) [id$="-worker"],
    .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) { --face:var(--ink); --rim:var(--ink); }
    .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) [id$="-worker"] :is(p,i,em),
    .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) :is(p,i,em) { color:#08141e; }
    .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) [id$="-worker"] i,
    .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) i { background:#08141e12; }
    .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) rect.basic { filter:drop-shadow(0 0 14px color-mix(in srgb,var(--ink) 27%,transparent)); }
    @media (prefers-reduced-motion:no-preference) {
      @keyframes trayecto { to { stroke-dashoffset:-30; } }
      .block:not(:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within))) .flowchart-link:is([data-id$="-web-worker"],[data-id$="-worker-api"],[data-id$="-api-datos"]),
      .block:has(.node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within)) .flowchart-link { stroke-dasharray:23 7; animation:trayecto 1.8s linear infinite; }
    }
    @media (max-device-width:1199px) {
      .nodeLabel p { height:206px; }
      :is(svg[viewBox] .block) .node:not(.default,.lectura) .label { transform:translate(-141px,-158px) scale(1.53); }
      .composite { transform:translateY(10px) scale(1.01,1.27); }
      .node:not(.cabecera,.lectura) .nodeLabel p { text-align:center; align-items:center; }
      .node:not(.cabecera) .nodeLabel i { width:86px; height:86px; border-radius:25px; margin-bottom:14px; }
      .node:not(.cabecera) i:before { transform-origin:center; zoom:2.32; }
      .node:not(.lectura) .nodeLabel em { display:none; }
      .nodeLabel b { font-family:Arial,sans-serif; font-size:35px; letter-spacing:-1.3px; }
      .cabecera b { font-size:26px; letter-spacing:-.5px; }
      .cabecera i { font-size:24px; letter-spacing:.6px; margin-bottom:14px; }
      .cabecera i:before { zoom:1.35; }
      .flowchart-link { stroke-width:6px; }
      marker .arrowMarkerPath { transform:scale(2.8); }
      :is(svg[viewBox] .block) .node:not(.default,.cabecera,.lectura):is(:hover,:active) .label { transform:translate(-151px,-169px) scale(1.64); }
      .node:not(.default,.cabecera,.lectura):is(:hover,:active) rect.basic { transform-box:fill-box; transform-origin:center; transform:scale(1.045); }
      .node rect:not(.composite) { stroke-width:3px; }
      .block .node:not(.default,.cabecera,.lectura):is(:hover,:active,:focus-within) rect.basic { stroke-width:5px; }
      .lectura .nodeLabel p { width:1050px; }
      :is(svg[viewBox] .block) .lectura .label { transform:translate(-718px,-103px); }
      .lectura em + em { display:none; }
      .lectura strong { color:var(--ink); font-size:inherit; }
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
    /* El rótulo abarca la tarjeta. El foco se conserva al elegir un componente. */
    .node:has(b[tabindex]) .label { pointer-events:all; }
    .node:has(b[tabindex]) foreignObject, .cabecera foreignObject { overflow:visible; }
    .nodeLabel b[tabindex] {
      cursor:pointer; display:flex; width:100%; height:100%;
      flex-direction:column; align-items:center; justify-content:center;
    }
    .nodeLabel b[tabindex] em { letter-spacing:0; }
    .node:not(:focus-within) b[tabindex] { width:220px; }
    @media (max-device-width:1199px) {
      .node:not(:focus-within) b[tabindex] { width:232px; height:182px; }
    }
    .nodeLabel b[tabindex] :is(i,em) { pointer-events:none; }
    .nodeLabel b[tabindex] em + em, .nodeLabel p strong[tabindex] { display:none; }
    em[data-nombre] { display:none; }
    .block:has(b[tabindex]):has(.node:not(.cabecera):focus-within) :is(.flowchart-link,.node:not(.default,.cabecera,:focus-within)) { visibility:hidden; }
    .block:has(.node:not(.cabecera):focus-within) .cabecera { transform:translate(36px,-593px); }
    :is(svg[viewBox] .block):has(.node:not(.cabecera):focus-within) .cabecera .label { transform:translate(0px,0px); pointer-events:all; }
    .block:has(.node:not(.cabecera):focus-within) .cabecera :is(rect,i,b,em) { display:none; }
    .block:has(.node:not(.cabecera):focus-within) .cabecera :is(foreignObject,p) { width:346px; height:78px; }
    .block:has(.node:not(.cabecera):focus-within) .cabecera strong {
      display:flex; align-items:center; justify-content:center; gap:18px;
      width:100%; height:100%; background:#101e2a; color:#e1edf6; cursor:pointer;
      border:2px solid #304355; border-radius:24px; box-sizing:border-box;
      font:600 29px/1 system-ui,sans-serif;
    }
    .cabecera strong:before { content:"←"; font-size:1.28em; color:#68edd0; }
    .cabecera strong:hover { background:#203640; }
    /* El bloque activo ocupa el mismo espacio del plano. */
    .node:not(.cabecera):focus-within {
      transform:translate(36px,-490px);
      --w:1550px; --h:1000px; --head:215px; --foot:252px;
      --cols:3; --gap:22px; --inset:46px;
    }
    .node:not(.cabecera):focus-within rect.basic { visibility:hidden; }
    :is(svg[viewBox] .block) .node:not(.default,.cabecera,.lectura):focus-within .label { transform:translate(0px,0px); }
    .node:not(.cabecera):focus-within foreignObject { width:var(--w); height:var(--h); }
    .node:not(.cabecera):focus-within foreignObject div { max-width:none !important; }
    .node:not(.cabecera):focus-within .nodeLabel p {
      box-sizing:border-box; width:var(--w); height:var(--h);
      display:grid; grid-template-columns:repeat(var(--cols),minmax(0,1fr));
      grid-template-rows:var(--head) repeat(var(--rows,1),minmax(0,1fr)) calc(var(--foot) - var(--gap));
      align-items:stretch; justify-items:stretch; gap:var(--gap);
      counter-reset:parte;
    }
    .node:not(.cabecera):focus-within:has(strong:nth-of-type(4)) { --rows:2; }
    .node:not(.cabecera):focus-within:has(strong:nth-of-type(8)) { --cols:4; }
    .node:not(.cabecera):focus-within .nodeLabel b {
      box-sizing:border-box; grid-column:1 / -1; border-radius:32px; background:var(--ink);
      color:#071421; outline:none; height:auto; text-align:left; display:grid;
      grid-template-columns:140px 1fr auto; column-gap:40px; grid-template-rows:56% 44%; align-items:end;
      padding:0 44px; font:700 59px/1.12 system-ui,sans-serif; letter-spacing:-1.8px;
    }
    .node:not(.cabecera):focus-within b i {
      grid-column:1; grid-row:1 / -1; align-self:center; height:140px; width:140px;
      border-radius:40px; margin:0; background:#08141e12;
    }
    .node:not(.cabecera):focus-within b i:before { transform-origin:center; zoom:3.4; }
    .block .node:not(.cabecera):focus-within b em {
      display:block; grid-column:2; grid-row:2; align-self:start; margin-top:10px; font:540 31px/1.2 system-ui,sans-serif; color:#102330;
    }
    .block .node:not(.cabecera):focus-within b em:nth-of-type(2) {
      grid-column:3; grid-row:1 / -1; align-self:center; margin:0; border-radius:50px;
      padding:16px 29px; background:#08141e12; font:600 27px/1.1 system-ui,sans-serif;
    }
    .node:not(.cabecera):focus-within .nodeLabel p strong[tabindex] {
      counter-increment:parte; display:flex; flex-direction:column; cursor:pointer;
      box-sizing:border-box; border-radius:25px; border:2px solid color-mix(in srgb,var(--ink) 37%,transparent);
      padding:0 36px; align-items:flex-start; justify-content:center; gap:12px;
      color:#eff7fc; background:color-mix(in srgb,var(--ink) 7%,#0b131e);
      font:620 36px/1.21 system-ui,sans-serif; letter-spacing:-.65px;
      text-align:left; white-space:normal; overflow-wrap:break-word;
    }
    .node:not(.cabecera):focus-within p strong[tabindex]:before {
      content:counter(parte,decimal-leading-zero); font:550 24px/1.1 monospace;
      color:var(--ink); letter-spacing:.04em;
    }
    .node:not(.cabecera):focus-within p strong[tabindex]:is(:hover,:focus) {
      background:color-mix(in srgb,var(--ink) 15%,#0b131e); border-color:var(--ink); outline:none;
    }
    .node:not(.cabecera):focus-within p strong[tabindex]:focus {
      background:var(--ink); color:#071421; border-color:var(--ink);
    }
    .node:not(.cabecera):focus-within p strong[tabindex]:focus:before { color:#183340; }
    .block .node:not(.cabecera):focus-within .nodeLabel p em[data-nombre] {
      display:none; grid-row:-2 / -1; grid-column:1 / -1; box-sizing:border-box;
      height:calc(var(--foot) - var(--gap)); width:81%; margin:0;
      flex-direction:column; align-items:flex-start; justify-content:center; gap:12px;
      font:460 33px/1.27 system-ui,sans-serif; text-align:left; white-space:normal;
      letter-spacing:0; color:#e4eef8; background:#101a24; border-radius:28px;
      padding:12px var(--inset); pointer-events:none;
    }
    .block .node:not(.cabecera):focus-within .nodeLabel p :is(b:focus,strong:focus) + em[data-nombre] {
      display:flex;
    }
    .node:not(.cabecera):focus-within p em[data-nombre]:before {
      content:attr(data-nombre); white-space:pre-wrap;
      color:var(--ink); font:650 .86em/1.2 system-ui,sans-serif;
    }
    @media (max-device-width:1199px) {
      .block:has(.node:not(.cabecera):focus-within) .cabecera { transform:translate(60px,-765px); }
      :is(svg[viewBox] .block):has(.node:not(.cabecera):focus-within) .cabecera .label { transform:scale(1.9); }
      .node:not(.cabecera):focus-within {
        --w:360px; --h:331px; --head:60px; --foot:102px; --gap:6px; --inset:11px;
        transform:translate(60px,-592px);
      }
      :is(svg[viewBox] .block) .node:not(.default,.cabecera,.lectura):focus-within .label { transform:scale(4.11); }
      .node:not(.cabecera):focus-within .nodeLabel p { --rows:3; grid-template-columns:repeat(2,minmax(0,1fr)); }
      .node:not(.cabecera):focus-within .nodeLabel p:has(strong:nth-of-type(8)) { --rows:4; }
      .node:not(.cabecera):focus-within p:not(:has(strong:nth-of-type(4))) strong[tabindex] { grid-column:1 / -1; }
      .node:not(.cabecera):focus-within .nodeLabel b { grid-template-columns:42px 1fr; column-gap:11px; font-size:22px; padding:0 11px; letter-spacing:-.8px; border-radius:15px; }
      .node:not(.cabecera):focus-within b i { width:42px; height:42px; border-radius:12px; }
      .node:not(.cabecera):focus-within b i:before { zoom:1; }
      .block .node:not(.cabecera):focus-within b em:first-of-type { display:none; }
      .block .node:not(.cabecera):focus-within b em:nth-of-type(2) {
        grid-column:2; grid-row:2; align-self:start; padding:0; margin-top:2px; background:none; font-size:14px;
      }
      .node:not(.cabecera):focus-within .nodeLabel p strong[tabindex] {
        flex-direction:row; align-items:center; justify-content:flex-start; gap:7px;
        font-size:15px; letter-spacing:-.4px; border-width:1px; border-radius:11px; padding:0 9px;
      }
      .node:not(.cabecera):focus-within p strong[tabindex]:before { font-size:12px; }
      .block .node:not(.cabecera):focus-within .nodeLabel p em[data-nombre] {
        font-size:13.5px; gap:3px; border-radius:11px; padding:4px var(--inset); width:68%;
      }
    }
    @media (max-device-width:586px) {
      .block:has(.node:not(.cabecera):focus-within) .cabecera { transform:translate(60px,-840px); }
      :is(svg[viewBox] .block):has(.node:not(.cabecera):focus-within) .cabecera .label { transform:scale(2.15); }
      .node:not(.cabecera):focus-within { transform:translate(60px,-630px); --h:381px; --head:65px; --foot:113px; }
      .block .node:not(.cabecera):focus-within .nodeLabel p em[data-nombre] { font-size:15px; width:64%; }
    }
    @media (max-device-width:426px) {
      .block:has(.node:not(.cabecera):focus-within) .cabecera { transform:translate(60px,-892px); }
      :is(svg[viewBox] .block):has(.node:not(.cabecera):focus-within) .cabecera .label { transform:scale(2.45); }
      .node:not(.cabecera):focus-within { transform:translate(60px,-650px); --h:412px; --head:66px; --foot:130px; --gap:5px; }
      .node:not(.cabecera):focus-within .nodeLabel p strong[tabindex] { font-size:16px; }
      .block .node:not(.cabecera):focus-within .nodeLabel p em[data-nombre] { width:58%; }
    }
    @media (max-device-width:356px) {
      .block:has(.node:not(.cabecera):focus-within) .cabecera { transform:translate(60px,-962px); }
      :is(svg[viewBox] .block):has(.node:not(.cabecera):focus-within) .cabecera .label { transform:scale(2.8); }
      .node:not(.cabecera):focus-within { transform:translate(60px,-693px); --h:469px; --head:68px; --foot:161px; }
      .node:not(.cabecera):focus-within .nodeLabel p strong[tabindex] { font-size:17px; }
      .block .node:not(.cabecera):focus-within .nodeLabel p em[data-nombre] { font-size:16px; width:50%; }
    }
    /* WebKit dibuja los recortes de los iconos fuera de su tarjeta. */
    @supports (-webkit-nbsp-mode:space) or (-webkit-touch-callout:none) {
      .block .node .nodeLabel i:before {
        clip-path:none; zoom:1; background:none; display:grid; place-items:center;
        width:100%; height:100%; font:600 30px/1 system-ui,sans-serif;
      }
      .block .cabecera i:before { content:"—✚—"; }
      [id$="-web"] i:before { content:"▦"; }
      [id$="-worker"] i:before { content:"⌬"; }
      [id$="-api"] i:before { content:"⇄"; }
      [id$="-datos"] i:before { content:"✚"; }
      [id$="-d1"] i:before { content:"◉"; }
      [id$="-r2"] i:before { content:"▤"; }
      [id$="-analisis"] i:before { content:"∑"; }
      [id$="-chat"] i:before { content:"…"; }
      [id$="-ia"] i:before { content:"✧"; }
      [id$="-pruebas"] i:before { content:"✓"; }
      [id$="-informes"] i:before { content:"≡"; }
      .block .node:not(.cabecera):focus-within b i:before { zoom:1; font-size:73px; }
    }
    @media (max-device-width:1199px) {
      .block .node:not(.cabecera) .nodeLabel i:before { font-size:54px; }
      .block .node:not(.cabecera):focus-within b i:before { font-size:25px; }
    }
---
block-beta
    columns 1
    block:plano
        columns 4
        titulo["<i></i><b>INSIGNIAAS</b><em>Mapa del sistema</em><strong tabindex='0' role='button'>Volver al mapa</strong>"]
        ia["<b tabindex='0' role='button' aria-label='Ampliar IA opcional'><i></i>IA opcional<em>Proveedores</em><em>6 proveedores</em></b><em data-nombre='Elige un componente'>Solo intervienen los servicios que se hayan configurado.</em><strong tabindex='0' role='button' aria-describedby='ayuda-ia01'>Groq</strong><em id='ayuda-ia01' data-nombre='01  Groq'>Puede generar una respuesta con el modelo configurado en Groq.</em><strong tabindex='0' role='button' aria-describedby='ayuda-ia02'>Cloudflare</strong><em id='ayuda-ia02' data-nombre='02  Cloudflare'>Permite usar un modelo de Workers AI desde el Worker.</em><strong tabindex='0' role='button' aria-describedby='ayuda-ia03'>OpenRouter</strong><em id='ayuda-ia03' data-nombre='03  OpenRouter'>Envía la pregunta al modelo elegido en OpenRouter.</em><strong tabindex='0' role='button' aria-describedby='ayuda-ia04'>NVIDIA</strong><em id='ayuda-ia04' data-nombre='04  NVIDIA'>Permite consultar el modelo configurado en NVIDIA.</em><strong tabindex='0' role='button' aria-describedby='ayuda-ia05'>Mistral</strong><em id='ayuda-ia05' data-nombre='05  Mistral'>Puede redactar una respuesta mediante la API de Mistral.</em><strong tabindex='0' role='button' aria-describedby='ayuda-ia06'>Cerebras</strong><em id='ayuda-ia06' data-nombre='06  Cerebras'>Permite usar el modelo configurado en Cerebras.</em>"]
        chat["<b tabindex='0' role='button' aria-label='Ampliar Asistente'><i></i>Asistente<em>Chat</em><em>6 componentes</em></b><em data-nombre='Elige un componente'>El chat responde preguntas y prepara descargas.</em><strong tabindex='0' role='button' aria-describedby='ayuda-chat01'>Preguntas</strong><em id='ayuda-chat01' data-nombre='01  Preguntas'>Prepara los mensajes del usuario para la consulta.</em><strong tabindex='0' role='button' aria-describedby='ayuda-chat02'>Contexto</strong><em id='ayuda-chat02' data-nombre='02  Contexto'>Reúne la información pertinente del expediente abierto.</em><strong tabindex='0' role='button' aria-describedby='ayuda-chat03'>Recuentos</strong><em id='ayuda-chat03' data-nombre='03  Recuentos'>Calcula cifras sin depender de un servicio externo de IA.</em><strong tabindex='0' role='button' aria-describedby='ayuda-chat04'>Descargas</strong><em id='ayuda-chat04' data-nombre='04  Descargas'>Prepara los documentos que se piden desde el chat.</em><strong tabindex='0' role='button' aria-describedby='ayuda-chat05'>Proveedores</strong><em id='ayuda-chat05' data-nombre='05  Proveedores'>Identifica qué servicios de IA están configurados.</em><strong tabindex='0' role='button' aria-describedby='ayuda-chat06'>Alternativas</strong><em id='ayuda-chat06' data-nombre='06  Alternativas'>Prueba otra opción disponible si un servicio falla.</em>"]
        d1["<b tabindex='0' role='button' aria-label='Ampliar D1'><i></i>D1<em>Versión actual</em><em>3 funciones</em></b><em data-nombre='Elige un componente'>D1 indica qué versión del expediente se debe abrir.</em><strong tabindex='0' role='button' aria-describedby='ayuda-d101'>Revisión vigente</strong><em id='ayuda-d101' data-nombre='01  Revisión vigente'>Identifica la última versión confirmada.</em><strong tabindex='0' role='button' aria-describedby='ayuda-d102'>Manifiesto</strong><em id='ayuda-d102' data-nombre='02  Manifiesto'>Indica dónde están la base de datos y los archivos en R2.</em><strong tabindex='0' role='button' aria-describedby='ayuda-d103'>Control de cambios</strong><em id='ayuda-d103' data-nombre='03  Control de cambios'>Impide guardar sobre una revisión más reciente.</em>"]
        web["<b tabindex='0' role='button' aria-label='Ampliar Pantallas'><i></i>Pantallas<em>Navegación</em><em>8 vistas</em></b><em data-nombre='Elige un componente'>Las ocho vistas permiten investigar y seguir cada brote.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web01'>Panel principal</strong><em id='ayuda-web01' data-nombre='01  Panel principal'>Resume brotes activos, casos por semana y plazos pendientes.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web02'>Brotes</strong><em id='ayuda-web02' data-nombre='02  Brotes'>Reúne casos, evidencias, medidas e informes del brote.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web03'>Casos IAAS</strong><em id='ayuda-web03' data-nombre='03  Casos IAAS'>Muestra la ficha, la clasificación y los resultados de laboratorio.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web04'>Importar</strong><em id='ayuda-web04' data-nombre='04  Importar'>Detecta errores y duplicados antes de incorporar los registros.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web05'>Alertas</strong><em id='ayuda-web05' data-nombre='05  Alertas'>Señala plazos pendientes y permite abrir el brote relacionado.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web06'>Indicadores</strong><em id='ayuda-web06' data-nombre='06  Indicadores'>Compara cifras por periodo, población e institución.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web07'>IPS</strong><em id='ayuda-web07' data-nombre='07  IPS'>Mantiene el directorio de instituciones de salud.</em><strong tabindex='0' role='button' aria-describedby='ayuda-web08'>Historial</strong><em id='ayuda-web08' data-nombre='08  Historial'>Permite revisar cambios, informes emitidos y respaldos.</em>"]
        worker["<b tabindex='0' role='button' aria-label='Ampliar Worker'><i></i>Worker<em>Cloudflare</em><em>3 componentes</em></b><em data-nombre='Elige un componente'>El Worker carga la aplicación y dirige cada consulta.</em><strong tabindex='0' role='button' aria-describedby='ayuda-worker01'>Entrada de Cloudflare</strong><em id='ayuda-worker01' data-nombre='01  Entrada de Cloudflare'>Entrega la interfaz o recibe una petición de datos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-worker02'>Directorio de rutas</strong><em id='ayuda-worker02' data-nombre='02  Directorio de rutas'>Busca en la dirección la operación y los datos que necesita.</em><strong tabindex='0' role='button' aria-describedby='ayuda-worker03'>Adaptador de solicitudes</strong><em id='ayuda-worker03' data-nombre='03  Adaptador de solicitudes'>Permite leer la petición y preparar la respuesta.</em>"]
        api["<b tabindex='0' role='button' aria-label='Ampliar API'><i></i>API<em>Consultas y cambios</em><em>39 rutas · 54 acciones</em></b><em data-nombre='Elige un componente'>La API conecta las pantallas con los datos del brote.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api01'>Brotes e IPS</strong><em id='ayuda-api01' data-nombre='01  Brotes e IPS'>Consulta brotes, instituciones y listas de verificación.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api02'>Casos</strong><em id='ayuda-api02' data-nombre='02  Casos'>Registra casos y resultados de laboratorio.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api03'>Importación</strong><em id='ayuda-api03' data-nombre='03  Importación'>Revisa los datos antes de confirmar su incorporación.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api04'>Seguimiento</strong><em id='ayuda-api04' data-nombre='04  Seguimiento'>Gestiona medidas, informes de situación, trazabilidad y muertes.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api05'>Cifras y alertas</strong><em id='ayuda-api05' data-nombre='05  Cifras y alertas'>Alimenta el panel, los indicadores y los avisos de plazos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api06'>Documentos</strong><em id='ayuda-api06' data-nombre='06  Documentos'>Genera documentos y conserva los reportes emitidos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api07'>Historial</strong><em id='ayuda-api07' data-nombre='07  Historial'>Gestiona la auditoría, los respaldos y la recuperación.</em><strong tabindex='0' role='button' aria-describedby='ayuda-api08'>Asistente</strong><em id='ayuda-api08' data-nombre='08  Asistente'>Recibe la pregunta del chat y devuelve la respuesta.</em>"]
        datos["<b tabindex='0' role='button' aria-label='Ampliar Expediente'><i></i>Expediente<em>SQLite en memoria</em><em>3 componentes</em></b><em data-nombre='Elige un componente'>Cada consulta usa una copia temporal del expediente.</em><strong tabindex='0' role='button' aria-describedby='ayuda-datos01'>Copia de trabajo</strong><em id='ayuda-datos01' data-nombre='01  Copia de trabajo'>Abre la versión vigente en memoria para atender la solicitud.</em><strong tabindex='0' role='button' aria-describedby='ayuda-datos02'>Prisma y SQLite</strong><em id='ayuda-datos02' data-nombre='02  Prisma y SQLite'>Ordenan los registros y permiten consultarlos o modificarlos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-datos03'>Recuperación</strong><em id='ayuda-datos03' data-nombre='03  Recuperación'>Valida las copias y permite restaurar el expediente.</em>"]
        pruebas["<b tabindex='0' role='button' aria-label='Ampliar Pruebas'><i></i>Pruebas<em>GitHub Actions</em><em>6 áreas</em></b><em data-nombre='Elige un componente'>GitHub comprueba la aplicación con cada cambio.</em><strong tabindex='0' role='button' aria-describedby='ayuda-pruebas01'>Indicadores</strong><em id='ayuda-pruebas01' data-nombre='01  Indicadores'>Verifica los cálculos con datos de práctica.</em><strong tabindex='0' role='button' aria-describedby='ayuda-pruebas02'>Asistente</strong><em id='ayuda-pruebas02' data-nombre='02  Asistente'>Prueba los recuentos, los límites y las alternativas del chat.</em><strong tabindex='0' role='button' aria-describedby='ayuda-pruebas03'>Importación</strong><em id='ayuda-pruebas03' data-nombre='03  Importación'>Verifica la revisión de registros y la calidad de los datos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-pruebas04'>Regresiones</strong><em id='ayuda-pruebas04' data-nombre='04  Regresiones'>Comprueba que las funciones conocidas sigan funcionando.</em><strong tabindex='0' role='button' aria-describedby='ayuda-pruebas05'>Duplicados</strong><em id='ayuda-pruebas05' data-nombre='05  Duplicados'>Combina Archify con una comprobación adicional de archivos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-pruebas06'>Compilación</strong><em id='ayuda-pruebas06' data-nombre='06  Compilación'>Comprueba que se puedan preparar la interfaz y el Worker.</em>"]
        informes["<b tabindex='0' role='button' aria-label='Ampliar Informes'><i></i>Informes<em>Documentos</em><em>6 componentes</em></b><em data-nombre='Elige un componente'>Los informes reúnen las cifras y los avances del brote.</em><strong tabindex='0' role='button' aria-describedby='ayuda-informes01'>Cápsula</strong><em id='ayuda-informes01' data-nombre='01  Cápsula'>Resume la investigación del brote en un documento de Word.</em><strong tabindex='0' role='button' aria-describedby='ayuda-informes02'>Matriz</strong><em id='ayuda-informes02' data-nombre='02  Matriz'>Organiza los casos del brote en una hoja de Excel.</em><strong tabindex='0' role='button' aria-describedby='ayuda-informes03'>SITREP</strong><em id='ayuda-informes03' data-nombre='03  SITREP'>Presenta el estado del brote en cada corte de seguimiento.</em><strong tabindex='0' role='button' aria-describedby='ayuda-informes04'>Muertes · UDA</strong><em id='ayuda-informes04' data-nombre='04  Muertes · UDA'>Documenta el análisis de las muertes vinculadas al brote.</em><strong tabindex='0' role='button' aria-describedby='ayuda-informes05'>Curva</strong><em id='ayuda-informes05' data-nombre='05  Curva'>Muestra los casos por fecha de inicio de síntomas.</em><strong tabindex='0' role='button' aria-describedby='ayuda-informes06'>Emisiones</strong><em id='ayuda-informes06' data-nombre='06  Emisiones'>Conserva la versión de cada informe y registra rectificaciones.</em>"]
        analisis["<b tabindex='0' role='button' aria-label='Ampliar Análisis'><i></i>Análisis<em>Indicadores</em><em>6 componentes</em></b><em data-nombre='Elige un componente'>Los casos se reflejan en cifras y mapas por territorio.</em><strong tabindex='0' role='button' aria-describedby='ayuda-analisis01'>Perfil del caso</strong><em id='ayuda-analisis01' data-nombre='01  Perfil del caso'>Agrupa los datos de cada persona para el análisis.</em><strong tabindex='0' role='button' aria-describedby='ayuda-analisis02'>Filtros</strong><em id='ayuda-analisis02' data-nombre='02  Filtros'>Delimitan el periodo, la institución y la población.</em><strong tabindex='0' role='button' aria-describedby='ayuda-analisis03'>Cálculos</strong><em id='ayuda-analisis03' data-nombre='03  Cálculos'>Obtienen recuentos y tasas a partir de los casos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-analisis04'>Ubicación</strong><em id='ayuda-analisis04' data-nombre='04  Ubicación'>Sitúa los brotes en el territorio según su municipio.</em><strong tabindex='0' role='button' aria-describedby='ayuda-analisis05'>Departamentos</strong><em id='ayuda-analisis05' data-nombre='05  Departamentos'>Aportan los límites departamentales del mapa.</em><strong tabindex='0' role='button' aria-describedby='ayuda-analisis06'>Municipios</strong><em id='ayuda-analisis06' data-nombre='06  Municipios'>Aportan el detalle de los límites municipales.</em>"]
        r2["<b tabindex='0' role='button' aria-label='Ampliar R2'><i></i>R2<em>Archivos</em><em>3 tipos de datos</em></b><em data-nombre='Elige un componente'>R2 guarda las versiones del expediente y sus archivos.</em><strong tabindex='0' role='button' aria-describedby='ayuda-r201'>Versiones de la base</strong><em id='ayuda-r201' data-nombre='01  Versiones de la base'>Cada cambio en los registros crea una nueva copia de la base.</em><strong tabindex='0' role='button' aria-describedby='ayuda-r202'>Archivos adjuntos</strong><em id='ayuda-r202' data-nombre='02  Archivos adjuntos'>Guarda las evidencias y los archivos asociados a cada brote.</em><strong tabindex='0' role='button' aria-describedby='ayuda-r203'>Respaldos</strong><em id='ayuda-r203' data-nombre='03  Respaldos'>Guarda copias de seguridad con los informes emitidos.</em>"]
        ficha["<b><strong>Del panel al expediente</strong><em>Al elegir un brote, INSIGNIAAS busca la versión vigente de su expediente.</em><em>Pantallas → Worker → API → Expediente</em></b><b><strong>Pantallas</strong><em>Abre un brote desde el panel y consulta sus casos, medidas e informes.</em><em>Pantallas → Worker</em></b><b><strong>Worker de Cloudflare</strong><em>Entrega la aplicación y dirige cada solicitud a la ruta adecuada.</em><em>Pantallas → Worker → API</em></b><b><strong>39 rutas de la API</strong><em>Permiten 54 acciones, como consultar un brote o registrar un caso.</em><em>Pantallas → Worker → API → Expediente</em></b><b><strong>Expediente</strong><em>Cada consulta usa una copia temporal de la versión vigente.</em><em>Pantallas → Worker → API → Expediente → D1 y R2</em></b><b><strong>D1 · Revisión vigente</strong><em>Indica qué versión abrir y evita que dos ediciones se sobrescriban.</em><em>Pantallas → Worker → API → Expediente → D1</em></b><b><strong>R2 · Archivos</strong><em>Guarda cada versión de la base de datos y los archivos adjuntos.</em><em>Pantallas → Worker → API → Expediente → R2</em></b><b><strong>Análisis</strong><em>Convierte los casos en indicadores y en la curva epidémica.</em><em>Pantallas → Worker → API → Análisis</em></b><b><strong>Informes</strong><em>Prepara los informes con las cifras del brote y registra su emisión.</em><em>Pantallas → Worker → API → Análisis → Informes</em></b><b><strong>Asistente</strong><em>Responde preguntas sobre el brote y prepara descargas desde el chat.</em><em>Pantallas → Worker → API → Asistente</em></b><b><strong>IA opcional</strong><em>Puede redactar respuestas. El chat también cuenta casos sin usar IA.</em><em>Pantallas → Worker → API → Asistente → IA opcional</em></b><b><strong>Pruebas automáticas</strong><em>GitHub revisa el código, ejecuta las pruebas y compila la aplicación.</em><em>Pruebas → Pantallas</em></b>"]:4
    end
    web --> worker
    worker --> api
    api --> datos
    datos --> d1
    datos --> r2
    api --> analisis
    analisis --> informes
    api --> chat
    chat -.-> ia
    pruebas -.-> web
    style plano fill:#080d14,stroke:#202c3b
    classDef cabecera fill:transparent,stroke:transparent,color:#68edd0
    classDef lectura fill:#0e1821,stroke:#243542,color:#ecf3f6
    class titulo cabecera
    class ficha lectura
    classDef mint color:#68edd0
    class web,worker,api,datos mint
    classDef purple color:#c3acff
    class chat,ia purple
    classDef blue color:#8ac9ff
    class analisis,informes,pruebas blue
    classDef gold color:#ffca8c
    class d1,r2 gold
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
5. **Se abre una copia temporal.** Si la versión vigente aún no está en memoria, INSIGNIAAS la obtiene de R2. Consultarla deja intacto el original.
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

<sub>Desarrollo asistido por [Codex](https://github.com/codex) y [Z.ai](https://z.ai/). Proyecto personal. No representa una posición institucional. [Créditos de la cartografía y las fuentes](docs/arquitectura.md#créditos).</sub>
