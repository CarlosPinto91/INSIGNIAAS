"use client";

import {
  Button,
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/controles";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, MapPin } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  agruparBrotesMapa,
  proyectarZonas,
  type BroteGeografico,
  type ZonaMapa,
} from "@/lib/iaas/mapa-brotes";

const VACIO: ZonaMapa[] = [];
const COLORES = ["#f1f5f4", "#99d5ca", "#38988d", "#115e59"];
const color = (cantidad: number) => COLORES[Math.min(cantidad, 3)];
const nombre = (texto: string) =>
  texto
    .toLocaleLowerCase("es-CO")
    .replace(/(^|\s)(\p{L})/gu, (letra) => letra.toLocaleUpperCase("es-CO"));
const conteo = (cantidad: number) => `${cantidad} ${cantidad === 1 ? "brote" : "brotes"}`;

function useCartografia(capa: "departamentos" | "municipios", enabled: boolean) {
  return useQuery<{ zonas: ZonaMapa[] }>({
    queryKey: ["cartografia-brotes", capa],
    queryFn: async ({ signal }) => {
      const respuesta = await fetch(`/maps/${capa}.json`, { signal });
      if (!respuesta.ok) throw new Error("No fue posible cargar la cartografía");
      return respuesta.json();
    },
    enabled,
    staleTime: Infinity,
    retry: 1,
  });
}

export function MapaBrotes({
  brotes,
  anio,
  cargando,
}: {
  brotes: BroteGeografico[];
  anio: number;
  cargando: boolean;
}) {
  const [nivel, setNivel] = useState<"departamentos" | "municipios">("departamentos");
  const [seleccionDepartamento, setSeleccionDepartamento] = useState("");
  const [zonaActiva, setZonaActiva] = useState<string | null>(null);
  const departamentosQuery = useCartografia("departamentos", !cargando);
  const municipiosQuery = useCartografia("municipios", !cargando && nivel === "municipios");
  const departamentos = departamentosQuery.data?.zonas ?? VACIO;
  const municipios = municipiosQuery.data?.zonas ?? VACIO;
  const grupos = useMemo(
    () => agruparBrotesMapa(brotes, departamentos, municipios),
    [brotes, departamentos, municipios],
  );
  const ordenados = useMemo(
    () => [...departamentos].sort((a, b) => a.nombre.localeCompare(b.nombre, "es")),
    [departamentos],
  );
  const departamento =
    seleccionDepartamento ||
    [...grupos.porDepartamento].sort((a, b) => b[1] - a[1])[0]?.[0] ||
    ordenados[0]?.codigo ||
    "";
  const municipal = nivel === "municipios";
  const zonas = useMemo(
    () => (municipal ? municipios.filter((m) => m.departamento === departamento) : departamentos),
    [municipal, municipios, departamento, departamentos],
  );
  const trazados = useMemo(() => proyectarZonas(zonas), [zonas]);
  function resumirZonas() {
    const cantidades = municipal ? grupos.porMunicipio : grupos.porDepartamento;
    const ubicados = zonas.reduce((total, zona) => total + (cantidades.get(zona.codigo) ?? 0), 0);
    const activos = zonas
      .filter((z) => (cantidades.get(z.codigo) ?? 0) > 0)
      .sort(
        (a, b) =>
          (cantidades.get(b.codigo) ?? 0) - (cantidades.get(a.codigo) ?? 0) ||
          a.nombre.localeCompare(b.nombre, "es"),
      );
    const zona = zonas.find((z) => z.codigo === zonaActiva);
    const territorio = municipal
      ? nombre(departamentos.find((d) => d.codigo === departamento)?.nombre ?? "")
      : "Colombia";
    const esperando =
      cargando || departamentosQuery.isPending || (municipal && municipiosQuery.isPending);
    const fallo = departamentosQuery.isError || (municipal && municipiosQuery.isError);
    const sinUbicar = municipal
      ? (grupos.sinMunicipio.get(departamento) ?? 0)
      : grupos.sinDepartamento;
    return { cantidades, ubicados, activos, zona, territorio, esperando, fallo, sinUbicar };
  }
  const { cantidades, ubicados, activos, zona, territorio, esperando, fallo, sinUbicar } =
    resumirZonas();

  function verMunicipios(codigo: string) {
    setSeleccionDepartamento(codigo);
    setZonaActiva(null);
    setNivel("municipios");
  }

  const renderResumenMapa = () => (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <div
        className="flex gap-1 rounded-lg bg-muted p-1"
        role="group"
        aria-label="Nivel geográfico"
      >
        {(["departamentos", "municipios"] as const).map((valor) => (
          <Button
            key={valor}
            size="sm"
            variant="ghost"
            aria-pressed={nivel === valor}
            className={
              nivel === valor
                ? "bg-white text-teal-800 shadow-sm hover:bg-white"
                : "text-muted-foreground"
            }
            onClick={() => {
              setNivel(valor);
              setZonaActiva(null);
            }}
          >
            {valor === "departamentos" ? "Departamentos" : "Municipios"}
          </Button>
        ))}
      </div>
      {municipal && departamentos.length > 0 && (
        <Select value={departamento} onValueChange={verMunicipios}>
          <SelectTrigger className="w-full sm:w-[260px]" aria-label="Departamento del mapa">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {ordenados.map((d) => (
              <SelectItem key={d.codigo} value={d.codigo}>
                {nombre(d.nombre)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );

  const renderMapaTerritorial = () => (
    <div className="relative min-w-0 overflow-hidden rounded-xl border border-teal-100 bg-teal-50/20">
      <div
        className="pointer-events-none absolute left-4 top-4 z-10 rounded-lg border bg-background/95 px-3 py-2 shadow-sm"
        aria-live="polite"
        aria-atomic="true"
      >
        <p className="max-w-[220px] text-xs font-medium text-muted-foreground">
          {zona ? nombre(zona.nombre) : territorio}
        </p>
        <p className="text-lg font-semibold text-teal-800">
          {conteo(zona ? (cantidades.get(zona.codigo) ?? 0) : ubicados)}
        </p>
      </div>
      <svg
        viewBox="0 0 680 430"
        className="block w-full min-h-[270px]"
        role="group"
        aria-label={`Mapa de ${territorio}: ${conteo(ubicados)}`}
      >
        {trazados.map((z) => {
          const cantidad = cantidades.get(z.codigo) ?? 0;
          return (
            <path
              key={z.codigo}
              d={z.d}
              fill={color(cantidad)}
              fillRule="evenodd"
              stroke={zonaActiva === z.codigo ? "#0f766e" : "#94a9a4"}
              strokeWidth={zonaActiva === z.codigo ? 1.8 : 0.65}
              vectorEffect="non-scaling-stroke"
              tabIndex={0}
              role="button"
              aria-label={`${nombre(z.nombre)}: ${conteo(cantidad)}${municipal ? "" : ". Ver municipios"}`}
              className="cursor-pointer transition-colors focus:stroke-amber-600 focus:stroke-[2] focus:outline-none"
              onPointerEnter={() => setZonaActiva(z.codigo)}
              onPointerLeave={() => setZonaActiva(null)}
              onFocus={() => setZonaActiva(z.codigo)}
              onBlur={() => setZonaActiva(null)}
              onClick={() => (municipal ? setZonaActiva(z.codigo) : verMunicipios(z.codigo))}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  if (municipal) setZonaActiva(z.codigo);
                  else verMunicipios(z.codigo);
                }
              }}
            >
              <title>
                {nombre(z.nombre)}: {conteo(cantidad)}
              </title>
            </path>
          );
        })}
      </svg>
    </div>
  );

  const renderDetalleZona = () => (
    <div className="min-w-0 rounded-xl border p-4">
      <p className="text-sm font-semibold">
        {municipal ? "Municipios con brotes" : "Departamentos con brotes"}
      </p>
      <p className="mb-3 mt-1 text-xs text-muted-foreground">
        {territorio} · {anio}
      </p>
      <div className="max-h-[330px] space-y-1 overflow-y-auto">
        {activos.length === 0 ? (
          <p className="py-3 text-sm text-muted-foreground">
            Sin brotes registrados en este territorio para {anio}.
          </p>
        ) : (
          activos.map((z) => (
            <button
              type="button"
              key={z.codigo}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left text-sm transition-colors hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-teal-700 ${zonaActiva === z.codigo ? "bg-teal-50" : ""}`}
              onPointerEnter={() => setZonaActiva(z.codigo)}
              onPointerLeave={() => setZonaActiva(null)}
              onFocus={() => setZonaActiva(z.codigo)}
              onBlur={() => setZonaActiva(null)}
              onClick={() => (municipal ? setZonaActiva(z.codigo) : verMunicipios(z.codigo))}
              aria-label={`${nombre(z.nombre)}: ${conteo(cantidades.get(z.codigo) ?? 0)}${municipal ? "" : ". Ver municipios"}`}
            >
              <span className="flex min-w-0 items-center gap-2">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-sm"
                  style={{ backgroundColor: color(cantidades.get(z.codigo) ?? 0) }}
                  aria-hidden="true"
                />
                {nombre(z.nombre)}
              </span>
              <span className="flex shrink-0 items-center gap-1 font-semibold text-teal-800">
                {cantidades.get(z.codigo)}
                {!municipal && <ChevronRight className="h-3 w-3" aria-hidden="true" />}
              </span>
            </button>
          ))
        )}
      </div>
      <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">
        {municipal
          ? "Seleccione un municipio para consultar su conteo."
          : "Seleccione un departamento para ver sus municipios."}
      </p>
    </div>
  );

  return (
    <Card className="mb-4" aria-label="Mapa de brotes">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <MapPin className="h-4 w-4 text-teal-700" aria-hidden="true" />
              Distribución geográfica de brotes
            </CardTitle>
            <CardDescription className="mt-1.5">
              Brotes de {anio} según el departamento y municipio de la IPS
            </CardDescription>
          </div>
          {!cargando && (
            <Badge variant="outline" className="border-teal-200 bg-teal-50 text-teal-800">
              {conteo(brotes.length)}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {renderResumenMapa()}

        {fallo ? (
          <div className="flex min-h-[300px] flex-col items-center justify-center gap-3 rounded-xl border bg-muted/20">
            <p className="text-sm text-muted-foreground">No fue posible cargar el mapa.</p>
            <Button
              variant="outline"
              onClick={() => {
                void departamentosQuery.refetch();
                if (municipal) void municipiosQuery.refetch();
              }}
            >
              Reintentar
            </Button>
          </div>
        ) : esperando ? (
          <Skeleton className="h-[430px] w-full" />
        ) : (
          <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_240px]">
              {renderMapaTerritorial()}
              {renderDetalleZona()}
            </div>
            <div
              className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted-foreground"
              aria-label="Leyenda: número de brotes"
            >
              <span className="font-medium">Número de brotes</span>
              {["0", "1", "2", "3 o más"].map((etiqueta, i) => (
                <span key={etiqueta} className="flex items-center gap-1.5">
                  <span
                    className="h-3 w-3 rounded-sm border border-black/10"
                    style={{ backgroundColor: COLORES[i] }}
                    aria-hidden="true"
                  />
                  {etiqueta}
                </span>
              ))}
            </div>
            {sinUbicar > 0 && (
              <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                {conteo(sinUbicar)} sin{" "}
                {municipal
                  ? "municipio reconocido en este departamento"
                  : "departamento reconocido"}
                . Revise la ubicación registrada en la IPS; estos brotes no se representan en el
                mapa.
              </p>
            )}
          </>
        )}
        <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
          Cartografía: DANE · Marco Geoestadístico Nacional 2025. Límites simplificados por{" "}
          <a
            href="https://github.com/ytolosa/mapas-colombia"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            Yachay Julián Tolosa
          </a>{" "}
          (
          <a
            href="https://creativecommons.org/licenses/by/4.0/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            CC BY 4.0
          </a>
          ).
        </p>
      </CardContent>
    </Card>
  );
}
