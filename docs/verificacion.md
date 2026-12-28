[INSIGNIAAS](../README.md) · [Arquitectura](arquitectura.md)

# Qué se probó y cómo repetirlo

## Demo pública

La [descarga](https://github.com/CarlosPinto91/INSIGNIAAS/releases/download/v1.0.0/INSIGNIAAS.html) contiene un solo archivo HTML. Ábrelo en el navegador. También puedes descargar el repositorio y abrir [demo/index.html](../demo/index.html) con los archivos de esa carpeta juntos. Los cambios se mantienen en memoria hasta que reinicies el ejercicio o recargues la página.

### Resultados esperados

Prueba cada fila desde el estado inicial con **Reiniciar ejercicio**.

| Acción | Qué se observa |
| --- | --- |
| Seleccionar **Todo el brote** | Seis registros, cuatro infecciones y 40 expuestos. La tasa es del 10 %. |
| Seleccionar **60 años o más** | Tres registros y dos infecciones. Falta el total de expuestos del grupo. |
| Activar **Simular total de expuestos desconocido** | Permanecen las cuatro infecciones y aparece «Sin tasa». |
| En **Edición simultánea**, guardar A y después B | La revisión 8 mantiene los 50 expuestos. El intento de B muestra el conflicto 409. |
| Guardar B, guardar A y reintentar A | El primer cambio deja 5 de 40. El reintento deja 5 de 50 en la revisión 9. |

La simulación prepara ambas solicitudes antes del primer guardado. El reintento vuelve a aplicar un cambio conocido sobre la nueva revisión. Se reproduce el orden de los eventos en memoria, sin enviar peticiones HTTP ni realizar una prueba de carga.

### Pruebas automatizadas

Desde la raíz del repositorio, con Node.js 22 o posterior, ejecuta las [nueve pruebas](../pruebas/demo.test.cjs) del [modelo](../demo/modelo.js).

```sh
node --test pruebas/demo.test.cjs
```

Las pruebas cubren clasificación, filtros de edad, el límite de 60 años, denominadores ausentes, cero infecciones, aislamiento de las copias, los dos órdenes de escritura y rechazo de opciones desconocidas.

Para generar el HTML autónomo, ejecuta lo siguiente.

```sh
node herramientas/empaquetar.mjs
```

El [empaquetador](../herramientas/empaquetar.mjs) reúne el HTML, los estilos y los dos archivos JavaScript en `dist/INSIGNIAAS.html`. Ambos comandos funcionan sin paquetes externos.

## Aplicativo privado

La descripción de la [arquitectura](arquitectura.md) corresponde a la **versión 11** publicada en Sites. La revisión incluyó el esquema, el registro de rutas, los módulos de cálculo, la persistencia y la emisión de documentos. Se ejecutaron localmente las cinco suites de esa versión con datos de prueba y sustitutos de los servicios externos.

| Área | Pruebas superadas | Ejemplos de lo que verifican |
| --- | ---: | --- |
| Calidad de las importaciones | 11 | Fechas imposibles, años bisiestos, filas vacías, duplicados y conciliación. |
| Indicadores y consultas | 10 | Filtros combinados, denominadores, registros anulados y recuentos directos. |
| Presupuesto de contexto del asistente | 6 | Reducción tras un 413, cancelación, límites de uso y conservación de la pregunta. |
| Descargas y caché | 4 | Solicitudes de exportación, aislamiento de copias y cambio de versión. |
| Selección de proveedores | 2 | Conmutación ante fallos y pausa cuando se agota una cuota. |
| **Total** | **33** | **Cinco suites, sin fallos.** |

Estas 33 pruebas pertenecen al aplicativo de acceso restringido. El repositorio público contiene solo las pruebas independientes de la simulación. La revisión no midió la carga en producción ni evaluó la eficacia clínica del sistema.
