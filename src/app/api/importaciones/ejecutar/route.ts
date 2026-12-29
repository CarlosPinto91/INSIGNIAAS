import { leerLibro } from "../leer";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toStringOrNull, parsearFecha } from "@/lib/iaas/api-helpers";
import {
  registrarEvento,
  registrarIntentoFallido,
  responsableRegistrado,
  decodificarCabecera,
} from "@/lib/iaas/auditoria";

import { conCandado } from "@/lib/iaas/respaldo/candado";
import { randomUUID } from "node:crypto";
import {
  CAMPOS_FECHA_FILA,
  claveCompuesta,
  claveLegible,
  normalizarClasificacionImportada,
  numeroFila,
} from "@/lib/iaas/importacion-calidad";
import * as XLSX from "xlsx";

interface Mapeo {
  [campoApp: string]: string; // campo app -> nombre columna archivo
}

// POST /api/importaciones/ejecutar - importa casos con mapeo de columnas.
// QUINTA REFORMA: cada importación identifica su LOTE (operacionId) y deja
// trazabilidad por registro + un evento resumen, sin listas ilegibles.
// FormData: archivo (File), mapeo (JSON), ipsId, broteId, clasificacionDefault,
//           prefijoSivigila, responsable, motivo
export async function POST(req: NextRequest) {
  const loteId = `lote-${randomUUID().slice(0, 8)}`;
  let responsable = "(responsable no registrado)";
  let motivo: string | null = null;
  try {
    const formData = await req.formData();
    const file = formData.get("archivo");
    if (!(file instanceof File)) return bad("Debe adjuntar el archivo");
    if (file.size > 10 * 1024 * 1024) return bad("El archivo supera el tamaño máximo de 10 MB");

    responsable = responsableRegistrado(
      toStringOrNull(formData.get("responsable")) ??
        decodificarCabecera(req.headers.get("x-responsable")),
    );
    const motivoCrudo = toStringOrNull(formData.get("motivo")) ?? req.headers.get("x-motivo");
    motivo = motivoCrudo && motivoCrudo.trim() !== "" ? motivoCrudo.trim() : null;

    let mapeo: Mapeo = {};
    try {
      mapeo = JSON.parse(String(formData.get("mapeo") ?? "{}"));
    } catch {
      return bad("El mapeo enviado es inválido");
    }
    const camposMapeados = Object.entries(mapeo).filter(([, col]) => !!col);
    if (camposMapeados.length === 0) return bad("Debe mapear al menos una columna del archivo");

    const ipsId = toStringOrNull(formData.get("ipsId"));
    const broteId = toStringOrNull(formData.get("broteId"));
    // Sin valores por defecto inventados: solo se acepta una de las tres
    // clasificaciones explícitas; cualquier otra cosa queda PENDIENTE.
    function clasificacionPorDefecto() {
      const clasificacionDefaultRaw = toStringOrNull(formData.get("clasificacionDefault"));
      const clasificacionDefault =
        clasificacionDefaultRaw === "INFECCION" ||
        clasificacionDefaultRaw === "COLONIZACION" ||
        clasificacionDefaultRaw === "PENDIENTE"
          ? clasificacionDefaultRaw
          : "PENDIENTE";
      return clasificacionDefault;
    }
    const clasificacionDefault = clasificacionPorDefecto();

    async function comprobarReferencias() {
      if (ipsId) {
        const ips = await db.ips.findUnique({ where: { id: ipsId } });
        if (!ips) return bad("La IPS seleccionada no existe");
      }
      let broteRef: { id: string; codigo: string } | null = null;
      if (broteId) {
        const brote = await db.brote.findUnique({ where: { id: broteId } });
        if (!brote) return bad("El brote seleccionado no existe");
        broteRef = { id: brote.id, codigo: brote.codigo };
      }
      return broteRef;
    }
    const referencia = await comprobarReferencias();
    if (referencia instanceof Response) return referencia;
    const broteRef = referencia;

    const nombreArchivo = file.name;
    const buffer = Buffer.from(await file.arrayBuffer());
    const nombre = file.name.toLowerCase();
    const workbook = leerLibro(buffer, nombre);

    const hoja = workbook.Sheets[workbook.SheetNames[0]];
    // raw: true preserva las cadenas originales (evita que SheetJS reinterprete fechas dd/mm/yyyy como M/D/Y)
    const filas = XLSX.utils.sheet_to_json<Record<string, unknown>>(hoja, {
      defval: null,
      raw: true,
    });
    if (filas.length === 0) return bad("El archivo no contiene filas de datos");

    let importados = 0;
    let omitidos = 0;
    let duplicadosConciliados = 0;
    const errores: string[] = [];
    let sivigilaIdBase = toStringOrNull(formData.get("prefijoSivigila"));

    // El lote completo se procesa con el candado de escritura (consistencia
    // frente a respaldos/restauraciones en curso)
    await conCandado(async () => {
      // -----------------------------------------------------------------
      // DEDUPLICACIÓN con identificadores estables (conciliación contra la
      // base): sivigilaId comparado sin mayúsculas ni espacios (cualquier
      // caso) y clave compuesta documento + inicio de síntomas + microorganismo
      // (solo casos de fuente SIVIGILA). Los conjuntos se actualizan con cada
      // inserción para que las filas siguientes del propio lote también se
      // verifiquen.
      // -----------------------------------------------------------------
      const yaRegistrados = await db.caso.findMany({
        where: { OR: [{ sivigilaId: { not: null } }, { fuente: "SIVIGILA" }] },
        select: {
          sivigilaId: true,
          fuente: true,
          numeroDocumento: true,
          fechaInicioSintomas: true,
          microorganismo: true,
        },
      });
      const sivigilaIdsRegistrados = new Set<string>();
      const clavesRegistradas = new Set<string>();
      for (const c of yaRegistrados) {
        if (c.sivigilaId) sivigilaIdsRegistrados.add(c.sivigilaId.trim().toLowerCase());
        // La clave compuesta solo cuenta con número de documento presente
        if (c.fuente === "SIVIGILA" && c.numeroDocumento && c.numeroDocumento.trim() !== "") {
          clavesRegistradas.add(
            claveCompuesta(c.numeroDocumento, c.fechaInicioSintomas, c.microorganismo),
          );
        }
      }
      // Claves ya vistas DENTRO del archivo (no duplicar en el mismo lote)
      const clavesVistasEnArchivo = new Set<string>();

      async function importarFila(i: number) {
        const fila = filas[i];
        const filaExcel = numeroFila(fila, i);
        const val = (campo: string): unknown => {
          const col = mapeo[campo];
          if (!col) return null;
          return fila[col] ?? null;
        };

        const nombres = toStringOrNull(val("nombres"));
        const numeroDocumento = toStringOrNull(val("numeroDocumento"));
        if (!nombres && !numeroDocumento) {
          omitidos++;
          errores.push(`Fila ${filaExcel}: sin nombre ni documento, omitida`);
          return;
        }

        function normalizarSexo() {
          // Sexo: normalizar HOMBRE/MUJER/H/M/1/2
          let sexo = toStringOrNull(val("sexo"));
          if (sexo) {
            const s = sexo.toUpperCase();
            if (["M", "H", "HOMBRE", "MASCULINO", "1"].includes(s)) sexo = "M";
            else if (["F", "MUJER", "FEMENINO", "2"].includes(s)) sexo = "F";
          }
          return sexo;
        }
        const sexo = normalizarSexo();

        // FECHAS ESTRICTAS: se validan ANTES de escribir. Una fecha imposible
        // (p. ej. 31/02/2026) omite la fila con un error legible; nunca se
        // normaliza al mes siguiente ni se silencia.
        function leerFechas() {
          const fechas: Record<string, Date | null> = {};
          let fechaInvalida: string | null = null;
          for (const campo of CAMPOS_FECHA_FILA) {
            const p = parsearFecha(val(campo));
            if (p.estado === "invalida") {
              fechaInvalida = `Fila ${filaExcel}: fecha ${campo} inválida — ${p.razon} (no se normaliza)`;
              break;
            }
            fechas[campo] = p.estado === "ok" ? p.fecha : null;
          }
          return { fechas, fechaInvalida };
        }
        const { fechas, fechaInvalida } = leerFechas();
        if (fechaInvalida) {
          omitidos++;
          errores.push(fechaInvalida);
          return;
        }

        const microorganismo = toStringOrNull(val("microorganismo"));

        // Clasificación: valor reconocible o PENDIENTE (nunca se inventa INFECCION)
        const tipoClasificacion = normalizarClasificacionImportada(
          toStringOrNull(val("tipoClasificacion")),
          clasificacionDefault,
        );

        let sivigalaId = toStringOrNull(val("sivigilaId"));
        if (!sivigalaId && sivigilaIdBase) {
          sivigalaId = `${sivigilaIdBase}-${i + 1}`;
        }

        // ----------------- Conciliación por identificador estable -----------------
        function identificarFila() {
          // Clave de la fila: sivigilaId (con prefijo si aplica) o, en su defecto,
          // documento + inicio de síntomas + microorganismo (identifica un
          // EPISODIO, no una persona: no se fusionan episodios distintos).
          // La clave compuesta SOLO se usa cuando la fila trae número de documento:
          // sin documento no hay identificador estable y no se deduplica (evita
          // fusionar pacientes distintos que solo traen nombre).
          const sivigilaIdNorm = sivigalaId ? sivigalaId.trim().toLowerCase() : null;
          const conDocumento = !!numeroDocumento && numeroDocumento.trim() !== "";
          const compuesta = conDocumento
            ? claveCompuesta(numeroDocumento, fechas["fechaInicioSintomas"] ?? null, microorganismo)
            : null;
          const legible = claveLegible(
            numeroDocumento,
            fechas["fechaInicioSintomas"] ?? null,
            microorganismo,
          );
          const clave = sivigilaIdNorm
            ? `siv:${sivigilaIdNorm}`
            : compuesta !== null
              ? `comp:${compuesta}`
              : null;
          return { sivigilaIdNorm, compuesta, legible, clave };
        }
        const { sivigilaIdNorm, compuesta, legible, clave } = identificarFila();

        if (clave !== null && clavesVistasEnArchivo.has(clave)) {
          omitidos++;
          duplicadosConciliados++;
          errores.push(
            `Fila ${filaExcel}: registro duplicado dentro del archivo (identificador estable ${sivigilaIdNorm ? `ID del sistema de vigilancia ${sivigalaId}` : legible}), omitido para no duplicar casos`,
          );
          return;
        }
        const existePorSivigila =
          sivigilaIdNorm !== null && sivigilaIdsRegistrados.has(sivigilaIdNorm);
        const existePorCompuesta = compuesta !== null && clavesRegistradas.has(compuesta);
        if (existePorSivigila || existePorCompuesta) {
          omitidos++;
          duplicadosConciliados++;
          errores.push(
            `Fila ${filaExcel}: ya existe un caso registrado con el mismo identificador (${existePorSivigila ? `ID del sistema de vigilancia ${sivigalaId}` : legible}); conciliado sin duplicar`,
          );
          return;
        }

        try {
          async function registrarFila() {
            // Registro + evento de auditoría por fila EN LA MISMA transacción
            const creado = await db.$transaction(async (tx) => {
              const caso = await tx.caso.create({
                data: {
                  nombres: nombres ?? `Paciente ${numeroDocumento}`,
                  apellidos: toStringOrNull(val("apellidos")),
                  tipoDocumento: toStringOrNull(val("tipoDocumento")),
                  numeroDocumento,
                  fechaNacimiento: fechas["fechaNacimiento"] ?? null,
                  edad: val("edad")
                    ? isNaN(Number(val("edad")))
                      ? null
                      : Math.round(Number(val("edad")))
                    : null,
                  unidadEdad: toStringOrNull(val("unidadEdad")) ?? "ANIOS",
                  sexo,
                  grupoPoblacional: toStringOrNull(val("grupoPoblacional")),
                  municipioResidencia: toStringOrNull(val("municipioResidencia")),
                  servicioDiagnostico: toStringOrNull(val("servicioDiagnostico")),
                  servicio48h: toStringOrNull(val("servicio48h")),
                  fechaIngresoIps: fechas["fechaIngresoIps"] ?? null,
                  fechaIngresoServicio: fechas["fechaIngresoServicio"] ?? null,
                  diagnosticoBase: toStringOrNull(val("diagnosticoBase")),
                  fechaInicioSintomas: fechas["fechaInicioSintomas"] ?? null,
                  fechaTomaMuestra: fechas["fechaTomaMuestra"] ?? null,
                  microorganismo,
                  tipoMuestra: toStringOrNull(val("tipoMuestra")),
                  diagnosticoIaas: toStringOrNull(val("diagnosticoIaas")),
                  tipoClasificacion,
                  clasificacionIaas: toStringOrNull(val("clasificacionIaas")),
                  perfilResistencia: toStringOrNull(val("perfilResistencia")),
                  dispositivos: toStringOrNull(val("dispositivos")),
                  antibioticos: toStringOrNull(val("antibioticos")),
                  comorbilidades: toStringOrNull(val("comorbilidades")),
                  estadoPaciente: normalizarEstadoPaciente(toStringOrNull(val("estadoPaciente"))),
                  fechaDefuncion: fechas["fechaDefuncion"] ?? null,
                  sivigilaId: sivigalaId,
                  semanaEpidemiologica: val("semanaEpidemiologica")
                    ? isNaN(Number(val("semanaEpidemiologica")))
                      ? null
                      : Math.round(Number(val("semanaEpidemiologica")))
                    : null,
                  fuente: "SIVIGILA",
                  ipsId,
                  broteId,
                },
              });
              await registrarEvento(tx, {
                operacionId: loteId,
                entidad: "Caso",
                registroId: caso.id,
                registroEtiqueta: `${caso.nombres} ${caso.apellidos ?? ""}`.trim(),
                broteId: broteRef?.id ?? null,
                broteCodigo: broteRef?.codigo ?? null,
                tipoOperacion: "IMPORTACION",
                motivo: motivo ?? `Importación del sistema de vigilancia · lote ${loteId}`,
                responsable,
                procedencia: "IMPORTACION",
                campos: [
                  { campo: "fuente", anterior: null, posterior: "SIVIGILA", sensible: false },
                  {
                    campo: "tipoClasificacion",
                    anterior: null,
                    posterior: caso.tipoClasificacion,
                    sensible: true,
                  },
                  {
                    campo: "archivoOrigen",
                    anterior: null,
                    posterior: nombreArchivo,
                    sensible: false,
                  },
                  { campo: "fila", anterior: null, posterior: filaExcel, sensible: false },
                ],
              });
              return caso;
            });
            return creado;
          }
          await registrarFila();
          importados++;
          // El nuevo caso queda visible para las verificaciones de las filas
          // siguientes del propio lote (conciliación dentro del archivo)
          if (clave !== null) clavesVistasEnArchivo.add(clave);
          if (sivigilaIdNorm) sivigilaIdsRegistrados.add(sivigilaIdNorm);
          if (compuesta !== null) clavesRegistradas.add(compuesta);
        } catch (err) {
          omitidos++;
          errores.push(
            `Fila ${filaExcel}: ${err instanceof Error ? err.message : "error desconocido"}`,
          );
        }
      }

      for (let i = 0; i < filas.length; i++) await importarFila(i);

      // Evento RESUMEN del lote (agrupador legible en el historial)
      await db.$transaction(async (tx) => {
        await registrarEvento(tx, {
          operacionId: loteId,
          entidad: "ConjuntoDatos",
          registroEtiqueta: `Lote de importación ${loteId}`,
          broteId: broteRef?.id ?? null,
          broteCodigo: broteRef?.codigo ?? null,
          tipoOperacion: "IMPORTACION",
          motivo: motivo ?? "Importación de casos desde archivo Sistema de vigilancia",
          responsable,
          procedencia: "IMPORTACION",
          campos: [
            { campo: "archivo", anterior: null, posterior: nombreArchivo, sensible: false },
            { campo: "importados", anterior: null, posterior: importados, sensible: false },
            { campo: "omitidos", anterior: null, posterior: omitidos, sensible: false },
            {
              campo: "duplicadosConciliados",
              anterior: null,
              posterior: duplicadosConciliados,
              sensible: false,
            },
            { campo: "totalFilas", anterior: null, posterior: filas.length, sensible: false },
            { campo: "ipsId", anterior: null, posterior: ipsId, sensible: false },
            { campo: "broteId", anterior: null, posterior: broteId, sensible: true },
          ],
        });
      });
    });

    return ok({
      importados,
      omitidos,
      duplicadosConciliados,
      total: filas.length,
      loteId,
      errores: errores.slice(0, 20),
    });
  } catch (e) {
    await registrarIntentoFallido(
      {
        entidad: "ConjuntoDatos",
        registroEtiqueta: `Lote de importación ${loteId}`,
        tipoOperacion: "IMPORTACION",
        responsable,
        procedencia: "IMPORTACION",
      },
      e,
    );
    return serverError(e);
  }
}

function normalizarEstadoPaciente(v: string | null): string {
  // Sin valores por defecto inventados: un estado vacío o no reconocible
  // queda PENDIENTE (nunca HOSPITALIZADO por omisión)
  if (!v) return "PENDIENTE";
  const s = v.toUpperCase().trim();
  if (s.startsWith("FALL") || s === "MUERTO" || s === "MUERTE") return "FALLECIDO";
  if (s.startsWith("EGRE") || s === "ALTA") return "EGRESADO";
  if (s.startsWith("HOSP")) return "HOSPITALIZADO";
  return "PENDIENTE";
}
