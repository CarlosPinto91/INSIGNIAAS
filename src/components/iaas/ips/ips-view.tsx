"use client";

import {
  Button,
  Input,
  Label,
  Switch,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controles";
import { CargaResumen } from "../carga";
import { useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  Building2,
  Hospital,
  Loader2,
  MoreHorizontal,
  Pencil,
  Plus,
  Power,
  Save,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import {
  leerConfirmacion,
  fetchAudit,
  leerError,
  useResponsableStore,
} from "@/hooks/cliente-audit";
import { EmptyState, PageHeader, StatCard } from "@/components/iaas/shared";
import { labelCaracterIps, labelNivelIps, type IpsItem } from "../casos/tipos";

interface IpsFormState {
  codigo: string;
  nombre: string;
  municipio: string;
  departamento: string;
  nivel: string;
  caracter: string;
  tieneUci: boolean;
}

function estadoInicial(ips: IpsItem | null): IpsFormState {
  return {
    codigo: ips?.codigo ?? "",
    nombre: ips?.nombre ?? "",
    municipio: ips?.municipio ?? "",
    departamento: ips?.departamento ?? "Meta",
    nivel: ips?.nivel ?? "NIVEL_1",
    caracter: ips?.caracter ?? "PUBLICO",
    tieneUci: ips?.tieneUci ?? false,
  };
}

export default function IpsView() {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();

  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [ipsEditar, setIpsEditar] = useState<IpsItem | null>(null);
  // Cambio de estado (activo/inactivo: campo sensible) y baja de la IPS, con motivo
  const [ipsEstado, setIpsEstado] = useState<IpsItem | null>(null);
  const [ipsBaja, setIpsBaja] = useState<IpsItem | null>(null);

  const {
    data: ipsList,
    isLoading,
    error,
  } = useQuery<IpsItem[]>({
    queryKey: ["ips"],
    queryFn: async () => {
      const r = await fetch("/api/ips");
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.error ?? "Error consultando las IPS");
      return data as IpsItem[];
    },
  });

  const cambiarEstadoMut = useMutation({
    mutationFn: async ({
      ips,
      activo,
      motivo,
    }: {
      ips: IpsItem;
      activo: boolean;
      motivo: string;
    }) => {
      const r = await fetchAudit(`/api/ips/${ips.id}`, "PUT", {
        responsable,
        motivo,
        body: {
          codigo: ips.codigo,
          nombre: ips.nombre,
          municipio: ips.municipio,
          departamento: ips.departamento,
          nivel: ips.nivel,
          caracter: ips.caracter,
          tieneUci: ips.tieneUci,
          activo,
        },
      });
      return leerConfirmacion(r);
    },
    onSuccess: (_d, vars) => {
      toast.success(vars.activo ? "IPS activada" : "IPS desactivada");
      setIpsEstado(null);
      queryClient.invalidateQueries({ queryKey: ["ips"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => {
      setIpsEstado(null);
      toast.error(e.message);
    },
  });

  const eliminarMut = useMutation({
    mutationFn: async ({ id, motivo }: { id: string; motivo: string }) => {
      const r = await fetchAudit(`/api/ips/${id}`, "DELETE", { responsable, motivo });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as { eliminada?: boolean; desactivada?: boolean; message?: string };
    },
    onSuccess: (data) => {
      if (data.desactivada) {
        toast.info(
          data.message ?? "La IPS tiene datos asociados; se desactivó en lugar de eliminarse.",
        );
      } else {
        toast.success("IPS eliminada correctamente");
      }
      setIpsBaja(null);
      queryClient.invalidateQueries({ queryKey: ["ips"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const lista = ipsList ?? [];
  const stats = {
    total: lista.length,
    activas: lista.filter((i) => i.activo).length,
    conUci: lista.filter((i) => i.tieneUci && i.activo).length,
    brotes: lista.reduce((acc, i) => acc + (i._count?.brotes ?? 0), 0),
  };

  function abrirCreacion() {
    setIpsEditar(null);
    setDialogoAbierto(true);
  }

  function abrirEdicion(ips: IpsItem) {
    setIpsEditar(ips);
    setDialogoAbierto(true);
  }

  const renderTablaInstituciones = () => (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {lista.map((ips) => (
        <Card key={ips.id} className={cn("flex flex-col", !ips.activo && "opacity-75")}>
          <CardContent className="p-4 sm:p-5 flex-1 flex flex-col">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="font-medium leading-tight text-foreground">{ips.nombre}</p>
                <p className="font-mono text-xs text-muted-foreground mt-1">{ips.codigo}</p>
                <p className="text-xs text-muted-foreground mt-1.5">
                  {[ips.municipio, ips.departamento].filter(Boolean).join(", ") || "Sin municipio"}
                </p>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0"
                    aria-label={`Acciones para ${ips.nombre}`}
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  <DropdownMenuItem onSelect={() => abrirEdicion(ips)}>
                    <Pencil className="mr-2 h-4 w-4" /> Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => setIpsEstado(ips)}>
                    <Power className="mr-2 h-4 w-4" /> {ips.activo ? "Desactivar" : "Activar"}
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-rose-700 focus:text-rose-700 focus:bg-rose-50"
                    onSelect={() => setIpsBaja(ips)}
                  >
                    <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>

            <div className="flex flex-wrap gap-1.5 mt-3">
              <Badge variant="outline" className="bg-zinc-100 text-zinc-700 border-zinc-200">
                {labelNivelIps(ips.nivel) || "Nivel sin definir"}
              </Badge>
              <Badge
                variant="outline"
                className={
                  ips.caracter === "PUBLICO"
                    ? "bg-teal-50 text-teal-700 border-teal-300"
                    : ips.caracter === "PRIVADO"
                      ? "bg-orange-50 text-orange-700 border-orange-300"
                      : "bg-zinc-100 text-zinc-600 border-zinc-300"
                }
              >
                {labelCaracterIps(ips.caracter) || "Carácter sin definir"}
              </Badge>
              {ips.tieneUci && (
                <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-300">
                  UCI
                </Badge>
              )}
              {!ips.activo && (
                <Badge variant="outline" className="bg-zinc-50 text-zinc-500 border-zinc-300">
                  Inactiva
                </Badge>
              )}
            </div>

            <p className="text-xs text-muted-foreground mt-auto pt-4">
              <span className="font-medium text-foreground">{ips._count?.brotes ?? 0}</span> brotes
              · <span className="font-medium text-foreground">{ips._count?.casos ?? 0}</span> casos
            </p>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  return (
    <div>
      <PageHeader
        title="Instituciones (IPS)"
        description="UPGD del territorio bajo vigilancia de brotes IAAS."
      >
        <Button className="bg-teal-600 hover:bg-teal-700" onClick={abrirCreacion}>
          <Plus className="mr-2 h-4 w-4" /> Nueva IPS
        </Button>
      </PageHeader>

      {/* Resumen */}
      <div className="grid gap-4 grid-cols-2 lg:grid-cols-4 mb-4">
        {isLoading ? (
          <CargaResumen />
        ) : (
          <>
            <StatCard
              titulo="Total IPS"
              valor={stats.total}
              detalle="Registradas en el territorio"
              icono={<Hospital className="h-5 w-5" />}
              tono="teal"
            />
            <StatCard
              titulo="IPS activas"
              valor={stats.activas}
              detalle="En vigilancia actual"
              icono={<Hospital className="h-5 w-5" />}
              tono="emerald"
            />
            <StatCard
              titulo="Con UCI"
              valor={stats.conUci}
              detalle="Servicios de cuidado intensivo"
              icono={<Building2 className="h-5 w-5" />}
              tono="amber"
            />
            <StatCard
              titulo="Brotes acumulados"
              valor={stats.brotes}
              detalle="Histórico en todas las IPS"
              icono={<Building2 className="h-5 w-5" />}
              tono="zinc"
            />
          </>
        )}
      </div>

      {/* Listado */}
      {error ? (
        <EmptyState
          titulo="No fue posible cargar las IPS"
          descripcion={
            error instanceof Error ? error.message : "Verifique la conexión con el servidor."
          }
        />
      ) : isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[...Array(6)].map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : lista.length === 0 ? (
        <EmptyState
          titulo="Aún no hay instituciones registradas"
          descripcion="Registre las UPGD del territorio para poder asociar brotes y casos de IAAS."
          icono={<Hospital className="h-10 w-10" />}
          accion={
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={abrirCreacion}>
              <Plus className="mr-2 h-4 w-4" /> Registrar primera IPS
            </Button>
          }
        />
      ) : (
        renderTablaInstituciones()
      )}

      {/* Diálogo de creación / edición (el cuerpo se remonta al abrir para reiniciar el estado) */}
      <IpsFormDialogo
        abierto={dialogoAbierto}
        ips={ipsEditar}
        onCerrar={() => setDialogoAbierto(false)}
      />

      {/* Cambio de estado (campo sensible): motivo antes del envío */}
      <DialogoMotivo
        open={ipsEstado !== null}
        onOpenChange={(o) => !o && setIpsEstado(null)}
        titulo={ipsEstado?.activo ? "Desactivar la IPS" : "Activar la IPS"}
        descripcion={
          ipsEstado?.activo
            ? "La IPS saldrá de la vigilancia activa. El histórico de brotes y casos asociados se conserva íntegro."
            : "La IPS volverá a la vigilancia activa del territorio."
        }
        textoBoton={ipsEstado?.activo ? "Desactivar IPS" : "Activar IPS"}
        cargando={cambiarEstadoMut.isPending}
        onConfirmar={(motivo) => {
          if (ipsEstado)
            cambiarEstadoMut.mutate({ ips: ipsEstado, activo: !ipsEstado.activo, motivo });
        }}
      />

      {/* Baja de la IPS: motivo obligatorio */}
      <DialogoMotivo
        open={ipsBaja !== null}
        onOpenChange={(o) => !o && setIpsBaja(null)}
        titulo="Baja de la IPS"
        descripcion={
          "Si la IPS tiene brotes o casos asociados se desactivará (baja trazable) para preservar el histórico de la vigilancia; solo se elimina físicamente si no tiene datos asociados."
        }
        textoBoton="Confirmar baja"
        tonoBoton="destructive"
        cargando={eliminarMut.isPending}
        onConfirmar={(motivo) => {
          if (ipsBaja) eliminarMut.mutate({ id: ipsBaja.id, motivo });
        }}
      />
    </div>
  );
}

// ---------- Diálogo de formulario ----------

function IpsFormDialogo({
  abierto,
  ips,
  onCerrar,
}: {
  abierto: boolean;
  ips: IpsItem | null;
  onCerrar: () => void;
}) {
  return (
    <Dialog open={abierto} onOpenChange={(o) => !o && onCerrar()}>
      <DialogContent className="sm:max-w-lg">
        <IpsFormCuerpo
          key={`${abierto ? "abierto" : "cerrado"}-${ips?.id ?? "nueva"}`}
          ips={ips}
          onCerrar={onCerrar}
        />
      </DialogContent>
    </Dialog>
  );
}

function IpsFormCuerpo({ ips, onCerrar }: { ips: IpsItem | null; onCerrar: () => void }) {
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();
  const [form, setForm] = useState<IpsFormState>(estadoInicial(ips));

  function set<K extends keyof IpsFormState>(campo: K, valor: IpsFormState[K]) {
    setForm((f) => ({ ...f, [campo]: valor }));
  }

  const guardarMut = useMutation({
    mutationFn: async () => {
      const payload = {
        codigo: form.codigo.trim(),
        nombre: form.nombre.trim(),
        municipio: form.municipio.trim(),
        departamento: form.departamento.trim() || "Meta",
        nivel: form.nivel,
        caracter: form.caracter,
        tieneUci: form.tieneUci,
        ...(ips ? { activo: ips.activo } : {}),
      };
      const url = ips ? `/api/ips/${ips.id}` : "/api/ips";
      const r = await fetchAudit(url, ips ? "PUT" : "POST", { responsable, body: payload });
      return leerConfirmacion(r);
    },
    onSuccess: () => {
      toast.success(ips ? "IPS actualizada correctamente" : "IPS registrada correctamente");
      queryClient.invalidateQueries({ queryKey: ["ips"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      onCerrar();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function manejarSubmit(e: FormEvent) {
    e.preventDefault();
    if (!form.codigo.trim()) {
      toast.error("El código de la IPS es obligatorio");
      return;
    }
    if (!form.nombre.trim()) {
      toast.error("El nombre de la IPS es obligatorio");
      return;
    }
    guardarMut.mutate();
  }

  return (
    <>
      <DialogHeader className="text-left">
        <DialogTitle>{ips ? "Editar IPS" : "Nueva IPS"}</DialogTitle>
        <DialogDescription>
          Datos de la Unidad Notificadora / UPGD del territorio. Los campos con asterisco son
          obligatorios.
        </DialogDescription>
      </DialogHeader>
      <form onSubmit={manejarSubmit} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="ips-codigo">
              Código <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="ips-codigo"
              value={form.codigo}
              onChange={(e) => set("codigo", e.target.value)}
              placeholder="Código REPS / Sistema de vigilancia"
              className="font-mono"
              maxLength={30}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ips-nombre">
              Nombre <span className="text-rose-600">*</span>
            </Label>
            <Input
              id="ips-nombre"
              value={form.nombre}
              onChange={(e) => set("nombre", e.target.value)}
              placeholder="Nombre de la institución"
              maxLength={160}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ips-municipio">Municipio</Label>
            <Input
              id="ips-municipio"
              value={form.municipio}
              onChange={(e) => set("municipio", e.target.value)}
              placeholder="Ej. Villavicencio"
              maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ips-departamento">Departamento</Label>
            <Input
              id="ips-departamento"
              value={form.departamento}
              onChange={(e) => set("departamento", e.target.value)}
              placeholder="Meta"
              maxLength={80}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ips-nivel">Nivel de atención</Label>
            <Select value={form.nivel} onValueChange={(v) => set("nivel", v)}>
              <SelectTrigger id="ips-nivel" className="w-full">
                <SelectValue placeholder="Nivel" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="NIVEL_1">Nivel 1</SelectItem>
                <SelectItem value="NIVEL_2">Nivel 2</SelectItem>
                <SelectItem value="NIVEL_3">Nivel 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ips-caracter">Carácter</Label>
            <Select value={form.caracter} onValueChange={(v) => set("caracter", v)}>
              <SelectTrigger id="ips-caracter" className="w-full">
                <SelectValue placeholder="Carácter" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="PUBLICO">Público</SelectItem>
                <SelectItem value="PRIVADO">Privado</SelectItem>
                <SelectItem value="MIXTO">Mixto</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="flex items-center justify-between rounded-lg border p-3">
          <div>
            <Label htmlFor="ips-uci" className="text-sm font-medium">
              Cuenta con UCI
            </Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              Unidad de cuidados intensivos propia o referida
            </p>
          </div>
          <Switch
            id="ips-uci"
            checked={form.tieneUci}
            onCheckedChange={(v) => set("tieneUci", v)}
          />
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={onCerrar}
            disabled={guardarMut.isPending}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            className="bg-teal-600 hover:bg-teal-700"
            disabled={guardarMut.isPending}
          >
            {guardarMut.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Guardando…
              </>
            ) : (
              <>
                <Save className="mr-2 h-4 w-4" /> {ips ? "Guardar cambios" : "Registrar IPS"}
              </>
            )}
          </Button>
        </DialogFooter>
      </form>
    </>
  );
}
