import { deviceOf, reference, type Board, type Device, type Endpoint, type Placement,
  type Point, type Port, type Project, type Route } from './editor.ts'
import { cableAt } from './model.mjs'

export const rim=6, clearance=3, grid=5
export const defaultBoard:Board={width:400,depth:360,placements:[],routes:[],dimensions:[]}
export const mm=(v:number)=>Math.round(v*10)/10
const coord=(v:number)=>mm(Math.max(-100000,Math.min(100000,v)))
export const snapPoint=([x,y]:Point,snap:boolean):Point=>snap
  ? [coord(Math.round(x/grid)*grid),coord(Math.round(y/grid)*grid)] : [coord(x),coord(y)]
export const distance=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1])
export const lengthOf=(path:Point[])=>path.slice(1).reduce((sum,p,i)=>sum+distance(path[i],p),0)
export type Rect={x:number,y:number,w:number,h:number}
const centered=([x,y]:Point,w:number,h:number):Rect=>({x:x-w/2,y:y-h/2,w,h})
const inside=(b:Board,r:Rect)=>r.x>=rim && r.y>=rim && r.x+r.w<=b.width-rim && r.y+r.h<=b.depth-rim
const near=(a:Rect,b:Rect)=>a.x<b.x+b.w+clearance && b.x<a.x+a.w+clearance &&
  a.y<b.y+b.h+clearance && b.y<a.y+a.h+clearance
const rotate=([x,y]:Point,r:number):Point=>r===90?[-y,x]:r===180?[-x,-y]:r===270?[y,-x]:[x,y]
export const jackSides=['right','bottom','left','top','up'] as const
export function jackPosition(d:Device,port:Port) {
  const {width:w,depth:h}=d.footprintMm??{width:60,depth:110}
  const fallback=(p:Port)=>p.exit??(p.family==='dc'?(p.role==='input'?'top':'bottom'):p.role==='input'?'right':'left')
  const side=fallback(port)
  const group=d.ports.filter(p=>fallback(p)===side)
  const u=(group.indexOf(port)+1)/(group.length+1)
  const pos:Point=port.jackMm??[mm(side==='right'?w:side==='left'?0:w*u),
    mm(side==='bottom'?h:side==='top'?0:side==='up'?h/2:h*u)]
  const [x,y]=pos
  const exit=port.exit??(x===0?'left':x===w?'right':y===0?'top':y===h?'bottom':'up')
  return {pos,exit}
}

const plugSizes:Record<string,Point>={Barrel:[10,8],TS:[13,12],TRS:[13,12],DIN:[13,12]}
function socket(d:Device,p:Placement,port:Port,w:number,h:number) {
  const {pos:[x,y],exit}=jackPosition(d,port)
  const [dx,dy]=rotate([x-w/2,y-h/2],p.rotation)
  const at:Point=[p.center[0]+dx,p.center[1]+dy]
  const side=jackSides.findIndex(s=>s===exit)
  const [l,b]=Object.hasOwn(plugSizes,port.connector??'')?plugSizes[port.connector!] :
    port.family==='dc'?plugSizes.Barrel:plugSizes.TS
  const [u,v]=side<0 || side===4?[0,0]:rotate([l/2,0],(side*90+p.rotation)%360)
  const plug=centered([at[0]+u,at[1]+v],u?l:b,v?l:b)
  return {port,at,plug,pin:{instanceId:p.id,portId:port.id}}
}

// Clip to the open interior. Merely touching an edge at a jack is allowed.
export function enters(a:Point,b:Point,r:Rect) {
  let start=0,end=1
  for (const [axis,min,max] of [[0,r.x,r.x+r.w],[1,r.y,r.y+r.h]]) {
    const delta=b[axis]-a[axis]
    if (!delta) {
      if (a[axis]<=min || a[axis]>=max) return false
      continue
    }
    const u=(min-a[axis])/delta,v=(max-a[axis])/delta
    start=Math.max(start,Math.min(u,v))
    end=Math.min(end,Math.max(u,v))
    if (start>=end) return false
  }
  return true
}

function staging(p:Project,board:Board) {
  // Reserve the original slot even after placement, so dragging out one
  // enclosure never moves the next one out from under the pointer.
  const slots=new Map<string,Point>()
  const groups=[['power supply'],['effect'],['controller','expression pedal','junction box','utility','external endpoint']]
  let y=16
  for (const kinds of groups) {
    const group=p.instances.filter(i=>kinds.includes(deviceOf(p,i).kind))
    // Pedal inputs generally face right. Stage signal chains right to left.
    if (kinds.includes('effect')) group.reverse()
    let x=0,row=0
    for (const item of group) {
      const {width:w,depth:h}=deviceOf(p,item).footprintMm??{width:60,depth:110}
      if (x && x+w>270) {y+=row+24;x=row=0}
      const offset=group.length===1?(236-w)/2:x
      slots.set(item.id,[coord(board.width+52+Math.max(0,offset)+w/2),coord(y+h/2)])
      x+=w+28;row=Math.max(row,h)
    }
    if (row) y+=row+24
  }
  return slots
}

export function layout(p:Project) {
  const board=p.board??defaultBoard
  const slots=staging(p,board)
  const parts=p.instances.map(item=>{
    const d=deviceOf(p,item)
    const {width:w,depth:h}=d.footprintMm??{width:60,depth:110}
    const center=slots.get(item.id)!
    const saved=board.placements.find(v=>v.id===item.id)
    const place=saved??{id:item.id,center,rotation:0,locked:false}
    const box=place.rotation%180?centered(place.center,h,w):centered(place.center,w,h)
    const jacks=d.ports.map(port=>{
      const jack=socket(d,place,port,w,h)
      return {...jack,cable:cableAt(p,jack.pin)?.id as string|undefined}
    })
    const placed=!!saved && inside(board,box)
    const warnings=new Set<'rim'|'clearance'|'plug'|'estimated'>()
    if (!d.footprintMm || jacks.some(j=>!j.port.jackMm)) warnings.add('estimated')
    if (!placed && box.x<board.width && box.y<board.depth && box.x+box.w>0 && box.y+box.h>0) warnings.add('rim')
    return {item,d,id:item.id,ref:reference(item),place,placed,box,w,h,jacks,warnings}
  })
  const byId=new Map(parts.map(part=>[part.id,part]))
  const plugs:{id:string,box:Rect}[]=[]
  for (const part of parts) {
    for (const other of parts) if (part!==other && near(part.box,other.box)) part.warnings.add('clearance')
    if (!part.placed) continue
    for (const {plug,port,cable} of part.jacks) {
      if (!cable || port.fixedMm) continue
      if (!inside(board,plug)) part.warnings.add('plug')
      for (const other of parts) if (other!==part && near(plug,other.box)) {
        part.warnings.add('plug');other.warnings.add('plug')
      }
      for (const other of plugs) if (near(plug,other.box)) {
        part.warnings.add('plug');byId.get(other.id)!.warnings.add('plug')
      }
      plugs.push({id:part.id,box:plug})
    }
  }
  function endpoint(pin:Endpoint) {
    const part=byId.get(pin.instanceId)!
    const jack=part.jacks.find(j=>j.port.id===pin.portId)!
    return {...jack,part,label:part.ref+' · '+jack.port.label}
  }
  const runs=p.connections.map(c=>{
    const a=endpoint(c.from),b=endpoint(c.to)
    const route=board.routes.find(v=>v.id===c.id)??{id:c.id,bends:null,slack:20,locked:false,stale:false}
    const path=[a.at,...route.bends??[],b.at]
    const fixed=a.port.fixedMm??b.port.fixedMm
    const ready=a.part.placed && b.part.placed
    const estimated=!a.port.jackMm || !b.port.jackMm
    const length=lengthOf(path)+route.slack
    const short=fixed!==undefined && length>fixed
    const blocked=route.bends!==null && (!ready || path.some(point=>!inside(board,centered(point,0,0))) ||
      parts.some(part=>path.slice(1).some((point,i)=>{
        if ((i===0 && part===a.part) || (i===path.length-2 && part===b.part)) {
          // A face-mounted socket starts inside its own top-down footprint.
          const start=i===0 && part===a.part?a.at:b.at
          if (enters(start,start,part.box)) return false
        }
        return enters(path[i],point,part.box)
      })))
    const status:'pendingRun'|'reviewRun'|'routed'=route.bends===null?'pendingRun':route.stale||blocked||short||estimated?'reviewRun':'routed'
    return {id:c.id,c,a,b,route,path,fixed,ready,length,blocked,short,status,estimated}
  })
  const valid=runs.filter(r=>r.status==='routed')
  const total=valid.reduce((sum,r)=>sum+(r.fixed?0:r.length),0)
  // SVG paints later paths on top. Keep every routed cable above guides,
  // and signal cables above DC regardless of the order in the project.
  const layer=(r:typeof runs[number])=>r.route.bends ? (r.c.family==='dc'?2:3) : (r.ready?1:0)
  const drawOrder=runs.slice().sort((a,b)=>layer(a)-layer(b) ||
    distance(b.a.at,b.b.at)-distance(a.a.at,a.b.at))
  return {board,parts,runs,drawOrder,valid,total,placed:parts.filter(part=>part.placed).length}
}
export type Layout=ReturnType<typeof layout>
export type Part=Layout['parts'][number]
export type Run=Layout['runs'][number]

// Keep imported labels literal in spreadsheets. Only reviewed detachable
// lengths contribute to the column intended for purchasing.
export function cableList({runs}:Layout) {
  const cell=(value:string|number)=>{
    if (typeof value==='number') return String(value)
    const text=value.replace(/[\r\n\t]/g,' ')
    return '"'+(/^\s*[=+@-]/.test(text)?"'":'')+text.replaceAll('"','""')+'"'
  }
  const rows=[
    ['ID','Name','Signal','From','To','Status','Slack (mm)','Required (mm)','Fixed lead (mm)','Buy (mm)'],
    ...runs.map(r=>[r.id,r.c.name??'',r.c.family,r.a.label,r.b.label,
      {routed:'Routed',reviewRun:'Review',pendingRun:'Unrouted'}[r.status],r.route.slack,
      r.route.bends?mm(r.length):'',r.fixed??'',r.status==='routed'&&!r.fixed?mm(r.length):''])
  ]
  return '\uFEFF'+rows.map(row=>row.map(cell).join(',')).join('\r\n')+'\r\n'
}

const replace=<T extends {id:string}>(list:T[],v:T)=>[...list.filter(o=>o.id!==v.id),v]
export function putPart(p:Project,part:Part,patch:Partial<Omit<Placement,'id'>>):Project {
  const b=p.board??defaultBoard
  const next={...part.place,...patch,center:snapPoint(patch.center??part.place.center,false)}
  const moved=next.rotation!==part.place.rotation || distance(next.center,part.place.center)>0
  if ((part.place.locked && moved) || (!moved && part.place.locked===next.locked)) return p
  const affected=new Set(part.jacks.map(j=>j.cable))
  const routes=b.routes.map(r=>moved && r.bends && affected.has(r.id)?{...r,stale:true}:r)
  return {...p,board:{...b,placements:replace(b.placements,next),routes}}
}
export function putRoute(p:Project,run:Run,patch:Partial<Omit<Route,'id'>>):Project {
  const b=p.board??defaultBoard
  if (run.route.locked && (patch.bends!==undefined || patch.slack!==undefined)) return p
  if (patch.bends && !run.ready) return p
  const next={...run.route,...patch}
  if (patch.bends!==undefined) next.stale=false
  return {...p,board:{...b,routes:replace(b.routes,next)}}
}
export function resizeBoard(p:Project,width:number,depth:number):Project {
  const b=p.board??defaultBoard
  if (b.width===width && b.depth===depth) return p
  return {...p,board:{...b,width,depth,routes:b.routes.map(r=>r.bends?{...r,stale:true}:r)}}
}
