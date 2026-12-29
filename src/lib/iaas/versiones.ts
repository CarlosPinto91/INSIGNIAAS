import pkg from "../../../package.json";

// v2 (cierre MVP): nueva entidad Aislamiento (etiqueta de posible remisión al
// INS). Los respaldos v1 SIN esa colección siguen siendo restaurables (la
// colección ausente se interpreta como vacía bajo la migración documentada).
export const ESQUEMA_DATOS_VERSION = 2 as const;
export const APP_VERSION = pkg.version ?? "0.2.1";
