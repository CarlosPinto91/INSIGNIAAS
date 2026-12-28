import * as r0 from '../src/app/api/route.ts';
import * as r1 from '../src/app/api/aislamientos/route.ts';
import * as r2 from '../src/app/api/alertas/route.ts';
import * as r3 from '../src/app/api/asistente/route.ts';
import * as r4 from '../src/app/api/auditoria/route.ts';
import * as r5 from '../src/app/api/brotes/route.ts';
import * as r6 from '../src/app/api/casos/route.ts';
import * as r7 from '../src/app/api/dashboard/route.ts';
import * as r8 from '../src/app/api/indicadores/route.ts';
import * as r9 from '../src/app/api/ips/route.ts';
import * as r10 from '../src/app/api/medidas/route.ts';
import * as r11 from '../src/app/api/meta/route.ts';
import * as r12 from '../src/app/api/reportes-emitidos/route.ts';
import * as r13 from '../src/app/api/respaldos/route.ts';
import * as r14 from '../src/app/api/sitreps/route.ts';
import * as r15 from '../src/app/api/trazabilidades/route.ts';
import * as r16 from '../src/app/api/udas/route.ts';
import * as r17 from '../src/app/api/importaciones/ejecutar/route.ts';
import * as r18 from '../src/app/api/importaciones/preview/route.ts';
import * as r19 from '../src/app/api/respaldos/recuperar/route.ts';
import * as r20 from '../src/app/api/respaldos/restaurar/route.ts';
import * as r21 from '../src/app/api/respaldos/validar/route.ts';
import * as r22 from '../src/app/api/aislamientos/[id]/route.ts';
import * as r23 from '../src/app/api/brotes/[id]/route.ts';
import * as r24 from '../src/app/api/casos/[id]/route.ts';
import * as r25 from '../src/app/api/checklist/[id]/route.ts';
import * as r26 from '../src/app/api/ips/[id]/route.ts';
import * as r27 from '../src/app/api/medidas/[id]/route.ts';
import * as r28 from '../src/app/api/sitreps/[id]/route.ts';
import * as r29 from '../src/app/api/trazabilidades/[id]/route.ts';
import * as r30 from '../src/app/api/udas/[id]/route.ts';
import * as r31 from '../src/app/api/export/capsula/[broteId]/route.ts';
import * as r32 from '../src/app/api/export/matriz/[broteId]/route.ts';
import * as r33 from '../src/app/api/export/sitrep/[sitrepId]/route.ts';
import * as r34 from '../src/app/api/export/uda/[udaId]/route.ts';
import * as r35 from '../src/app/api/reportes-emitidos/[id]/anular/route.ts';
import * as r36 from '../src/app/api/reportes-emitidos/[id]/descargar/route.ts';
import * as r37 from '../src/app/api/reportes-emitidos/[id]/rectificar/route.ts';
import * as r38 from '../src/app/api/respaldos/[id]/descargar/route.ts';
export const rutas = [
{ patron: new RegExp("^/api//?$"), parametros: [], modulo:r0 },
{ patron: new RegExp("^/api/aislamientos/?$"), parametros: [], modulo:r1 },
{ patron: new RegExp("^/api/alertas/?$"), parametros: [], modulo:r2 },
{ patron: new RegExp("^/api/asistente/?$"), parametros: [], modulo:r3 },
{ patron: new RegExp("^/api/auditoria/?$"), parametros: [], modulo:r4 },
{ patron: new RegExp("^/api/brotes/?$"), parametros: [], modulo:r5 },
{ patron: new RegExp("^/api/casos/?$"), parametros: [], modulo:r6 },
{ patron: new RegExp("^/api/dashboard/?$"), parametros: [], modulo:r7 },
{ patron: new RegExp("^/api/indicadores/?$"), parametros: [], modulo:r8 },
{ patron: new RegExp("^/api/ips/?$"), parametros: [], modulo:r9 },
{ patron: new RegExp("^/api/medidas/?$"), parametros: [], modulo:r10 },
{ patron: new RegExp("^/api/meta/?$"), parametros: [], modulo:r11 },
{ patron: new RegExp("^/api/reportes-emitidos/?$"), parametros: [], modulo:r12 },
{ patron: new RegExp("^/api/respaldos/?$"), parametros: [], modulo:r13 },
{ patron: new RegExp("^/api/sitreps/?$"), parametros: [], modulo:r14 },
{ patron: new RegExp("^/api/trazabilidades/?$"), parametros: [], modulo:r15 },
{ patron: new RegExp("^/api/udas/?$"), parametros: [], modulo:r16 },
{ patron: new RegExp("^/api/importaciones/ejecutar/?$"), parametros: [], modulo:r17 },
{ patron: new RegExp("^/api/importaciones/preview/?$"), parametros: [], modulo:r18 },
{ patron: new RegExp("^/api/respaldos/recuperar/?$"), parametros: [], modulo:r19 },
{ patron: new RegExp("^/api/respaldos/restaurar/?$"), parametros: [], modulo:r20 },
{ patron: new RegExp("^/api/respaldos/validar/?$"), parametros: [], modulo:r21 },
{ patron: new RegExp("^/api/aislamientos/([^/]+)/?$"), parametros: ["id"], modulo:r22 },
{ patron: new RegExp("^/api/brotes/([^/]+)/?$"), parametros: ["id"], modulo:r23 },
{ patron: new RegExp("^/api/casos/([^/]+)/?$"), parametros: ["id"], modulo:r24 },
{ patron: new RegExp("^/api/checklist/([^/]+)/?$"), parametros: ["id"], modulo:r25 },
{ patron: new RegExp("^/api/ips/([^/]+)/?$"), parametros: ["id"], modulo:r26 },
{ patron: new RegExp("^/api/medidas/([^/]+)/?$"), parametros: ["id"], modulo:r27 },
{ patron: new RegExp("^/api/sitreps/([^/]+)/?$"), parametros: ["id"], modulo:r28 },
{ patron: new RegExp("^/api/trazabilidades/([^/]+)/?$"), parametros: ["id"], modulo:r29 },
{ patron: new RegExp("^/api/udas/([^/]+)/?$"), parametros: ["id"], modulo:r30 },
{ patron: new RegExp("^/api/export/capsula/([^/]+)/?$"), parametros: ["broteId"], modulo:r31 },
{ patron: new RegExp("^/api/export/matriz/([^/]+)/?$"), parametros: ["broteId"], modulo:r32 },
{ patron: new RegExp("^/api/export/sitrep/([^/]+)/?$"), parametros: ["sitrepId"], modulo:r33 },
{ patron: new RegExp("^/api/export/uda/([^/]+)/?$"), parametros: ["udaId"], modulo:r34 },
{ patron: new RegExp("^/api/reportes-emitidos/([^/]+)/anular/?$"), parametros: ["id"], modulo:r35 },
{ patron: new RegExp("^/api/reportes-emitidos/([^/]+)/descargar/?$"), parametros: ["id"], modulo:r36 },
{ patron: new RegExp("^/api/reportes-emitidos/([^/]+)/rectificar/?$"), parametros: ["id"], modulo:r37 },
{ patron: new RegExp("^/api/respaldos/([^/]+)/descargar/?$"), parametros: ["id"], modulo:r38 }
];