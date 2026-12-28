import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toDate, toInt, toStringOrNull, siguienteCodigoBrote } from "@/lib/iaas/api-helpers";
import { calcularIndicadoresBrote, construirCurvaEpidemica, construirCurvaEpidemicaDetallada, fechaElegibleCierre } from "@/lib/iaas/indicadores";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// GET /api/brotes - listar brotes del CONJUNTO ACTIVO con indicadores
// Query params: estado, ipsId, q (búsqueda), anio, mostrarAnulados
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const estado = sp.get("estado");
    const ipsId = sp.get("ipsId");
    const q = sp.get("q");
    const anio = sp.get("anio");
    const mostrarAnulados = sp.get("mostrarAnulados") === "true";

    const brotes = await db.brote.findMany({
      where: {
        ...(mostrarAnulados ? {} : { anulado: false }),
        ...(estado ? { estado } : {}),
        ...(ipsId ? { ipsId } : {}),
        ...(anio ? { fechaIdentificacion: { gte: new Date(`${anio}-01-01T00:00:00`), lt: new Date(`${Number(anio) + 1}-01-01T00:00:00`) } } : {}),
        ...(q
          ? {
              OR: [
                { codigo: { contains: q } },
                { microorganismo: { contains: q } },
                { servicioPrincipal: { contains: q } },
                { ips: { nombre: { contains: q } } },
              ],
            }
          : {}),
      },
      include: {
        ips: true,
        casos: {
          where: { anulado: false },
          select: {
            id: true,
            tipoClasificacion: true,
            estadoPaciente: true,
            fechaInicioSintomas: true,
          },
        },
        udas: { select: { clasificacion: true } },
        sitreps: { select: { tipo: true, enviado: true, fechaEnvio: true } },
        checklist: true,
      },
      orderBy: { createdAt: "desc" },
    });

    const resultado = brotes.map((b) => {
      const indicadores = calcularIndicadoresBrote(b.casos, b.numeroExpuestos, b.udas);
      const curva = construirCurvaEpidemica(b.casos, b.fechaInicio, b.fechaUltimoCaso);
      const curvaDetalle = construirCurvaEpidemicaDetallada(b.casos);
      const sitrepsGenerados = b.sitreps.map((s) => s.tipo);
      return {
        id: b.id,
        codigo: b.codigo,
        estado: b.estado,
        ips: b.ips,
        fechaIdentificacion: b.fechaIdentificacion,
        fechaNotificacion: b.fechaNotificacion,
        fechaInicio: b.fechaInicio,
        fechaUltimoCaso: b.fechaUltimoCaso,
        fechaCierre: b.fechaCierre,
        servicioPrincipal: b.servicioPrincipal,
        microorganismo: b.microorganismo,
        tipoMicroorganismo: b.tipoMicroorganismo,
        perfilResistencia: b.perfilResistencia,
        tipoBrote: b.tipoBrote,
        grupoPoblacional: b.grupoPoblacional,
        esPseudobrote: b.esPseudobrote,
        hipotesisEstado: b.hipotesisEstado,
        createdAt: b.createdAt,
        indicadores,
        fechaElegibleCierre: fechaElegibleCierre(b.fechaUltimoCaso),
        totalSitreps: b.sitreps.length,
        sitrepsGenerados,
        checklistCompletados: b.checklist.filter((c) => c.completado).length,
        checklistTotal: b.checklist.length,
        curvaEpidemica: curva,
        curvaDetalle,
      };
    });

    return ok(resultado);
  } catch (e) {
    return serverError(e);
  }
}

// POST /api/brotes - crear brote (código automático + checklist) con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "Brote", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const ipsId = toStringOrNull(body.ipsId);
    if (!ipsId) return bad("Debe seleccionar la IPS donde se presentó el brote");

    const ips = await db.ips.findUnique({ where: { id: ipsId } });
    if (!ips) return bad("La IPS indicada no existe");

    const year = new Date().getFullYear();
    const brotesAnio = await db.brote.count({
      where: { codigo: { startsWith: `BR-${year}-` } },
    });
    const codigo = toStringOrNull(body.codigo) ?? siguienteCodigoBrote(brotesAnio, year);
    const duplicado = await db.brote.findUnique({ where: { codigo } });
    if (duplicado) return bad("Ya existe un brote con ese código");

    const brote = await conCandado(() =>
      db.$transaction(async (tx) => {
        const creado = await tx.brote.create({
          data: {
            codigo,
            ipsId,
            estado: toStringOrNull(body.estado) ?? "SOSPECHA",
            fechaIdentificacion: toDate(body.fechaIdentificacion),
            fechaNotificacion: toDate(body.fechaNotificacion),
            fechaInicio: toDate(body.fechaInicio),
            fechaUltimoCaso: toDate(body.fechaUltimoCaso),
            fechaCierre: toDate(body.fechaCierre),
            servicioPrincipal: toStringOrNull(body.servicioPrincipal),
            serviciosAfectados: Array.isArray(body.serviciosAfectados) ? JSON.stringify(body.serviciosAfectados) : toStringOrNull(body.serviciosAfectados),
            microorganismo: toStringOrNull(body.microorganismo),
            tipoMicroorganismo: toStringOrNull(body.tipoMicroorganismo),
            perfilResistencia: toStringOrNull(body.perfilResistencia),
            tipoMuestra: toStringOrNull(body.tipoMuestra),
            tipoBrote: toStringOrNull(body.tipoBrote),
            criterioConfirmacion: toStringOrNull(body.criterioConfirmacion),
            esPseudobrote: Boolean(body.esPseudobrote),
            grupoPoblacional: toStringOrNull(body.grupoPoblacional),
            numeroExpuestos: toInt(body.numeroExpuestos),
            definicionCaso: toStringOrNull(body.definicionCaso),
            hipotesis: toStringOrNull(body.hipotesis),
            hipotesisEstado: toStringOrNull(body.hipotesisEstado),
            notas: toStringOrNull(body.notas),
          },
          include: { ips: true },
        });

        // Crear el checklist de los 14 componentes de investigación
        await tx.checklistItem.createMany({
          data: Array.from({ length: 14 }, (_, i) => ({ broteId: creado.id, componente: i + 1 })),
        });

        await registrarEvento(tx, {
          entidad: "Brote",
          registroId: creado.id,
          registroEtiqueta: creado.codigo,
          broteId: creado.id,
          broteCodigo: creado.codigo,
          tipoOperacion: "CREACION",
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          motivo: ctx.motivo,
          campos: [
            { campo: "codigo", anterior: null, posterior: creado.codigo, sensible: false },
            { campo: "estado", anterior: null, posterior: creado.estado, sensible: true },
            { campo: "ipsId", anterior: null, posterior: creado.ipsId, sensible: false },
          ],
        });
        return creado;
      }),
    );
    return ok(brote, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
