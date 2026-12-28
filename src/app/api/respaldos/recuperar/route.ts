import { abrirPunto } from "@/lib/db";
import { NextRequest } from "next/server";
import { promises as fs } from "@/../sites/files";
import path from "node:path";
import { ok, bad, serverError } from "@/lib/iaas/api-helpers";
import { recuperarPunto } from "@/lib/iaas/respaldo/restaurar";
import { construirRespaldo, sha256hex } from "@/lib/iaas/respaldo/formato";
import { validarRespaldo } from "@/lib/iaas/respaldo/validar";
import { dirRespaldo } from "@/lib/iaas/respaldo/constantes";
import { PrismaClient } from "@prisma/client";
import { decodificarCabecera, responsableRegistrado, registrarIntentoFallido } from "@/lib/iaas/auditoria";


// POST /api/respaldos/recuperar
//   { puntoId }                      → VISTA PREVIA del punto (solo lectura)
//   { puntoId, confirmar: true, ...} → EJECUTA la recuperación (mismo flujo validado)
export async function POST(req: NextRequest) {
  const entrada = {
    entidad: "ConjuntoDatos",
    tipoOperacion: "RECUPERACION" as const,
    responsable: null as string | null,
    procedencia: "RESTAURACION" as const,
  };
  try {
    const body = await req.json();
    const puntoId = typeof body.puntoId === "string" ? body.puntoId : "";
    const confirmar = body.confirmar === true;
    const responsable = responsableRegistrado(body.responsable ?? decodificarCabecera(req.headers.get("x-responsable")));
    const motivo = typeof body.motivo === "string" && body.motivo.trim() !== "" ? body.motivo.trim() : null;
    entrada.responsable = responsable;

    if (!/^[a-zA-Z0-9-]+$/.test(puntoId)) return bad("Identificador de punto inválido");

    const rutaPunto = path.join(dirRespaldo(), "recuperaciones", `${puntoId}.db`);
    const stat = await fs.stat(rutaPunto).catch(() => null);
    if (!stat) return bad("El punto de recuperación indicado no existe");

    // Se lee el punto (copia consistente) y se convierte al formato de respaldo
    const clientePunto = await abrirPunto(rutaPunto);
    let respaldo;
    try {
      const integridad = (await clientePunto.$queryRawUnsafe("PRAGMA quick_check;")) as { quick_check?: string }[];
      if (integridad[0]?.quick_check !== "ok") {
        return bad("El punto de recuperación no superó la verificación de integridad");
      }
      respaldo = await construirRespaldo(clientePunto, `punto de recuperación ${puntoId}`);
    } finally {
      await clientePunto.$disconnect().catch(() => undefined);
    }

    // Mismo flujo validado que la restauración
    const validacion = validarRespaldo(respaldo);
    if (!validacion.valido) {
      return bad(`El punto de recuperación no superó la validación: ${validacion.errores.slice(0, 3).map((e) => e.mensaje).join(" | ")}`);
    }

    if (!confirmar) {
      // ---- Vista previa del punto (NO modifica nada) ----
      const { db } = await import("@/lib/db");
      const [brotesActuales, casosActuales] = await Promise.all([
        db.brote.count(),
        db.caso.count(),
      ]);
      return ok({
        vistaPrevia: true,
        puntoId,
        tamanoBytes: stat.size,
        validacion,
        efecto: {
          tipoOperacion: "RECUPERACIÓN DE UN PUNTO ANTERIOR (REEMPLAZA EL CONJUNTO ACTIVO)",
          conteosActuales: { brotes: brotesActuales, casos: casosActuales },
          conteosRespaldo: validacion.conteos,
        },
        requiereConfirmacionExplicita: true,
      });
    }

    if (!motivo) return bad("La recuperación de un punto anterior exige un motivo explícito");

    const resultado = await recuperarPunto(puntoId, { responsable, motivo });
    return ok({
      resultado,
      aviso: "El estado anterior al punto indicado fue restaurado. El conjunto sustituido quedó como nuevo punto de recuperación.",
    });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}

// GET /api/respaldos/recuperar — lista de puntos disponibles (alias de /api/meta)
export async function GET(_req: NextRequest) {
  try {
    const { db } = await import("@/lib/db");
    const dirPuntos = path.join(dirRespaldo(), "recuperaciones");
    const archivos = await fs.readdir(dirPuntos).catch(() => [] as string[]);
    const puntos = await Promise.all(
      archivos
        .filter((f) => f.endsWith(".db"))
        .map(async (f) => {
          const st = await fs.stat(path.join(dirPuntos, f));
          return { puntoId: f.replace(/\.db$/, ""), tamanoBytes: st.size, fecha: st.mtime.toISOString() };
        }),
    );
    puntos.sort((a, b) => b.fecha.localeCompare(a.fecha));
    return ok({ puntos });
  } catch (e) {
    return serverError(e);
  }
}
