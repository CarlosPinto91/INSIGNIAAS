import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import vm from 'node:vm'
const read = p=>readFileSync(new URL('../'+p, import.meta.url),'utf8')
const publicMap=read('floorplan.html')
const g=JSON.parse(publicMap.match(/window\.FLOORPLAN = (\{.*?\});<\/script>/)[1])
const a=JSON.parse(read('assets/datos.js').slice('window.insigniaas = '.length))
assert(g.meta.exported && !g.meta.root && !g.recent && !g.health)
assert(a.views.length===8 && g.screens.length===8 && a.views.every(v=>v.requests.length))
assert.equal(a.routes.length,g.routes.length)
assert.equal(a.files.length,g.files.length)
const modules=new Set(a.nodes.map(n=>n.id))
const fileNames=new Set(a.files.map(f=>f.p))
const ids=new Set([...a.nodes.map(n=>'n:'+n.id),...a.files.map(f=>'f:'+f.p),...a.routes.map((r,i)=>'r:'+i)])
for (const f of a.files) assert(f.d && f.name && modules.has(f.n) && !f.p.includes('..'),f.p)
for (const r of a.routes) assert(r.d && r.name && fileNames.has(r.f),r.p)
for (const l of g.links) assert(ids.has(l.a)&&ids.has(l.b),l.a+' > '+l.b)
for (const s of g.screens) for (const b of s.behind) assert(ids.has(b.id),b.id)
for (const t of [...a.tour,...g.flows.flatMap(f=>f.steps)]) assert(ids.has(t.ref),t.ref)
for (const [,body] of publicMap.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
  const h=createHash('sha256').update(body.replaceAll('\r\n','\n')).digest('base64')
  assert(publicMap.includes("'sha256-"+h+"'"))
  new vm.Script(body)
}
for(const [,path] of read('index.html').matchAll(/(?:src|href)="(assets\/[^"]+)"/g))assert(read(path).length)
new vm.Script(read('assets/mapa.js'))
console.log('Mapa verificado',a.views.length,'vistas',a.files.length,'archivos',a.routes.length,'operaciones',g.links.length,'conexiones',g.flows.length,'recorridos')
