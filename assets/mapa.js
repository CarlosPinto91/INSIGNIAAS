'use strict'
const graph = window.insigniaas
const $ = id => document.getElementById(id)
const esc = s => String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const paths = {
  grid:'M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z',
  layers:'M2 7 12 2l10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z M16 16l5 5',
  github:'M9 22v-3.6c-3 .9-4-1.1-4-1.1-.7-1.5-1.6-1.8-1.6-1.8M15 22v-4.2c0-1-.3-1.5-.7-1.9 3.4-.4 6.7-1.7 6.7-7.1 0-1.4-.6-2.7-1.5-3.6.1-.4.6-1.9-.1-3.6 0 0-1.3-.4-4.1 1.5a15 15 0 0 0-6.6 0C5.9 1.2 4.6 1.6 4.6 1.6c-.7 1.7-.2 3.2-.1 3.6A5.5 5.5 0 0 0 3 8.8c0 5.4 3.3 6.7 6.7 7.1-.4.4-.7 1-.7 1.9v1.1',
  play:'M6 3.5 20 12 6 20.5Z', out:'M6 18 18 6 M6 6h12v12', arrow:'M4 12h16m-6-6 6 6-6 6', back:'M20 12H4m6-6-6 6 6 6',
  fit:'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6', close:'m6 6 12 12M18 6 6 18',plus:'M5 12h14M12 5v14',minus:'M5 12h14',
  page:'M3 4h18v13H3z M8 21h8m-4-4v4 M7 8h1m3 0h6M7 12h5',
  worker:'M12 2 3 7v10l9 5 9-5V7Z M7 12h3l2-5 2 10 1-5h2',
  api:'M8 4H5q-2 0-2 2v12q0 2 2 2h3m8-16h3q2 0 2 2v12q0 2-2 2h-3M7 12h10m-4-4 4 4-4 4',
  folder:'M2 7V4h7l3 3h10v13H2Zm0 3h20M12 12v6m-3-3h6',
  db:'M3.5 5c0-4 17-4 17 0s-17 4-17 0zm0 0v14c0 4 17 4 17 0V5M3.5 12c0 4 17 4 17 0',
  bucket:'M3 4h18l-1 5H4zM5 9l1 12h12l1-12m-9 4h4',
  chart:'M4 3v18h17 M9 16v-5m5 5V5m5 11V9',
  ia:'M10 4q1 8 8 9-7 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',
  chat:'M6 4h12a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H9l-6 4V7a3 3 0 0 1 3-3zM8 9h8m-8 4h4',
  test:'M9 2h6v4H9zM9 4H5v17h14V4h-4M8 13l3 3 5-6',
  file:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6m-6 4h5',
  copy:'M9 9h12v12H9z M5 15H3V3h12v2',
  check:'m4 12 5 5L20 6'
}
const svg = key => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[key]}"/></svg>`
const icon = key=>'<i>'+svg(key)+'</i>'
document.querySelectorAll('[data-i]').forEach(el=>el.innerHTML=svg(el.dataset.i))
const sections = new Map(graph.nodes.map(n=>[n.id,n]))
const fileMap = new Map(graph.files.map(f=>[f.p,f]))
const src = 'https://github.com/CarlosPinto91/INSIGNIAAS/blob/'+graph.source+'/'
const tiles=[
  ['web',1,2,'Pantallas','8 vistas','page','ice'],
  ['worker',2,2,'Worker','Cloudflare','worker','mint'],
  ['api',3,2,'API','39 rutas','api','mint'],
  ['datos',4,2,'Expediente','Copia en memoria','folder','sand'],
  ['d1',4,1,'D1','Revisión vigente','db','sand'],
  ['r2',4,3,'R2','Versiones y archivos','bucket','sand'],
  ['criterios',3,3,'Análisis','Cifras e informes','chart','ice'],
  ['criterios.asistente',3,1,'Asistente','Consultas del chat','chat','violet'],
  ['ia',2,1,'IA opcional','Proveedores','ia','violet'],
  ['equipo',1,3,'Pruebas','Calidad y publicación','test','gray']
]
const links=[['web','worker'],['worker','api'],['api','datos','sand'],['datos','d1','sand'],['datos','r2','sand'],['api','criterios'],['api','criterios.asistente'],['criterios.asistente','ia','violet'],['equipo','web','gray']]
const boxes=new Map()
for (const [i,[key,x,y,title,note,symbol,tone]] of tiles.entries()){
  const b=document.createElement('button')
  b.className='node'
  b.dataset.tone=tone
  b.dataset.part=key
  b.style.gridArea=y+' / '+x
  b.setAttribute('aria-label',title+' · '+note)
  b.setAttribute('aria-controls','detail')
  b.innerHTML=icon(symbol)+'<span class="num">'+String(i+1).padStart(2,'0')+'</span><b>'+title+'</b><small>'+note+'</small>'
  b.onclick=()=>select(key)
  b.onpointerenter=e=>{if(e.pointerType==='mouse')focusLines(key)}
  b.onpointerleave=()=>focusLines(current)
  boxes.set(key,b)
  $('nodes').append(b)
}
const colors={mint:'#78e8ce',sand:'#ffca95',ice:'#8ecdfb',violet:'#bdaaf8',gray:'#8999a6'}
let current='worker',step=-1,scale=1
const small=()=>matchMedia('(max-width:680px)').matches
function draw(){
  const board=$('board').getBoundingClientRect()
  const lines=links.map(([a,b,tone='mint'],index)=>{
    const p=boxes.get(a).getBoundingClientRect(), q=boxes.get(b).getBoundingClientRect()
    const dx=q.x-p.x,dy=q.y-p.y
    const x=Math.abs(dx)>2?Math.sign(dx):0,y=Math.abs(dy)>2?Math.sign(dy):0
    const width=small()?3.2:5
    const startX=p.x-board.x+(1+x)*p.width/2, endX=q.x-board.x+(1-x)*q.width/2
    const startY=p.y-board.y+(1+y)*p.height/2,endY=q.y-board.y+(1-y)*q.height/2
    const d=`M${startX/scale} ${startY/scale}L${endX/scale} ${endY/scale}`
    const color=colors[tone],dashed=tone==='violet'?'5 4':tone==='gray'?'2 4':'none'
    const angle=Math.atan2(y,x)*180/Math.PI
    return `<g class="route"><path d="${d}" class="edge" style="stroke:${color}" stroke-dasharray="${dashed}"/><path d="M-${width+2} -${width}L0 0L-${width+2} ${width}Z" fill="${color}" transform="translate(${endX/scale},${endY/scale}) rotate(${angle})"/>
      <circle class="dot" r="${small()?1.6:2.65}" fill="${color}" cx="${startX/scale}" cy="${startY/scale}"><animate attributeName="${x?'cx':'cy'}" from="${(x?startX:startY)/scale}" to="${(x?endX:endY)/scale}" dur="2.8s" begin="-${.05+(index*.85)%2.8}s" repeatCount="indefinite"/></circle></g>`
  })
  $('edges').innerHTML=lines.join('')
  focusLines(current)
}
function focusLines(id){
  ;[...$('edges').children].forEach((group,i)=>{
    const on=links[i].slice(0,2).includes(id)
    group.style.opacity=on?'1':'.57'
    group.querySelector('circle').style.opacity=on?'1':'0'
  })
}
function select(ref){
  if(location.hash.slice(1)===encodeURIComponent(ref)) render(ref)
  else location.hash=encodeURIComponent(ref)
}
function parseRef(){
  try { return decodeURIComponent(location.hash.slice(1))||'worker' }catch{return 'worker'}
}
function details(ref){
  if(ref.startsWith('f:')){
    const f=fileMap.get(ref.slice(2))
    if(f) return {node:f.n,title:f.name,subtitle:f.p,body:f.d,icon:'file',href:src+f.p}
  }
  if(/^r:\d+$/.test(ref)){
    const r=graph.routes[Number(ref.slice(2))]
    if(r) return {node:fileMap.get(r.f).n,title:r.name,subtitle:r.m+' '+r.p,body:r.d,icon:'api',href:src+r.f}
  }
  const n=sections.get(ref)
  if(n) return {node:ref,title:n.label,body:n.summary,extra:n.details}
}
function render(ref){
  if(ref.startsWith('paso-') && graph.tour[Number(ref.slice(5))-1]){
    step=Number(ref.slice(5))-1
    ref=graph.tour[step].ref.replace(/^n:/,'')
  }else step=-1
  if(!details(ref))ref='worker'
  const item=details(ref),n=sections.get(item.node)
  current=boxes.has(item.node)?item.node:item.node.split('.')[0]
  if(!boxes.has(current))current='worker'
  for(const [id,b] of boxes)b.setAttribute('aria-pressed',String(id===current))
  const t=tiles.find(row=>row[0]===current)
  const isView=graph.views.find(v=>v.node===item.node)
  const deep=item.href? (ref[0]==='r'?'f:'+graph.routes[Number(ref.slice(2))].f:'n:'+item.node) : n.kind==='external'?'root':'n:'+item.node
  const fp='floorplan.html#v='+encodeURIComponent(deep)+(item.href?'&s='+encodeURIComponent(ref):n.kind==='external'?'&s=n%3A'+item.node:'')
  const info=$('info')
  info.style.setProperty('--color',colors[t[6]])
  const selected=step>=0?graph.tour[step]:null
  const kicker=selected?'Paso '+(step+1)+' de '+graph.tour.length:item.href?(ref[0]==='r'?'Operación':'Archivo'):isView?'Vista de la aplicación':n.kind==='external'?'Servicio externo':'Arquitectura · '+String(tiles.indexOf(t)+1).padStart(2,'0')
  const parent=item.href?item.node:n.parent
  let html=`<div class="detailHead"><span class="kicker">${kicker}</span><button id="share" aria-label="Copiar enlace a esta sección" title="Copiar enlace">${icon('copy')}</button></div>
  <div class="detailIcon">${icon(item.icon||t[5])}</div>
  <h2>${esc(selected?.title||item.title)}</h2>
  ${item.subtitle?'<span class="path">'+esc(item.subtitle)+'</span>':''}
  <p>${esc(selected?.note||item.body)}</p>`
  if(selected) {
    const steps=graph.tour.map((s,i)=>`<button data-ref="paso-${i+1}" aria-label="Paso ${i+1}" class="${i<=step?'past':''}"></button>`).join('')
    html+=`<div class="steps">${steps}</div><div class="guide"><button data-ref="paso-${step}" ${step===0?'disabled':''}>Anterior</button><button data-ref="${step+1<graph.tour.length?'paso-'+(step+2):'worker'}">${step+1<graph.tour.length?'Siguiente':'Terminar'}${icon('arrow')}</button></div>`
  } else if(item.extra) html+='<p>'+esc(item.extra)+'</p>'
  if(item.href)html+=`<a class="action" target="_blank" rel="noopener" href="${esc(item.href)}">Ver código en GitHub ${icon('out')}</a>`
  html+=`<a class="action" href="${esc(fp)}">Explorar en Floorplan ${icon('out')}</a>`
  if(parent) html+=row(parent,sections.get(parent).label,'back')
  const linksTo=list=>{for(const [id,label,symbol,sub] of list)html+=row(id,label,symbol,sub)}
  if(item.href){
    const file=ref.startsWith('f:')?ref.slice(2):graph.routes[Number(ref.slice(2))].f
    const ops=graph.routes.flatMap((r,i)=>r.f===file&&'r:'+i!==ref?[['r:'+i,r.name,'api',r.m+' '+r.p]]:[])
    if(ops.length){html+='<h3>Operaciones relacionadas</h3>';linksTo(ops)}
  }else{
    const children=sectionsArray(item.node)
    if(children.length){html+=`<h3>${item.node==='web'?'Vistas y controles':'Secciones'}<small>${children.length}</small></h3>`;linksTo(children.map(c=>[c.id,c.label,'layers']))}
    if(isView && isView.requests.length){
      html+=`<h3>Operaciones relacionadas <small>${isView.requests.length}</small></h3>`
      linksTo(isView.requests.map(i=>[ 'r:'+i, graph.routes[i].name,'api',graph.routes[i].m+' '+graph.routes[i].p ]))
    }
    if(current===item.node){
      const nearby=links.filter(([a,b])=>[a,b].includes(current)).map(([a,b])=>a===current?b:a)
      html+='<h3>Conexiones<small>'+nearby.length+'</small></h3>'
      linksTo(nearby.map(id=>[id,sections.get(id).label,tiles.find(v=>v[0]===id)[5]]))
    }
    const list=graph.files.filter(f=>f.n===item.node).sort((a,b)=>Number(b.p==='sites/worker.ts')-Number(a.p==='sites/worker.ts'))
    if(list.length){html+='<h3>Archivos<small>'+list.length+'</small></h3>';linksTo(list.map(f=>['f:'+f.p,f.name,'file',f.p.split('/').at(-1)]))}
  }
  info.innerHTML='<div>'+html+'</div>'
  $('share').onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href);$('share').innerHTML=icon('check');$('share').title='Enlace copiado'}
    catch{window.prompt('Copia este enlace',location.href)}
  }
  $('tour').innerHTML=step>=0?icon('close')+'Cerrar guía':icon('play')+'Recorrido'
  $('detail').scrollTop=0
  if(matchMedia('(max-width:945px)').matches && scrollY>2) window.scrollTo({top:0,behavior:'instant'})
  focusLines(current)
  if(scale>1)center()
}
function sectionsArray(n){return [...sections.values()].filter(x=>x.parent===n)}
function row(id,label,symbol,sub=''){
  return `<button class="row" data-ref="${esc(id)}">${icon(symbol)}<span>${esc(label)}${sub?'<small>'+esc(sub)+'</small>':''}</span>${icon('arrow')}</button>`
}
function center(){
  const b=boxes.get(current),f=$('field')
  const target=b.getBoundingClientRect(),area=f.getBoundingClientRect()
  f.scrollLeft+=target.x+target.width/2-area.x-f.clientWidth/2
  f.scrollTop+=target.y+target.height/2-area.y-f.clientHeight/2
}
function zoom(next){
  scale=Math.min(2.5,Math.max(1,next))
  $('board').style.transformOrigin='left top'
  $('board').style.transform='scale('+scale+')'
  $('amount').textContent=scale*100+'%'
  $('more').disabled=scale===2.5
  $('less').disabled=scale===1
  center()
}
function normalize(s){return String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')}
const searchIndex=[
  ...graph.views.map(v=>[v.node,sections.get(v.node).label,'page',v.requests.length===1?'1 operación vinculada':v.requests.length+' operaciones vinculadas']),
  ...graph.nodes.filter(n=>!graph.views.some(v=>v.node===n.id)).map(n=>[n.id,n.label,'layers',n.parent?sections.get(n.parent).label:'Arquitectura']),
  ...graph.routes.map((r,i)=>['r:'+i,r.name,'api',r.m+' '+r.p]),
  ...graph.files.map(f=>['f:'+f.p,f.name,'file',f.p])
]
function results(){
  const words=normalize($('query').value).trim().split(/\s+/)
  const found=searchIndex.filter(([id,name,,sub])=>words.every(w=>normalize(id+' '+name+' '+sub).includes(w)))
  const limited=!words[0]?found.slice(0,8):found
  $('results').innerHTML='<div class="section">'+(!words[0]?'Ocho vistas de INSIGNIAAS':limited.length===1?'1 resultado':limited.length+' resultados')+'</div>'+limited.map(r=>row(...r)).join('')
  $('results').scrollTop=0
}
function openFinder(kind){
  $('query').value=''
  $('query').placeholder=kind==='views'?'Elige una vista o busca en el mapa':'Buscar por nombre, archivo o ruta'
  results()
  $('finder').showModal()
  $('query').focus()
}
$('find').onclick=()=>openFinder('search')
$('views').onclick=()=>openFinder('views')
$('query').oninput=results
$('query').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('results').querySelector('button')?.click()}}
$('dismiss').onclick=()=>$('finder').close()
$('finder').onclick=e=>{if(e.target===$('finder'))$('finder').close()}
$('tour').onclick=()=>select(step>=0?'worker':'paso-1')
$('less').onclick=()=>zoom(scale-.25)
$('more').onclick=()=>zoom(scale+.25)
$('fit').onclick=$('amount').onclick=()=>zoom(1)
document.addEventListener('click',e=>{
  const target=e.target.closest('button[data-ref]')
  if(target){if($('finder').open)$('finder').close();select(target.dataset.ref)}
})
document.addEventListener('keydown',e=>{
  if($('finder').open||e.ctrlKey||e.metaKey||e.altKey)return
  if(e.key==='/'){e.preventDefault();openFinder('search')}
  if(e.key==='Escape'){zoom(1);select('worker')}
  if(step>=0&&e.key==='ArrowRight')select(step+1<graph.tour.length?'paso-'+(step+2):'worker')
  if(step>0&&e.key==='ArrowLeft')select('paso-'+step)
})
window.addEventListener('hashchange',()=>render(parseRef()))
new ResizeObserver(draw).observe($('board'))
render(parseRef())
zoom(1)
draw()
