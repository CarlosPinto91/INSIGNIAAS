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

El [Worker de Cloudflare](sites/worker.ts) sirve la interfaz de React desde `ASSETS`. Para las peticiones a `/api/`, [elige la operación](sites/routes.generated.ts) según la ruta y el método HTTP. **D1** identifica la versión vigente del expediente y **R2** guarda las copias y los archivos. Prisma trabaja con una copia de SQLite en memoria por petición.

```mermaid
flowchart TB
    accTitle: Arquitectura del Worker de INSIGNIAAS
    accDescr: El Worker sirve los recursos web o dirige la petición a la API. Prisma trabaja sobre SQLite en memoria. D1 identifica la versión vigente en R2. El asistente puede consultar a un proveedor de IA.
    C("Cliente React") <--> W["Cloudflare<br/>Worker"]
    W -->|/api/| A["39 rutas<br/>54 operaciones"]
    W -->|Web| S["ASSETS<br/>Interfaz y mapas"]
    A --> E["Expediente<br/>Prisma + SQLite"]
    A -.->|Asistente| M["Proveedor de IA<br/>Opcional"]
    E <--> D[("Cloudflare D1<br/>Revisión actual")]
    E <--> R[("Cloudflare R2<br/>Base y archivos")]

    classDef worker fill:#096856,stroke:#096856,color:#fff,font-weight:bold
    classDef api fill:#ebf9f5,stroke:#188572,color:#064d40
    classDef web fill:#eff8ff,stroke:#3582a4,color:#123f58
    classDef storage fill:#f5f3ff,stroke:#8865c0,color:#43347b
    classDef model fill:#fff6e9,stroke:#bc672a,color:#853609,stroke-dasharray:5 4
    class W worker
    class A,E api
    class C,S web
    class D,R storage
    class M model
```

[Ver diagrama detallado](recursos/arquitectura.svg) · [Documentación técnica](docs/arquitectura.md) · [39 rutas y 54 operaciones](docs/api.md) · [12 modelos de datos](docs/mapa.md#modelo-de-datos)

Usa las lupas para acercar o alejar el diagrama. Abre un recorrido para seguir una petición y ver el código que la resuelve.

<details>
<summary><strong>Abrir un brote</strong> · ¿Qué versión del expediente se consulta?</summary>

Cada petición `GET /api/brotes/[id]` comprueba la revisión en D1. Si el Worker ya tiene esa versión en memoria, reutiliza sus datos y evita otra descarga de R2.

```mermaid
sequenceDiagram
    accTitle: Apertura del expediente de un brote
    accDescr: El Worker consulta D1, obtiene de R2 la versión que falte en caché y usa los casos del brote para calcular la curva.
    participant C as Cliente React
    participant W as Worker
    participant D as D1
    participant R as R2
    C->>W: Solicita el brote
    W->>D: Consulta la revisión
    D-->>W: Revisión y manifiesto
    opt La versión no está en caché
        W->>R: Pide la copia de SQLite
        R-->>W: Base de datos
    end
    W->>W: Abre la copia y consulta los casos
    W-->>C: Brote, indicadores y curva epidémica
```

[Consulta del brote](src/app/api/brotes/%5Bid%5D/route.ts#L17) · [Caché de versiones](sites/snapshot-cache.ts) · [Cálculo de indicadores](src/lib/iaas/indicadores.ts)

</details>

<details>
<summary><strong>Guardar una edición</strong> · ¿Qué ocurre si dos personas guardan a la vez?</summary>

Si dos peticiones `PUT /api/brotes/[id]` parten de la revisión 7, solo una puede confirmar la revisión 8. Quien recibe el aviso de conflicto debe actualizar el expediente antes de volver a intentarlo.

```mermaid
sequenceDiagram
    accTitle: Guardado de un brote con control de revisión
    accDescr: El Worker guarda la copia en R2 y pide a D1 que confirme la revisión. Si otra petición se adelantó, elimina su copia y devuelve un conflicto.
    participant C as Cliente React
    participant W as Worker
    participant R as R2
    participant D as D1
    C->>W: Envía los cambios
    W->>W: Edita la copia de la revisión 7
    W->>R: Guarda una copia nueva
    W->>D: Pide pasar de la revisión 7 a la 8
    alt La revisión 7 sigue vigente
        D-->>W: Revisión 8 confirmada
        W-->>C: Brote actualizado
    else Otra petición ya confirmó la 8
        D-->>W: Revisión distinta
        W->>R: Elimina la copia de este intento
        W-->>C: 409 · Conflicto de edición
    end
```

[Actualización del brote](src/app/api/brotes/%5Bid%5D/route.ts#L74) · [Guardado y control de revisión](sites/storage.ts) · [Persistencia](docs/arquitectura.md#persistencia)

</details>

<details>
<summary><strong>Consultar al asistente</strong> · ¿Cuándo interviene un proveedor de IA?</summary>

En `POST /api/asistente`, el Worker puede ofrecer la descarga de la matriz completa o responder una primera pregunta por el total de casos de un sexo sin consultar un modelo. Para resumir un brote, prepara el contexto y lo envía a un proveedor configurado.

```mermaid
sequenceDiagram
    accTitle: Respuesta directa o consulta a un modelo
    accDescr: El Worker resuelve solicitudes directas o consulta a un proveedor y comprueba las descargas propuestas antes de responder.
    participant C as Chat
    participant W as Worker
    participant P as Proveedor
    C->>W: Envía la conversación y la vista
    alt Solicitud directa
        W-->>C: Recuento o enlace a la matriz
    else Resumen de un brote
        W->>P: Envía la consulta con el contexto
        P-->>W: Propone una respuesta
        W->>W: Comprueba las descargas propuestas
        W-->>C: Resumen y enlaces válidos
    end
```

[Ruta del asistente](src/app/api/asistente/route.ts) · [Selección del proveedor](src/lib/iaas/asistente/router.ts) · [Validación de descargas](src/lib/iaas/asistente/contexto.ts)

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
