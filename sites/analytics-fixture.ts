// Registros sintéticos; nunca abre una base ni llama a un proveedor.
export const casos = [
  {
    id: "c1",
    broteId: "b1",
    sexo: "M",
    edad: 67,
    unidadEdad: "ANIOS",
    tipoClasificacion: "INFECCION",
    estadoPaciente: "HOSPITALIZADO",
    microorganismo: "Klebsiella",
    diagnosticoIaas: "ITS",
    anulado: false,
  },
  {
    id: "c2",
    broteId: "b1",
    sexo: "F",
    edad: 11,
    unidadEdad: "MESES",
    tipoClasificacion: "COLONIZACION",
    estadoPaciente: "EGRESADO",
    anulado: false,
  },
  {
    id: "c3",
    broteId: "b1",
    sexo: null,
    edad: 20,
    unidadEdad: "DIAS",
    tipoClasificacion: "PENDIENTE",
    estadoPaciente: "PENDIENTE",
    anulado: false,
  },
  {
    id: "c4",
    broteId: "b2",
    sexo: "F",
    edad: 71,
    unidadEdad: "ANIOS",
    tipoClasificacion: "INFECCION",
    estadoPaciente: "FALLECIDO",
    anulado: false,
  },
  {
    id: "c5",
    broteId: null,
    sexo: "M",
    edad: null,
    unidadEdad: null,
    tipoClasificacion: "PENDIENTE",
    estadoPaciente: "PENDIENTE",
    anulado: false,
  },
  {
    id: "c6",
    broteId: "b1",
    sexo: "M",
    edad: 44,
    unidadEdad: "ANIOS",
    tipoClasificacion: "INFECCION",
    estadoPaciente: "FALLECIDO",
    anulado: true,
  },
  {
    id: "c7",
    broteId: "b4",
    sexo: "M",
    edad: 40,
    unidadEdad: "ANIOS",
    tipoClasificacion: "INFECCION",
    estadoPaciente: "HOSPITALIZADO",
    anulado: false,
  },
];
const base = {
  estado: "EN_INVESTIGACION",
  microorganismo: "Klebsiella",
  servicioPrincipal: "UCI",
  numeroExpuestos: 100,
  fechaIdentificacion: new Date("2026-09-01Z"),
  fechaNotificacion: new Date("2026-09-01Z"),
  fechaInicio: null,
  fechaUltimoCaso: null,
  fechaCierre: null,
  anulado: false,
};
export const brotes = [
  {
    ...base,
    id: "b1",
    codigo: "BR-DEMO-001",
    ips: { id: "i1", nombre: "IPS Demo Meta", departamento: "Meta", municipio: "Villavicencio" },
  },
  {
    ...base,
    id: "b2",
    codigo: "BR-DEMO-002",
    ips: {
      id: "i2",
      nombre: "IPS Demo Antioquia",
      departamento: "Antioquia",
      municipio: "Medellín",
    },
  },
  {
    ...base,
    id: "b3",
    codigo: "BR-DEMO-003",
    ips: { id: "i3", nombre: "IPS Demo Vacía", departamento: "Meta", municipio: "Granada" },
  },
  {
    ...base,
    id: "b4",
    codigo: "BR-DEMO-004",
    anulado: true,
    ips: { id: "i1", nombre: "IPS Demo Meta", departamento: "Meta", municipio: "Villavicencio" },
  },
];
const udas = [
  { id: "u1", casoId: "c4", broteId: "b2", clasificacion: "ATRIBUIBLE" },
  { id: "u2", casoId: "c6", broteId: "b1", clasificacion: "ATRIBUIBLE" },
];
export const consultas: any[] = [];
const activos = () =>
  casos.filter(
    (c) => !c.anulado && (!c.broteId || brotes.some((b) => b.id === c.broteId && !b.anulado)),
  );
export const db = {
  brote: {
    findMany: async (query: any) => {
      consultas.push(["brote", query]);
      return brotes
        .filter(
          (b) =>
            !b.anulado &&
            (!query.where.fechaIdentificacion ||
              (b.fechaIdentificacion >= query.where.fechaIdentificacion.gte &&
                b.fechaIdentificacion < query.where.fechaIdentificacion.lt)),
        )
        .map((b) => ({
          ...b,
          casos: activos().filter((c) => c.broteId === b.id),
          udas: udas.filter((u) => u.broteId === b.id),
        }));
    },
  },
  caso: {
    findMany: async (query: any) => {
      consultas.push(["caso", query]);
      return activos();
    },
    count: async ({ where }: any) =>
      casos.filter(
        (c) => c.anulado === where.anulado && (where.broteId !== null || c.broteId === null),
      ).length,
  },
  sitrep: { findMany: async () => [] },
  uda: { findMany: async () => [] },
  aislamiento: {
    findMany: async (query: any) => {
      consultas.push(["aislamiento", query]);
      return [
        {
          id: "a1",
          microorganismo: "Klebsiella",
          tipoMuestra: "Sangre",
          mecanismoResistencia: "KPC",
          estadoEvaluacion: "POSIBLE_REMISION",
          registroEnvio: null,
          fechaTomaMuestra: null,
          caso: { brote: { codigo: "BR-DEMO-001" } },
        },
        {
          id: "a2",
          microorganismo: "Klebsiella",
          tipoMuestra: "Sangre",
          mecanismoResistencia: null,
          estadoEvaluacion: "EVALUACION_INCOMPLETA",
          registroEnvio: null,
          fechaTomaMuestra: null,
          caso: { brote: { codigo: "BR-DEMO-001" } },
        },
      ];
    },
  },
};
export let llamadasModelo = 0;
export let ultimoPrompt = "";
export async function consultarModelo(messages: { content: string }[]) {
  llamadasModelo++;
  ultimoPrompt = messages[0].content;
  return "Respuesta sintética de prueba";
}
