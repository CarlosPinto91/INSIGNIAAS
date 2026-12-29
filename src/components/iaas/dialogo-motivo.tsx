"use client";

// ============================================================================
// QUINTA REFORMA — Diálogo de motivo (operaciones sensibles)
// ============================================================================
// Las operaciones sobre información clínica, clasificación, pertenencia al
// brote, denominadores, fechas epidemiológicas, anulaciones y reportes
// exigen un motivo explícito, agrupado por guardado confirmado.

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Loader2 } from "lucide-react";
import { useResponsableStore } from "@/hooks/cliente-audit";

interface DialogoMotivoProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  titulo: string;
  descripcion?: string;
  textoBoton?: string;
  tonoBoton?: "destructive" | "default";
  cargando?: boolean;
  onConfirmar: (motivo: string) => void | Promise<void>;
}

export function DialogoMotivo({
  open,
  onOpenChange,
  titulo,
  descripcion,
  textoBoton = "Confirmar",
  tonoBoton = "default",
  cargando = false,
  onConfirmar,
}: DialogoMotivoProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !cargando && onOpenChange(o)}>
      {open && (
        <FormularioMotivo
          titulo={titulo}
          descripcion={descripcion}
          textoBoton={textoBoton}
          tonoBoton={tonoBoton}
          cargando={cargando}
          onCancelar={() => onOpenChange(false)}
          onConfirmar={onConfirmar}
        />
      )}
    </Dialog>
  );
}

/** Se monta cada vez que el diálogo se abre: el motivo parte vacío */
function FormularioMotivo({
  titulo,
  descripcion,
  textoBoton,
  tonoBoton,
  cargando,
  onCancelar,
  onConfirmar,
}: Required<Pick<DialogoMotivoProps, "titulo" | "textoBoton" | "tonoBoton" | "cargando">> & {
  descripcion?: string;
  onCancelar: () => void;
  onConfirmar: (motivo: string) => void | Promise<void>;
}) {
  const [motivo, setMotivo] = useState("");
  const { responsable } = useResponsableStore();
  const valido = motivo.trim().length >= 5;

  return (
    <DialogContent className="sm:max-w-md">
      <DialogHeader>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription asChild>
          <div>
            {descripcion ??
              "Esta operación modifica información sensible del expediente y deja registro en el historial de cambios."}{" "}
            El motivo se conserva junto con la fecha, el responsable y los valores anteriores y
            posteriores.
          </div>
        </DialogDescription>
      </DialogHeader>

      <div className="space-y-3 py-1">
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <span>Responsable registrado:</span>
          <Badge variant="outline" className="font-normal">
            {responsable.trim() === "" ? "(no registrado)" : responsable}
          </Badge>
          <span className="sr-only">. La aplicación no autentica identidades.</span>
        </div>
        <div className="space-y-2">
          <Label htmlFor="dialogo-motivo">Motivo del cambio (obligatorio)</Label>
          <Textarea
            id="dialogo-motivo"
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            placeholder="Describa la razón del cambio: corrección de laboratorio, actualización de la investigación, error de digitación..."
            rows={3}
            maxLength={500}
            aria-describedby="dialogo-motivo-ayuda"
          />
          <p id="dialogo-motivo-ayuda" className="text-xs text-muted-foreground">
            Mínimo 5 caracteres. El historial es de solo lectura: una corrección se registra como un
            evento nuevo.
          </p>
        </div>
      </div>

      <DialogFooter>
        <Button variant="outline" onClick={onCancelar} disabled={cargando}>
          Cancelar
        </Button>
        <Button
          variant={tonoBoton === "destructive" ? "destructive" : "default"}
          className={tonoBoton === "default" ? "bg-teal-600 hover:bg-teal-700" : undefined}
          disabled={!valido || cargando}
          onClick={() => onConfirmar(motivo.trim())}
        >
          {cargando && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          {textoBoton}
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
