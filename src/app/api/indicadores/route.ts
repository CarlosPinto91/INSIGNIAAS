import {
  leerFiltrosIndicadores,
  filtrarBrotes,
  opcionesIndicadores,
  tieneFiltroDeCasos,
} from "@/lib/iaas/indicadores-filtros";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError } from "@/lib/iaas/api-helpers";
import { calcularIndicadoresBrote, esNotificacionOportuna } from "@/lib/iaas/indicadores";

// GET /api/indicadores - indicadores de vigilancia (Tabla 5 del protocolo)
// Query: anio (default año actual)
// UNIVERSO ACTIVO: brotes no anulados y sus casos no anulados. Los agregados
// globales son honestos: si algún brote carece de número de expuestos, las
// tasas globales no se calculan (no se promedian denominadores incompletos).
export async function GET(req: NextRequest) {
  try {
    const anio = Number(req.nextUrl.searchParams.get("anio") || new Date().getFullYear());
    if (!Number.isInteger(anio) || anio < 1900 || anio > 2200)
      return bad("Seleccione un año válido.");
    let filtros;
    try {
      filtros = leerFiltrosIndicadores(req.nextUrl.searchParams);
    } catch (e) {
      return bad((e as Error).message);
    }
    const filtroDeCasos = tieneFiltroDeCasos(filtros);

    const universo = await db.brote.findMany({
      where: {
        anulado: false,
        fechaIdentificacion: {
          gte: new Date(`${anio}-01-01T00:00:00Z`),
          lt: new Date(`${anio + 1}-01-01T00:00:00Z`),
        },
      },
      include: {
        ips: true,
        casos: {
          where: { anulado: false },
          select: {
            id: true,
            sexo: true,
            edad: true,
            unidadEdad: true,
            tipoClasificacion: true,
            estadoPaciente: true,
            fechaInicioSintomas: true,
            servicioDiagnostico: true,
          },
        },
        udas: { select: { clasificacion: true, casoId: true } },
      },
    });

    const opciones = opcionesIndicadores(universo, filtros);
    const brotes = filtrarBrotes(universo, filtros);
    // No reutilizar los expuestos generales para un subgrupo de casos.
    const indicadores = (b: (typeof brotes)[number]) => {
      const ind = calcularIndicadoresBrote(
        b.casos,
        filtroDeCasos ? null : b.numeroExpuestos,
        b.udas,
      );
      return filtroDeCasos ? { ...ind, letalidadAtribuible: null } : ind;
    };

    // Indicadores agregados por brote
    const porBrote = brotes.map((b) => {
      const ind = indicadores(b);
      const oportuna = esNotificacionOportuna(b.fechaIdentificacion, b.fechaNotificacion);
      return {
        id: b.id,
        codigo: b.codigo,
        estado: b.estado,
        ips: b.ips.nombre,
        departamento: b.ips.departamento,
        municipio: b.ips.municipio,
        microorganismo: b.microorganismo,
        servicioPrincipal: b.servicioPrincipal,
        fechaIdentificacion: b.fechaIdentificacion,
        fechaInicio: b.fechaInicio,
        fechaUltimoCaso: b.fechaUltimoCaso,
        fechaCierre: b.fechaCierre,
        duracionDias:
          b.fechaInicio && b.fechaUltimoCaso
            ? Math.round(
                (new Date(b.fechaUltimoCaso).getTime() - new Date(b.fechaInicio).getTime()) /
                  86400000,
              )
            : null,
        ...ind,
        notificacionOportuna: oportuna,
      };
    });

    function agruparPorMicroorganismo() {
      // Tasa de ataque agregada por microorganismo (protocolo sección 6.1).
      // sinDenominador: algún brote de ese microorganismo carece de expuestos →
      // la tasa del microorganismo no se calcula sobre denominadores incompletos.
      const porMicro = new Map<
        string,
        {
          microorganismo: string;
          brotes: number;
          infectados: number;
          expuestos: number;
          muertesAtribuibles: number;
          sinDenominador: boolean;
        }
      >();
      for (const b of brotes) {
        const micro = b.microorganismo || "No identificado";
        const ind = indicadores(b);
        const entry = porMicro.get(micro) ?? {
          microorganismo: micro,
          brotes: 0,
          infectados: 0,
          expuestos: 0,
          muertesAtribuibles: 0,
          sinDenominador: false,
        };
        entry.brotes += 1;
        entry.infectados += ind.infectados;
        entry.expuestos += filtroDeCasos ? 0 : (b.numeroExpuestos ?? 0);
        entry.muertesAtribuibles += ind.muertesAtribuibles;
        if (filtroDeCasos || !b.numeroExpuestos || b.numeroExpuestos <= 0)
          entry.sinDenominador = true;
        porMicro.set(micro, entry);
      }
      const microorganismos = [...porMicro.values()]
        .map((m) => ({
          ...m,
          expuestos: filtroDeCasos ? null : m.expuestos,
          tasaAtaque: m.sinDenominador
            ? null
            : m.expuestos > 0
              ? (m.infectados / m.expuestos) * 100
              : null,
        }))
        .sort((a, b) => b.brotes - a.brotes);
      return microorganismos;
    }
    const microorganismos = agruparPorMicroorganismo();

    function agruparPorServicio() {
      // Porcentaje de servicios afectados (protocolo: mensual y acumulado)
      const porServicio = new Map<string, number>();
      for (const b of brotes) {
        let servicios: string[] = [];
        try {
          servicios = b.servicioPrincipal ? [b.servicioPrincipal] : [];
        } catch {
          servicios = [];
        }
        for (const s of servicios) porServicio.set(s, (porServicio.get(s) ?? 0) + 1);
      }
      const totalBrotes = brotes.length;
      const servicios = [...porServicio.entries()]
        .map(([servicio, cantidad]) => ({
          servicio,
          cantidad,
          porcentaje: totalBrotes > 0 ? (cantidad / totalBrotes) * 100 : 0,
        }))
        .sort((a, b) => b.cantidad - a.cantidad);
      return { totalBrotes, servicios };
    }
    const { totalBrotes, servicios } = agruparPorServicio();

    // Oportunidad en la notificación
    const notificados = brotes.filter((b) => b.fechaIdentificacion && b.fechaNotificacion);
    const oportunos = notificados.filter((b) =>
      esNotificacionOportuna(b.fechaIdentificacion, b.fechaNotificacion),
    );
    const oportunidadNotificacion =
      notificados.length > 0 ? (oportunos.length / notificados.length) * 100 : null;

    // Agregados globales
    const totalInfectados = porBrote.reduce((s, b) => s + b.infectados, 0);
    const totalColonizados = porBrote.reduce((s, b) => s + b.colonizados, 0);
    const totalExpuestos = porBrote.reduce((s, b) => s + (b.expuestos ?? 0), 0);
    const totalMuertesAsociadas = porBrote.reduce((s, b) => s + b.muertesAsociadas, 0);
    const totalMuertesAtribuibles = porBrote.reduce((s, b) => s + b.muertesAtribuibles, 0);
    const totalFallecidos = porBrote.reduce((s, b) => s + b.fallecidos, 0);

    function comprobarDenominadores() {
      // Tasas globales honestas: solo si TODOS los brotes del año tienen
      // número de expuestos (> 0). Si falta algún denominador no se suma un
      // numerador completo sobre un denominador incompleto: se conservan las
      // tasas individuales válidas y se informa la causa.
      const brotesSinDenominador = brotes.filter(
        (b) => !b.numeroExpuestos || b.numeroExpuestos <= 0,
      ).length;
      const tasasGlobalesCalculables =
        !filtroDeCasos && brotes.length > 0 && brotesSinDenominador === 0;
      const notaTasas = filtroDeCasos
        ? "Tasas no calculadas para esta selección: no se dispone de expuestos desglosados por sexo, edad o estado vital; filtrar por desenlace también condiciona la interpretación de la letalidad. Los conteos sí corresponden a los casos seleccionados."
        : brotesSinDenominador > 0
          ? `No calculable: faltan denominadores (${brotesSinDenominador} brote(s) sin número de expuestos). Se conservan las tasas individuales válidas.`
          : null;
      return { brotesSinDenominador, tasasGlobalesCalculables, notaTasas };
    }
    const { brotesSinDenominador, tasasGlobalesCalculables, notaTasas } = comprobarDenominadores();

    const agruparBrotes = () => {
      // Brotes por mes del año analizado
      const porMes = Array.from({ length: 12 }, (_, i) => ({ mes: i + 1, brotes: 0 }));
      for (const b of brotes) {
        if (b.fechaIdentificacion) {
          const m = new Date(b.fechaIdentificacion).getUTCMonth();
          porMes[m].brotes += 1;
        }
      }

      // Brotes por IPS
      const porIps = new Map<string, { ips: string; brotes: number; casos: number }>();
      for (const b of brotes) {
        const entry = porIps.get(b.ips.nombre) ?? { ips: b.ips.nombre, brotes: 0, casos: 0 };
        entry.brotes += 1;
        entry.casos += b.casos.length;
        porIps.set(b.ips.nombre, entry);
      }
      return { porMes, porIps };
    };

    const { porMes, porIps } = agruparBrotes();

    const resumenGlobal = () => ({
      totalBrotes,
      brotesActivos: brotes.filter(
        (b) =>
          b.estado === "SOSPECHA" || b.estado === "EN_INVESTIGACION" || b.estado === "EN_CONTROL",
      ).length,
      totalInfectados,
      totalColonizados,
      totalExpuestos: filtroDeCasos ? null : totalExpuestos,
      totalFallecidos,
      totalMuertesAsociadas,
      totalMuertesAtribuibles,
      tasaAtaqueGlobal: tasasGlobalesCalculables ? (totalInfectados / totalExpuestos) * 100 : null,
      mortalidadGlobal: tasasGlobalesCalculables
        ? (totalMuertesAsociadas / totalExpuestos) * 100
        : null,
      letalidadGlobal:
        tasasGlobalesCalculables && totalInfectados > 0
          ? (totalMuertesAtribuibles / totalInfectados) * 100
          : null,
      brotesSinDenominador,
      notaTasas,
      oportunidadNotificacion,
    });

    return ok({
      anio,
      filtros,
      opciones,
      filtroDeCasos,
      seleccion: {
        casos: brotes.reduce((n, b) => n + b.casos.length, 0),
        brotes: brotes.length,
        brotesDelAnio: universo.length,
      },
      global: resumenGlobal(),
      porBrote,
      microorganismos,
      servicios,
      porMes,
      porIps: [...porIps.values()].sort((a, b) => b.brotes - a.brotes),
    });
  } catch (e) {
    return serverError(e);
  }
}
