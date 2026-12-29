// Empaqueta la exportación pública de Floorplan. No lee la caché ni el informe de salud.
import {readFileSync, writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const root = fileURLToPath(new URL('../', import.meta.url))
const file = process.argv[2]
if (!file) throw new Error('Indica la ruta del HTML exportado con Floorplan')
const original = readFileSync(file, 'utf8').replaceAll('\r\n','\n')
const block = original.match(/window\.FLOORPLAN = (\{.*?\});<\/script>/)
assert(block && original.includes('data-floorplan-policy="export"'))
const g = JSON.parse(block[1])
assert(g.meta.exported && !g.health && !g.recent && !g.meta.root && !g.meta.repos.some(x=>x.remote))
assert(!/([A-Za-z]:[\\/]+Users[\\/]|\/home\/|\/Users\/)/i.test(block[1]))
g.meta.rootName = g.meta.repos[0].name = 'INSIGNIAAS'
const source = g.meta.repos[0].head
assert(/^[0-9a-f]{40}$/.test(source))
const files = new Map(g.files.map(f=>[f.p,f]))
const byID = new Map(g.nodes.map(n=>[n.id,n]))
const views = ['dashboard','brotes','casos','import','alertas','indicadores','ips','historial']
// Las ocho vistas viven en / y se eligen con el menú de src/app/page.tsx.
// Para cada una se conservan las operaciones que el análisis vincula a su código.
g.screens = views.map(key=>{
  const id = 'web.'+key
  const section = byID.get(id)
  const group = g.files.filter(f=>f.n===id)
  const view = group.find(f=>f.p.endsWith('-view.tsx'))
  assert(view, id)
  const refs = new Set(group.map(f=>'f:'+f.p))
  const behind = [{id:'f:'+view.p, note:section.summary, kind:'screen'}]
  for(const f of group) if(f!==view) behind.push({id:'f:'+f.p,note:f.d,kind:'part'})
  const labels = new Set(g.links.filter(l=>refs.has(l.a)&&l.k==='http').flatMap(l=>l.labels||[]))
  const handlers = new Set()
  g.routes.forEach((r,i)=>{
    if(!labels.has(r.m+' '+r.p)) return
    behind.push({id:'r:'+i, note:r.d, kind:'request'})
    handlers.add(r.f)
  })
  for (const p of handlers) behind.push({id:'f:'+p, note:files.get(p).d, kind:'server'})
  if (handlers.size) behind.push({id:'f:sites/storage.ts', note:files.get('sites/storage.ts').d,kind:'data'})
  return {id:'screen:'+id,app:'web',file:view.p,name:section.label,url:'Menú · '+section.label,description:section.summary,behind}
})
const slim = {
  source, project:g.project, nodes:g.nodes.map(({id,parent,label,summary,details,stats})=>({id,parent,label,summary,details,count:stats.files})),
  views:g.screens.map(s=>({node:files.get(s.file).n,requests:s.behind.filter(b=>b.kind==='request').map(b=>Number(b.id.slice(2)))})),
  files:g.files.map(({p,n,name,d})=>({p,n,name,d})),routes:g.routes.map(({f,m,p,name,d})=>({f,m,p,name,d})),tour:g.tour
}
assert(slim.files.every(f=>f.name&&f.d) && slim.routes.every(r=>r.name&&r.d))
writeFileSync(join(root,'assets','datos.js'),'window.insigniaas = '+JSON.stringify(slim)+'\n')
const esc = s=>JSON.stringify(s).replaceAll('<','\\u003c').replaceAll('>','\\u003e')
const es = {
  'One real path':'Un ejemplo real','Press Play to follow it through the code, one step at a time.':'Pulsa el botón para seguir el recorrido paso a paso.',
  'A copy of this map to look around in. Asking questions needs Floorplan with Claude Code or Codex, in the codebase itself.':'Mapa público de la arquitectura de INSIGNIAAS.',
  'what users and staff open':'lo que ve el equipo','servers, background work, shared code':'funciones y datos compartidos','other companies your app relies on':'almacenamiento y generación de texto',
  'Made with':'Hecho con','free and open source':'software libre','Exported copy':'Copia del mapa','Exported':'Actualizado','Show details':'Ver detalles','Depends on':'Depende de',
  'Play it':'Ver recorrido','Pick a screen of the app to see everything behind it':'Elige una de las ocho vistas para ver cómo funciona','A one-minute tour of this codebase':'Recorre el proyecto en un minuto',
  'Replay this tour any time from':'Puedes repetir esta guía desde','at the top.':'arriba.','shows everything behind any page.':'muestra cómo funciona cada sección.',
  'Go to source':'Ver origen','Go to target':'Ver destino','This is a screen':'Vista de la aplicación','See everything behind this screen':'Cómo funciona esta vista',
  'No matches':'Sin coincidencias','Filter screens':'Filtrar vistas','Search by name, description, path or endpoint':'Buscar por nombre, descripción, ruta u operación',
  'Laying out…':'Organizando el mapa…','Nothing inside.':'No hay elementos internos.','Double-click to explore':'Doble clic para explorar','Open this part':'Abrir esta sección',
  'Show connections':'Ver conexiones','Copy link':'Copiar enlace','Copy path':'Copiar ruta','Click to open':'Abrir','Drag to resize':'Arrastra para cambiar el ancho','Focus on this':'Centrar aquí',
  'Step by step':'Paso a paso','Previous':'Anterior','Next':'Siguiente','Close':'Cerrar','End flow':'Terminar recorrido','Restart flow':'Reiniciar recorrido',
  'Overview':'Vista general', 'Start here':'Iniciar guía','Search files, routes, modules':'Buscar en el mapa',
  'Search files, endpoints, modules':'Buscar en el mapa','Back to overview':'Volver al inicio','Search screens':'Buscar en las vistas',
  'Screens':'Vistas', 'Flows':'Recorridos', 'Guided flows':'Recorridos', 'Systems':'Áreas', 'Files':'Archivos',
  'Outside services':'Servicios externos','Apps people use':'Pantallas','Behind the scenes':'Procesos internos','Files and endpoints':'Archivos y operaciones',
  'Everything behind ':'Cómo funciona ', 'Endpoints':'Operaciones', 'Entrypoints':'Puntos de entrada','Repositories':'Repositorios',
  'Connection types':'Tipos de conexión','Toggle details':'Mostrar u ocultar detalles','Show technical detail':'Ver detalles técnicos',
  'Zoom in':'Acercar','Zoom out':'Alejar','Fit to screen':'Ajustar al espacio','Up one level':'Subir un nivel',
  'Click a card to inspect it · double-click to open it':'Selecciona una tarjeta o haz doble clic para abrirla',
  'Show on map':'Ver en el mapa','Web requests':'Solicitudes','Reads & writes data':'Lectura y escritura','Background jobs':'Tareas en segundo plano',
  'Used by':'Quién lo usa','Open in map':'Ver en el mapa','What uses this':'Quién lo usa','What this uses':'Qué usa',
  'Show all':'Mostrar todo', 'Search the map':'Buscar en el mapa', 'Shown on these screens':'Vistas relacionadas',
  'No results':'Sin resultados', 'Click to inspect':'Selecciona para consultar','Double-click to open':'Doble clic para abrir',
  'Back to map':'Volver al mapa', 'Next step':'Siguiente paso', 'Previous step':'Paso anterior','Start tour':'Empezar',
  'Resume tour':'Reanudar','Skip tour':'Saltar guía','End tour':'Terminar guía','Play flow':'Ver recorrido','Restart tour':'Reiniciar guía',
  'Watch a real request':'Sigue una solicitud', 'Start from a screen':'Empezar por una vista','Pick a screen to see everything behind it':'Elige una vista para explorarla'
}
const word = {Uses:'Utiliza',Calls:'Llamadas',Configuration:'Configuración',Contains:'Contiene',Open:'Abrir',Close:'Cerrar',Home:'Inicio',Search:'Buscar',Next:'Siguiente',Back:'Atrás',Done:'Listo',Exit:'Salir',Skip:'Omitir',Finish:'Terminar',Play:'Reproducir',Pause:'Pausa',Details:'Detalles',Restart:'Reiniciar',Previous:'Anterior',Copy:'Copiar',Cancel:'Cancelar',Reset:'Restablecer',More:'Más',File:'Archivo',Folder:'Carpeta',All:'Todo',Routes:'Rutas',Codebase:'Proyecto',System:'Sistema'}
function translate(txt){
  txt=txt.replace("const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;",`const plural=(n,w)=>{
    const words={file:['archivo','archivos'],endpoint:['operación','operaciones'],module:['módulo','módulos'],step:['paso','pasos'],connection:['conexión','conexiones'],call:['llamada','llamadas'],screen:['vista','vistas'],part:['parte','partes'],request:['solicitud','solicitudes'],symbol:['símbolo','símbolos'],folder:['carpeta','carpetas']}
    return n+' '+(words[w]?.[n===1?0:1]||w+(n===1?'':'s'))
  };`)
  txt=txt.replaceAll("'planned files' : 'files'","'archivos previstos' : 'archivos'").replaceAll('} lines','} líneas')
    .replaceAll("'elk.layered.spacing.nodeNodeBetweenLayers': '130'", "'elk.layered.spacing.nodeNodeBetweenLayers': '76'")
    .replace('if (opts.keepTransform) applyTransform(); else fit(false);',`if(opts.keepTransform) applyTransform()
    else {
      fit(false)
      const a=freeArea(), minZoom=isPhone()?0.67:0.63
      if (state.t.k<minZoom && res.children.length){
        const focus=res.children.find(c=>c.id===state.selected) || res.children.find(c=>c.id==='n:worker') || res.children.find(c=>!c.id.startsWith('x:')) || res.children[0]
        setT({k:minZoom,x:a.x+a.w/2-(focus.x+focus.width/2)*minZoom,y:a.y+a.h/2-(focus.y+focus.height/2)*minZoom},false)
      }
    }`)
  for(const [k,v] of Object.entries(es)) txt=txt.replaceAll(k,(match,i,s)=>/[A-Za-z_$]/.test(s[i-1] || '') || /[A-Za-z_$]/.test(s[i+k.length] || '') ? match : v)
  for(const [k,v] of Object.entries(word)) txt=txt.replaceAll("'"+k+"'","'"+v+"'").replaceAll('>'+k+'<','>'+v+'<')
  return txt.replaceAll("let mem = 'auto'", "let mem = 'dark'").replaceAll('Inside $'+'{','Dentro de $'+'{').replaceAll('>files<','>archivos<').replaceAll('>lines<','>líneas<').replaceAll('>endpoints<','>operaciones<')
}
// Traducciones en la copia compartida. Los nombres internos y las bibliotecas de terceros quedan intactos.
const hash = s=>createHash('sha256').update(s).digest('base64')
const replacements = []
let html = original.replace(/<script>([\s\S]*?)<\/script>/g, (_,body)=>{
  let next=body
  if (body.startsWith('window.FLOORPLAN = ')) next='window.FLOORPLAN = '+esc(g)+';'
  else if(body.length < 320000 && !body.includes('floorplan graph queries')) next=translate(body)
  new vm.Script(next)
  if(next!==body) replacements.push([hash(body),hash(next)])
  return '<script>'+next+'</script>'
})
for (const [from,to] of replacements) {
  assert(html.includes("'sha256-"+from+"'"))
  html=html.replace("'sha256-"+from+"'","'sha256-"+to+"'")
}
html=html.replace(/<header>[\s\S]*?<\/header>/,s=>translate(s))
  .replace('placeholder="Search by name, description, path or route…"','placeholder="Buscar por nombre, descripción o ruta…"')
  .replace('<html lang="en">','<html lang="es">').replace('<title>INSIGNIAAS map</title>','<title>Explorador · INSIGNIAAS</title>')
  .replace('</head>',`<style>
  :root[data-theme=dark]{--bg:#090e12;--bg-rgb:9,14,18;--grid:#1b292d;--surface:#111a21;--surface-hover:#19272f;--text:#f3f8f7;--text-2:#b3c5ca;--text-3:#8fa5aa;--n-service:#5de1c8;--n-ui:#80c6fa;--n-data:#ffc789;--n-external:#c4b2ff;--n-library:#76d6c8;--k-import:#617681;--k-data:#f6bd85;--n-feature:#90cafd;--on:#91efda;--on-text:#06231d}
  a.brand{color:inherit;text-decoration:none}a.brand:hover{opacity:.85}
  @media(max-width:800px){.xtag{display:none!important}}
  </style></head>`)
  .replace(/<div class="brand">([\s\S]*?)<\/div>/,'<a href="./" class="brand" aria-label="Volver al mapa general" title="Volver al mapa general">$1</a>')
for(const [,body] of html.matchAll(/<script>([\s\S]*?)<\/script>/g))assert(html.includes("'sha256-"+hash(body)+"'"))
writeFileSync(join(root,'floorplan.html'),html)
console.log(slim.source,slim.files.length,'archivos',g.routes.length,'operaciones',new Set(g.routes.map(r=>r.p)).size,'rutas',g.links.length,'conexiones')
console.log(slim.views.map(v=>[v.node,v.requests.length]))
