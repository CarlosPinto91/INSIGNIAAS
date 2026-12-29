import { toDate, toInt, toStringOrNull } from "@/lib/iaas/api-helpers";

export function camposBrote(body: Record<string, unknown>, esPseudobroteAnterior = false) {
  return {
    fechaIdentificacion: toDate(body.fechaIdentificacion),
    fechaNotificacion: toDate(body.fechaNotificacion),
    fechaInicio: toDate(body.fechaInicio),
    fechaUltimoCaso: toDate(body.fechaUltimoCaso),
    fechaCierre: toDate(body.fechaCierre),
    servicioPrincipal: toStringOrNull(body.servicioPrincipal),
    serviciosAfectados: Array.isArray(body.serviciosAfectados)
      ? JSON.stringify(body.serviciosAfectados)
      : toStringOrNull(body.serviciosAfectados),
    microorganismo: toStringOrNull(body.microorganismo),
    tipoMicroorganismo: toStringOrNull(body.tipoMicroorganismo),
    perfilResistencia: toStringOrNull(body.perfilResistencia),
    tipoMuestra: toStringOrNull(body.tipoMuestra),
    tipoBrote: toStringOrNull(body.tipoBrote),
    criterioConfirmacion: toStringOrNull(body.criterioConfirmacion),
    esPseudobrote:
      body.esPseudobrote === undefined ? esPseudobroteAnterior : Boolean(body.esPseudobrote),
    grupoPoblacional: toStringOrNull(body.grupoPoblacional),
    numeroExpuestos: toInt(body.numeroExpuestos),
    definicionCaso: toStringOrNull(body.definicionCaso),
    hipotesis: toStringOrNull(body.hipotesis),
    hipotesisEstado: toStringOrNull(body.hipotesisEstado),
    notas: toStringOrNull(body.notas),
  };
}
