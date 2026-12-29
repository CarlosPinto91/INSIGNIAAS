import { rutas } from "./routes.generated";
import { conExpediente } from "./storage";
import { NextRequest } from "./next-server";

export default {
  async fetch(request: Request, env: any) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      if (!["GET", "HEAD"].includes(request.method)) {
        const origin = request.headers.get("origin");
        if (origin && origin !== url.origin)
          return new Response("Origen no permitido", { status: 403 });
        if (Number(request.headers.get("content-length") ?? 0) > 20 * 1024 * 1024)
          return new Response("Archivo demasiado grande", { status: 413 });
      }
      const ruta = rutas.find((r) => r.patron.test(url.pathname));
      if (!ruta) return Response.json({ error: "Ruta no encontrada" }, { status: 404 });
      const action = (ruta.modulo as any)[request.method];
      if (!action) return new Response("Método no permitido", { status: 405 });
      const match = ruta.patron.exec(url.pathname)!;
      const params = Object.fromEntries(
        ruta.parametros.map((k, i) => [k, decodeURIComponent(match[i + 1])]),
      );
      try {
        const started = performance.now();
        const response = await conExpediente(env, () =>
          action(new NextRequest(request), { params: Promise.resolve(params) }),
        );
        const headers = new Headers(response.headers);
        headers.set("Cache-Control", "no-store");
        headers.set("Server-Timing", `backend;dur=${(performance.now() - started).toFixed(1)}`);
        return new Response(response.body, { status: response.status, headers });
      } catch {
        return Response.json(
          {
            error:
              "No fue posible completar la operación. Los datos guardados permanecen disponibles.",
          },
          { status: 503 },
        );
      }
    }
    return env.ASSETS.fetch(request);
  },
};
