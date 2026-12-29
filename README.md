<p align="center">
  <a href="https://insignias.carlos9106.chatgpt.site"><img src="recursos/expediente-iaas.webp" width="100%" alt="Abrir INSIGNIAAS. 14 componentes de la investigación de IAAS en un solo expediente. Las fichas de casos forman una curva epidémica."></a>
</p>

<p align="center"><strong>INvestigación y Seguimiento Inteligente para la Gestión y coNtrol de brotes de IAAS</strong></p>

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

**INSIGNIAAS en menos de 40 segundos.** Sigue un brote con seis casos ficticios por las ocho secciones de la aplicación. Las ventanas «Guía visual» se añadieron al GIF para explicar cada paso.

![Recorrido desde el panel principal hasta el asistente. El expediente muestra cuatro infecciones, una colonización y un caso pendiente. También se revisan la importación de datos, las alertas, los indicadores, las instituciones y los respaldos.](recursos/recorrido-insigniaas.gif)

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

Cuando abres INSIGNIAAS, el [Worker de Cloudflare](sites/worker.ts) carga la aplicación en tu navegador. Después elige la ruta adecuada para cada tarea. Por ejemplo, usa una de las [39 rutas del sistema](docs/api.md) para consultar un brote y otra para registrar un caso.

**R2** guarda las distintas versiones del expediente y sus archivos. **D1** indica cuál es la versión actual. Cada vez que consultas o editas el expediente, INSIGNIAAS trabaja con una copia temporal de esa versión.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: "#060909"
    lineColor: "#778585"
    edgeLabelBackground: "#060909"
    primaryTextColor: "#faf7ef"
    secondaryTextColor: "#bdc8c7"
    tertiaryTextColor: "#bdc8c7"
    darkMode: true
  themeCSS: |
    .composite {
      transform-box: fill-box;
      transform-origin: center;
      transform: scale(1.11, 1.37) translateY(40px);
      rx: 18px;
      ry: 14px;
    }
    .node rect:not(.composite) { rx: 14px; ry: 14px; }
    .node:not(.default) .nodeLabel p {
      display: grid;
      grid-template-rows: 46px 42px;
      font-family: system-ui, sans-serif;
      width: 164px;
      height: 88px;
      line-height: 1.2;
    }
    .nodeLabel b { display: block; line-height: 46px; font-size: 26px; font-weight: 650; letter-spacing: -0.4px; color: #faf7ef; }
    .nodeLabel i, .nodeLabel em { grid-area: 2 / 1; font-style: normal; }
    .nodeLabel i { display: block; line-height: 32px; font-size: 18px; }
    .nodeLabel em { font-size: 15px; visibility: hidden; }
    linearGradient stop:first-child { stop-color: #0b6863; }
    linearGradient stop:last-child { stop-color: #064440; }
    .core { filter: drop-shadow(0 0 18px rgba(19,147,131,0.25)); }
    .core .nodeLabel b { color: #fff9ed; }
    .flowchart-link { stroke-width: 2.5px; }
    marker { overflow: visible; }
    marker .arrowMarkerPath {
      fill: #abc3c0;
      transform-box: fill-box;
      transform-origin: right center;
      transform: scale(1.65);
    }
    .flowchart-link:is([data-id$="-web-worker"], [data-id$="-worker-api"], [data-id$="-api-sesion"]) {
      stroke: #59c4ae;
      stroke-width: 3.3px;
    }
    .flowchart-link[data-id$="-chat-ia"] { stroke-dasharray: 7 6; }
    .node:not(.default) {
      cursor: pointer;
      transform-box: fill-box;
      transform-origin: center;
    }
    .node:not(.default) .label { pointer-events: none; }
    .node:not(.default):is(:hover, :active) i { visibility: hidden; }
    .node:not(.default):is(:hover, :active) em { visibility: visible; }
    @media (hover: hover) and (pointer: fine) {
      .node:not(.default):hover { filter: drop-shadow(0 0 14px rgba(90,217,191,0.42)); }
      .node:not(.default):hover .label { scale: 1.1; }
      .block:has(.node:not(.default):hover) .flowchart-link { opacity: 0.24; }
      .block:has(.node[id$="-web"]:hover) [data-id*="-web"],
      .block:has(.node[id$="-worker"]:hover) [data-id*="-worker"],
      .block:has(.node[id$="-api"]:hover) [data-id*="-api"],
      .block:has(.node[id$="-sesion"]:hover) [data-id*="-sesion"],
      .block:has(.node[id$="-assets"]:hover) [data-id*="-assets"],
      .block:has(.node[id$="-chat"]:hover) [data-id*="-chat"],
      .block:has(.node[id$="-ia"]:hover) [data-id*="-ia"],
      .block:has(.node[id$="-informe"]:hover) [data-id*="-informe"],
      .block:has(.node[id$="-sql"]:hover) [data-id*="-sql"],
      .block:has(.node[id$="-d1"]:hover) [data-id*="-d1"],
      .block:has(.node[id$="-r2"]:hover) [data-id*="-r2"] {
        opacity: 1;
        stroke: #bcf4e6;
        stroke-width: 3.6px;
      }
    }
    @media (min-device-width: 981px) and (max-device-width: 1179px) {
      .composite { transform: scale(1.11, 1.51) translateY(57px); }
    }
    @media (pointer: coarse), (max-device-width: 539px) {
      .composite { transform: scale(1.07, 1.98) translateY(75px); }
      .block { touch-action: manipulation; user-select: none; }
      .block .flowchart-link { stroke-width: 4.5px; }
      marker .arrowMarkerPath { transform: scale(2.5); }
      .nodeLabel b { font-size: 28px; }
      .core { filter: none; }
      .block:has(.composite) .node:not(.default):is(:hover, :active) {
        pointer-events: bounding-box;
        transform: translate(288%, 0) scale(5.7);
      }
      .block:has(.node:not(.default):is(:hover, :active)) .composite { cursor: pointer; }
      .block:has(.node:not(.default):is(:hover, :active))
        :is(.node:not(:hover, :active, :has(.composite)), .flowchart-link) {
        visibility: hidden;
      }
      :is(svg[viewBox] .block):not(:hover, :active) :is(.node, i, em, .flowchart-link) {
        transition-property: transform, visibility;
        transition-delay: 15s;
      }
      .block:is(:hover, :active) :is(.node, i, em, .flowchart-link) {
        transition: none;
      }
    }
    @media (min-device-width: 540px) and (max-device-width: 980px), (pointer: coarse) and (min-device-width: 540px) {
      .composite { transform: scale(1.10, 1.84) translateY(65px); }
    }
    @media (pointer: coarse) and (min-device-width: 540px) and (max-device-height: 480px) {
      .composite { transform: scale(1.55, 1.22) translateX(133px); }
    }
    @media (max-device-width: 370px) {
      .composite { transform: scale(1.07, 2.34) translateY(82px); }
    }
---
block-beta
    columns 1
    block:lienzo
        columns 11
        ia("<b>Proveedor</b><i>IA opcional</i><em>Genera texto con IA<br/>si está configurado</em>"):2 space
        chat("<b>Asistente</b><i>Chat contextual</i><em>Resuelve recuentos<br/>y valida descargas</em>"):2 space
        informe("<b>Informes</b><i>Exportaciones</i><em>Crea archivos<br/>Word, Excel y PDF</em>"):2 space
        d1[("<b>D1</b><i>Revisión vigente</i><em>Confirma la revisión<br/>si nadie la cambió</em>")]:2
        space:11
        web("<b>React</b><i>8 vistas y chat</i><em>Envía las peticiones<br/>desde las 8 vistas</em>"):2 space
        worker("<b>Worker</b><i>Cloudflare</i><em>Sirve la web y elige<br/>la ruta de la API</em>"):2 space
        api("<b>API</b><i>39 rutas</i><em>Atiende peticiones<br/>en 39 rutas</em>"):2 space
        sesion("<b>Expediente</b><i>Copia en memoria</i><em>Abre una copia<br/>por petición</em>"):2
        space:11
        space:3 assets("<b>Recursos</b><i>Interfaz y mapas</i><em>Entrega los archivos<br/>estáticos de la web</em>"):2 space
        sql("<b>Prisma</b><i>SQLite en WASM</i><em>Lee y actualiza<br/>la copia de SQLite</em>"):2 space
        r2[("<b>R2</b><i>Versiones</i><em>Guarda versiones<br/>y archivos</em>")]:2
    end

    web --> worker
    worker --> api
    api --> sesion
    worker --> assets
    api --> chat
    chat -.-> ia
    api --> informe
    api --> sql
    sesion --> d1
    sesion --> r2
    sesion --> sql

    style lienzo fill:#060909,stroke:#293132
    classDef secondary fill:#151a1c,stroke:#5e6b6f,color:#c1cbcc,stroke-width:1.9px
    classDef primary fill:#0e2222,stroke:#3e827a,color:#bfdbd6,stroke-width:2px
    classDef core fill:url(#diagram-gradient) #085753,stroke:#63c2ad,color:#e3f6ef,stroke-width:2.3px
    class ia,chat,informe,d1,assets,sql,r2 secondary
    class web,api,sesion primary
    class worker core
```

**Toca un bloque** para ampliarlo y ver qué hace. Si hace falta, mantén el dedo un instante. Toca el fondo negro para volver. En el computador, pasa el cursor sobre un bloque para destacar sus conexiones.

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
