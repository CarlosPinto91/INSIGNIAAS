import { toDate, toStringOrNull } from "@/lib/iaas/api-helpers";

export function camposUda(
  body: Record<string, unknown>,
  previo?: { clasificacion: string; envioAislamientoIns: boolean },
) {
  return {
    clasificacion:
      toStringOrNull(body.clasificacion) ?? (previo ? previo.clasificacion : "NO_ASOCIADA"),
    cuadroClinico: toStringOrNull(body.cuadroClinico),
    fechaProbableExposicion: toDate(body.fechaProbableExposicion),
    aislamientos: toStringOrNull(body.aislamientos),
    antibiograma: toStringOrNull(body.antibiograma),
    antibioticosDetalle: toStringOrNull(body.antibioticosDetalle),
    antibioticoInicio: toDate(body.antibioticoInicio),
    antibioticoFin: toDate(body.antibioticoFin),
    envioAislamientoIns:
      body.envioAislamientoIns === undefined
        ? (previo?.envioAislamientoIns ?? false)
        : Boolean(body.envioAislamientoIns),
    causasDefuncion: toStringOrNull(body.causasDefuncion),
    analisis: toStringOrNull(body.analisis),
    fechaEnvio: toDate(body.fechaEnvio),
  };
}
