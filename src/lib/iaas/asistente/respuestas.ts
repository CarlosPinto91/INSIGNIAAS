import type { AccionDescarga } from "./contexto";

/** Las acciones ya validadas también constituyen una respuesta útil. */
export function textoConDescargas(texto: string, acciones: AccionDescarga[]): string {
  if (texto.trim()) return texto;
  if (acciones.length === 1)
    return `Puedes descargar ${acciones[0].etiqueta} con el botón de abajo.`;
  if (acciones.length > 1)
    return "Puedes descargar los documentos solicitados con los botones de abajo.";
  return "Lo siento, no pude preparar la respuesta. ¿Puedes reformular la pregunta?";
}

/** Solo peticiones completas e inequívocas; filtros o preguntas siguen usando IA. */
export function descargaDirecta(
  texto: string,
): { respuesta: string; acciones: AccionDescarga[] } | null {
  const solicitud = texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[.,!¡?¿]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^por favor /, "")
    .replace(/ por favor$/, "");
  if (
    !/^(?:dame|descarga|descargar|exporta|exportar|quiero(?: descargar)?|necesito(?: descargar)?) (?:la )?(?:base de datos (?:de (?:todos los |los )?casos|completa(?: de casos)?)|(?:todos los casos|la base completa de casos))(?: en excel)?$/.test(
      solicitud,
    )
  )
    return null;
  return {
    respuesta:
      "Aquí tienes la base de datos completa de casos en Excel. Puedes descargarla con el botón de abajo.",
    acciones: [
      {
        tipo: "matriz",
        id: "all",
        formato: "excel",
        etiqueta: "Base de datos de casos (todos)",
        url: "/api/export/matriz/all",
      },
    ],
  };
}
