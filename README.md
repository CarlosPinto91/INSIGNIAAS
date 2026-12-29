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

## Arquitectura del Worker

El [Worker de Cloudflare](sites/worker.ts) sirve la interfaz de React y dirige las peticiones a [39 rutas de API](docs/api.md). Cada operación sobre el expediente usa una copia de SQLite en memoria. **D1** identifica la revisión vigente y **R2** almacena las versiones de la base y los archivos.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: "#090d12"
    lineColor: "#91a9bd"
    edgeLabelBackground: "#131e2c"
    primaryTextColor: "#deecf7"
    secondaryTextColor: "#deecf7"
    tertiaryTextColor: "#deecf7"
    darkMode: true
---
block-beta
    columns 1
    block:lienzo
        columns 7
        acceso["CLIENTE Y SERVICIOS"]:2 logica["LÓGICA DEL WORKER"]:3 datos["PERSISTENCIA"]:2
        web("<b>Cliente React</b><br/>8 vistas y chat") space worker("<b>Cloudflare Worker</b><br/>Origen, ruta y método") space sesion("<b>Expediente</b><br/>Una copia por petición") space d1[("<b>Cloudflare D1</b><br/>Revisión y manifiesto")]
        space:7
        assets("<b>Recursos web</b><br/>Cliente y cartografía") space api("<b>39 rutas de API</b><br/>Vigilancia y gestión") space sql("<b>Prisma y SQLite</b><br/>12 modelos en WASM") space r2[("<b>Cloudflare R2</b><br/>Copias y archivos")]
        space:7
        ia("<b>Proveedores de IA</b><br/>Conexión opcional") space chat("<b>Asistente</b><br/>Recuento o contexto") space informe("<b>Emisiones</b><br/>Word, Excel y PDF") space:2
    end
    web -- "Solicita /api/ →<br/>← Datos o error" --> worker
    worker --> web
    worker -- "Ruta válida →<br/>← 409 si cambió" --> sesion
    sesion --> worker
    sesion -- "Lee la revisión<br/>Confirma si coincide" --> d1
    worker -- "Fuera de /api/" --> assets
    worker -- "Elige método" --> api
    sesion -- "Ejecuta la ruta" --> api
    sesion -- "Abre copia" --> sql
    sesion -- "Lee o guarda" --> r2
    api -- "Consulta o edita" --> sql
    api -- "Pregunta" --> chat
    chat -- "← Si requiere IA<br/>Texto y acciones →" --> ia
    ia --> chat
    api -- "Exporta" --> informe
    informe -- "Busca o archiva" --> sql
    style lienzo fill:#090d12,stroke:#30363d
    classDef front fill:#0a2939,stroke:#38bdf8,color:#bcecff,stroke-width:1.7px
    classDef logic fill:#062c25,stroke:#29c99a,color:#bbf7e5,stroke-width:1.7px
    classDef db fill:#221d3b,stroke:#ad92ff,color:#e5dcff,stroke-width:1.7px
    classDef cloud fill:#39220d,stroke:#ef9845,color:#ffdaaf,stroke-width:1.7px
    classDef external fill:#1b2432,stroke:#99a9c6,color:#dde7f6,stroke-width:1.7px
    style acceso fill:#090d12,stroke:#090d12,color:#7dd3fc,font-weight:bold
    style logica fill:#090d12,stroke:#090d12,color:#5ee6b2,font-weight:bold
    style datos fill:#090d12,stroke:#090d12,color:#bfaaff,font-weight:bold
    class web front
    class worker,api,sesion,chat,informe logic
    class sql,d1,r2 db
    class assets cloud
    class ia external
```

Pulsa **↔** para ampliar la vista. Usa las lupas para ajustar el zoom y las flechas para desplazarte. [Abrir el SVG original sin controles](https://raw.githubusercontent.com/CarlosPinto91/INSIGNIAAS/main/recursos/arquitectura.svg)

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
