import { db } from "@/lib/db";
import { ok, serverError } from "@/lib/iaas/api-helpers";
import {
  calcularIndicadoresBrote,
  fechaElegibleCierre,
  esNotificacionOportuna,
} from "@/lib/iaas/indicadores";

// GET /api/dashboard - resumen para el panel principal
// UNIVERSO ACTIVO: brotes y casos no anulados.
export async function GET() {
  try {
    const [brotes, casosCount, ipsCount, alertasRes] = await Promise.all([
      db.brote.findMany({
        where: { anulado: false },
        include: {
          ips: { select: { nombre: true, municipio: true } },
          casos: {
            where: { anulado: false },
            select: { tipoClasificacion: true, estadoPaciente: true, fechaInicioSintomas: true },
          },
          udas: { select: { clasificacion: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      db.caso.count({ where: { anulado: false } }),
      db.ips.count({ where: { activo: true } }),
      fetchAlertasResumen(),
    ]);

    const activos = brotes.filter((b) =>
      ["SOSPECHA", "EN_INVESTIGACION", "EN_CONTROL"].includes(b.estado),
    );
    const ahora = new Date();

    const brotesResumen = brotes.slice(0, 6).map((b) => {
      const ind = calcularIndicadoresBrote(b.casos, b.numeroExpuestos, b.udas);
      const elegible = fechaElegibleCierre(b.fechaUltimoCaso);
      return {
        id: b.id,
        codigo: b.codigo,
        estado: b.estado,
        ips: b.ips.nombre,
        municipio: b.ips.municipio,
        microorganismo: b.microorganismo,
        servicioPrincipal: b.servicioPrincipal,
        fechaIdentificacion: b.fechaIdentificacion,
        fechaUltimoCaso: b.fechaUltimoCaso,
        notificacionOportuna: esNotificacionOportuna(b.fechaIdentificacion, b.fechaNotificacion),
        elegibleCierre: elegible ? elegible <= ahora : false,
        ...ind,
      };
    });

    // Casos nuevos por semana (últimas 8 semanas)
    const semanas: { semana: string; casos: number }[] = [];
    for (let i = 7; i >= 0; i--) {
      const inicio = new Date(ahora);
      inicio.setDate(inicio.getDate() - i * 7 - 6);
      const fin = new Date(ahora);
      fin.setDate(fin.getDate() - i * 7);
      const etiqueta = `S${isoWeek(fin)}`;
      const casos = brotes
        .flatMap((b) => b.casos)
        .filter((c) => {
          if (!c.fechaInicioSintomas) return false;
          const f = new Date(c.fechaInicioSintomas);
          return f >= inicio && f <= fin;
        }).length;
      semanas.push({ semana: etiqueta, casos });
    }

    // Microorganismos más frecuentes en brotes activos
    const microCount = new Map<string, number>();
    for (const b of activos) {
      const micro = b.microorganismo || "No identificado";
      microCount.set(micro, (microCount.get(micro) ?? 0) + 1);
    }

    const totalInfectados = activos.reduce(
      (s, b) => s + b.casos.filter((c) => c.tipoClasificacion === "INFECCION").length,
      0,
    );
    const totalExpuestos = activos.reduce((s, b) => s + (b.numeroExpuestos ?? 0), 0);

    return ok({
      kpis: {
        brotesActivos: activos.length,
        brotesSospecha: activos.filter((b) => b.estado === "SOSPECHA").length,
        brotesInvestigacion: activos.filter((b) => b.estado === "EN_INVESTIGACION").length,
        brotesControl: activos.filter((b) => b.estado === "EN_CONTROL").length,
        brotesCerrados: brotes.filter((b) => b.estado === "CERRADO").length,
        casosTotales: casosCount,
        ipsActivas: ipsCount,
        infectadosEnActivos: totalInfectados,
        tasaAtaquePromedio: totalExpuestos > 0 ? (totalInfectados / totalExpuestos) * 100 : null,
        alertas: alertasRes,
      },
      brotesRecientes: brotesResumen,
      casosPorSemana: semanas,
      microorganismosFrecuentes: [...microCount.entries()]
        .map(([nombre, brotes]) => ({ nombre, brotes }))
        .sort((a, b) => b.brotes - a.brotes)
        .slice(0, 6),
    });
  } catch (e) {
    return serverError(e);
  }
}

function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

async function fetchAlertasResumen() {
  const brotes = await db.brote.findMany({
    where: { anulado: false, estado: { notIn: ["CERRADO", "DESCARTADO"] } },
    include: {
      casos: { where: { estadoPaciente: "FALLECIDO", anulado: false }, include: { uda: true } },
      sitreps: { select: { tipo: true, enviado: true } },
    },
  });
  const ahora = new Date();
  let criticas = 0;
  let advertencias = 0;
  for (const b of brotes) {
    // La obligación de SITREP solo la apaga un SITREP ENVIADO (un borrador no cuenta)
    const tipos = new Set(b.sitreps.filter((s) => s.enviado).map((s) => s.tipo));
    if (b.fechaIdentificacion) {
      const h24 = new Date(b.fechaIdentificacion);
      h24.setHours(h24.getHours() + 24);
      if (!tipos.has("SITREP_24H") && ahora > h24) criticas++;
      const h72 = new Date(b.fechaIdentificacion);
      h72.setHours(h72.getHours() + 72);
      if (!tipos.has("SITREP_72H") && ahora > h72) criticas++;
      if (!b.fechaNotificacion && ahora > h24) criticas++;
    }
    for (const c of b.casos) {
      if (!c.fechaDefuncion || c.uda?.fechaEnvio) continue;
      const limite = new Date(c.fechaDefuncion);
      limite.setDate(limite.getDate() + 30);
      if (ahora > limite) criticas++;
      else advertencias++;
    }
  }
  return { criticas, advertencias };
}
