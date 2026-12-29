import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, serverError } from "@/lib/iaas/api-helpers";
import { asegurarDataset, asegurarLineaBase } from "@/lib/iaas/auditoria";
import {
  APP_VERSION,
  ESQUEMA_DATOS_VERSION,
  FORMATO_RESPALDO_VERSION,
  dirRespaldo,
} from "@/lib/iaas/respaldo/constantes";
import {
  leerJournal,
  ultimoRespaldo,
  preparacionesInterrumpidas,
} from "@/lib/iaas/respaldo/journal";
import { verificarIntegridad } from "@/lib/iaas/respaldo/restaurar";
import { promises as fs } from "@/../sites/files";
import path from "node:path";

// GET /api/meta — información del conjunto de datos activo y estado de respaldos
export async function GET(_req: NextRequest) {
  try {
    await asegurarDataset(db);
    await asegurarLineaBase();

    const meta = await db.metaDataset.findUnique({ where: { id: "dataset" } });
    const interrumpidas = await preparacionesInterrumpidas();
    const ultimo = await ultimoRespaldo();
    const integridad = await verificarIntegridad().catch(() => "no verificada");

    // Puntos de recuperación disponibles dentro del almacenamiento local
    const dirPuntos = path.join(dirRespaldo(), "recuperaciones");
    const archivos = await fs.readdir(dirPuntos).catch(() => [] as string[]);
    const journal = await leerJournal();
    const listarPuntos = () => {
      const puntos = archivos
        .filter((f) => f.endsWith(".db"))
        .map((f) => {
          const puntoId = f.replace(/\.db$/, "");
          const entrada = [...journal]
            .reverse()
            .find((e) => e.tipo === "PUNTO_RECUPERACION" && e.datos.puntoId === puntoId);
          return {
            puntoId,
            fecha: entrada?.fecha ?? null,
            generacion: (entrada?.datos.generacion as number | undefined) ?? null,
            tamanoBytes: (entrada?.datos.tamanoBytes as number | undefined) ?? null,
            creadoPor: (entrada?.datos.creadoPor as string | undefined) ?? null,
          };
        })
        .sort((a, b) => (b.fecha ?? "").localeCompare(a.fecha ?? ""));
      return puntos;
    };

    const puntos = listarPuntos();

    return ok({
      dataset: {
        datasetId: meta?.datasetId ?? null,
        generacion: meta?.generacion ?? 1,
        versiones: {
          aplicacion: APP_VERSION,
          esquema: ESQUEMA_DATOS_VERSION,
          formatoRespaldo: FORMATO_RESPALDO_VERSION,
        },
        integridad,
        lineaBaseRegistrada: meta?.lineaBaseRegistrada ?? false,
      },
      ultimoRespaldo: ultimo
        ? {
            fecha: ultimo.fecha,
            backupId: ultimo.datos.backupId ?? null,
            tamanoBytes: ultimo.datos.tamanoBytes ?? null,
            alcance: ultimo.datos.alcance ?? null,
            conteos: ultimo.datos.conteos ?? null,
            // La aplicación solo inició una descarga: NO afirma custodia externa
            descargaIniciada: journal.some(
              (e) => e.tipo === "DESCARGA_INICIADA" && e.datos.backupId === ultimo.datos.backupId,
            ),
          }
        : null,
      puntosRecuperacion: puntos,
      preparacionesInterrumpidas: interrumpidas.map((e) => ({
        fecha: e.fecha,
        restauracionId: e.datos.restauracionId ?? null,
        origen: e.datos.origen ?? null,
        responsable: e.responsable,
      })),
    });
  } catch (e) {
    return serverError(e);
  }
}
