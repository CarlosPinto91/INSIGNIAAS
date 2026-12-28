"use client";

import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  FileSpreadsheet,
  FileUp,
  History,
  Info,
  Loader2,
  RotateCcw,
  Upload,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useUiStore } from "@/lib/iaas/ui-store";
import { fetchAudit, leerError, useResponsableStore } from "@/lib/iaas/cliente-audit";
import { EmptyState, PageHeader, StatCard } from "@/components/iaas/shared";
import type { BroteRef, IpsItem } from "../casos/tipos";

import type { InformeCalidad } from "@/lib/iaas/importacion-calidad";
import InformeCalidadArchivo from "./informe-calidad";

const VACIO = "__sin_valor__";

// ---------- Tipos del importador ----------

interface PreviewResp {
  nombreArchivo: string;
  totalFilas: number;
  columnas: string[];
  vistaPrevia: Record<string, unknown>[];
  mapeoSugerido: Record<string, string>;
  calidad: InformeCalidad;
}

interface ResultadoResp {
  importados: number;
  omitidos: number;
  total: number;
  errores: string[];
  /** Identificador del lote para trazabilidad por registro (QUINTA REFORMA) */
  loteId?: string;
}

// Campos mapeables del wizard, agrupados por categoría
const GRUPOS_MAPEO: { grupo: string; campos: { campo: string; etiqueta: string }[] }[] = [
  {
    grupo: "Paciente",
    campos: [
      { campo: "nombres", etiqueta: "Nombres" },
      { campo: "apellidos", etiqueta: "Apellidos" },
      { campo: "numeroDocumento", etiqueta: "Número de documento" },
      { campo: "tipoDocumento", etiqueta: "Tipo de documento" },
      { campo: "sexo", etiqueta: "Sexo" },
      { campo: "fechaNacimiento", etiqueta: "Fecha de nacimiento" },
      { campo: "edad", etiqueta: "Edad" },
      { campo: "unidadEdad", etiqueta: "Unidad de edad" },
      { campo: "grupoPoblacional", etiqueta: "Grupo poblacional" },
      { campo: "municipioResidencia", etiqueta: "Municipio de residencia" },
    ],
  },
  {
    grupo: "Atención institucional",
    campos: [
      { campo: "servicioDiagnostico", etiqueta: "Servicio al diagnóstico" },
      { campo: "servicio48h", etiqueta: "Servicio 48 h antes" },
      { campo: "fechaIngresoIps", etiqueta: "Ingreso a la IPS" },
      { campo: "fechaIngresoServicio", etiqueta: "Ingreso al servicio" },
      { campo: "diagnosticoBase", etiqueta: "Diagnóstico base" },
      { campo: "comorbilidades", etiqueta: "Comorbilidades" },
    ],
  },
  {
    grupo: "Información clínica",
    campos: [
      { campo: "fechaInicioSintomas", etiqueta: "Inicio de síntomas" },
      { campo: "fechaTomaMuestra", etiqueta: "Toma de muestra" },
      { campo: "tipoMuestra", etiqueta: "Tipo de muestra" },
      { campo: "microorganismo", etiqueta: "Microorganismo" },
      { campo: "perfilResistencia", etiqueta: "Perfil de resistencia" },
      { campo: "diagnosticoIaas", etiqueta: "Diagnóstico IAAS" },
      { campo: "tipoClasificacion", etiqueta: "Tipo de clasificación (Infección/Colonización)" },
      { campo: "clasificacionIaas", etiqueta: "Clasificación IAAS (Primaria/Reincidente)" },
      { campo: "dispositivos", etiqueta: "Dispositivos" },
      { campo: "medicamentosComunes", etiqueta: "Medicamentos comunes" },
      { campo: "antibioticos", etiqueta: "Antibióticos" },
      { campo: "estadoPaciente", etiqueta: "Estado del paciente" },
      { campo: "fechaDefuncion", etiqueta: "Fecha de defunción" },
    ],
  },
  {
    grupo: "Sistema de vigilancia",
    campos: [
      { campo: "sivigilaId", etiqueta: "ID del sistema de vigilancia" },
      { campo: "semanaEpidemiologica", etiqueta: "Semana epidemiológica" },
    ],
  },
];

const TOTAL_CAMPOS = GRUPOS_MAPEO.reduce((acc, g) => acc + g.campos.length, 0);
const PASOS = ["Archivo", "Mapeo de columnas", "Opciones", "Resultado"];

function firmaCalidad(mapeo: Record<string, string>, clasificacion: string, prefijo: string) {
  const campos = GRUPOS_MAPEO.flatMap(g => g.campos.map(c => c.campo));
  return JSON.stringify([campos.map(c => [c, mapeo[c] || ""]), clasificacion, prefijo.trim()]);
}

export default function ImportView() {
  const setVista = useUiStore((s) => s.setVista);
  const queryClient = useQueryClient();
  const { responsable } = useResponsableStore();
  const inputRef = useRef<HTMLInputElement>(null);

  const [paso, setPaso] = useState(1);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [arrastrando, setArrastrando] = useState(false);
  const [preview, setPreview] = useState<PreviewResp | null>(null);
  const [mapeo, setMapeo] = useState<Record<string, string>>({});
  const [ipsId, setIpsId] = useState("");
  const [broteId, setBroteId] = useState("");
  const [clasificacionDefault, setClasificacionDefault] = useState("PENDIENTE");
  const [prefijoSivigila, setPrefijoSivigila] = useState("");
  const [motivoImportacion, setMotivoImportacion] = useState("");
  const [resultado, setResultado] = useState<ResultadoResp | null>(null);

  const { data: ipsActivas } = useQuery<IpsItem[]>({
    queryKey: ["ips", "activas"],
    queryFn: async () => {
      const r = await fetch("/api/ips?soloActivas=true");
      if (!r.ok) throw new Error("Error consultando IPS");
      return (await r.json()) as IpsItem[];
    },
  });

  const { data: brotes } = useQuery<BroteRef[]>({
    queryKey: ["brotes"],
    queryFn: async () => {
      const r = await fetch("/api/brotes");
      if (!r.ok) throw new Error("Error consultando brotes");
      return (await r.json()) as BroteRef[];
    },
  });

  // ---------- Paso 1: preview del archivo ----------
  const previewMut = useMutation({
    mutationFn: async (file: File) => {
      const fd = new FormData();
      fd.append("archivo", file);
      fd.append("clasificacionDefault", clasificacionDefault);
      fd.append("prefijoSivigila", prefijoSivigila);
      const r = await fetch("/api/importaciones/preview", { method: "POST", body: fd });
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.error ?? "No fue posible analizar el archivo");
      return data as PreviewResp;
    },
    onSuccess: (data, file) => {
      const inicial: Record<string, string> = {};
      for (const g of GRUPOS_MAPEO) {
        for (const c of g.campos) inicial[c.campo] = data.mapeoSugerido[c.campo] ?? "";
      }
      setArchivo(file);
      setPreview(data);
      setMapeo(inicial);
      setResultado(null);
      setPaso(1);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  function manejarArchivo(file: File) {
    if (previewMut.isPending) return;
    if (!/\.(xlsx|xls|csv|txt)$/i.test(file.name)) {
      toast.error("Formato no soportado. Use un archivo .xlsx, .xls, .csv o .txt");
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast.error("El archivo supera el tamaño máximo de 10 MB");
      return;
    }
    setPreview(null);
    setArchivo(null);
    previewMut.mutate(file);
  }

  const revisionMut = useMutation({
    mutationFn: async (_destino: number) => {
      if (!archivo) throw new Error("Seleccione un archivo");
      const fd = new FormData();
      fd.append("archivo", archivo);
      fd.append("mapeo", JSON.stringify(mapeo));
      fd.append("clasificacionDefault", clasificacionDefault);
      fd.append("prefijoSivigila", prefijoSivigila);
      const r = await fetch("/api/importaciones/preview", { method: "POST", body: fd });
      const data = await r.json().catch(() => null);
      if (!r.ok) throw new Error(data?.error ?? "No fue posible revisar el mapeo");
      return data as PreviewResp;
    },
    onSuccess: (data, destino) => { setPreview(data); setPaso(destino); },
    onError: (e: Error) => toast.error(e.message),
  });

  const calidadActualizada = preview != null && firmaCalidad(mapeo, clasificacionDefault, prefijoSivigila) ===
    firmaCalidad(preview.calidad.mapeoAplicado, preview.calidad.clasificacionDefault, preview.calidad.prefijoAplicado);

  // ---------- Paso 3 → 4: ejecutar importación ----------
  const ejecutarMut = useMutation({
    mutationFn: async () => {
      if (!archivo) throw new Error("No hay archivo para importar");
      if (!calidadActualizada) throw new Error("Actualice el informe con el mapeo y las opciones actuales antes de importar");
      const fd = new FormData();
      fd.append("archivo", archivo);
      const mapeoLimpio = Object.fromEntries(Object.entries(mapeo).filter(([, col]) => !!col));
      fd.append("mapeo", JSON.stringify(mapeoLimpio));
      if (ipsId) fd.append("ipsId", ipsId);
      if (broteId) fd.append("broteId", broteId);
      fd.append("clasificacionDefault", clasificacionDefault);
      if (prefijoSivigila.trim()) fd.append("prefijoSivigila", prefijoSivigila.trim());
      // fetchAudit agrega responsable y motivo como campos del formulario
      const r = await fetchAudit("/api/importaciones/ejecutar", "POST", {
        responsable,
        motivo: motivoImportacion.trim() || undefined,
        formData: fd,
      });
      if (!r.ok) throw new Error(await leerError(r));
      return (await r.json()) as ResultadoResp;
    },
    onSuccess: (data) => {
      setResultado(data);
      setPaso(4);
      if (data.importados > 0) {
        toast.success(`Importación completada: ${data.importados} casos registrados`);
      } else {
        toast.error("No se importó ningún caso. Revise el mapeo y los errores reportados.");
      }
      queryClient.invalidateQueries({ queryKey: ["casos"] });
      queryClient.invalidateQueries({ queryKey: ["brotes"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard"] });
      queryClient.invalidateQueries({ queryKey: ["ips"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const camposMapeados = Object.values(mapeo).filter((v) => v !== "").length;

  function reiniciar() {
    setPaso(1);
    setArchivo(null);
    setPreview(null);
    setMapeo({});
    setIpsId("");
    setBroteId("");
    setClasificacionDefault("PENDIENTE");
    setPrefijoSivigila("");
    setMotivoImportacion("");
    setResultado(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  const copiarLote = () => {
    if (!resultado?.loteId) return;
    navigator.clipboard
      .writeText(resultado.loteId)
      .then(() => toast.success("Identificador del lote copiado"))
      .catch(() => toast.error("No fue posible copiar el identificador"));
  };

  return (
    <div>
      <PageHeader
        title="Importar del sistema de vigilancia"
        description="Cargue el archivo de datos del evento (Excel, CSV o TXT) y mapee las columnas a la matriz de caracterización."
      />

      <Stepper paso={paso} />

      {/* ---------------- Paso 1: Archivo ---------------- */}
      {paso === 1 && (
        <div className="grid gap-4 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <CardContent className="p-4 sm:p-6">
              <div
                role="button"
                tabIndex={0}
                aria-label="Seleccionar o arrastrar el archivo de datos del evento"
                onClick={() => inputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    inputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setArrastrando(true);
                }}
                onDragLeave={() => setArrastrando(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setArrastrando(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) manejarArchivo(f);
                }}
                className={cn(
                  "flex min-h-[280px] cursor-pointer flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed p-8 text-center transition-colors",
                  arrastrando
                    ? "border-teal-500 bg-teal-50/60"
                    : "border-zinc-300 bg-muted/20 hover:border-teal-400 hover:bg-teal-50/30"
                )}
              >
                <div className="rounded-full border border-teal-200 bg-teal-50 p-4">
                  <FileUp className="h-8 w-8 text-teal-700" />
                </div>
                <div>
                  <p className="font-medium text-foreground">Arrastre o seleccione el archivo</p>
                  <p className="text-sm text-muted-foreground mt-1">
                    Datos del evento: .xlsx, .xls, .csv o .txt (máx 10 MB)
                  </p>
                </div>
                {previewMut.isPending ? (
                  <div className="flex items-center gap-2 text-sm font-medium text-teal-700">
                    <Loader2 className="h-4 w-4 animate-spin" /> Analizando fechas, duplicados y calidad de los datos…
                  </div>
                ) : (
                  <Button type="button" className="bg-teal-600 hover:bg-teal-700" disabled={previewMut.isPending}>
                    <Upload className="mr-2 h-4 w-4" /> Seleccionar archivo
                  </Button>
                )}
                <input
                  ref={inputRef}
                  type="file"
                  className="hidden"
                  accept=".xlsx,.xls,.csv,.txt"
                  disabled={previewMut.isPending}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) manejarArchivo(f);
                    e.target.value = "";
                  }}
                />
              </div>
            </CardContent>
          </Card>

          <Card className="h-fit">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2">
                <Info className="h-4 w-4 text-teal-700" /> Antes de importar
              </CardTitle>
              <CardDescription>Orientación para el archivo clásico del sistema de vigilancia</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm text-muted-foreground">
              <p>
                El archivo clásico de datos del evento del sistema de vigilancia suele traer variables demográficas y de notificación; el
                mapeo flexible le permite vincular cualquier estructura de columnas.
              </p>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>Se leerá la primera hoja del archivo.</li>
                <li>La primera fila debe contener los nombres de las columnas.</li>
                <li>Las filas sin nombre ni documento se omitirán.</li>
                <li>Los casos importados quedan con fuente “Sistema de vigilancia”.</li>
                <li>Podrá vincular los casos a una IPS y a un brote en el paso 3.</li>
              </ul>
              <p className="text-xs">Para las pruebas locales, utilice únicamente datos ficticios.</p>
            </CardContent>
          </Card>
          {preview && !previewMut.isPending && (
            <div className="min-w-0 lg:col-span-3 space-y-4">
              <InformeCalidadArchivo informe={preview.calidad} archivo={preview.nombreArchivo} desactualizado={!calidadActualizada} />
              {!calidadActualizada && <Button variant="outline" disabled={revisionMut.isPending} onClick={() => revisionMut.mutate(1)}>{revisionMut.isPending ? "Actualizando…" : "Actualizar informe con el mapeo actual"}</Button>}
              <p className="text-xs text-muted-foreground">Revisión preliminar del archivo. Puede ajustar el mapeo en el siguiente paso; se analizará de nuevo antes de continuar.</p>
              <div className="flex justify-end">
                <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => setPaso(2)}>Revisar mapeo y continuar</Button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------------- Paso 2: Mapeo ---------------- */}
      {paso === 2 && preview && (
        <div className="space-y-4">
          <Card>
            <CardContent className="p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="rounded-lg border border-teal-200 bg-teal-50 p-2 shrink-0">
                    <FileSpreadsheet className="h-5 w-5 text-teal-700" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium truncate">{preview.nombreArchivo}</p>
                    <p className="text-xs text-muted-foreground">
                      {preview.totalFilas} filas detectadas · {preview.columnas.length} columnas
                    </p>
                  </div>
                </div>
                <Button variant="outline" size="sm" disabled={revisionMut.isPending} onClick={() => setPaso(1)}>
                  <ArrowLeft className="mr-1.5 h-4 w-4" /> Cambiar archivo
                </Button>
              </div>

              <div className="mt-4 overflow-auto max-h-72 rounded-lg border">
                <Table className="min-w-[700px]">
                  <TableHeader className="sticky top-0 bg-muted">
                    <TableRow>
                      {preview.columnas.map((col) => (
                        <TableHead key={col} className="whitespace-nowrap">
                          {col}
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {preview.vistaPrevia.map((fila, i) => (
                      <TableRow key={i}>
                        {preview.columnas.map((col) => {
                          const v = fila[col];
                          return (
                            <TableCell key={col} className="text-xs whitespace-nowrap max-w-[180px] truncate">
                              {v === null || v === undefined ? "—" : String(v)}
                            </TableCell>
                          );
                        })}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground mt-2">Vista previa de las primeras {preview.vistaPrevia.length} filas del archivo.</p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Mapeo de columnas</CardTitle>
              <CardDescription>
                Indique qué columna del archivo corresponde a cada campo de la matriz de caracterización (Anexo 1).
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              {GRUPOS_MAPEO.map((g) => (
                <div key={g.grupo}>
                  <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 mb-2.5">{g.grupo}</p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {g.campos.map(({ campo, etiqueta }) => (
                      <div key={campo} className="space-y-1.5">
                        <Label htmlFor={`map-${campo}`} className="text-xs font-medium">
                          {etiqueta}
                        </Label>
                        <Select
                          disabled={revisionMut.isPending}
                          value={mapeo[campo] || VACIO}
                          onValueChange={(v) => setMapeo((m) => ({ ...m, [campo]: v === VACIO ? "" : v }))}
                        >
                          <SelectTrigger id={`map-${campo}`} className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={VACIO}>— No mapear —</SelectItem>
                            {preview.columnas.map((col) => (
                              <SelectItem key={col} value={col}>
                                {col}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{camposMapeados}</span> de {TOTAL_CAMPOS} campos mapeados
              {camposMapeados === 0 && " — mapee al menos una columna para continuar"}
            </p>
            <div className="flex gap-2">
              <Button variant="outline" disabled={revisionMut.isPending} onClick={() => setPaso(1)}>
                Atrás
              </Button>
              <Button className="bg-teal-600 hover:bg-teal-700" disabled={camposMapeados === 0 || revisionMut.isPending} onClick={() => revisionMut.mutate(3)}>
                {revisionMut.isPending ? "Revisando calidad…" : "Continuar"}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* ---------------- Paso 3: Opciones ---------------- */}
      {paso === 3 && preview && (
        <div className="space-y-4">
        <InformeCalidadArchivo informe={preview.calidad} archivo={preview.nombreArchivo} desactualizado={!calidadActualizada} />
        {!calidadActualizada && <Button variant="outline" disabled={revisionMut.isPending} onClick={() => revisionMut.mutate(3)}>{revisionMut.isPending ? "Actualizando…" : "Actualizar informe con las opciones actuales"}</Button>}
        <Card className="max-w-3xl">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Opciones de importación</CardTitle>
            <CardDescription>
              Asigne los casos a una IPS, vincúlelos a un brote y defina la clasificación por defecto. Se importarán{" "}
              {preview.totalFilas} filas del archivo.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="imp-ips">IPS de destino (opcional)</Label>
                <Select value={ipsId} onValueChange={setIpsId}>
                  <SelectTrigger id="imp-ips" className="w-full">
                    <SelectValue placeholder="— No asignar —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— No asignar —</SelectItem>
                    {(ipsActivas ?? []).map((i) => (
                      <SelectItem key={i.id} value={i.id}>
                        {i.nombre}
                        {i.municipio ? ` (${i.municipio})` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">Todos los casos importados quedarán asociados a esta institución.</p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="imp-brote">Brote destino (opcional)</Label>
                <Select value={broteId} onValueChange={setBroteId}>
                  <SelectTrigger id="imp-brote" className="w-full">
                    <SelectValue placeholder="— Sin brote (casos individuales) —" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={VACIO}>— Sin brote (casos individuales) —</SelectItem>
                    {(brotes ?? []).map((b) => (
                      <SelectItem key={b.id} value={b.id}>
                        {b.codigo} — {b.microorganismo ?? "En estudio"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {broteId && broteId !== VACIO && (
              <div className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <p>
                  Vinculará <strong>TODOS</strong> los casos importados al brote{" "}
                  <span className="font-mono font-semibold">{brotes?.find((b) => b.id === broteId)?.codigo ?? ""}</span>.
                  Verifique que los casos del archivo pertenezcan efectivamente a esta investigación.
                </p>
              </div>
            )}

            <div className="space-y-2">
              <Label>Clasificación por defecto</Label>
              <p className="text-xs text-muted-foreground">Esta opción se aplica a las celdas vacías de clasificación. Si cambia esta opción o el prefijo, actualice el informe antes de importar.</p>
              <RadioGroup value={clasificacionDefault} onValueChange={setClasificacionDefault} className="flex flex-col sm:flex-row gap-3">
                <label className={cn("flex flex-1 cursor-pointer items-start gap-3 rounded-lg border p-3", clasificacionDefault === "PENDIENTE" ? "border-amber-300 bg-amber-50/60" : "border-zinc-200")}>
                  <RadioGroupItem value="PENDIENTE" className="mt-1" />
                  <span><span className="block text-sm font-medium">Pendiente de revisión</span><span className="block text-xs text-muted-foreground">Conserva sin clasificar los registros que no traigan clasificación.</span></span>
                </label>
                <label
                  className={cn(
                    "flex flex-1 cursor-pointer items-start gap-3 rounded-lg border p-3",
                    clasificacionDefault === "INFECCION" ? "border-rose-300 bg-rose-50/60" : "border-zinc-200"
                  )}
                >
                  <RadioGroupItem value="INFECCION" className="mt-1" />
                  <span>
                    <span className="block text-sm font-medium">Infección</span>
                    <span className="block text-xs text-muted-foreground">Se aplicará cuando el archivo no traiga la columna de clasificación</span>
                  </span>
                </label>
                <label
                  className={cn(
                    "flex flex-1 cursor-pointer items-start gap-3 rounded-lg border p-3",
                    clasificacionDefault === "COLONIZACION" ? "border-teal-400 bg-teal-50/60" : "border-zinc-200"
                  )}
                >
                  <RadioGroupItem value="COLONIZACION" className="mt-1" />
                  <span>
                    <span className="block text-sm font-medium">Colonización</span>
                    <span className="block text-xs text-muted-foreground">Útil al importar cultivos de tamizaje o vigilancia</span>
                  </span>
                </label>
              </RadioGroup>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="imp-prefijo">Prefijo de ID del sistema de vigilancia (opcional)</Label>
              <Input
                id="imp-prefijo"
                value={prefijoSivigila}
                onChange={(e) => setPrefijoSivigila(e.target.value)}
                placeholder="Ej. EVT-2025-371"
                className="max-w-xs font-mono"
                maxLength={40}
              />
              <p className="text-xs text-muted-foreground">
                Si el archivo no tiene ID de notificación, se generará PREFIJO-1, PREFIJO-2… para cada fila.
              </p>
            </div>

            {/* Trazabilidad de la importación */}
            <div className="space-y-1.5">
              <Label htmlFor="imp-motivo">Motivo de la importación (opcional)</Label>
              <Textarea
                id="imp-motivo"
                rows={2}
                value={motivoImportacion}
                onChange={(e) => setMotivoImportacion(e.target.value)}
                placeholder="Ej. Carga inicial del evento EVT-2025-371 notificado por la UPGD"
                maxLength={500}
              />
              <p className="text-xs text-muted-foreground">
                Se conserva junto con el responsable registrado y queda asociado a cada caso importado.
              </p>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-2">
              <Button variant="outline" onClick={() => setPaso(2)} disabled={ejecutarMut.isPending}>
                Atrás
              </Button>
              <Button
                className="bg-teal-600 hover:bg-teal-700 min-w-[200px]"
                disabled={ejecutarMut.isPending || revisionMut.isPending || !calidadActualizada}
                onClick={() => ejecutarMut.mutate()}
              >
                {ejecutarMut.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Importando…
                  </>
                ) : (
                  <>
                    <Upload className="mr-2 h-4 w-4" /> Importar {preview.totalFilas} casos
                  </>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>
        </div>
      )}

      {/* ---------------- Paso 4: Resultado ---------------- */}
      {paso === 4 && resultado && (
        <div className="space-y-4">
          <div className="grid gap-4 grid-cols-1 sm:grid-cols-3">
            <StatCard
              titulo="Importados"
              valor={resultado.importados}
              detalle="Casos registrados en la matriz"
              icono={<CheckCircle2 className="h-5 w-5" />}
              tono="emerald"
            />
            <StatCard
              titulo="Omitidos"
              valor={resultado.omitidos}
              detalle="Filas sin nombre ni documento o con error"
              icono={<AlertTriangle className="h-5 w-5" />}
              tono="amber"
            />
            <StatCard
              titulo="Total de filas"
              valor={resultado.total}
              detalle={preview?.nombreArchivo ?? "Archivo procesado"}
              icono={<FileSpreadsheet className="h-5 w-5" />}
              tono="zinc"
            />
          </div>

          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-base flex items-center gap-2">
                {resultado.importados > 0 ? (
                  <>
                    <CheckCircle2 className="h-5 w-5 text-emerald-600" /> Importación finalizada
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-5 w-5 text-amber-600" /> Importación sin casos registrados
                  </>
                )}
              </CardTitle>
              <CardDescription>
                {resultado.errores.length > 0
                  ? "Revise el detalle de las filas omitidas o con error."
                  : "Todas las filas del archivo fueron procesadas correctamente."}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {resultado.loteId && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-teal-200 bg-teal-50/60 px-3 py-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <History className="h-4 w-4 text-teal-700 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-teal-900">Lote de importación</p>
                      <p className="font-mono text-sm font-semibold text-teal-800 truncate">{resultado.loteId}</p>
                      <p className="text-[11px] text-teal-800/80 mt-0.5">
                        Trazabilidad por registro disponible en Historial y respaldos.
                      </p>
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="border-teal-300 text-teal-700 hover:bg-teal-100 shrink-0" onClick={copiarLote}>
                    <Copy className="mr-1.5 h-3.5 w-3.5" /> Copiar
                  </Button>
                </div>
              )}
              {resultado.errores.length > 0 && (
                <ScrollArea className="h-64 rounded-lg border bg-zinc-950">
                  <div className="p-3 space-y-1">
                    {resultado.errores.map((err, i) => (
                      <p key={i} className="font-mono text-xs text-zinc-300">
                        {err}
                      </p>
                    ))}
                  </div>
                </ScrollArea>
              )}
            </CardContent>
          </Card>

          <div className="flex flex-col sm:flex-row sm:justify-end gap-2">
            <Button variant="outline" onClick={reiniciar}>
              <RotateCcw className="mr-2 h-4 w-4" /> Importar otro archivo
            </Button>
            <Button className="bg-teal-600 hover:bg-teal-700" onClick={() => setVista("casos")}>
              <Users className="mr-2 h-4 w-4" /> Ver casos importados
            </Button>
          </div>
        </div>
      )}

      {/* Seguro de estado (no debería verse en condiciones normales) */}
      {paso > 1 && !preview && (
        <EmptyState
          titulo="Sesión de importación inconsistente"
          descripcion="No hay archivo cargado. Inicie nuevamente el asistente."
          accion={<Button onClick={reiniciar}>Volver al inicio</Button>}
        />
      )}

      {/* Indicador de archivo activo entre pasos */}
      {paso >= 2 && paso <= 3 && preview && (
        <Badge variant="outline" className="bg-teal-50 text-teal-700 border-teal-200 font-mono mt-4">
          {preview.nombreArchivo}
        </Badge>
      )}
    </div>
  );
}

// ---------- Stepper visual ----------

function Stepper({ paso }: { paso: number }) {
  return (
    <ol className="mb-6 flex items-start overflow-x-auto" aria-label="Pasos del asistente de importación">
      {PASOS.map((etiqueta, i) => {
        const n = i + 1;
        const hecho = paso > n;
        const actual = paso === n;
        return (
          <li key={etiqueta} className={cn("flex items-start", i < PASOS.length - 1 && "flex-1 min-w-fit")}>
            <div className="flex flex-col items-center gap-1.5 min-w-[88px] sm:min-w-[110px]">
              <div
                aria-current={actual ? "step" : undefined}
                className={cn(
                  "flex h-9 w-9 items-center justify-center rounded-full border-2 text-sm font-semibold transition-colors",
                  hecho
                    ? "border-teal-600 bg-teal-600 text-white"
                    : actual
                      ? "border-teal-600 bg-teal-50 text-teal-700"
                      : "border-zinc-200 bg-white text-zinc-400"
                )}
              >
                {hecho ? <Check className="h-4 w-4" /> : n}
              </div>
              <span
                className={cn(
                  "text-[11px] sm:text-xs font-medium text-center leading-tight whitespace-nowrap",
                  actual ? "text-teal-700" : hecho ? "text-foreground" : "text-muted-foreground"
                )}
              >
                {n}. {etiqueta}
              </span>
            </div>
            {i < PASOS.length - 1 && (
              <div aria-hidden="true" className={cn("mt-[17px] h-0.5 flex-1 min-w-4 rounded", hecho ? "bg-teal-600" : "bg-zinc-200")} />
            )}
          </li>
        );
      })}
    </ol>
  );
}
