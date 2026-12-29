/** Campos devueltos tanto en el listado de casos como en el expediente. */
export interface CamposCaso {
  id: string;
  broteId: string | null;
  ipsId: string | null;
  sivigilaId: string | null;
  semanaEpidemiologica: number | null;
  fuente: string;
  nombres: string;
  apellidos: string | null;
  tipoDocumento: string | null;
  numeroDocumento: string | null;
  fechaNacimiento: string | null;
  edad: number | null;
  unidadEdad: string | null;
  sexo: string | null;
  grupoPoblacional: string | null;
  municipioResidencia: string | null;
  servicioDiagnostico: string | null;
  servicio48h: string | null;
  fechaIngresoIps: string | null;
  fechaIngresoServicio: string | null;
  diagnosticoBase: string | null;
  fechaInicioSintomas: string | null;
  fechaTomaMuestra: string | null;
  microorganismo: string | null;
  tipoMuestra: string | null;
  diagnosticoIaas: string | null;
  tipoClasificacion: string;
  clasificacionIaas: string | null;
  esCasoIndice: boolean;
  esCasoPrimario: boolean;
  perfilResistencia: string | null;
  procedimientosInvasivos: string | null;
  dispositivos: string | null;
  medicamentosComunes: string | null;
  antibioticos: string | null;
  comorbilidades: string | null;
  estadoPaciente: string;
  fechaDefuncion: string | null;
  notas: string | null;
}

/** Valores editables que comparten ambos formularios de casos. */
export interface SeguimientoCaso {
  perfilResistencia: string;
  diagnosticoIaas: string;
  tipoClasificacion: string;
  clasificacionIaas: string;
  esCasoIndice: boolean;
  esCasoPrimario: boolean;
  dispositivos: string[];
  medicamentosComunes: string;
  antibioticos: string;
  estadoPaciente: string;
  fechaDefuncion: string;
}
