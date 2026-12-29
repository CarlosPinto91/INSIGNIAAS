export interface ZonaMapa {
  codigo: string;
  departamento: string;
  nombre: string;
  poligonos: [number, number][][][];
}

export interface BroteGeografico {
  departamento: string;
  municipio: string;
}

export function normalizarTerritorio(nombre: string = ""): string {
  const normal = nombre
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  if (["bogota", "bogotadc", "bogotadistritocapital"].includes(normal)) return "bogotadc";
  if (
    [
      "sanandresyprovidencia",
      "sanandresprovidenciaysantacatalina",
      "archipielagodesanandresprovidenciaysantacatalina",
    ].includes(normal)
  )
    return "archipielagodesanandres";
  return normal;
}

/** Un brote se ubica por la IPS, nunca por la residencia de sus pacientes. */
export function agruparBrotesMapa(
  brotes: BroteGeografico[],
  departamentos: ZonaMapa[],
  municipios: ZonaMapa[],
) {
  const indicesDepto = new Map(
    departamentos.map((d) => [normalizarTerritorio(d.nombre), d.codigo]),
  );
  const indicesMpio = new Map(
    municipios.map((m) => [`${m.departamento}:${normalizarTerritorio(m.nombre)}`, m.codigo]),
  );
  const porDepartamento = new Map<string, number>();
  const porMunicipio = new Map<string, number>();
  const sinMunicipio = new Map<string, number>();
  let sinDepartamento = 0;
  for (const brote of brotes) {
    const departamento = indicesDepto.get(normalizarTerritorio(brote.departamento));
    if (!departamento) {
      sinDepartamento++;
      continue;
    }
    porDepartamento.set(departamento, (porDepartamento.get(departamento) ?? 0) + 1);
    const municipio = indicesMpio.get(`${departamento}:${normalizarTerritorio(brote.municipio)}`);
    if (municipio) porMunicipio.set(municipio, (porMunicipio.get(municipio) ?? 0) + 1);
    else sinMunicipio.set(departamento, (sinMunicipio.get(departamento) ?? 0) + 1);
  }
  return { porDepartamento, porMunicipio, sinDepartamento, sinMunicipio };
}

/** Proyeccion Mercator ajustada al territorio visible, conservando huecos e islas. */
export function proyectarZonas(zonas: ZonaMapa[], ancho = 680, alto = 430) {
  if (!zonas.length) return [];
  const proyectar = ([lon, lat]: [number, number]) => [
    (lon * Math.PI) / 180,
    -Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)),
  ];
  const proyectadas = zonas.map((zona) => ({
    zona,
    poligonos: zona.poligonos.map((poligono) => poligono.map((anillo) => anillo.map(proyectar))),
  }));
  let minX = Infinity,
    minY = Infinity,
    maxX = -Infinity,
    maxY = -Infinity;
  for (const { poligonos } of proyectadas)
    for (const poligono of poligonos)
      for (const anillo of poligono)
        for (const [x, y] of anillo) {
          minX = Math.min(minX, x);
          maxX = Math.max(maxX, x);
          minY = Math.min(minY, y);
          maxY = Math.max(maxY, y);
        }
  if (![minX, minY, maxX, maxY].every(Number.isFinite)) return [];
  const escala = Math.min(
    (ancho - 40) / Math.max(maxX - minX, 1e-9),
    (alto - 40) / Math.max(maxY - minY, 1e-9),
  );
  const offsetX = (ancho - (maxX - minX) * escala) / 2;
  const offsetY = (alto - (maxY - minY) * escala) / 2;
  return proyectadas.map(({ zona, poligonos }) => ({
    ...zona,
    d: poligonos
      .flatMap((p) =>
        p.map(
          (anillo) =>
            anillo
              .map(
                ([x, y], i) =>
                  `${i ? "L" : "M"}${((x - minX) * escala + offsetX).toFixed(2)},${((y - minY) * escala + offsetY).toFixed(2)}`,
              )
              .join("") + "Z",
        ),
      )
      .join(""),
  }));
}
