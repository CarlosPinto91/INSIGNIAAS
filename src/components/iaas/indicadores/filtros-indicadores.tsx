"use client";

import { useEffect, useState } from "react";
import { Filter, RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  FILTROS_VACIOS,
  leerFiltrosIndicadores,
  type FiltrosIndicadores,
  type opcionesIndicadores,
} from "@/lib/iaas/indicadores-filtros";
import { GRUPOS_EDAD } from "@/lib/iaas/demografia";

type Opciones = ReturnType<typeof opcionesIndicadores>;
export function FiltrosIndicadoresPanel({
  aplicados,
  opciones,
  cargando,
  onAplicar,
}: {
  aplicados: FiltrosIndicadores;
  opciones?: Opciones;
  cargando: boolean;
  onAplicar: (f: FiltrosIndicadores) => void;
}) {
  const [form, setForm] = useState(aplicados);
  const [error, setError] = useState("");
  const [catalogo, setCatalogo] = useState<Opciones>({ ips: [], brotes: [] });
  useEffect(() => {
    setForm(aplicados);
  }, [aplicados]);
  useEffect(() => {
    if (opciones) setCatalogo(opciones);
  }, [opciones]);
  const cambiar = (campo: keyof FiltrosIndicadores, valor: string) => {
    setError("");
    setForm((f) => ({
      ...f,
      [campo]: valor,
      ...(campo === "departamento" ? { municipio: "", ipsId: "", broteId: "" } : {}),
      ...(campo === "municipio" ? { ipsId: "", broteId: "" } : {}),
      ...(campo === "ipsId" ? { broteId: "" } : {}),
      ...(campo === "grupoEdad" && valor === "SIN_DATO" ? { edadMin: "", edadMax: "" } : {}),
    }));
  };
  const departamentos = [...new Set(catalogo.ips.map((i) => i.departamento))].sort();
  const ipsDepartamento = catalogo.ips.filter(
    (i) => !form.departamento || i.departamento === form.departamento,
  );
  const municipios = [...new Set(ipsDepartamento.map((i) => i.municipio))].sort();
  const ips = ipsDepartamento.filter((i) => !form.municipio || i.municipio === form.municipio);
  const idsIps = new Set(ips.map((i) => i.id));
  const brotes = catalogo.brotes.filter(
    (b) => idsIps.has(b.ipsId) && (!form.ipsId || b.ipsId === form.ipsId),
  );
  const select = (
    campo: keyof FiltrosIndicadores,
    etiqueta: string,
    items: { valor: string; etiqueta: string }[],
  ) => (
    <label className="grid gap-1.5 text-sm font-medium min-w-0">
      {etiqueta}
      <select
        aria-label={etiqueta}
        value={form[campo]}
        onChange={(e) => cambiar(campo, e.target.value)}
        className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <option value="">Todos</option>
        {items.map((i) => (
          <option key={i.valor} value={i.valor}>
            {i.etiqueta}
          </option>
        ))}
      </select>
    </label>
  );
  const pendiente = JSON.stringify(form) !== JSON.stringify(aplicados);
  return (
    <Card className="mb-5 border shadow-sm">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          <Filter className="h-4 w-4 text-teal-700" />
          Filtros de población y territorio
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            try {
              const f = leerFiltrosIndicadores(new URLSearchParams({ ...form }));
              setError("");
              onAplicar(f);
            } catch (e) {
              setError((e as Error).message);
            }
          }}
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            {select("sexo", "Sexo registrado", [
              { valor: "M", etiqueta: "Masculino" },
              { valor: "F", etiqueta: "Femenino" },
              { valor: "OTRO", etiqueta: "Otro / intersexual" },
              { valor: "SIN_DATO", etiqueta: "Sin dato válido" },
            ])}
            {select("grupoEdad", "Grupo de edad", [...GRUPOS_EDAD])}
            <fieldset className="min-w-0">
              <legend className="text-sm font-medium mb-1.5">Edad en años cumplidos</legend>
              <div className="flex gap-2">
                <Input
                  aria-label="Edad mínima"
                  placeholder="Desde"
                  type="number"
                  min={0}
                  max={150}
                  step={1}
                  value={form.edadMin}
                  disabled={form.grupoEdad === "SIN_DATO"}
                  onChange={(e) => cambiar("edadMin", e.target.value)}
                />
                <Input
                  aria-label="Edad máxima"
                  placeholder="Hasta"
                  type="number"
                  min={0}
                  max={150}
                  step={1}
                  value={form.edadMax}
                  disabled={form.grupoEdad === "SIN_DATO"}
                  onChange={(e) => cambiar("edadMax", e.target.value)}
                />
              </div>
            </fieldset>
            {select("estadoVital", "Estado vital registrado", [
              { valor: "VIVO", etiqueta: "Vivo" },
              { valor: "FALLECIDO", etiqueta: "Fallecido" },
              { valor: "SIN_DATO", etiqueta: "Sin dato / pendiente" },
            ])}
            {select(
              "departamento",
              "Departamento de la IPS",
              departamentos.map((x) => ({ valor: x, etiqueta: x })),
            )}
            {select(
              "municipio",
              "Municipio de la IPS",
              municipios.map((x) => ({ valor: x, etiqueta: x })),
            )}
            {select(
              "ipsId",
              "IPS",
              ips.map((x) => ({ valor: x.id, etiqueta: x.nombre })),
            )}
            {select(
              "broteId",
              "Código de brote",
              brotes.map((x) => ({ valor: x.id, etiqueta: x.codigo })),
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-4 leading-relaxed">
            El año corresponde a la identificación del brote. La ubicación es la de su IPS, no la
            residencia del paciente. La edad es la registrada en el caso; días y meses se convierten
            para agrupar. «Vivo» incluye hospitalizados y egresados según el último registro, no
            implica un desenlace definitivo.
          </p>
          {error && (
            <p role="alert" className="text-sm text-rose-700 mt-3">
              {error}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <Button type="submit" disabled={cargando} className="bg-teal-600 hover:bg-teal-700">
              Aplicar filtros
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={cargando}
              onClick={() => {
                setError("");
                setForm({ ...FILTROS_VACIOS });
                onAplicar({ ...FILTROS_VACIOS });
              }}
            >
              <RotateCcw className="h-4 w-4 mr-2" />
              Limpiar filtros
            </Button>
            <span role="status" className="text-xs text-muted-foreground">
              {cargando
                ? "Actualizando resultados…"
                : pendiente
                  ? "Hay cambios pendientes de aplicar."
                  : Object.values(aplicados).some(Boolean)
                    ? "Filtros aplicados a tarjetas, gráficas, mapa y tabla."
                    : "Sin filtros adicionales: todos los brotes del año."}
            </span>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
