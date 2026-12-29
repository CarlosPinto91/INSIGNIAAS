"use client";

import { cloneElement, isValidElement, useId, useState } from "react";
import { toast } from "sonner";
import { Loader2 } from "lucide-react";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DialogFooter } from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectItem,
  SelectContent,
  SelectValue,
} from "@/components/ui/select";

export function Campo({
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
      <Label
        htmlFor={esSelect ? undefined : id}
        className="text-xs font-medium text-muted-foreground"
      >
        {label}
        {requerido && <span className="text-rose-600 ml-0.5">*</span>}
      </Label>
      {isValidElement(children)
        ? cloneElement(children as React.ReactElement<{ id?: string }>, { id })
        : children}
    </div>
  );
}

type Opcion = string | { value: string; label: string };

export function Opciones({
  etiqueta,
  opciones,
  vacio,
  textoVacio,
  placeholder,
}: {
  etiqueta: string;
  opciones: readonly Opcion[];
  vacio?: string;
  textoVacio?: string;
  placeholder?: string;
}) {
  return (
    <>
      <SelectTrigger aria-label={etiqueta} className="w-full">
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {vacio !== undefined && <SelectItem value={vacio}>{textoVacio}</SelectItem>}
        {opciones.map((opcion) => {
          const { value, label } =
            typeof opcion === "string" ? { value: opcion, label: opcion } : opcion;
          return (
            <SelectItem key={value} value={value}>
              {label}
            </SelectItem>
          );
        })}
      </SelectContent>
    </>
  );
}

export function PieFormulario({
  responsable,
  cancelar,
  enviar,
  guardando,
  accion,
}: {
  responsable?: string;
  cancelar: () => void;
  enviar: () => void;
  guardando: boolean;
  accion: string;
}) {
  return (
    <DialogFooter className="border-t pt-4">
      {responsable !== undefined && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground mr-auto">
          <span className="sr-only">Responsable registrado: </span>
          <Badge variant="outline" className="font-normal">
            {responsable.trim() === "" ? "(responsable no registrado)" : responsable}
          </Badge>
        </div>
      )}
      <Button variant="outline" onClick={cancelar} disabled={guardando}>
        Cancelar
      </Button>
      <Button className="bg-teal-600 hover:bg-teal-700" onClick={enviar} disabled={guardando}>
        {guardando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
        {accion}
      </Button>
    </DialogFooter>
  );
}

/** Conserva el motivo escrito y permite repetir la operación si la API lo exige. */
export function useMotivoCambio() {
  const [motivoCambio, setMotivoCambio] = useState("");
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const [dialogoMotivoAbierto, setDialogoMotivoAbierto] = useState(false);

  function errorAlGuardar(e: Error) {
    if (/motivo/i.test(e.message)) {
      setErrorMotivo(e.message);
      setDialogoMotivoAbierto(true);
    } else {
      setDialogoMotivoAbierto(false);
      toast.error(e.message);
    }
  }

  function guardarConMotivo(guardar: (motivo: string) => void) {
    const texto = motivoCambio.trim();
    if (texto.length >= 5) return guardar(texto);
    setErrorMotivo(null);
    setDialogoMotivoAbierto(true);
  }

  return {
    motivoCambio,
    setMotivoCambio,
    errorMotivo,
    setErrorMotivo,
    dialogoMotivoAbierto,
    setDialogoMotivoAbierto,
    errorAlGuardar,
    guardarConMotivo,
  };
}

export function CampoCatalogo({
  etiqueta,
  opciones,
  valor,
  cambiar,
  vacio,
  className,
}: {
  etiqueta: string;
  opciones: readonly Opcion[];
  valor: string;
  cambiar: (valor: string) => void;
  vacio: string;
  className?: string;
}) {
  return (
    <Campo label={etiqueta} className={className}>
      <Select value={valor} onValueChange={cambiar}>
        <Opciones
          etiqueta={etiqueta}
          opciones={opciones}
          vacio={vacio}
          textoVacio="— Sin definir —"
          placeholder="Sin definir"
        />
      </Select>
    </Campo>
  );
}

export function actualizarCampo<T extends object>(
  setForm: React.Dispatch<React.SetStateAction<T>>,
) {
  return <K extends keyof T>(campo: K, valor: T[K]) =>
    setForm((anterior) => ({ ...anterior, [campo]: valor }));
}
