"use client";

// Panel de medidas de prevención y control del brote (bundles del protocolo).
import { cloneElement, isValidElement, useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Loader2, MoreVertical, Pencil, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { CATEGORIAS_MEDIDA, ESTADOS_MEDIDA, labelCategoriaMedida } from "@/lib/iaas/constants";
import { EmptyState, fmtFecha } from "@/components/iaas/shared";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { cabecerasAudit, fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import { fechaInput, SIN_VALOR, type Medida } from "./tipos";

const CLASES_ESTADO: Record<string, string> = {
  PLANIFICADA: "bg-zinc-100 text-zinc-700 border-zinc-300",
  IMPLEMENTADA: "bg-teal-50 text-teal-700 border-teal-300",
  EN_SEGUIMIENTO: "bg-amber-50 text-amber-700 border-amber-300",
  FINALIZADA: "bg-emerald-50 text-emerald-700 border-emerald-300",
};

const EFECTIVIDADES = [
  { value: "EFECTIVA", label: "Efectiva" },
  { value: "PARCIAL", label: "Parcial" },
  { value: "SIN_EVALUAR", label: "Sin evaluar" },
];

interface FormState {
  categoria: string;
  descripcion: string;
  responsable: string;
  fechaInicio: string;
  fechaFin: string;
  estado: string;
  efectividad: string;
}

function Campo({
  label,
  requerido,
  children,
  className,
}: {
  label: string;
  requerido?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const id = useId();
  const esSelect = isValidElement(children) && children.type === Select;
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label htmlFor={esSelect ? undefined : id} className="text-xs font-medium text-muted-foreground">
        {label}
        {requerido && <span className="text-rose-600 ml-0.5">*</span>}
      </Label>
      {isValidElement(children)
        ? cloneElement(children as React.ReactElement<{ id?: string }>, { id })
        : children}
    </div>
  );
}

const VACIO: FormState = {
  categoria: SIN_VALOR,
  descripcion: "",
  responsable: "",
  fechaInicio: "",
  fechaFin: "",
  estado: "PLANIFICADA",
  efectividad: SIN_VALOR,
};

export default function MedidasPanel({ broteId, medidas }: { broteId: string; medidas: Medida[] }) {
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [editando, setEditando] = useState<Medida | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  const [eliminando, setEliminando] = useState<Medida | null>(null);

  const clave = ["brote", broteId] as const;

  const abrirCrear = () => {
    setEditando(null);
    setForm(VACIO);
    setDialogoAbierto(true);
  };

  const abrirEditar = (m: Medida) => {
    setEditando(m);
    setForm({
      categoria: m.categoria,
      descripcion: m.descripcion,
      responsable: m.responsable ?? "",
      fechaInicio: fechaInput(m.fechaInicio),
      fechaFin: fechaInput(m.fechaFin),
      estado: m.estado,
      efectividad: m.efectividad ?? SIN_VALOR,
    });
    setDialogoAbierto(true);
  };

  const guardar = useMutation({
    mutationFn: async () => {
      const body = {
        broteId,
        categoria: form.categoria === SIN_VALOR ? null : form.categoria,
        descripcion: form.descripcion,
        responsable: form.responsable || null,
        fechaInicio: form.fechaInicio || null,
        fechaFin: form.fechaFin || null,
        estado: form.estado,
        efectividad: form.efectividad === SIN_VALOR ? null : form.efectividad,
      };
      // La medida tiene un campo propio “responsable” (cargo o persona que la ejecuta),
      // por lo que aquí NO se usa fetchAudit (sobrescribiría body.responsable con el
      // responsable registrado). El responsable registrado viaja en la cabecera
      // x-responsable, que la API usa para la trazabilidad de la operación.
      const url = editando ? `/api/medidas/${editando.id}` : "/api/medidas";
      const r = await fetch(url, {
        method: editando ? "PUT" : "POST",
        headers: cabecerasAudit(responsable),
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: () => {
      toast.success(editando ? "Medida actualizada" : "Medida registrada");
      qc.invalidateQueries({ queryKey: clave });
      setDialogoAbierto(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const eliminar = useMutation({
    mutationFn: async ({ m, motivo }: { m: Medida; motivo: string }) => {
      const r = await fetchAudit(`/api/medidas/${m.id}`, "DELETE", { responsable, motivo });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: () => {
      toast.success("Medida eliminada");
      qc.invalidateQueries({ queryKey: clave });
      setEliminando(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const enviar = () => {
    if (!form.descripcion.trim()) {
      toast.error("La descripción de la medida es obligatoria");
      return;
    }
    guardar.mutate();
  };

  const set = <K extends keyof FormState>(campo: K, valor: FormState[K]) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Registre e implemente los bundles de prevención y control (componente 3 de la investigación).
        </p>
        <Button className="bg-teal-600 hover:bg-teal-700 shrink-0" onClick={abrirCrear}>
          <Plus className="mr-2 h-4 w-4" /> Nueva medida
        </Button>
      </div>

      {medidas.length === 0 ? (
        <EmptyState
          icono={<ShieldCheck className="h-8 w-8" />}
          titulo="Aún no hay medidas registradas"
          descripcion="Implemente los bundles del protocolo: precauciones estándar, higiene de manos, aislamiento o cohortización de pacientes, limpieza y desinfección de equipos y ambiente, cultivos de tamizaje, prácticas seguras de inyección y capacitación del personal."
          accion={
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={abrirCrear}>
              <Plus className="mr-2 h-4 w-4" /> Registrar primera medida
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 max-h-[560px] overflow-y-auto pr-1">
          {medidas.map((m) => (
            <Card key={m.id} className="border shadow-sm">
              <CardContent className="p-4">
                <div className="flex items-start justify-between gap-2">
                  <Badge variant="outline" className="bg-teal-50 text-teal-800 border-teal-300 whitespace-normal text-left">
                    {labelCategoriaMedida(m.categoria)}
                  </Badge>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" aria-label="Acciones de la medida">
                        <MoreVertical className="h-4 w-4" />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onClick={() => abrirEditar(m)}>
                        <Pencil className="mr-2 h-4 w-4" /> Editar
                      </DropdownMenuItem>
                      <DropdownMenuItem className="text-rose-700 focus:text-rose-700" onClick={() => setEliminando(m)}>
                        <Trash2 className="mr-2 h-4 w-4" /> Eliminar
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
                <p className="text-sm mt-2 leading-relaxed">{m.descripcion}</p>
                <div className="mt-3 space-y-1 text-xs text-muted-foreground">
                  {m.responsable && (
                    <p>
                      <span className="font-medium text-foreground">Responsable:</span> {m.responsable}
                    </p>
                  )}
                  <p>
                    <span className="font-medium text-foreground">Fechas:</span> {fmtFecha(m.fechaInicio)} — {fmtFecha(m.fechaFin)}
                  </p>
                  {m.efectividad && (
                    <p>
                      <span className="font-medium text-foreground">Efectividad:</span>{" "}
                      {EFECTIVIDADES.find((e) => e.value === m.efectividad)?.label ?? m.efectividad}
                    </p>
                  )}
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <Badge variant="outline" className={CLASES_ESTADO[m.estado] ?? ""}>
                    {ESTADOS_MEDIDA.find((e) => e.value === m.estado)?.label ?? m.estado}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Diálogo crear / editar medida */}
      <Dialog open={dialogoAbierto} onOpenChange={setDialogoAbierto}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar medida de control" : "Nueva medida de control"}</DialogTitle>
            <DialogDescription>Medidas de prevención y control de la transmisión en el brote.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Categoría" requerido className="sm:col-span-2">
              <Select value={form.categoria} onValueChange={(v) => set("categoria", v)}>
                <SelectTrigger aria-label="Categoría" className="w-full">
                  <SelectValue placeholder="Seleccione la categoría" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin definir —</SelectItem>
                  {CATEGORIAS_MEDIDA.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Descripción" requerido className="sm:col-span-2">
              <Textarea
                rows={3}
                value={form.descripcion}
                onChange={(e) => set("descripcion", e.target.value)}
                placeholder="Describa la medida implementada"
              />
            </Campo>
            <Campo label="Responsable">
              <Input value={form.responsable} onChange={(e) => set("responsable", e.target.value)} placeholder="Cargo o persona" />
            </Campo>
            <Campo label="Estado">
              <Select value={form.estado} onValueChange={(v) => set("estado", v)}>
                <SelectTrigger aria-label="Estado de la medida" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ESTADOS_MEDIDA.map((e) => (
                    <SelectItem key={e.value} value={e.value}>
                      {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Fecha de inicio">
              <Input type="date" value={form.fechaInicio} onChange={(e) => set("fechaInicio", e.target.value)} />
            </Campo>
            <Campo label="Fecha de fin">
              <Input type="date" value={form.fechaFin} onChange={(e) => set("fechaFin", e.target.value)} />
            </Campo>
            <Campo label="Efectividad" className="sm:col-span-2">
              <Select value={form.efectividad} onValueChange={(v) => set("efectividad", v)}>
                <SelectTrigger aria-label="Efectividad" className="w-full">
                  <SelectValue placeholder="Sin evaluar" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={SIN_VALOR}>— Sin evaluar —</SelectItem>
                  {EFECTIVIDADES.map((e) => (
                    <SelectItem key={e.value} value={e.value}>
                      {e.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setDialogoAbierto(false)} disabled={guardar.isPending}>
              Cancelar
            </Button>
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={enviar} disabled={guardar.isPending}>
              {guardar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editando ? "Guardar cambios" : "Registrar medida"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación de eliminación con motivo */}
      <DialogoMotivo
        open={eliminando !== null}
        onOpenChange={(v) => !v && setEliminando(null)}
        titulo="Eliminar medida de control"
        descripcion={
          "Se retira la medida «" +
          (eliminando ? labelCategoriaMedida(eliminando.categoria) : "") +
          "» de la investigación del brote. La baja queda registrada con su responsable."
        }
        textoBoton="Eliminar medida"
        tonoBoton="destructive"
        cargando={eliminar.isPending}
        onConfirmar={(motivo) => {
          if (eliminando) eliminar.mutate({ m: eliminando, motivo });
        }}
      />
    </div>
  );
}
