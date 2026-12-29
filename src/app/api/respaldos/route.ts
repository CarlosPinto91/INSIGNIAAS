import { NextRequest } from "next/server";
import { ok, serverError } from "@/lib/iaas/api-helpers";
import { generarRespaldo } from "@/lib/iaas/respaldo/generar";
import { leerJournal, ultimoRespaldo } from "@/lib/iaas/respaldo/journal";
import { decodificarCabecera, responsableRegistrado } from "@/lib/iaas/auditoria";

// GET /api/respaldos — historial de respaldos generados (journal externo)
export async function GET(_req: NextRequest) {
  try {
    const journal = await leerJournal();
    const respaldos = journal
      .filter((e) => e.tipo === "RESPALDO_GENERADO")
      .map((e) => ({
        backupId: e.datos.backupId ?? null,
        fecha: e.fecha,
        responsable: e.responsable,
        tamanoBytes: e.datos.tamanoBytes ?? null,
        conteos: e.datos.conteos ?? null,
        datasetId: e.datos.datasetId ?? null,
        alcance: e.datos.alcance ?? null,
        descargaIniciada: journal.some(
          (d) => d.tipo === "DESCARGA_INICIADA" && d.datos.backupId === e.datos.backupId,
        ),
      }))
      .reverse();
    return ok({ respaldos, ultimo: await ultimoRespaldo() });
  } catch (e) {
    return serverError(e);
  }
}

// POST /api/respaldos — genera un respaldo COMPLETO del conjunto activo.
// No cambia estados clínicos, no aprueba reportes, no registra envíos.
export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const responsable = responsableRegistrado(
      body.responsable ?? decodificarCabecera(req.headers.get("x-responsable")),
    );
    const descripcion =
      typeof body.descripcion === "string" && body.descripcion.trim() !== ""
        ? body.descripcion.trim()
        : "Respaldo completo generado desde la aplicación";
    const resultado = await generarRespaldo(descripcion, responsable);
    return ok(
      {
        backupId: resultado.backupId,
        metadatos: resultado.metadatos,
        conteos: resultado.conteos,
        tamanoBytes: resultado.tamanoBytes,
        urlDescarga: `/api/respaldos/${resultado.backupId}/descargar`,
        // La descarga la inicia el navegador: la custodia externa NO es verificable
        avisoCustodia:
          "La aplicación inicia la descarga del archivo; no puede verificar que se haya guardado fuera de este equipo.",
      },
      { status: 201 },
    );
  } catch (e) {
    return serverError(e);
  }
}
