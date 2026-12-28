<p align="center">
  <a href="https://insignias.carlos9106.chatgpt.site"><img src="recursos/portada.webp" width="100%" alt="INSIGNIAAS. Abrir la aplicación."></a>
</p>

<p align="center"><strong>INvestigación y Seguimiento Inteligente para la Gestión y coNtrol de brotes de IAAS</strong></p>

<p align="center">
  <strong><a href="https://insignias.carlos9106.chatgpt.site">Abrir INSIGNIAAS</a></strong> &nbsp; · &nbsp;
  <a href="#cómo-se-investiga-un-brote">Guía de uso</a> &nbsp; · &nbsp;
  <a href="#asistente-de-ia">Asistente de IA</a> &nbsp; · &nbsp;
  <a href="docs/arquitectura.md">Arquitectura</a> &nbsp; · &nbsp;
  <a href="#ejecutar-en-local">Ejecutar en local</a>
</p>

Desarrollé **INSIGNIAAS** para que un equipo de vigilancia pueda investigar un brote de infecciones asociadas a la atención en salud (IAAS) desde la primera sospecha hasta el cierre. En el **Panel principal** puede ver qué brotes siguen activos, cuántos casos se han registrado y qué plazos requieren atención.

Al abrir un brote, el equipo encuentra en un mismo expediente la definición de caso, el número de personas expuestas, los resultados de laboratorio y las medidas de control. Si aparece un caso nuevo, puede revisar cuándo empezaron los síntomas, contrastar el hallazgo con la hipótesis de contagio y actualizar el informe de situación. Cada emisión conserva los datos que la sustentaron, incluso si después cambia la clasificación de un caso. Desde el mismo expediente, el equipo puede pedirle al **asistente de IA** que resuma los casos o localice un informe por su código de brote.

La [aplicación original](https://insignias.carlos9106.chatgpt.site) tiene **acceso restringido**. Este repositorio contiene el código de la versión 11 de Sites, adaptado para iniciarse en local con una base vacía.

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

## Ingeniería de la aplicación

La interfaz en **React y TypeScript** se comunica con un **Cloudflare Worker**. Sus **39 rutas de API** atienden el expediente, los indicadores, los informes y el asistente. El servidor consulta los **12 modelos de Prisma** mediante SQLite en WebAssembly y conserva los cambios en D1 y R2.

[![Mapa de las ocho vistas, el asistente de IA, las funciones del Worker, la persistencia del expediente y la conexión opcional con proveedores de IA.](recursos/arquitectura.svg)](docs/arquitectura.md)

<details>
<summary><strong>¿Qué pasa si dos personas guardan al mismo tiempo?</strong></summary>

Cada petición trabaja con una copia independiente del expediente. El servidor escribe los objetos nuevos en R2 y cambia la referencia en D1 solo si la revisión que leyó sigue vigente. Si otra petición ya guardó cambios sobre esa revisión, devuelve `HTTP 409` y conserva el primer cambio. [Ver el mecanismo de guardado](sites/storage.ts).

</details>

<details>
<summary><strong>¿Por qué deja de mostrarse la tasa de ataque al filtrar por edad?</strong></summary>

En el ejemplo hay cuatro infecciones entre 40 personas expuestas. La tasa de ataque es del 10 %. Al elegir **Edad mínima** de 60 años quedan dos infecciones y una colonización. Se desconoce cuántas de las 40 personas expuestas tenían 60 años o más. La aplicación muestra los recuentos y deja la tasa sin calcular. [Ver cómo lo resuelve la API](src/app/api/indicadores/route.ts).

</details>

[Explorar la implementación por módulo](docs/arquitectura.md#del-expediente-al-código) · [Consultar las pruebas](docs/verificacion.md)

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

```sh
npm test
npm run typecheck
```

Las [33 pruebas automatizadas](docs/verificacion.md) cubren la importación, los indicadores, el asistente y la caché. Consulta las [decisiones y límites de la arquitectura](docs/arquitectura.md) para revisar la persistencia, la generación de informes y la configuración opcional de IA.

---

**[Carlos Andrés Pinto Díaz](https://github.com/CarlosPinto91)** · Médico epidemiólogo y magíster en Salud Pública

<sub>Proyecto personal. No representa una posición institucional. [Créditos de la cartografía y las fuentes](docs/arquitectura.md#créditos).</sub>
