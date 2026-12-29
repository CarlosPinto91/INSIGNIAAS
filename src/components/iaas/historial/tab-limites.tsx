"use client";

// ============================================================================
// QUINTA REFORMA — Tab 5: Límites de protección de datos
// ============================================================================
// Declaración honesta de lo implementado, lo pendiente y las limitaciones de
// la arquitectura local. No existe un "modo de producción".

import { AlertTriangle, CheckCircle2, Circle, MinusCircle, ShieldAlert } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const CONTROLES_IMPLEMENTADOS = [
  "Auditoría append-only que cubre todos los caminos de modificación (formularios, importaciones, anulaciones, emisiones, migraciones y restauraciones).",
  "Respaldo completo versionado, con archivos embebidos y checksums verificables.",
  "Validación previa de respaldos sin escritura sobre la base de datos.",
  "Vista previa del efecto con confirmación explícita (escribir «RESTAURAR» + motivo obligatorio).",
  "Restauración atómica con punto de recuperación verificable creado antes de sustituir.",
  "Detección de preparaciones de restauración interrumpidas al reabrir la aplicación.",
  "Emisiones conservadas con instantáneas: los documentos no cambian si los datos cambian después.",
  "Diferenciación de null, «», 0 y false en el historial de cambios.",
  "Motivo obligatorio en operaciones sensibles, agrupado por guardado confirmado.",
];

const CONTROLES_PENDIENTES = [
  {
    titulo: "Necesidad y minimización de los datos",
    detalle:
      "Definir qué datos personales son estrictamente necesarios para la investigación y dejar de recolectar el resto.",
  },
  {
    titulo: "Acceso al dispositivo, al navegador y a los archivos exportados",
    detalle:
      "Controlar quién puede usar el equipo y leer los respaldos o reportes descargados (candados de sesión, cifrado de disco, carpetas restringidas).",
  },
  {
    titulo: "Autenticación y permisos reales",
    detalle:
      "El nombre del responsable es una declaración, no una identidad verificada. Se necesitan credenciales y roles antes de datos reales.",
  },
  {
    titulo: "Protección de respaldos y documentos",
    detalle:
      "Cifrado en reposo y en tránsito verificado para respaldos y reportes, incluidas las copias externas que usted custodia.",
  },
  {
    titulo: "Retención, eliminación y recuperación",
    detalle:
      "Definir cuánto tiempo se conservan datos, respaldos y puntos de recuperación, y cómo eliminarlos de forma verificable cuando corresponda.",
  },
  {
    titulo: "Riesgos de archivos manipulados y ejecución de contenido",
    detalle:
      "Un respaldo o reporte puede venir alterado: se validan checksums y estructura, pero hace falta revisar el manejo de contenido activo en otros programas.",
  },
  {
    titulo: "Exposición accidental en mensajes, registros o nombres de archivo",
    detalle:
      "Los nombres de pacientes pueden quedar en nombres de archivo, rutas o pantallas compartidas: falta una revisión de fugas por canales colaterales.",
  },
  {
    titulo: "Dependencias y flujo de información hacia terceros",
    detalle:
      "Documentar qué librerías y componentes participan en generar, abrir o transmitir los datos y qué garantías ofrecen.",
  },
  {
    titulo: "Procedimiento ante pérdida, corrupción o acceso indebido",
    detalle:
      "Definir los pasos a seguir (a quién notificar, cómo contener, cómo reconstruir) antes de que ocurra un incidente.",
  },
];

const LIMITACIONES_ARQUITECTURA = [
  "Un JSON legible NO está cifrado: cualquiera que abra el archivo puede leer su contenido.",
  "Un identificador seudonimizado NO es anonimización automática: puede permitir reidentificación al combinarse con otras fuentes.",
  "El historial local NO es inviolable aunque la interfaz no permita editarlo: quien acceda al almacenamiento puede alterarlo.",
  "El reloj del dispositivo NO es sellado de tiempo verificable: las fechas dependen de su configuración.",
  "El responsable registrado NO es identidad autenticada: es un nombre declarado sin verificación.",
  "Los checksums detectan alteraciones pero NO constituyen firma digital ni autenticidad del autor.",
  "No se ha realizado evaluación de cumplimiento normativo (requiere revisar las fuentes aplicables).",
];

export default function TabLimites() {
  return (
    <div className="space-y-4">
      <Alert className="border-2 border-amber-400 bg-amber-50 text-amber-950">
        <ShieldAlert className="text-amber-600" />
        <AlertTitle className="font-semibold">Prototipo para pruebas</AlertTitle>
        <AlertDescription className="font-medium text-amber-900">
          Esta edición es un PROTOTIPO PARA PRUEBAS y no cuenta, por esta reforma, con validación
          clínica, normativa ni de seguridad para uso asistencial. NO debe utilizarse con datos
          identificables de pacientes reales.
        </AlertDescription>
      </Alert>

      <div className="grid gap-4 lg:grid-cols-2">
        {/* ---------- Controles implementados ---------- */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-emerald-800">
              <CheckCircle2 className="h-4 w-4" /> Controles implementados
            </CardTitle>
            <CardDescription>
              Lo que esta reforma ya hace verificablemente dentro del equipo local.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5">
              {CONTROLES_IMPLEMENTADOS.map((c) => (
                <li key={c} className="flex gap-2.5 text-sm">
                  <CheckCircle2
                    className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                    aria-hidden="true"
                  />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        {/* ---------- Controles pendientes ---------- */}
        <Card className="border shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base text-amber-800">
              <AlertTriangle className="h-4 w-4" /> Controles PENDIENTES antes de usar datos
              identificables
            </CardTitle>
            <CardDescription>
              Cada ítem debe resolverse y verificarse fuera de la aplicación antes de cualquier uso
              con pacientes reales.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {CONTROLES_PENDIENTES.map((p) => (
                <li key={p.titulo} className="flex gap-2.5 text-sm">
                  <Circle
                    className="mt-0.5 h-4 w-4 shrink-0 fill-amber-200 text-amber-600"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="font-medium">{p.titulo}</p>
                    <p className="text-muted-foreground">{p.detalle}</p>
                  </div>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      {/* ---------- Limitaciones de la arquitectura local ---------- */}
      <Card className="border shadow-sm">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base text-zinc-800">
            <MinusCircle className="h-4 w-4" /> Limitaciones de la arquitectura local
          </CardTitle>
          <CardDescription>
            Lo que esta aplicación NO puede prometer, independientemente de lo bien que funcione.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ul className="space-y-2.5">
            {LIMITACIONES_ARQUITECTURA.map((l) => (
              <li key={l} className="flex gap-2.5 text-sm">
                <MinusCircle className="mt-0.5 h-4 w-4 shrink-0 text-zinc-400" aria-hidden="true" />
                <span>{l}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <p className="rounded-md border border-zinc-300 bg-zinc-50 p-4 text-sm font-medium text-zinc-800">
        No existe un «modo de producción». Habilitar uno requiere completar la revisión pendiente.
      </p>
    </div>
  );
}
