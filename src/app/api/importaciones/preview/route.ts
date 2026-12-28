import { NextRequest } from "next/server";
import { ok, bad, serverError } from "@/lib/iaas/api-helpers";
import { db } from "@/lib/db";
import { analizarCalidad } from "@/lib/iaas/importacion-calidad";
import * as XLSX from "xlsx";

// Detección de columnas sugeridas (nombres comunes en exportes del sistema de vigilancia y fichas de laboratorio)
const SINONIMOS: Record<string, string[]> = {
  tipoClasificacion: ["clasificacion", "tipo_clasificacion", "clasificacion_caso"],
  estadoPaciente: ["estado_paciente", "condicion_final", "estado"],
  fechaNacimiento: ["fecha_nacimiento", "fec_nac", "fecha_nac", "nacimiento"],
  fechaIngresoIps: ["fecha_ingreso_ips", "fecha_ingreso", "fec_ingreso", "ingreso_ips"],
  fechaIngresoServicio: ["fecha_ingreso_servicio", "ingreso_servicio"],
  fechaDefuncion: ["fecha_defuncion", "fec_def", "fecha_muerte"],
  nombres: ["nombres", "nombre", "primer_nombre", "pri_nombre", "nombre1", "paciente", "nom_paciente", "nombre_paciente"],
  apellidos: ["apellidos", "apellido", "primer_apellido", "segundo_nombre", "ape_paciente", "apellidos_paciente"],
  numeroDocumento: ["documento", "numero_documento", "num_documento", "identificacion", "num_id", "cedula", "documento_paciente"],
  sexo: ["sexo", "genero", "sex"],
  edad: ["edad", "edad_paciente", "edad_anios", "anos", "años"],
  fechaInicioSintomas: ["fecha_inicio_sintomas", "fecha_inicio", "inicio_sintomas", "fec_ini_sin", "fecha_sintomas", "fecha_inicio_cuadro"],
  fechaTomaMuestra: ["fecha_toma_muestra", "fecha_muestra", "fec_toma", "fecha_toma"],
  microorganismo: ["microorganismo", "germen", "agente", "aislamiento", "microorganismo_aislado", "especie"],
  tipoMuestra: ["tipo_muestra", "muestra", "tipo_de_muestra", "tipo_especimen"],
  servicioDiagnostico: ["servicio", "servicio_atencion", "servicio_diagnostico", "unidad", "servicio_hospitalizacion"],
  sivigilaId: ["id", "consulta_id", "cod_consulta", "registro", "consecutivo", "folio"],
  semanaEpidemiologica: ["semana", "semana_epidemiologica", "sem_epi", "semana_epi"],
  municipioResidencia: ["municipio", "municipio_residencia", "ciudad", "nom_municipio"],
  fechaNotificacion: ["fec_not", "fecha_notificacion", "fecha_not", "fecha_reporte"],
  diagnosticoBase: ["diagnostico", "diagnostico_base", "dx", "diagnostico_ingreso", "enfermedad_base"],
  ipsNombre: ["prestador", "nombre_prestador", "ips", "nombre_ips", "institucion", "upgd", "nombre_upgd"],
};

function normalizar(s: string): string {
  return s
    .toString()
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\s\-.]+/g, "_")
    .replace(/[^a-z0-9_]/g, "");
}

function sugerirMapeo(headers: string[]): Record<string, string> {
  const mapeo: Record<string, string> = {};
  const normHeaders = headers.map((h) => ({ original: h, norm: normalizar(h) }));
  for (const [campo, sinonimos] of Object.entries(SINONIMOS)) {
    const match = normHeaders.find((h) => (sinonimos.includes(h.norm) || h.norm === normalizar(campo)));
    if (match) mapeo[campo] = match.original;
  }
  return mapeo;
}

// POST /api/importaciones/preview - recibe el archivo y devuelve columnas + filas para mapeo
export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("archivo");
    if (!(file instanceof File)) return bad("Debe adjuntar un archivo (.xlsx, .xls, .csv o .txt)");
    if (file.size > 10 * 1024 * 1024) return bad("El archivo supera el tamaño máximo de 10 MB");

    const buffer = Buffer.from(await file.arrayBuffer());
    const nombre = file.name.toLowerCase();

    let workbook: XLSX.WorkBook;
    try {
      if (nombre.endsWith(".txt") || nombre.endsWith(".csv")) {
        const texto = decodificarTexto(buffer);
        const primeraLinea = texto.split(/\r?\n/).find((l) => l.trim() !== "") ?? "";
        const separadores = [";", "|", "\t", ","];
        let mejor = ";";
        let max = -1;
        for (const sep of separadores) {
          const n = primeraLinea.split(sep).length;
          if (n > max) {
            max = n;
            mejor = sep;
          }
        }
        workbook = XLSX.read(texto, { type: "string", raw: true, FS: mejor });
      } else {
        workbook = XLSX.read(buffer, { type: "buffer", cellDates: true });
      }
    } catch {
      return bad("No fue posible leer el archivo. Verifique que sea un Excel, CSV o TXT válido.");
    }

    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    if (!hoja) return bad("El archivo no contiene hojas de datos");

    // raw: true preserva las cadenas originales (evita que SheetJS reinterprete fechas dd/mm/yyyy como M/D/Y)
    const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja, { defval: null, raw: true });
    if (filas.length === 0) return bad("La primera hoja del archivo no contiene filas de datos");

    const headers = Object.keys(filas[0]);
    const vistaPrevia = filas.slice(0, 8);
    const sugerido = sugerirMapeo(headers);
    let mapeo = sugerido;
    if (formData.has("mapeo")) {
      try {
        const recibido: unknown = JSON.parse(String(formData.get("mapeo")));
        if (!recibido || typeof recibido !== "object" || Array.isArray(recibido)) return bad("Mapeo inválido");
        if (Object.values(recibido).some(col => typeof col !== "string" || (col && !headers.includes(col)))) return bad("El mapeo contiene columnas desconocidas");
        mapeo = recibido as Record<string, string>;
      } catch { return bad("Mapeo inválido"); }
    }
    const existentes = await db.caso.findMany({
      where: { OR: [{ sivigilaId: { not: null } }, { fuente: "SIVIGILA" }] },
      select: { sivigilaId: true, fuente: true, numeroDocumento: true, fechaInicioSintomas: true, microorganismo: true },
    });
    const calidad = analizarCalidad(filas, mapeo, existentes, {
      clasificacionDefault: String(formData.get("clasificacionDefault") ?? "PENDIENTE"),
      prefijo: String(formData.get("prefijoSivigila") ?? ""),
    });

    return ok({
      nombreArchivo: file.name,
      totalFilas: filas.length,
      columnas: headers,
      vistaPrevia: vistaPrevia,
      mapeoSugerido: sugerido,
      calidad,
    });
  } catch (e) {
    return serverError(e);
  }
}

/** Decodifica texto detectando UTF-8 con respaldo latin1 (archivos Sistema de vigilancia ANSI o UTF-8) */
function decodificarTexto(buffer: Buffer): string {
  const utf8 = buffer.toString("utf8");
  if (utf8.includes("\uFFFD")) {
    return buffer.toString("latin1");
  }
  return utf8;
}
