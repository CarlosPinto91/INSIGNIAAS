import { NextRequest } from "next/server";
import { db } from "@/lib/db";
import { ok, bad, serverError, toStringOrNull } from "@/lib/iaas/api-helpers";
import { registrarEvento, registrarIntentoFallido, contextoDePeticion } from "@/lib/iaas/auditoria";
import { conCandado } from "@/lib/iaas/respaldo/candado";

// GET /api/ips - listar IPS (opcional ?soloActivas=true)
export async function GET(req: NextRequest) {
  try {
    const soloActivas = req.nextUrl.searchParams.get("soloActivas") === "true";
    const ipsList = await db.ips.findMany({
      where: soloActivas ? { activo: true } : {},
      orderBy: [{ activo: "desc" }, { nombre: "asc" }],
      include: { _count: { select: { brotes: true, casos: true } } },
    });
    return ok(ipsList);
  } catch (e) {
    return serverError(e);
  }
}

// POST /api/ips - crear IPS con auditoría
export async function POST(req: NextRequest) {
  const ctx = contextoDePeticion(req);
  const entrada = { entidad: "Ips", tipoOperacion: "CREACION" as const, responsable: ctx.responsable, procedencia: "FORMULARIO" as const };
  try {
    const body = await req.json();
    const nombre = toStringOrNull(body.nombre);
    const codigo = toStringOrNull(body.codigo);
    if (!nombre || !codigo) return bad("El nombre y el código de la IPS son obligatorios");
    const existe = await db.ips.findUnique({ where: { codigo } });
    if (existe) return bad("Ya existe una IPS con ese código");
    const ips = await conCandado(() =>
      db.$transaction(async (tx) => {
        const creada = await tx.ips.create({
          data: {
            codigo,
            nombre,
            municipio: toStringOrNull(body.municipio) ?? "",
            departamento: toStringOrNull(body.departamento) ?? "Meta",
            nivel: toStringOrNull(body.nivel) ?? "NIVEL_1",
            caracter: toStringOrNull(body.caracter) ?? "PUBLICO",
            tieneUci: Boolean(body.tieneUci),
          },
        });
        await registrarEvento(tx, {
          entidad: "Ips",
          registroId: creada.id,
          registroEtiqueta: `${creada.codigo} — ${creada.nombre}`,
          tipoOperacion: "CREACION",
          responsable: ctx.responsable,
          procedencia: "FORMULARIO",
          motivo: ctx.motivo,
          campos: [{ campo: "codigo", anterior: null, posterior: creada.codigo, sensible: false }],
        });
        return creada;
      }),
    );
    return ok(ips, { status: 201 });
  } catch (e) {
    await registrarIntentoFallido(entrada, e);
    return serverError(e);
  }
}
