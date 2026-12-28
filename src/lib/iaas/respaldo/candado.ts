// ============================================================================
// QUINTA REFORMA — Candado de escritura (control de concurrencia en proceso)
// ============================================================================
// Evita que otras operaciones modifiquen el conjunto durante una restauración.
// Todas las confirmaciones de escritura (mutaciones y restauraciones) pasan
// por esta cola: una edición desde otra pestaña o bien se completa ANTES del
// punto de recuperación, o espera y se aplica DESPUÉS sobre la nueva
// generación (con su evento de auditoría) — nunca se pierde en silencio.

let cadena: Promise<unknown> = Promise.resolve();
let restauracionEnCurso = false;

/**
 * Ejecuta `fn` con exclusión mutua en el proceso. Las mutaciones usan el
 * candado compartido; la restauración usa el candado + una marca propia para
 * rechazar restauraciones simultáneas.
 */
export function conCandado<T>(fn: () => Promise<T>, esRestauracion = false): Promise<T> {
  const ejecutar = async (): Promise<T> => {
    if (esRestauracion) {
      if (restauracionEnCurso) {
        throw new Error("Ya hay una restauración en curso; espere a que termine.");
      }
      restauracionEnCurso = true;
    }
    try {
      return await fn();
    } finally {
      if (esRestauracion) restauracionEnCurso = false;
    }
  };
  const resultado = cadena.then(ejecutar, ejecutar);
  cadena = resultado.catch(() => undefined);
  return resultado;
}

export function hayRestauracionEnCurso(): boolean {
  return restauracionEnCurso;
}
