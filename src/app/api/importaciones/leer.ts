import { db } from "@/lib/db";
import * as XLSX from "xlsx";

/** Decodifica texto detectando UTF-8 con respaldo latin1 (archivos Sistema de vigilancia ANSI o UTF-8) */
function decodificarTexto(buffer: Buffer): string {
  const utf8 = buffer.toString("utf8");
  if (utf8.includes("\uFFFD")) {
    return buffer.toString("latin1");
  }
  return utf8;
}

export function leerLibro(buffer: Buffer, nombre: string): XLSX.WorkBook {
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
    return XLSX.read(texto, { type: "string", raw: true, FS: mejor });
  } else {
    return XLSX.read(buffer, { type: "buffer", cellDates: true });
  }
}

/** La vista previa y el registro del lote consultan los mismos campos. */
export function casosParaConciliar() {
  return db.caso.findMany({
    where: { OR: [{ sivigilaId: { not: null } }, { fuente: "SIVIGILA" }] },
    select: {
      sivigilaId: true,
      fuente: true,
      numeroDocumento: true,
      fechaInicioSintomas: true,
      microorganismo: true,
    },
  });
}
