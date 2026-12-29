import { db } from "@/lib/db";
import { ok, serverError } from "@/lib/iaas/api-helpers";
import { DIAS_CIERRE_BROTE, DIAS_PLAZO_UDA, labelEstadoBrote } from "@/lib/iaas/constants";
import { fechaElegibleCierre, fechaLimiteUda } from "@/lib/iaas/indicadores";

export interface Alerta {
  id: string;
  severidad: "CRITICA" | "ADVERTENCIA" | "INFO";
  categoria: string;
  titulo: string;
  descripcion: string;
  broteId?: string;
  broteCodigo?: string;
  ipsNombre?: string;
  fechaLimite?: string | null;
}

// GET /api/alertas - plazos y vencimientos según el protocolo
// UNIVERSO ACTIVO: brotes no anulados (activos y cerrados) y casos no anulados.
// La obligación de SITREP 24h/72h solo la satisface un SITREP ENVIADO: un
// borrador generado no apaga la alerta (se distingue en la descripción).
export async function GET() {
  try {
    const alertas: Alerta[] = [];
    const ahora = new Date();

    const brotes = await db.brote.findMany({
      where: { anulado: false, estado: { notIn: ["CERRADO", "DESCARTADO"] } },
      include: {
        ips: { select: { nombre: true } },
        casos: { where: { estadoPaciente: "FALLECIDO", anulado: false }, include: { uda: true } },
        sitreps: { select: { tipo: true, enviado: true } },
      },
    });

    for (const b of brotes) {
      const tiposEnviados = new Set(b.sitreps.filter((s) => s.enviado).map((s) => s.tipo));

      const comprobarNotificacion = () => {
        // 1. Notificación al nivel departamental / INS (circular: inmediata, máx 24 h)
        if (!b.fechaNotificacion && b.fechaIdentificacion) {
          const limite = new Date(b.fechaIdentificacion);
          limite.setHours(limite.getHours() + 24);
          const vencida = ahora > limite;
          alertas.push({
            id: `not-${b.id}`,
            severidad: vencida ? "CRITICA" : "ADVERTENCIA",
            categoria: "Notificación",
            titulo: `${b.codigo}: ${vencida ? "notificación vencida" : "pendiente de notificar"}`,
            descripcion: vencida
              ? `Han pasado más de 24 horas desde la identificación del brote (${b.codigo}) sin registrar la notificación a la entidad territorial departamental y al INS.`
              : `Registre la fecha de notificación del brote (${b.codigo}) a la entidad territorial. El plazo máximo es de 24 horas desde la identificación.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: limite.toISOString(),
          });
        }
      };

      function comprobarNotificacionEInformes() {
        comprobarNotificacion();

        // 2. SITREP de 24 horas (solo un SITREP ENVIADO satisface la obligación)
        if (b.fechaIdentificacion && !tiposEnviados.has("SITREP_24H")) {
          const limite = new Date(b.fechaIdentificacion);
          limite.setHours(limite.getHours() + 24);
          const vencida = ahora > limite;
          const generadoSinEnvio = b.sitreps.some((s) => s.tipo === "SITREP_24H" && !s.enviado);
          alertas.push({
            id: `s24-${b.id}`,
            severidad: vencida ? "CRITICA" : "ADVERTENCIA",
            categoria: "SITREP",
            titulo: `${b.codigo}: SITREP de 24 horas ${vencida ? "vencido" : "pendiente"}`,
            descripcion: generadoSinEnvio
              ? `El SITREP de 24 horas del brote ${b.codigo} está generado pero sin envío registrado. Registre el envío por el canal institucional para completar la notificación inmediata.`
              : `Genere y envíe el SITREP de 24 horas del brote ${b.codigo} por el canal institucional con la cápsula de información y la matriz de caracterización.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: limite.toISOString(),
          });
        }

        // 3. SITREP de 72 horas (solo un SITREP ENVIADO satisface la obligación)
        if (b.fechaIdentificacion && !tiposEnviados.has("SITREP_72H")) {
          const limite = new Date(b.fechaIdentificacion);
          limite.setHours(limite.getHours() + 72);
          const vencida = ahora > limite;
          const generadoSinEnvio = b.sitreps.some((s) => s.tipo === "SITREP_72H" && !s.enviado);
          alertas.push({
            id: `s72-${b.id}`,
            severidad: vencida ? "CRITICA" : "ADVERTENCIA",
            categoria: "SITREP",
            titulo: `${b.codigo}: SITREP de 72 horas ${vencida ? "vencido" : "pendiente"}`,
            descripcion: generadoSinEnvio
              ? `El informe preliminar (SITREP de 72 horas) del brote ${b.codigo} está generado pero sin envío registrado. Registre el envío por el canal institucional para completar la notificación.`
              : `Genere el informe preliminar (SITREP de 72 horas) del brote ${b.codigo} describiendo la situación detectada y las medidas de prevención y control implementadas.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: limite.toISOString(),
          });
        }
      }
      comprobarNotificacionEInformes();

      const revisarUnidadesDeAnalisis = () => {
        // 5. UDAs de casos fallecidos: plazo de 30 días para envío al INS
        for (const caso of b.casos) {
          if (!caso.fechaDefuncion) continue;
          const limite = fechaLimiteUda(caso.fechaDefuncion);
          if (!limite) continue;
          if (caso.uda?.fechaEnvio) continue; // ya enviada
          const diasRestantes = Math.ceil(
            (limite.getTime() - ahora.getTime()) / (24 * 60 * 60 * 1000),
          );
          const vencida = ahora > limite;
          alertas.push({
            id: `uda-${caso.id}`,
            severidad: vencida ? "CRITICA" : diasRestantes <= 7 ? "ADVERTENCIA" : "INFO",
            categoria: "Unidad de análisis",
            titulo: vencida
              ? `UDA vencida: ${caso.nombres} ${caso.apellidos ?? ""}`
              : `UDA pendiente: ${caso.nombres} ${caso.apellidos ?? ""} (${diasRestantes} días)`,
            descripcion: vencida
              ? `La unidad de análisis de la muerte de ${caso.nombres} ${caso.apellidos ?? ""} (brote ${b.codigo}) superó el plazo de ${DIAS_PLAZO_UDA} días para su envío al INS.`
              : `${caso.uda ? "Falta registrar el envío" : "Falta elaborar"} la unidad de análisis de la muerte de ${caso.nombres} ${caso.apellidos ?? ""} (brote ${b.codigo}). Plazo: ${DIAS_PLAZO_UDA} días desde la defunción.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: limite.toISOString(),
          });
        }
      };

      function comprobarCierreYAnalisis() {
        // 4. Elegibilidad de cierre: 4 semanas sin nuevos casos
        const elegible = fechaElegibleCierre(b.fechaUltimoCaso);
        if (elegible && ahora >= elegible) {
          alertas.push({
            id: `cie-${b.id}`,
            severidad: "INFO",
            categoria: "Cierre de brote",
            titulo: `${b.codigo}: elegible para cierre`,
            descripcion: `Han transcurrido ${DIAS_CIERRE_BROTE} días (4 semanas) desde el último caso del brote ${b.codigo} sin nuevos casos relacionados. Proceda al cierre y genere el SITREP final (máximo 4 semanas tras el cierre).`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: elegible.toISOString(),
          });
        }

        revisarUnidadesDeAnalisis();
      }
      comprobarCierreYAnalisis();
    }

    async function revisarBrotesCerrados() {
      // 6. Brotes cerrados sin SITREP de cierre + UDAs pendientes pese al cierre
      //    (el cierre del brote no debe ocultar una unidad de análisis pendiente)
      const cerrados = await db.brote.findMany({
        where: { estado: "CERRADO", anulado: false },
        include: {
          ips: { select: { nombre: true } },
          sitreps: { select: { tipo: true, enviado: true } },
          casos: { where: { estadoPaciente: "FALLECIDO", anulado: false }, include: { uda: true } },
        },
      });
      const revisarUnidadesPendientes = (b: (typeof cerrados)[number]) => {
        // Casos fallecidos de brotes CERRADOS sin UDA enviada: el cierre no
        // exime de la unidad de análisis (plazo de 30 días desde la defunción).
        for (const caso of b.casos) {
          if (!caso.fechaDefuncion) continue;
          if (caso.uda?.fechaEnvio) continue; // ya enviada
          const limite = fechaLimiteUda(caso.fechaDefuncion);
          if (!limite) continue;
          const vencida = ahora > limite;
          alertas.push({
            id: `udac-${caso.id}`,
            severidad: vencida ? "CRITICA" : "ADVERTENCIA",
            categoria: "Unidad de análisis",
            titulo: `UDA pendiente pese al cierre: ${caso.nombres} ${caso.apellidos ?? ""}`,
            descripcion: vencida
              ? `El brote ${b.codigo} está cerrado pero la unidad de análisis de la muerte de ${caso.nombres} ${caso.apellidos ?? ""} superó el plazo de ${DIAS_PLAZO_UDA} días para su envío al INS. El cierre no debe ocultar una unidad de análisis pendiente.`
              : `El brote ${b.codigo} está cerrado pero la unidad de análisis de la muerte de ${caso.nombres} ${caso.apellidos ?? ""} sigue pendiente de envío al INS (plazo de ${DIAS_PLAZO_UDA} días desde la defunción). El cierre no debe ocultar una unidad de análisis pendiente.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: limite.toISOString(),
          });
        }
      };

      for (const b of cerrados) {
        const cierreEnviado = b.sitreps.some((s) => s.tipo === "CIERRE" && s.enviado);
        const cierreGeneradoSinEnvio = !cierreEnviado && b.sitreps.some((s) => s.tipo === "CIERRE");
        if (!cierreEnviado) {
          alertas.push({
            id: `sfc-${b.id}`,
            severidad: "ADVERTENCIA",
            categoria: "SITREP",
            titulo: `${b.codigo}: ${cierreGeneradoSinEnvio ? "SITREP de cierre sin envío" : "falta SITREP de cierre"}`,
            descripcion: cierreGeneradoSinEnvio
              ? `El brote ${b.codigo} está cerrado y el SITREP final está generado pero sin envío registrado. Debe enviarse máximo dentro de las 4 semanas siguientes al cierre.`
              : `El brote ${b.codigo} está cerrado pero no se ha generado el SITREP final. Debe enviarse máximo dentro de las 4 semanas siguientes al cierre.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
            fechaLimite: b.fechaCierre
              ? new Date(new Date(b.fechaCierre).getTime() + 28 * 86400000).toISOString()
              : null,
          });
        }

        revisarUnidadesPendientes(b);
      }
    }
    await revisarBrotesCerrados();

    // 7. Brote en sospecha por más de 72 h sin confirmar/descartar
    for (const b of brotes) {
      if (b.estado === "SOSPECHA" && b.fechaIdentificacion) {
        const horas = (ahora.getTime() - new Date(b.fechaIdentificacion).getTime()) / 3600000;
        if (horas > 72) {
          alertas.push({
            id: `sos-${b.id}`,
            severidad: "ADVERTENCIA",
            categoria: "Estado de investigación",
            titulo: `${b.codigo}: sospecha sin clasificar (${Math.floor(horas)} h)`,
            descripcion: `El brote ${b.codigo} permanece en estado de sospecha. Actualice el estado según los criterios de confirmación (tiempo/lugar/persona, nuevo microorganismo o perfil de resistencia) o clasifíquelo como pseudobrote.`,
            broteId: b.id,
            broteCodigo: b.codigo,
            ipsNombre: b.ips.nombre,
          });
        }
      }
    }

    const orden = { CRITICA: 0, ADVERTENCIA: 1, INFO: 2 };
    alertas.sort((a, b) => orden[a.severidad] - orden[b.severidad]);

    return ok({
      alertas,
      resumen: {
        criticas: alertas.filter((a) => a.severidad === "CRITICA").length,
        advertencias: alertas.filter((a) => a.severidad === "ADVERTENCIA").length,
        informativas: alertas.filter((a) => a.severidad === "INFO").length,
      },
      estadosBrote: brotes.map((b) => ({
        id: b.id,
        codigo: b.codigo,
        estado: labelEstadoBrote(b.estado),
      })),
    });
  } catch (e) {
    return serverError(e);
  }
}
