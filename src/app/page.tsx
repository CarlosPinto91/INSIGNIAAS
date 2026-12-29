"use client";

import { useEffect, useState } from "react";
import dynamicImport from "next/dynamic";
import { useQuery, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Activity,
  LayoutDashboard,
  Biohazard,
  Users,
  FileUp,
  BellRing,
  BarChart3,
  Hospital,
  Menu,
  ShieldAlert,
  ArchiveRestore,
} from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { useUiStore, type Vista } from "@/hooks/ui-store";
import { VistaCargando, fmtFechaLarga } from "@/components/iaas/shared";
import AsistenteIA from "@/components/iaas/asistente/asistente-panel";

const cargando = () => <VistaCargando />;

const DashboardView = dynamicImport(() => import("@/components/iaas/dashboard/dashboard-view"), {
  loading: cargando,
});
const BrotesView = dynamicImport(() => import("@/components/iaas/brotes/brotes-view"), {
  loading: cargando,
});
const CasosView = dynamicImport(() => import("@/components/iaas/casos/casos-view"), {
  loading: cargando,
});
const ImportView = dynamicImport(() => import("@/components/iaas/import/import-view"), {
  loading: cargando,
});
const AlertasView = dynamicImport(() => import("@/components/iaas/alertas/alertas-view"), {
  loading: cargando,
});
const IndicadoresView = dynamicImport(
  () => import("@/components/iaas/indicadores/indicadores-view"),
  { loading: cargando },
);
const IpsView = dynamicImport(() => import("@/components/iaas/ips/ips-view"), {
  loading: cargando,
});
const HistorialView = dynamicImport(() => import("@/components/iaas/historial/historial-view"), {
  loading: cargando,
});

const NAVEGACION: { id: Vista; etiqueta: string; icono: React.ElementType; descripcion: string }[] =
  [
    {
      id: "dashboard",
      etiqueta: "Panel principal",
      icono: LayoutDashboard,
      descripcion: "Resumen general de la vigilancia",
    },
    {
      id: "brotes",
      etiqueta: "Brotes",
      icono: Biohazard,
      descripcion: "Investigación de brotes de IAAS",
    },
    {
      id: "casos",
      etiqueta: "Casos IAAS",
      icono: Users,
      descripcion: "Matriz de caracterización de casos",
    },
    {
      id: "importar",
      etiqueta: "Importar del sistema de vigilancia",
      icono: FileUp,
      descripcion: "Carga de archivos del evento",
    },
    {
      id: "alertas",
      etiqueta: "Alertas",
      icono: BellRing,
      descripcion: "Plazos y vencimientos del protocolo",
    },
    {
      id: "indicadores",
      etiqueta: "Indicadores",
      icono: BarChart3,
      descripcion: "Análisis de la vigilancia",
    },
    { id: "ips", etiqueta: "IPS", icono: Hospital, descripcion: "Instituciones del territorio" },
    {
      id: "historial",
      etiqueta: "Historial y respaldos",
      icono: ArchiveRestore,
      descripcion: "Trazabilidad, respaldos y restauración del expediente",
    },
  ];

function ContenidoApp() {
  const { vista } = useUiStore();

  switch (vista) {
    case "brotes":
      return <BrotesView />;
    case "casos":
      return <CasosView />;
    case "importar":
      return <ImportView />;
    case "alertas":
      return <AlertasView />;
    case "indicadores":
      return <IndicadoresView />;
    case "ips":
      return <IpsView />;
    case "historial":
      return <HistorialView />;
    default:
      return <DashboardView />;
  }
}

function MenuNavegacion({ alNavegar }: { alNavegar?: () => void }) {
  const { vista, setVista } = useUiStore();
  const { data: alertasData } = useQuery({
    queryKey: ["alertas-resumen"],
    queryFn: async () => {
      const r = await fetch("/api/alertas");
      if (!r.ok) throw new Error("Error consultando alertas");
      return r.json();
    },
    refetchInterval: 60000,
  });
  const criticas = alertasData?.resumen?.criticas ?? 0;

  return (
    <nav className="flex flex-col gap-1 p-3" aria-label="Navegación principal">
      {NAVEGACION.map((item) => {
        const activo = vista === item.id;
        const Icono = item.icono;
        return (
          <button
            key={item.id}
            onClick={() => {
              setVista(item.id);
              alNavegar?.();
            }}
            className={cn(
              "flex items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors min-h-[44px]",
              activo
                ? "bg-teal-600 text-white shadow-sm"
                : "text-muted-foreground hover:bg-teal-50 hover:text-teal-800",
            )}
            aria-current={activo ? "page" : undefined}
          >
            <Icono className="h-4.5 w-4.5 shrink-0" style={{ width: 18, height: 18 }} />
            <span className="flex-1">{item.etiqueta}</span>
            {item.id === "alertas" && criticas > 0 && (
              <Badge className="bg-rose-600 hover:bg-rose-600 border-rose-600 text-white h-5 min-w-5 px-1.5 text-[11px]">
                {criticas}
              </Badge>
            )}
          </button>
        );
      })}
    </nav>
  );
}

export default function Home() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15000, retry: 1, refetchOnWindowFocus: false },
        },
      }),
  );
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    document.title = "INSIGNIAAS · Gestión y Control de brotes de IAAS";
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <div className="min-h-screen flex flex-col bg-muted/40">
        {/* Encabezado */}
        <header className="sticky top-0 z-40 border-b bg-white/95 backdrop-blur supports-[backdrop-filter]:bg-white/80">
          <div className="mx-auto max-w-[1400px] flex h-16 items-center gap-3 px-4 lg:px-6">
            <Sheet open={menuAbierto} onOpenChange={setMenuAbierto}>
              <SheetTrigger asChild>
                <Button
                  variant="outline"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Abrir menú de navegación"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-72 p-0">
                <SheetHeader className="border-b pb-3">
                  <SheetTitle className="flex items-center gap-2 text-teal-800">
                    <ShieldAlert className="h-5 w-5" /> INSIGNIAAS
                  </SheetTitle>
                </SheetHeader>
                <MenuNavegacion alNavegar={() => setMenuAbierto(false)} />
              </SheetContent>
            </Sheet>

            <div className="flex items-center gap-3 min-w-0">
              <div className="rounded-lg bg-teal-600 p-2 text-white shrink-0" aria-hidden="true">
                <Activity className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold leading-tight text-foreground truncate">INSIGNIAAS</p>
                <p className="text-xs text-muted-foreground hidden sm:block leading-tight">
                  Investigación y seguimiento de brotes de IAAS · Instancia local
                </p>
              </div>
            </div>

            <div className="ml-auto hidden md:block text-right">
              <p className="text-xs text-muted-foreground">
                Equipo de vigilancia epidemiológica territorial
              </p>
              <p className="text-sm font-medium text-foreground">{fmtFechaLarga(new Date())}</p>
            </div>
          </div>
        </header>

        {/* Cuerpo */}
        <div className="flex flex-1 mx-auto w-full max-w-[1400px]">
          <aside
            className="hidden lg:block w-64 shrink-0 border-r bg-white"
            aria-label="Barra lateral"
          >
            <MenuNavegacion />
            <div className="mx-3 mt-2 rounded-lg border border-teal-200 bg-teal-50/60 p-3 text-xs text-teal-900 leading-relaxed">
              <p className="font-semibold mb-1">Flujo de notificación</p>
              UPGD → Municipal → Departamental → INS
            </div>
          </aside>

          <main className="flex-1 min-w-0">
            <div className="p-4 sm:p-6 lg:p-8">
              <ContenidoApp />
            </div>
          </main>
        </div>

        {/* Asistente IA de ayuda (botón flotante + panel de conversación) */}
        <AsistenteIA />

        {/* Pie de página fijo al fondo */}
        <footer className="mt-auto border-t bg-white">
          <div className="mx-auto max-w-[1400px] px-4 py-3 flex flex-col sm:flex-row items-center justify-between gap-1 text-xs text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">INSIGNIAAS</span> · Uso interno del
              equipo de vigilancia epidemiológica · Datos con información sensible de pacientes
            </p>
            <p className="text-center sm:text-right">
              Basado en el Protocolo de Vigilancia en Salud Pública "Brotes de IAAS" — INS, versión
              02 (2024)
              <span className="block text-amber-700">
                Prototipo para pruebas — sin validación clínica, normativa ni de seguridad para uso
                asistencial
              </span>
            </p>
          </div>
        </footer>
      </div>
    </QueryClientProvider>
  );
}
