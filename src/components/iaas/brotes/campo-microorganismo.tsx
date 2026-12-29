"use client";

import { Input } from "@/components/ui/controles";
import { MICROORGANISMOS } from "@/lib/iaas/constants";
import { Campo, CampoCatalogo } from "../formularios";
import { SIN_VALOR } from "./tipos";

type Campos = { microorganismo: string; microorganismoOtro: string };

export function CampoMicroorganismo({
  form,
  set,
  placeholder,
}: {
  form: Campos;
  set: (campo: keyof Campos, valor: string) => void;
  placeholder?: string;
}) {
  return (
    <>
      <CampoCatalogo
        etiqueta="Microorganismo"
        opciones={MICROORGANISMOS}
        valor={form.microorganismo}
        cambiar={(v) => set("microorganismo", v)}
        vacio={SIN_VALOR}
      />
      {form.microorganismo === "Otro" && (
        <Campo label="Nombre del microorganismo" requerido>
          <Input
            value={form.microorganismoOtro}
            onChange={(e) => set("microorganismoOtro", e.target.value)}
            placeholder={placeholder}
          />
        </Campo>
      )}
    </>
  );
}
