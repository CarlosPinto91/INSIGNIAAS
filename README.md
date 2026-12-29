# Mapa de INSIGNIAAS

[Vista general](./index.html) · [Explorador de Floorplan](./floorplan.html) · [Código de la aplicación](https://github.com/CarlosPinto91/INSIGNIAAS)

Esta rama se publica en GitHub Pages. Solo contiene documentación. El mapa explica los vínculos entre las pantallas, las operaciones y el almacenamiento sin conectarse a un expediente.

La vista general muestra las conexiones principales. El explorador incorpora también las dependencias entre archivos, incluidas las de pruebas. Las ocho vistas del menú comparten una misma dirección. Sus operaciones corresponden a las llamadas que Floorplan puede vincular con cada grupo de archivos.

## Actualización

1. Desde una copia de la rama `main`, pide a Floorplan que actualice el mapa. Si es la primera vez, copia `fuente/architecture.json` y `fuente/descriptions/` en la carpeta de trabajo `floorplan/` antes de generar el mapa.
2. Verifica las rutas, los archivos asignados y las descripciones. Guarda las fuentes revisadas en `fuente/` de esta rama.
3. Genera la exportación pública desde `main` con `node floorplan/serve.mjs --export ../mapa-publico.html --include flows,notes`.
4. En esta rama, ejecuta `node fuente/preparar.mjs /ruta/al/mapa-publico.html` con Node.js 22 o posterior. El proceso genera `floorplan.html` y `assets/datos.js`. Comprueba las etiquetas y conexiones principales de `assets/mapa.js` si cambió la estructura de la aplicación.
5. Ejecuta `node fuente/validar.mjs` y verifica la navegación, el buscador, las vistas y la guía en una pantalla ancha y en un celular.

La exportación se preparó con [Floorplan 0.11.0](https://github.com/haydenschmitty/floorplan). Incluye adaptaciones de idioma, zoom y colores. Las licencias de Floorplan, ELK, Inter y JetBrains Mono están en [licencias](licencias/).
