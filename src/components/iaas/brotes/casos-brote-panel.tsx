"use client";

// Tabla de casos vinculados al brote (matriz de caracterización, Anexo 1):
// vínculo de casos existentes, creación manual, edición y desvinculación.
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Info, Archive, Link2, Loader2, MoreVertical, Pencil, Plus, Search, UserPlus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { labelDiagnosticoIaas } from "@/lib/iaas/constants";
import {
  BadgeClasificacion,
  BadgeEstadoPaciente,
  EmptyState,
  fmtFecha,
} from "@/components/iaas/shared";
import { apiGet, type BroteDetalle, type CasoBrote } from "./tipos";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import BroteCasoDialog from "./brote-caso-dialog";

function edadTexto(caso: CasoBrote): string {
  if (caso.edad == null) return "—";
  const unidad =
    caso.unidadEdad === "MESES" ? "m" : caso.unidadEdad === "DIAS" ? "d" : "a";
  return `${caso.edad} ${unidad}`;
}

export default function CasosBrotePanel({ brote }: { brote: BroteDetalle }) {
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const clave = ["brote", brote.id] as const;

  const [dialogoCaso, setDialogoCaso] = useState(false);
  const [casoEditando, setCasoEditando] = useState<CasoBrote | null>(null);
  const [dialogoVincular, setDialogoVincular] = useState(false);
  const [busqueda, setBusqueda] = useState("");
  const [busquedaDebounce, setBusquedaDebounce] = useState("");
  // Operación sensible pendiente de confirmar con motivo (vínculo / desvinculación / anulación)
  const [pendiente, setPendiente] = useState<
    { tipo: "vincular" | "desvincular" | "anular"; caso: CasoBrote } | null
  >(null);

  // Debounce de la búsqueda de casos disponibles
  useEffect(() => {
    const t = setTimeout(() => setBusquedaDebounce(busqueda), 350);
    return () => clearTimeout(t);
  }, [busqueda]);

  const { data: disponibles, isLoading: cargandoDisponibles } = useQuery<CasoBrote[]>({
    queryKey: ["casos-disponibles", busquedaDebounce],
    queryFn: () =>
      apiGet<CasoBrote[]>(`/api/casos?sinBrote=true&q=${encodeURIComponent(busquedaDebounce)}`),
    enabled: dialogoVincular,
  });

  const invalidar = () => {
    qc.invalidateQueries({ queryKey: clave });
    qc.invalidateQueries({ queryKey: ["brotes"] });
    qc.invalidateQueries({ queryKey: ["casos"] });
    qc.invalidateQueries({ queryKey: ["casos-disponibles"] });
    qc.invalidateQueries({ queryKey: ["alertas"] });
  };

  // La pertenencia al brote es un campo sensible: el PUT viaja con su motivo
  const vincular = useMutation({
    mutationFn: async ({ caso, motivo }: { caso: CasoBrote; motivo: string }) => {
      const r = await fetchAudit(`/api/casos/${caso.id}`, "PUT", {
        responsable,
        motivo,
        body: { ...caso, broteId: brote.id },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: (_d, vars) => {
      toast.success("Caso vinculado al brote", { description: `${vars.caso.nombres} ${vars.caso.apellidos ?? ""}` });
      setPendiente(null);
      invalidar();
    },
    onError: (e: Error) => {
      setPendiente(null);
      toast.error(e.message);
    },
  });

  const desvincular = useMutation({
    mutationFn: async ({ caso, motivo }: { caso: CasoBrote; motivo: string }) => {
      const r = await fetchAudit(`/api/casos/${caso.id}`, "PUT", {
        responsable,
        motivo,
        body: { ...caso, broteId: null },
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: () => {
      toast.success("Caso desvinculado del brote");
      setPendiente(null);
      invalidar();
    },
    onError: (e: Error) => {
      setPendiente(null);
      toast.error(e.message);
    },
  });

  // Anulación (baja lógica trazable): conserva historial, UDA y reportes emitidos
  const anular = useMutation({
    mutationFn: async ({ caso, motivo }: { caso: CasoBrote; motivo: string }) => {
      const r = await fetchAudit(`/api/casos/${caso.id}`, "DELETE", { responsable, motivo });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as { anulado?: boolean; aviso?: string };
    },
    onSuccess: (data) => {
      toast.success("Caso retirado del conjunto activo", { description: data?.aviso });
      setPendiente(null);
      invalidar();
    },
    onError: (e: Error) => {
      setPendiente(null);
      toast.error(e.message);
    },
  });

  const abrirCrear = () => {
    setCasoEditando(null);
    setDialogoCaso(true);
  };

  const abrirEditar = (caso: CasoBrote) => {
    setCasoEditando(caso);
    setDialogoCaso(true);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {brote.casos.length === 0
            ? "Aún no hay casos vinculados a este brote."
            : `${brote.casos.length} ${brote.casos.length === 1 ? "caso vinculado" : "casos vinculados"} — matriz de caracterización (Anexo 1).`}
        </p>
        <div className="flex flex-wrap gap-2 shrink-0">
          <Button variant="outline" onClick={() => setDialogoVincular(true)}>
            <UserPlus className="mr-2 h-4 w-4" /> Agregar caso existente
          </Button>
          <Button className="bg-teal-600 hover:bg-teal-700" onClick={abrirCrear}>
            <Plus className="mr-2 h-4 w-4" /> Crear caso
          </Button>
        </div>
      </div>

      {brote.casos.length === 0 ? (
        <EmptyState
          titulo="Sin casos en el brote"
          descripcion="Vincule casos existentes del sistema de vigilancia o registre un caso nuevo para iniciar la búsqueda sistemática de casos (componente 6 de la investigación)."
          accion={
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={abrirCrear}>
              <Plus className="mr-2 h-4 w-4" /> Crear caso
            </Button>
          }
        />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Paciente</TableHead>
                <TableHead className="hidden sm:table-cell">Edad / sexo</TableHead>
                <TableHead className="hidden lg:table-cell">Servicio</TableHead>
                <TableHead className="hidden md:table-cell">Microorganismo</TableHead>
                <TableHead className="hidden lg:table-cell">Diagnóstico IAAS</TableHead>
                <TableHead>Clasificación</TableHead>
                <TableHead className="hidden xl:table-cell">Inicio síntomas</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {brote.casos.map((caso) => (
                <TableRow key={caso.id} className="cursor-pointer hover:bg-teal-50/40" onClick={() => abrirEditar(caso)}>
                  <TableCell>
                    <p className="font-medium text-sm">
                      {caso.nombres} {caso.apellidos ?? ""}
                    </p>
                    <p className="text-xs text-muted-foreground">{caso.numeroDocumento ?? "Sin documento"}</p>
                    {(caso.esCasoIndice || caso.esCasoPrimario) && (
                      <div className="flex flex-wrap gap-1 mt-1">
                        {caso.esCasoIndice && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                            Caso índice
                          </Badge>
                        )}
                        {caso.esCasoPrimario && !caso.esCasoIndice && (
                          <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                            Caso primario
                          </Badge>
                        )}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm">
                    {edadTexto(caso)} · {caso.sexo ?? "—"}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell text-sm">{caso.servicioDiagnostico ?? "—"}</TableCell>
                  <TableCell className="hidden md:table-cell text-sm">{caso.microorganismo ?? "En estudio"}</TableCell>
                  <TableCell className="hidden lg:table-cell text-sm">{labelDiagnosticoIaas(caso.diagnosticoIaas) || "—"}</TableCell>
                  <TableCell>
                    <BadgeClasificacion tipo={caso.tipoClasificacion} />
                  </TableCell>
                  <TableCell className="hidden xl:table-cell text-sm">{fmtFecha(caso.fechaInicioSintomas)}</TableCell>
                  <TableCell>
                    <BadgeEstadoPaciente estado={caso.estadoPaciente} />
                  </TableCell>
                  <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label="Acciones del caso">
                          <MoreVertical className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        <DropdownMenuItem onClick={() => abrirEditar(caso)}>
                          <Pencil className="mr-2 h-4 w-4" /> Editar
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          onClick={() => setPendiente({ tipo: "desvincular", caso })}
                          disabled={desvincular.isPending}
                        >
                          <Link2 className="mr-2 h-4 w-4" /> Desvincular del brote
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="text-rose-700 focus:text-rose-700"
                          onClick={() => setPendiente({ tipo: "anular", caso })}
                        >
                          <Archive className="mr-2 h-4 w-4" /> Anular caso (baja trazable)
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <p className="text-xs text-muted-foreground flex items-start gap-1.5">
        <Info className="h-3.5 w-3.5 mt-0.5 shrink-0" />
        Los casos fallecidos requieren Unidad de Análisis (ver pestaña Muertes).
      </p>

      {/* Diálogo crear / editar caso */}
      {dialogoCaso && (
        <BroteCasoDialog
          key={casoEditando?.id ?? "nuevo"}
          open={dialogoCaso}
          onOpenChange={setDialogoCaso}
          brote={brote}
          caso={casoEditando}
        />
      )}

      {/* Diálogo vincular caso existente */}
      <Dialog open={dialogoVincular} onOpenChange={setDialogoVincular}>
        <DialogContent className="max-w-xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Agregar caso existente</DialogTitle>
            <DialogDescription>
              Busque entre los casos registrados sin brote (p. ej., importados del sistema de vigilancia) y vincúlelos a {brote.codigo}.
            </DialogDescription>
          </DialogHeader>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Buscar por nombre, documento o microorganismo…"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              aria-label="Buscar casos disponibles"
              autoFocus
            />
          </div>
          <div className="max-h-80 overflow-y-auto space-y-2 pr-1">
            {cargandoDisponibles ? (
              [...Array(3)].map((_, i) => <Skeleton key={i} className="h-16" />)
            ) : !disponibles || disponibles.length === 0 ? (
              <EmptyState
                titulo="No hay casos disponibles"
                descripcion={
                  busqueda
                    ? "Ningún caso sin brote coincide con la búsqueda."
                    : "No hay casos sin brote registrados. Importe casos del sistema de vigilancia o créelos desde el módulo de casos."
                }
              />
            ) : (
              disponibles.map((caso) => (
                <div
                  key={caso.id}
                  className="flex items-center justify-between gap-3 rounded-lg border p-3 hover:border-teal-300 hover:bg-teal-50/30 transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">
                      {caso.nombres} {caso.apellidos ?? ""}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {caso.numeroDocumento ?? "Sin documento"}
                      {caso.ips ? ` · ${caso.ips.nombre}` : ""}
                      {caso.microorganismo ? ` · ${caso.microorganismo}` : ""}
                    </p>
                    <div className="mt-1">
                      <BadgeClasificacion tipo={caso.tipoClasificacion} />
                    </div>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    className="border-teal-300 text-teal-700 hover:bg-teal-50 shrink-0"
                    onClick={() => setPendiente({ tipo: "vincular", caso })}
                    disabled={(vincular.isPending && vincular.variables?.caso.id === caso.id) || pendiente !== null}
                  >
                    {vincular.isPending && vincular.variables?.caso.id === caso.id ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Link2 className="mr-2 h-4 w-4" />
                    )}
                    Vincular
                  </Button>
                </div>
              ))
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Confirmación con motivo de la operación sensible pendiente */}
      <DialogoMotivo
        open={pendiente !== null}
        onOpenChange={(v) => !v && setPendiente(null)}
        titulo={
          pendiente?.tipo === "vincular"
            ? "Motivo del vínculo al brote"
            : pendiente?.tipo === "desvincular"
              ? "Motivo de la desvinculación del brote"
              : "Anular caso del conjunto activo"
        }
        descripcion={
          pendiente?.tipo === "vincular"
            ? `La pertenencia al brote ${brote.codigo} es información sensible: registre por qué el caso de ${pendiente.caso.nombres} entra a la investigación.`
            : pendiente?.tipo === "desvincular"
              ? `El caso de ${pendiente?.caso.nombres ?? ""} quedará como caso individual; la salida de la investigación queda registrada con su motivo.`
              : `Se retira del conjunto activo el caso de ${pendiente?.caso.nombres ?? ""}. Es una baja lógica trazable: el historial, la UDA y los reportes emitidos se conservan.`
        }
        textoBoton={
          pendiente?.tipo === "vincular"
            ? "Vincular con motivo"
            : pendiente?.tipo === "desvincular"
              ? "Desvincular con motivo"
              : "Anular caso"
        }
        tonoBoton={pendiente?.tipo === "anular" ? "destructive" : "default"}
        cargando={vincular.isPending || desvincular.isPending || anular.isPending}
        onConfirmar={(motivo) => {
          if (!pendiente) return;
          if (pendiente.tipo === "vincular") vincular.mutate({ caso: pendiente.caso, motivo });
          else if (pendiente.tipo === "desvincular") desvincular.mutate({ caso: pendiente.caso, motivo });
          else anular.mutate({ caso: pendiente.caso, motivo });
        }}
      />
    </div>
  );
}
