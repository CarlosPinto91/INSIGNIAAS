"use client";

// Trazabilidad de medicamentos e insumos posiblemente contaminados — Anexo 3
// del protocolo INS 2024.
import { cloneElement, isValidElement, useId, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FlaskConical, Loader2, Pencil, Plus, Search, Trash2 } from "lucide-react";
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
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { EmptyState, fmtFecha } from "@/components/iaas/shared";
import { DialogoMotivo } from "@/components/iaas/dialogo-motivo";
import { fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import { fechaInput, type Trazabilidad } from "./tipos";

const TIPOS_TRAZABILIDAD = [
  { value: "MEDICAMENTO", label: "Medicamento", tono: "bg-teal-50 text-teal-700 border-teal-300" },
  { value: "INSUMO", label: "Insumo", tono: "bg-amber-50 text-amber-700 border-amber-300" },
  { value: "SOLUCION", label: "Solución", tono: "bg-lime-50 text-lime-700 border-lime-300" },
  { value: "DESINFECTANTE", label: "Desinfectante", tono: "bg-zinc-100 text-zinc-700 border-zinc-300" },
];

interface FormState {
  tipo: string;
  nombre: string;
  lote: string;
  marcaFabricante: string;
  fechaVencimiento: string;
  proveedor: string;
  casosReciben: string;
  observaciones: string;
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
  tipo: "MEDICAMENTO",
  nombre: "",
  lote: "",
  marcaFabricante: "",
  fechaVencimiento: "",
  proveedor: "",
  casosReciben: "",
  observaciones: "",
};

export default function TrazabilidadPanel({ broteId, trazabilidades }: { broteId: string; trazabilidades: Trazabilidad[] }) {
  const qc = useQueryClient();
  const { responsable } = useResponsableStore();
  const clave = ["brote", broteId] as const;
  const [dialogoAbierto, setDialogoAbierto] = useState(false);
  const [editando, setEditando] = useState<Trazabilidad | null>(null);
  const [form, setForm] = useState<FormState>(VACIO);
  const [eliminando, setEliminando] = useState<Trazabilidad | null>(null);

  const abrirCrear = () => {
    setEditando(null);
    setForm(VACIO);
    setDialogoAbierto(true);
  };

  const abrirEditar = (t: Trazabilidad) => {
    setEditando(t);
    setForm({
      tipo: t.tipo,
      nombre: t.nombre,
      lote: t.lote ?? "",
      marcaFabricante: t.marcaFabricante ?? "",
      fechaVencimiento: fechaInput(t.fechaVencimiento),
      proveedor: t.proveedor ?? "",
      casosReciben: t.casosReciben ?? "",
      observaciones: t.observaciones ?? "",
    });
    setDialogoAbierto(true);
  };

  const guardar = useMutation({
    mutationFn: async () => {
      const body = {
        broteId,
        tipo: form.tipo,
        nombre: form.nombre,
        lote: form.lote || null,
        marcaFabricante: form.marcaFabricante || null,
        fechaVencimiento: form.fechaVencimiento || null,
        proveedor: form.proveedor || null,
        casosReciben: form.casosReciben || null,
        observaciones: form.observaciones || null,
      };
      const url = editando ? `/api/trazabilidades/${editando.id}` : "/api/trazabilidades";
      const r = await fetchAudit(url, editando ? "PUT" : "POST", { responsable, body });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: () => {
      toast.success(editando ? "Registro de trazabilidad actualizado" : "Registro de trazabilidad creado");
      qc.invalidateQueries({ queryKey: clave });
      setDialogoAbierto(false);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const eliminar = useMutation({
    mutationFn: async ({ t, motivo }: { t: Trazabilidad; motivo: string }) => {
      const r = await fetchAudit(`/api/trazabilidades/${t.id}`, "DELETE", { responsable, motivo });
      if (!r.ok) throw new Error(await leerError(r));
      return r.json().catch(() => null);
    },
    onSuccess: () => {
      toast.success("Registro de trazabilidad eliminado");
      qc.invalidateQueries({ queryKey: clave });
      setEliminando(null);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const set = <K extends keyof FormState>(campo: K, valor: FormState[K]) =>
    setForm((f) => ({ ...f, [campo]: valor }));

  const enviar = () => {
    if (!form.nombre.trim()) {
      toast.error("El nombre del medicamento o insumo es obligatorio");
      return;
    }
    guardar.mutate();
  };

  return (
    <div className="space-y-4">
      <Card className="border-teal-200 bg-teal-50/50">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <FlaskConical className="h-5 w-5 text-teal-700 shrink-0 mt-0.5" />
            <p className="text-sm text-teal-900 leading-relaxed">
              <span className="font-semibold">Anexo 3 del protocolo</span> — cuando se sospeche transmisión por fuente común
              (medicamento o insumo posiblemente contaminado), registre la trazabilidad y analice el uso común en los casos del
              brote.
            </p>
          </div>
        </CardContent>
      </Card>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {trazabilidades.length === 0
            ? "No hay medicamentos ni insumos registrados en la investigación."
            : `${trazabilidades.length} ${trazabilidades.length === 1 ? "registro" : "registros"} de trazabilidad.`}
        </p>
        <Button className="bg-teal-600 hover:bg-teal-700 shrink-0" onClick={abrirCrear}>
          <Plus className="mr-2 h-4 w-4" /> Registrar medicamento/insumo
        </Button>
      </div>

      {trazabilidades.length === 0 ? (
        <EmptyState
          icono={<Search className="h-8 w-8" />}
          titulo="Sin registros de trazabilidad"
          descripcion="Registre medicamentos, insumos, soluciones o desinfectantes sospechosos para analizar la transmisión por fuente común."
          accion={
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={abrirCrear}>
              <Plus className="mr-2 h-4 w-4" /> Registrar medicamento/insumo
            </Button>
          }
        />
      ) : (
        <div className="rounded-lg border bg-card overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead>Tipo</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead className="hidden md:table-cell">Lote</TableHead>
                <TableHead className="hidden lg:table-cell">Fabricante</TableHead>
                <TableHead className="hidden lg:table-cell">Vencimiento</TableHead>
                <TableHead className="hidden xl:table-cell">Proveedor</TableHead>
                <TableHead className="hidden md:table-cell">Casos que lo reciben</TableHead>
                <TableHead className="text-right">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {trazabilidades.map((t) => {
                const meta = TIPOS_TRAZABILIDAD.find((x) => x.value === t.tipo);
                return (
                  <TableRow key={t.id}>
                    <TableCell>
                      <Badge variant="outline" className={meta?.tono ?? ""}>
                        {meta?.label ?? t.tipo}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-sm font-medium">
                      {t.nombre}
                      {t.observaciones && (
                        <p className="text-xs text-muted-foreground font-normal max-w-[220px] truncate">{t.observaciones}</p>
                      )}
                    </TableCell>
                    <TableCell className="hidden md:table-cell font-mono text-xs">{t.lote ?? "—"}</TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">{t.marcaFabricante ?? "—"}</TableCell>
                    <TableCell className="hidden lg:table-cell text-sm">{fmtFecha(t.fechaVencimiento)}</TableCell>
                    <TableCell className="hidden xl:table-cell text-sm">{t.proveedor ?? "—"}</TableCell>
                    <TableCell className="hidden md:table-cell text-sm text-muted-foreground max-w-[240px]">
                      <span className="line-clamp-2">{t.casosReciben ?? "—"}</span>
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-teal-700 hover:text-teal-800 hover:bg-teal-50"
                          onClick={() => abrirEditar(t)}
                          aria-label="Editar registro de trazabilidad"
                        >
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8 text-rose-700 hover:text-rose-800 hover:bg-rose-50"
                          onClick={() => setEliminando(t)}
                          aria-label="Eliminar registro de trazabilidad"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Diálogo crear / editar */}
      <Dialog open={dialogoAbierto} onOpenChange={setDialogoAbierto}>
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editando ? "Editar registro de trazabilidad" : "Registrar medicamento/insumo"}</DialogTitle>
            <DialogDescription>
              Trazabilidad de medicamentos e insumos posiblemente contaminados (Anexo 3 del protocolo).
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 sm:grid-cols-2">
            <Campo label="Tipo">
              <Select value={form.tipo} onValueChange={(v) => set("tipo", v)}>
                <SelectTrigger aria-label="Tipo de producto" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {TIPOS_TRAZABILIDAD.map((t) => (
                    <SelectItem key={t.value} value={t.value}>
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Campo>
            <Campo label="Nombre" requerido>
              <Input value={form.nombre} onChange={(e) => set("nombre", e.target.value)} placeholder="Nombre del producto" />
            </Campo>
            <Campo label="Lote">
              <Input value={form.lote} onChange={(e) => set("lote", e.target.value)} className="font-mono" />
            </Campo>
            <Campo label="Marca / fabricante">
              <Input value={form.marcaFabricante} onChange={(e) => set("marcaFabricante", e.target.value)} />
            </Campo>
            <Campo label="Fecha de vencimiento">
              <Input type="date" value={form.fechaVencimiento} onChange={(e) => set("fechaVencimiento", e.target.value)} />
            </Campo>
            <Campo label="Proveedor">
              <Input value={form.proveedor} onChange={(e) => set("proveedor", e.target.value)} />
            </Campo>
            <Campo label="Casos que lo reciben" className="sm:col-span-2">
              <Textarea
                rows={2}
                value={form.casosReciben}
                onChange={(e) => set("casosReciben", e.target.value)}
                placeholder="Describa qué casos del brote recibieron el producto"
              />
            </Campo>
            <Campo label="Observaciones" className="sm:col-span-2">
              <Textarea rows={2} value={form.observaciones} onChange={(e) => set("observaciones", e.target.value)} />
            </Campo>
          </div>
          <DialogFooter className="border-t pt-4">
            <Button variant="outline" onClick={() => setDialogoAbierto(false)} disabled={guardar.isPending}>
              Cancelar
            </Button>
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={enviar} disabled={guardar.isPending}>
              {guardar.isPending && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {editando ? "Guardar cambios" : "Registrar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación de eliminación con motivo */}
      <DialogoMotivo
        open={eliminando !== null}
        onOpenChange={(v) => !v && setEliminando(null)}
        titulo="Eliminar registro de trazabilidad"
        descripcion={
          "Se retira «" +
          (eliminando?.nombre ?? "") +
          "» de la trazabilidad del brote. La baja queda registrada con su responsable."
        }
        textoBoton="Eliminar registro"
        tonoBoton="destructive"
        cargando={eliminar.isPending}
        onConfirmar={(motivo) => {
          if (eliminando) eliminar.mutate({ t: eliminando, motivo });
        }}
      />
    </div>
  );
}
