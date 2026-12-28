"use client";

// ============================================================================
// QUINTA REFORMA — Vista "Historial y respaldos"
// ============================================================================
// Cinco pestañas: historial de cambios (solo lectura), respaldo y restauración,
// recuperación de puntos locales, reportes emitidos y límites de protección
// de datos. Cabecera común: responsable registrado (declarado, NO autenticado)
// y detección de preparaciones de restauración interrumpidas.

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Save, ShieldAlert, UserRound } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import { fmtFechaHora, PageHeader } from "@/components/iaas/shared";
import { normalizarNombreResponsable } from "./formato";
import TabAuditoria from "./tab-auditoria";
import TabRespaldo from "./tab-respaldo";
import TabRecuperacion from "./tab-recuperacion";
import TabReportes from "./tab-reportes";
import TabLimites from "./tab-limites";
import type { RespuestaMeta } from "./tipos";

export default function HistorialView() {
  const { responsable, setResponsable } = useResponsableStore();
  const [nombreEdicion, setNombreEdicion] = useState(responsable);

  // El store se hidrata desde localStorage: sincronizar el input al cargar
  useEffect(() => {
    setNombreEdicion(responsable);
  }, [responsable]);

  const { data: meta } = useQuery<RespuestaMeta>({
    queryKey: ["meta"],
    queryFn: async () => {
      const r = await fetch("/api/meta");
      if (!r.ok) throw new Error(await leerError(r));
      return r.json();
    },
  });

  const guardarResponsable = (e: React.FormEvent) => {
    e.preventDefault();
    const normalizado = normalizarNombreResponsable(nombreEdicion);
    const seAjusto = normalizado !== nombreEdicion.trim();
    if (seAjusto) setNombreEdicion(normalizado);
    setResponsable(normalizado);
    if (normalizado === "") {
      toast.success("Responsable retirado", {
        description: "Las próximas operaciones se registrarán como «(responsable no registrado)».",
      });
    } else {
      toast.success("Responsable registrado", {
        description: seAjusto
          ? `Se guardó «${normalizado}»: algunos caracteres no soportados (p. ej. rayas largas o emojis) se ajustaron.`
          : `Las próximas operaciones se registrarán a nombre de «${normalizado}».`,
      });
    }
  };

  const interrumpidas = meta?.preparacionesInterrumpidas ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Historial y respaldos"
        description="Trazabilidad del expediente: historial de cambios de solo lectura, respaldo completo descargable, restauración validada con puntos de recuperación y documentos emitidos conservados con su instantánea."
      />

      {/* ---------- Responsable registrado ---------- */}
      <Card className="border shadow-sm">
        <CardContent className="p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
            <div className="max-w-xl">
              <h2 className="flex items-center gap-2 text-sm font-semibold">
                <UserRound className="h-4 w-4 text-teal-700" /> Responsable registrado
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Nombre declarado por quien usa la aplicación. La aplicación local NO autentica identidades: este campo no
                constituye firma digital.
              </p>
              <div className="mt-2 flex items-center gap-2">
                <span className="text-xs text-muted-foreground">Nombre actual:</span>
                <Badge variant="outline" className="bg-teal-50 text-teal-800 border-teal-300">
                  {responsable.trim() === "" ? "(no registrado)" : responsable}
                </Badge>
              </div>
            </div>
            <form onSubmit={guardarResponsable} className="flex w-full max-w-sm items-end gap-2">
              <div className="flex-1 space-y-1.5">
                <Label htmlFor="responsable-nombre">Editar el nombre declarado</Label>
                <Input
                  id="responsable-nombre"
                  className="h-11"
                  value={nombreEdicion}
                  onChange={(e) => setNombreEdicion(e.target.value)}
                  placeholder="p. ej. María Gómez - Epidemióloga"
                  maxLength={120}
                  aria-describedby="responsable-nombre-ayuda"
                />
                <p id="responsable-nombre-ayuda" className="text-[11px] text-muted-foreground">
                  Los acentos del español se conservan; rayas largas, comillas tipográficas y emojis se ajustan al guardar
                  (limitación de las cabeceras HTTP).
                </p>
              </div>
              <Button type="submit" variant="outline" className="h-11 shrink-0 border-teal-300 text-teal-800 hover:bg-teal-50">
                <Save className="mr-1 h-4 w-4" /> Guardar
              </Button>
            </form>
          </div>
        </CardContent>
      </Card>

      {/* ---------- Preparaciones interrumpidas ---------- */}
      {interrumpidas.length > 0 &&
        interrumpidas.map((p, i) => (
          <Alert key={`${p.restauracionId ?? i}`} variant="destructive">
            <ShieldAlert />
            <AlertTitle>Preparación de restauración interrumpida</AlertTitle>
            <AlertDescription>
              Se detectó una preparación de restauración interrumpida el {fmtFechaHora(p.fecha)}. El conjunto de datos quedó
              completo (la transacción nunca se confirmó). Revísela antes de restaurar.
              {p.restauracionId && (
                <span className="mt-1 block font-mono text-[11px] opacity-80">restauracionId: {p.restauracionId}</span>
              )}
            </AlertDescription>
          </Alert>
        ))}

      {/* ---------- Pestañas ---------- */}
      <Tabs defaultValue="auditoria">
        <TabsList className="h-auto w-full flex-wrap justify-start gap-1 py-1">
          <TabsTrigger value="auditoria" className="min-h-[44px] px-3 text-xs sm:text-sm">
            Historial de cambios
          </TabsTrigger>
          <TabsTrigger value="respaldo" className="min-h-[44px] px-3 text-xs sm:text-sm">
            Respaldo y restauración
          </TabsTrigger>
          <TabsTrigger value="recuperacion" className="min-h-[44px] px-3 text-xs sm:text-sm">
            Recuperación
          </TabsTrigger>
          <TabsTrigger value="reportes" className="min-h-[44px] px-3 text-xs sm:text-sm">
            Reportes emitidos
          </TabsTrigger>
          <TabsTrigger value="limites" className="min-h-[44px] px-3 text-xs sm:text-sm">
            Límites de protección de datos
          </TabsTrigger>
        </TabsList>

        <TabsContent value="auditoria" className="mt-4">
          <TabAuditoria />
        </TabsContent>
        <TabsContent value="respaldo" className="mt-4">
          <TabRespaldo />
        </TabsContent>
        <TabsContent value="recuperacion" className="mt-4">
          <TabRecuperacion />
        </TabsContent>
        <TabsContent value="reportes" className="mt-4">
          <TabReportes />
        </TabsContent>
        <TabsContent value="limites" className="mt-4">
          <TabLimites />
        </TabsContent>
      </Tabs>
    </div>
  );
}
