<p align="center"><a href="https://insignias.carlos9106.chatgpt.site"><img src="recursos/insigniaas.svg" width="100%" alt="INSIGNIAAS. Investigación y seguimiento de brotes de IAAS. Abrir la aplicación."></a></p>

**[Abrir INSIGNIAAS](https://insignias.carlos9106.chatgpt.site)** &nbsp; · &nbsp; [Ejecutar en local](#ejecutar-en-local) &nbsp; · &nbsp; [Arquitectura](docs/arquitectura.md) &nbsp; · &nbsp; [Pruebas](docs/verificacion.md)

Desarrollé **INSIGNIAAS** para reunir en un mismo expediente la investigación de brotes de infecciones asociadas a la atención en salud (IAAS). El equipo de vigilancia puede revisar las notificaciones, vincular casos y aislamientos, seguir las medidas de control y consultar qué información respaldó cada informe de situación.

El enlace abre la aplicación original con **acceso restringido**. Este repositorio contiene el código de la versión 11 publicada en Sites, adaptado para arrancar en local con una base vacía.

## Del archivo de vigilancia al informe de situación

Antes de incorporar una fila, el sistema revisa fechas, clasificaciones y posibles duplicados. Una fecha imposible impide importar el registro. Una muestra tomada antes del inicio de síntomas genera una advertencia que el equipo puede revisar.

[![Pantalla de importación de INSIGNIAAS en una instalación local vacía. El flujo consta de selección del archivo, mapeo de columnas, opciones y resultado.](recursos/importacion.png)](https://insignias.carlos9106.chatgpt.site)

| Durante la investigación | Implementación |
| --- | --- |
| Revisar el archivo y conciliar episodios entre cargas | [Control de calidad](src/lib/iaas/importacion-calidad.ts) · [Importación](src/app/api/importaciones/) |
| Relacionar instituciones, casos, aislamientos y medidas de control | [Modelo de datos](prisma/schema.prisma) · [Expediente del brote](src/components/iaas/brotes/brote-detail.tsx) |
| Analizar la curva epidémica, los indicadores y el territorio | [Cálculos](src/lib/iaas/indicadores.ts) · [Filtros](src/lib/iaas/indicadores-filtros.ts) · [Mapa](src/components/iaas/indicadores/mapa-brotes.tsx) |
| Revisar alertas, emitir informes y conservar las rectificaciones | [Alertas](src/app/api/alertas/route.ts) · [Emisiones](src/lib/iaas/emisiones.ts) · [Auditoría](src/lib/iaas/auditoria.ts) |
| Consultar el expediente con el asistente de IA | [Contexto y descargas](src/lib/iaas/asistente/contexto.ts) · [Gestión de proveedores](src/lib/iaas/asistente/router.ts) |

## Ingeniería de la aplicación

La interfaz tiene **8 vistas en React y TypeScript**. Un Worker atiende **39 rutas de API** y accede a **12 modelos de Prisma** mediante un adaptador de SQLite para WebAssembly.

[![React y TypeScript consultan un Worker que procesa el expediente con Prisma y SQLite. D1 identifica la revisión vigente y R2 conserva las versiones y los archivos.](recursos/arquitectura.svg)](docs/arquitectura.md)

### ¿Qué pasa si dos personas guardan al mismo tiempo?

Cada petición trabaja con una copia independiente. Al guardar, el servidor escribe los objetos nuevos en R2 y cambia la referencia en D1 solo si la revisión que leyó sigue vigente. Si otra petición se adelantó, devuelve `HTTP 409` y conserva el primer cambio. [Ver el mecanismo de guardado](sites/storage.ts).

### ¿Por qué desaparece una tasa cuando se filtra por edad?

Si hubo cuatro infecciones entre 40 personas expuestas, la tasa de ataque del brote es del 10 %. Si dos infecciones corresponden a mayores de 60 años, falta saber cuántas personas de ese grupo estuvieron expuestas. El sistema conserva el recuento y deja la tasa sin calcular. [Ver cómo lo resuelve la API](src/app/api/indicadores/route.ts).

### ¿Qué decisiones toma la IA?

El asistente puede resumir información y proponer descargas. El servidor calcula los indicadores, resuelve consultas simples mediante recuentos directos y verifica los documentos que propone el modelo antes de crear los enlaces. [Seguir una consulta desde la API](src/app/api/asistente/route.ts).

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
