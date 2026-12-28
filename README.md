<p align="center"><img src="recursos/insigniaas.webp" alt="INSIGNIAAS. Una sala hospitalaria vista desde arriba se funde con una imagen microscópica de bacterias." width="100%"></p>

**INSIGNIAAS** es una aplicación de acceso restringido para investigar brotes de infecciones asociadas a la atención en salud (IAAS). Permite revisar los datos de una notificación, hacer seguimiento a los casos y reconstruir qué información se usó al emitir un informe de situación.

**[Descargar la demo interactiva](https://github.com/CarlosPinto91/INSIGNIAAS/releases/download/v1.0.0/INSIGNIAAS.html)** &nbsp; · &nbsp; [Arquitectura y decisiones técnicas](docs/arquitectura.md) &nbsp; · &nbsp; [Pruebas](docs/verificacion.md)

La demo se abre en el navegador y funciona sin conexión. La preparé con seis registros ficticios para mostrar dos decisiones de diseño. El código del aplicativo y los expedientes son privados.

## ¿Por qué desaparece la tasa al filtrar por edad?

En el brote simulado hay **4 infecciones entre 40 personas expuestas**. La tasa de ataque es del **10 %**. También hay una colonización y un registro pendiente de clasificación. Ninguno de los dos suma una infección.

Selecciona **60 años o más**. Quedan dos infecciones. ¿Dividirías 2 entre 40? Esas 40 personas pertenecen al brote completo y desconocemos cuántas tienen 60 años o más. Por eso el sistema conserva el recuento y deja la tasa sin calcular.

[![Demo con el filtro de 60 años o más. Quedan tres registros, dos infecciones y una colonización. Falta el denominador del grupo.](recursos/seleccion.png)](https://github.com/CarlosPinto91/INSIGNIAAS/releases/download/v1.0.0/INSIGNIAAS.html)

## Dos personas corrigen el mismo expediente

En **Edición simultánea**, pulsa **Guardar A**, luego **Guardar B** y por último **Reintentar B**. Las dos solicitudes parten de la revisión 7. La primera que termina cambia la revisión vigente.

| Operación | Revisión vigente | Infecciones / expuestos | Tasa |
| --- | ---: | ---: | ---: |
| Inicio | 7 | 4 / 40 | 10 % |
| A corrige el total de expuestos | 8 | 4 / 50 | 8 % |
| B intenta guardar sobre la revisión 7 y recibe `HTTP 409` | 8 | 4 / 50 | 8 % |
| B clasifica el caso pendiente sobre la revisión 8 | 9 | 5 / 50 | 10 % |

**La tasa volvió al 10 %, pero cambiaron los dos valores que la explican.** Vuelve a la primera pestaña para comprobarlo. Si inviertes el orden de guardado, la tasa intermedia será del 12,5 %.

## Cómo está construido INSIGNIAAS

<img src="recursos/arquitectura.svg" width="100%" alt="React y TypeScript se comunican con una API en Cloudflare Workers. Prisma y SQLite en WebAssembly procesan el expediente. D1 guarda la revisión vigente y R2 las copias y los archivos.">

El reto fue conservar las consultas de **Prisma y SQLite** en un entorno donde cada petición puede ejecutarse en una instancia distinta. El servidor abre una copia del expediente en memoria y, al guardar, comprueba que la revisión de partida siga vigente. Esa comparación permite detectar el conflicto que acabas de probar.

| Parte del sistema | Decisión de ingeniería |
| --- | --- |
| [Importación de Excel](docs/arquitectura.md#importación) | Detectar fechas imposibles y registros repetidos sin confundir dos episodios de la misma persona. |
| [Indicadores](docs/arquitectura.md#indicadores) | Aplicar los filtros a los recuentos y comprobar el denominador antes de calcular las tasas. |
| [Persistencia](docs/arquitectura.md#persistencia) | Guardar versiones independientes en R2 y cambiar la referencia en D1 mediante una escritura condicional. |
| [Informes y auditoría](docs/arquitectura.md#informes) | Conservar el documento emitido y vincular cada rectificación con su original. |
| [Asistente de IA](docs/arquitectura.md#asistente) | Resolver consultas simples con código y verificar las descargas que propone el modelo. |

## Cómo comprobarlo

La versión 11 del aplicativo superó **33 pruebas** con datos y servicios simulados. En este repositorio puedes repetir las **9 pruebas de la demo** con Node.js 22 o posterior, sin instalar paquetes.

```sh
node --test pruebas/demo.test.cjs
```

[Ver el modelo de la demo](demo/modelo.js) · [Revisar las pruebas](pruebas/demo.test.cjs) · [Generar el HTML y consultar el alcance de las pruebas](docs/verificacion.md)

---

**[Carlos Andrés Pinto Díaz](https://github.com/CarlosPinto91)** · Médico epidemiólogo y magíster en Salud Pública

<sub>Proyecto personal de ingeniería aplicada a la vigilancia epidemiológica. No representa una posición institucional.</sub>
