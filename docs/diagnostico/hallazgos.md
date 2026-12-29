[Diagnóstico](README.md) · [Mapa radial](radial.svg) · [Modelo 3D](arbol.stl) · [Visor de Archify](atlas.html)

# Observaciones de Archify

**0 errores · 0 advertencias · 96 observaciones informativas** en [`5fe5188`](https://github.com/CarlosPinto91/INSIGNIAAS/tree/5fe518872b0e639d159660c3960e36376d4b28bd). Los identificadores corresponden al visor. Cada enlace abre la revisión exacta que se analizó. Puedes consultar los [211 hallazgos anteriores](https://github.com/CarlosPinto91/INSIGNIAAS/blob/60ae8c167ced9685e42c6a2f83730e2f0b5bb203/docs/diagnostico/hallazgos.md) para comparar.

[Complejidad](#complejidad) · [Acoplamiento](#acoplamiento) · [Inventario](#inventario)

## Complejidad

Las 88 funciones de esta tabla alcanzan el nivel informativo por complejidad ciclomática (CC de 15) o anidamiento (5 niveles). El nivel de advertencia comienza en 25 o 6, respectivamente. La complejidad máxima registrada fue 24. Las tres primeras funciones merecen una prueba específica cuando se modifiquen los filtros de la matriz, el estado del asistente o la generación de informes.

| CC | Niveles | Función | Código | ID |
| ---: | ---: | --- | --- | --- |
| 24 | 4 | `GET` | [src/app/api/export/matriz/\[broteId\]/route.ts · 103](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/matriz/%5BbroteId%5D/route.ts#L103-L442) | `COMP-ebc593c6873d` |
| 24 | 2 | `descripcionSociodemograficaAuto` | [src/lib/iaas/sitrep-instrumento.ts · 402](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/sitrep-instrumento.ts#L402-L457) | `COMP-cc47bd84e65e` |
| 24 | 1 | `AsistenteIA` | [src/components/iaas/asistente/asistente-panel.tsx · 285](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/asistente/asistente-panel.tsx#L285-L599) | `COMP-f92da8c707ea` |
| 23 | 4 | `ejecutarRestauracion` | [src/lib/iaas/respaldo/restaurar.ts · 111](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/restaurar.ts#L111-L285) | `COMP-d00525a05be5` |
| 23 | 3 | `GET` | [src/app/api/indicadores/route.ts · 12](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/indicadores/route.ts#L12-L192) | `COMP-e067d3df7c1f` |
| 23 | 1 | `evaluarRemisionIns → registrarRequisitosPendientes` | [src/lib/iaas/remision-ins.ts · 762](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/remision-ins.ts#L762-L777) | `COMP-9d45412c3aeb` |
| 23 | 1 | `evaluarRemisionIns → comprobarDatosFaltantes` | [src/lib/iaas/remision-ins.ts · 797](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/remision-ins.ts#L797-L829) | `COMP-8b58b19aafc5` |
| 22 | 4 | `validarAcciones` | [src/lib/iaas/asistente/contexto.ts · 332](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/asistente/contexto.ts#L332-L405) | `COMP-c9b1e00a9801` |
| 22 | 3 | `POST` | [src/app/api/importaciones/ejecutar/route.ts · 21](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/importaciones/ejecutar/route.ts#L21-L344) | `COMP-0f63f0587d12` |
| 22 | 2 | `SqliteAdapter.queryRaw` | [sites/sql-adapter.ts · 24](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/sites/sql-adapter.ts#L24-L53) | `COMP-3d36cf69396f` |
| 22 | 1 | `CardRestaurar` | [src/components/iaas/historial/tab-respaldo.tsx · 278](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/historial/tab-respaldo.tsx#L278-L577) | `COMP-0ae24ade88ab` |
| 22 | 0 | `estadoInicial` | [src/components/iaas/brotes/brote-form.tsx · 71](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-form.tsx#L71-L98) | `COMP-7fc1e720e663` |
| 22 | 0 | `CasosView → renderTablaCasos` | [src/components/iaas/casos/casos-view.tsx · 269](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/casos-view.tsx#L269-L436) | `COMP-a79ea6101cdd` |
| 22 | 0 | `IndicadoresView` | [src/components/iaas/indicadores/indicadores-view.tsx · 165](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/indicadores/indicadores-view.tsx#L165-L678) | `COMP-d8fb95d63713` |
| 21 | 5 | `validarRespaldo → validarCampos` | [src/lib/iaas/respaldo/validar.ts · 369](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/validar.ts#L369-L425) | `COMP-b2233fe37b26` |
| 21 | 4 | `normalizarTablas` | [src/lib/iaas/asistente/contexto.ts · 255](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/asistente/contexto.ts#L255-L310) | `COMP-ce4a501e33ad` |
| 21 | 3 | `validarRespaldo → validarArchivos` | [src/lib/iaas/respaldo/validar.ts · 549](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/validar.ts#L549-L607) | `COMP-817dd193b03d` |
| 21 | 2 | `analizarCalidad` | [src/lib/iaas/importacion-calidad.ts · 56](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/importacion-calidad.ts#L56-L168) | `COMP-cea080593e5e` |
| 21 | 1 | `DialogoAislamiento → mutationFn` | [src/components/iaas/casos/caso-aislamientos.tsx · 180](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-aislamientos.tsx#L180-L215) | `COMP-a27c335bccf0` |
| 21 | 0 | `BroteDetail → renderResumenBrote` | [src/components/iaas/brotes/brote-detail.tsx · 135](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-detail.tsx#L135-L244) | `COMP-6ecdaebc8721` |
| 21 | 0 | `CasoAislamientos → renderListaAislamientos` | [src/components/iaas/casos/caso-aislamientos.tsx · 651](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-aislamientos.tsx#L651-L797) | `COMP-13542f85d426` |
| 21 | 0 | `CasosView` | [src/components/iaas/casos/casos-view.tsx · 74](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/casos-view.tsx#L74-L755) | `COMP-b4b70d2f25e0` |
| 20 | 4 | `crearRouter → consultar` | [src/lib/iaas/asistente/router.ts · 66](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/asistente/router.ts#L66-L131) | `COMP-61cca891bbc9` |
| 20 | 1 | `POST` | [src/app/api/asistente/route.ts · 126](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/asistente/route.ts#L126-L201) | `COMP-500dc2b543e2` |
| 20 | 1 | `GET` | [src/app/api/meta/route.ts · 12](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/meta/route.ts#L12-L75) | `COMP-a6d2d0bcd3f9` |
| 20 | 1 | `BroteForm → mutationFn` | [src/components/iaas/brotes/brote-form.tsx · 133](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-form.tsx#L133-L168) | `COMP-feb8843472e4` |
| 20 | 1 | `TabAuditoria` | [src/components/iaas/historial/tab-auditoria.tsx · 240](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/historial/tab-auditoria.tsx#L240-L573) | `COMP-a03102900e7c` |
| 20 | 0 | `estadoInicial` | [src/components/iaas/brotes/brote-caso-dialog.tsx · 80](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-caso-dialog.tsx#L80-L122) | `COMP-abc1dbc1ab2b` |
| 19 | 2 | `POST → importarFila` | [src/app/api/importaciones/ejecutar/route.ts · 122](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/importaciones/ejecutar/route.ts#L122-L298) | `COMP-9e9a724d1848` |
| 19 | 2 | `pendientesDetectados` | [src/lib/iaas/sitrep-instrumento.ts · 467](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/sitrep-instrumento.ts#L467-L499) | `COMP-11691b20f7bc` |
| 19 | 1 | `PUT → evaluarCambios` | [src/app/api/aislamientos/\[id\]/route.ts · 120](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/aislamientos/%5Bid%5D/route.ts#L120-L149) | `COMP-585b8c93f26f` |
| 19 | 1 | `ListaBrotes` | [src/components/iaas/brotes/brotes-view.tsx · 77](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brotes-view.tsx#L77-L473) | `COMP-5e576a12145b` |
| 19 | 1 | `DashboardView` | [src/components/iaas/dashboard/dashboard-view.tsx · 54](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/dashboard/dashboard-view.tsx#L54-L338) | `COMP-285cd3ebd3f3` |
| 19 | 0 | `estadoInicial` | [src/components/iaas/casos/caso-form.tsx · 64](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-form.tsx#L64-L113) | `COMP-7149d81da817` |
| 19 | 0 | `CasoFormCuerpo` | [src/components/iaas/casos/caso-form.tsx · 141](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-form.tsx#L141-L722) | `COMP-2dad29841e92` |
| 18 | 3 | `analizarCalidad → detectarDuplicados` | [src/lib/iaas/importacion-calidad.ts · 142](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/importacion-calidad.ts#L142-L153) | `COMP-0dd6c26331d6` |
| 18 | 2 | `generarSitrepDoc → escribirAntecedentes` | [src/app/api/export/sitrep/\[sitrepId\]/route.ts · 237](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/sitrep/%5BsitrepId%5D/route.ts#L237-L283) | `COMP-e96192070080` |
| 18 | 2 | `generarSitrepDoc → escribirCierre` | [src/app/api/export/sitrep/\[sitrepId\]/route.ts · 418](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/sitrep/%5BsitrepId%5D/route.ts#L418-L481) | `COMP-8c6d0036fc8a` |
| 18 | 2 | `generarSitrepPdf → escribirAntecedentes` | [src/lib/iaas/pdf-sitrep.ts · 511](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/pdf-sitrep.ts#L511-L550) | `COMP-6b0bf45b45b4` |
| 18 | 2 | `generarSitrepPdf → escribirCierre` | [src/lib/iaas/pdf-sitrep.ts · 666](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/pdf-sitrep.ts#L666-L713) | `COMP-fffe2f68c359` |
| 18 | 2 | `evaluarRemisionIns` | [src/lib/iaas/remision-ins.ts · 463](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/remision-ins.ts#L463-L862) | `COMP-9d8d0411641b` |
| 18 | 1 | `GET → comprobarNotificacionEInformes` | [src/app/api/alertas/route.ts · 39](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/alertas/route.ts#L39-L101) | `COMP-04a504f68862` |
| 18 | 1 | `AlertasView` | [src/components/iaas/alertas/alertas-view.tsx · 106](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/alertas/alertas-view.tsx#L106-L352) | `COMP-1e471471d0a3` |
| 18 | 1 | `validarRespaldo` | [src/lib/iaas/respaldo/validar.ts · 217](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/validar.ts#L217-L612) | `COMP-05b5e69975cc` |
| 18 | 0 | `CasoDetallePanel` | [src/components/iaas/casos/caso-detalle.tsx · 33](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-detalle.tsx#L33-L270) | `COMP-ed714d644bd0` |
| 18 | 0 | `estadoInicial → datosPersonales` | [src/components/iaas/casos/caso-form.tsx · 67](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-form.tsx#L67-L89) | `COMP-265a7dd34042` |
| 18 | 0 | `analizarCalidad → add` | [src/lib/iaas/importacion-calidad.ts · 80](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/importacion-calidad.ts#L80-L103) | `COMP-cb3d1f1d0941` |
| 17 | 4 | `POST` | [src/app/api/importaciones/preview/route.ts · 56](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/importaciones/preview/route.ts#L56-L112) | `COMP-25ae59a69ff9` |
| 17 | 3 | `GET → revisarBrotesCerrados` | [src/app/api/alertas/route.ts · 149](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/alertas/route.ts#L149-L202) | `COMP-e416e649a4ae` |
| 17 | 3 | `detalleRemisionIns` | [src/app/api/export/matriz/\[broteId\]/route.ts · 66](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/matriz/%5BbroteId%5D/route.ts#L66-L91) | `COMP-7d021789a601` |
| 17 | 3 | `parsearFecha` | [src/lib/iaas/api-helpers.ts · 53](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/api-helpers.ts#L53-L97) | `COMP-5f3043d0dc2d` |
| 17 | 2 | `POST` | [src/app/api/aislamientos/route.ts · 143](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/aislamientos/route.ts#L143-L232) | `COMP-e9086a663f71` |
| 17 | 2 | `PUT` | [src/app/api/sitreps/\[id\]/route.ts · 10](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/sitreps/%5Bid%5D/route.ts#L10-L59) | `COMP-151e7119980a` |
| 17 | 2 | `leerFiltrosIndicadores` | [src/lib/iaas/indicadores-filtros.ts · 12](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/indicadores-filtros.ts#L12-L31) | `COMP-77888398db9a` |
| 17 | 1 | `generarUdaDoc` | [src/app/api/export/uda/\[udaId\]/route.ts · 42](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/uda/%5BudaId%5D/route.ts#L42-L146) | `COMP-851d6b0e3198` |
| 17 | 1 | `BroteDetail` | [src/components/iaas/brotes/brote-detail.tsx · 83](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-detail.tsx#L83-L448) | `COMP-c03516008bf6` |
| 17 | 1 | `TrazabilidadPanel` | [src/components/iaas/brotes/trazabilidad-panel.tsx · 60](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/trazabilidad-panel.tsx#L60-L309) | `COMP-87a45114d4eb` |
| 17 | 0 | `POST → importarFila → registrarFila` | [src/app/api/importaciones/ejecutar/route.ts · 224](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/importaciones/ejecutar/route.ts#L224-L285) | `COMP-e4f75276897c` |
| 17 | 0 | `formularioDesde` | [src/components/iaas/casos/caso-aislamientos.tsx · 142](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-aislamientos.tsx#L142-L163) | `COMP-5c266c8032b2` |
| 17 | 0 | `CasosView → renderFiltrosActivos` | [src/components/iaas/casos/casos-view.tsx · 202](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/casos-view.tsx#L202-L267) | `COMP-32b664040ad4` |
| 17 | 0 | `TabRecuperacion` | [src/components/iaas/historial/tab-recuperacion.tsx · 33](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/historial/tab-recuperacion.tsx#L33-L323) | `COMP-8b94d366f241` |
| 17 | 0 | `ChartTooltipContent → renderFilasTooltip` | [src/components/ui/chart.tsx · 173](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/ui/chart.tsx#L173-L240) | `COMP-e325f2b13800` |
| 16 | 2 | `GET → comprobarCierreYAnalisis` | [src/app/api/alertas/route.ts · 104](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/alertas/route.ts#L104-L145) | `COMP-fbddb3003568` |
| 16 | 2 | `generarSitrepDoc` | [src/app/api/export/sitrep/\[sitrepId\]/route.ts · 104](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/sitrep/%5BsitrepId%5D/route.ts#L104-L564) | `COMP-884fb0c9da44` |
| 16 | 2 | `POST` | [src/app/api/respaldos/validar/route.ts · 13](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/respaldos/validar/route.ts#L13-L102) | `COMP-761498a9d3de` |
| 16 | 2 | `prepararMensajes` | [src/lib/iaas/asistente/mensajes.ts · 16](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/asistente/mensajes.ts#L16-L70) | `COMP-d0fd39b433e7` |
| 16 | 1 | `PUT` | [src/app/api/aislamientos/\[id\]/route.ts · 38](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/aislamientos/%5Bid%5D/route.ts#L38-L227) | `COMP-9de7e22a988a` |
| 16 | 1 | `GET` | [src/app/api/auditoria/route.ts · 9](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/auditoria/route.ts#L9-L79) | `COMP-7523a75ea46c` |
| 16 | 1 | `generarCapsulaDoc` | [src/app/api/export/capsula/\[broteId\]/route.ts · 62](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/capsula/%5BbroteId%5D/route.ts#L62-L147) | `COMP-ca7bedcf3098` |
| 16 | 1 | `CasosBrotePanel → renderConfirmarCambio` | [src/components/iaas/brotes/casos-brote-panel.tsx · 259](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/casos-brote-panel.tsx#L259-L293) | `COMP-7d45010058c8` |
| 16 | 1 | `UdaPanel → mutationFn` | [src/components/iaas/brotes/uda-panel.tsx · 161](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/uda-panel.tsx#L161-L191) | `COMP-a97c652eed47` |
| 16 | 1 | `DialogoAislamiento` | [src/components/iaas/casos/caso-aislamientos.tsx · 165](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-aislamientos.tsx#L165-L526) | `COMP-a55a3c9f7e98` |
| 16 | 1 | `TabReportes` | [src/components/iaas/historial/tab-reportes.tsx · 173](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/historial/tab-reportes.tsx#L173-L536) | `COMP-54ab8b70b869` |
| 16 | 1 | `IpsView` | [src/components/iaas/ips/ips-view.tsx · 57](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/ips/ips-view.tsx#L57-L312) | `COMP-ae1c9a2d5192` |
| 16 | 0 | `TabAuditoria → renderResultadosAuditoria` | [src/components/iaas/historial/tab-auditoria.tsx · 301](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/historial/tab-auditoria.tsx#L301-L424) | `COMP-c8ac35df2ced` |
| 16 | 0 | `ImportView → renderPasoDestino` | [src/components/iaas/import/import-view.tsx · 480](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/import/import-view.tsx#L480-L631) | `COMP-42dde12ffffa` |
| 16 | 0 | `MapaBrotes → resumirZonas` | [src/components/iaas/indicadores/mapa-brotes.tsx · 48](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/indicadores/mapa-brotes.tsx#L48-L58) | `COMP-f51697cd7e63` |
| 16 | 0 | `filasCapsula` | [src/lib/iaas/sitrep-instrumento.ts · 532](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/sitrep-instrumento.ts#L532-L585) | `COMP-f05ebb2f85b2` |
| 15 | 5 | `validarRespaldo → validarUnicidad` | [src/lib/iaas/respaldo/validar.ts · 428](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/validar.ts#L428-L470) | `COMP-78e107de94cf` |
| 15 | 4 | `validarRespaldo → validarManifiesto` | [src/lib/iaas/respaldo/validar.ts · 521](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/validar.ts#L521-L546) | `COMP-63ab450a88fe` |
| 15 | 1 | `CasosView → renderVincularCaso` | [src/components/iaas/casos/casos-view.tsx · 438](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/casos-view.tsx#L438-L498) | `COMP-087a092a6d0a` |
| 15 | 1 | `ChartTooltipContent` | [src/components/ui/chart.tsx · 107](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/ui/chart.tsx#L107-L253) | `COMP-4530147604a9` |
| 15 | 0 | `PUT → actualizarDatos` | [src/app/api/aislamientos/\[id\]/route.ts · 152](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/aislamientos/%5Bid%5D/route.ts#L152-L178) | `COMP-cd65588656e1` |
| 15 | 0 | `BroteCasoDialog → mutationFn → datosPaciente` | [src/components/iaas/brotes/brote-caso-dialog.tsx · 143](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-caso-dialog.tsx#L143-L160) | `COMP-60923e571430` |
| 15 | 0 | `BroteCasoDialog → mutationFn → datosClinicos` | [src/components/iaas/brotes/brote-caso-dialog.tsx · 161](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/brote-caso-dialog.tsx#L161-L179) | `COMP-ac019323fb03` |
| 15 | 0 | `UdaPanel → renderListaUnidades` | [src/components/iaas/brotes/uda-panel.tsx · 238](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/brotes/uda-panel.tsx#L238-L319) | `COMP-7031cf4ecaac` |
| 15 | 0 | `CasoDetallePanel → renderCaracterizacion` | [src/components/iaas/casos/caso-detalle.tsx · 90](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/caso-detalle.tsx#L90-L137) | `COMP-3d24dd985713` |
| 15 | 0 | `InformeCalidadArchivo` | [src/components/iaas/import/informe-calidad.tsx · 16](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/import/informe-calidad.tsx#L16-L91) | `COMP-9547a1bde705` |

## Acoplamiento

Archify encontró ocho módulos cuyos consumidores importan archivos internos directamente. La columna **Archivos** indica a cuántos archivos se accede sobre el total del módulo. **Usos** cuenta importaciones. Antes de mover esos archivos, revisa sus consumidores. En los controles de interfaz puede ser deliberado importar los componentes por separado.

| Módulo | Archivos | Usos | Módulos consumidores | Ejemplo | ID |
| --- | ---: | ---: | ---: | --- | --- |
| UI · Controles | 23/50 | 196 | 11 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/sites/client.tsx#L4) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/ui/toaster.tsx#L1) | `COUP-6099e1ef4f00` |
| UI · Común | 4/4 | 51 | 9 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/page.tsx#L12) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/shared.tsx#L1) | `COUP-bd9776aa761b` |
| Respaldos | 7/7 | 32 | 6 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/aislamientos/%5Bid%5D/route.ts#L6) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/respaldo/candado.ts#L1) | `COUP-d9a31f0abc8b` |
| UI · Hooks | 3/3 | 32 | 12 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/page.tsx#L11) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/hooks/ui-store.ts#L1) | `COUP-33575692657a` |
| Indicadores | 3/3 | 13 | 5 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/alertas/route.ts#L4) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/indicadores.ts#L1) | `COUP-10448e8488b5` |
| Informes | 3/5 | 10 | 2 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/capsula/%5BbroteId%5D/route.ts#L6) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/lib/iaas/docx-helpers.ts#L1) | `COUP-b01a34033b92` |
| API · Exportar | 3/4 | 3 | 1 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/reportes-emitidos/%5Bid%5D/rectificar/route.ts#L60) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/api/export/sitrep/%5BsitrepId%5D/route.ts#L1) | `COUP-a1d053e51c92` |
| Vista · Casos | 3/6 | 3 | 3 | [Origen](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/app/page.tsx#L19) → [Destino](https://github.com/CarlosPinto91/INSIGNIAAS/blob/5fe518872b0e639d159660c3960e36376d4b28bd/src/components/iaas/casos/casos-view.tsx#L1) | `COUP-80cef2995a23` |

## Inventario

Cada fila corresponde a un arco del [mapa radial](radial.svg). **Entradas** cuenta los otros módulos que dependen directamente de ese grupo y **salidas** los que él importa. La columna **Avisos** suma las observaciones de complejidad y acoplamiento. Los tres grupos con ruta `src/` se crearon automáticamente a partir de los directorios.

| Módulo | Grupo en Atlas | Archivos | Funciones | Entradas | Salidas | Avisos |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| API · Análisis | `API/Analisis` | 3 | 12 | 0 | 4 | 4 |
| API · Base | `API/Base` | 3 | 16 | 11 | 0 | 1 |
| API · Brotes | `API/Brotes` | 6 | 12 | 0 | 6 | 0 |
| API · Cambios | `src/app` | 1 | 3 | 3 | 4 | 0 |
| API · Casos | `API/Casos` | 5 | 23 | 0 | 6 | 4 |
| API · Exportar | `API/Exportar` | 4 | 28 | 1 | 8 | 8 |
| API · Historial | `API/Historial` | 11 | 14 | 0 | 7 | 3 |
| API · Importar | `API/Importar` | 3 | 15 | 0 | 5 | 4 |
| API · Seguimiento | `API/Seguimiento` | 10 | 14 | 0 | 5 | 1 |
| Asistente | `Asistente` | 5 | 18 | 0 | 5 | 4 |
| Auditoría | `Auditoria` | 1 | 16 | 9 | 2 | 0 |
| Calidad | `Calidad` | 1 | 14 | 2 | 1 | 3 |
| Cliente | `Cliente` | 3 | 15 | 0 | 13 | 0 |
| Datos · SQL | `Datos/SQL` | 2 | 12 | 13 | 1 | 1 |
| Datos · Sesión | `Datos/Sesion` | 3 | 20 | 3 | 2 | 0 |
| Dominio | `Dominio` | 2 | 14 | 10 | 0 | 0 |
| Entorno | `Entorno` | 5 | 9 | 0 | 0 | 0 |
| Indicadores | `Indicadores` | 3 | 20 | 5 | 1 | 2 |
| Informes | `Informes` | 5 | 68 | 2 | 7 | 3 |
| Laboratorio | `Laboratorio` | 1 | 32 | 4 | 0 | 3 |
| Respaldos | `Respaldos` | 7 | 37 | 6 | 4 | 7 |
| SITREP | `SITREP` | 1 | 21 | 3 | 0 | 3 |
| Selector de IA | `Selector/IA` | 2 | 11 | 1 | 1 | 1 |
| Sesión y versiones | `src/lib` | 2 | 1 | 6 | 0 | 0 |
| Tipos de caso | `src/components` | 1 | 0 | 2 | 0 | 0 |
| UI · Común | `UI/Comun` | 4 | 28 | 9 | 3 | 1 |
| UI · Controles | `UI/Controles` | 50 | 266 | 11 | 2 | 3 |
| UI · Estilos | `UI/Estilos` | 1 | 1 | 7 | 0 | 0 |
| UI · Hooks | `UI/Hooks` | 3 | 14 | 12 | 0 | 1 |
| Vista · Alertas | `Vista/Alertas` | 1 | 5 | 1 | 4 | 1 |
| Vista · Asistente | `Vista/Asistente` | 1 | 23 | 1 | 3 | 1 |
| Vista · Brotes | `Vista/Brotes` | 13 | 117 | 1 | 5 | 12 |
| Vista · Casos | `Vista/Casos` | 6 | 81 | 3 | 7 | 14 |
| Vista · Historial | `Vista/Historial` | 10 | 71 | 1 | 4 | 5 |
| Vista · IPS | `Vista/IPS` | 1 | 19 | 1 | 5 | 1 |
| Vista · Importar | `Vista/Importar` | 2 | 22 | 1 | 6 | 2 |
| Vista · Indicadores | `Vista/Indicadores` | 4 | 25 | 1 | 5 | 2 |
| Vista · Panel | `Vista/Panel` | 1 | 2 | 1 | 3 | 1 |
| Worker | `Worker` | 1 | 1 | 0 | 2 | 0 |
| **Total** | **39 grupos** | **188** | **1120** | **131** | **131** | **96** |

[Volver al diagnóstico](README.md) · [Ver las comprobaciones de la aplicación](../verificacion.md)
