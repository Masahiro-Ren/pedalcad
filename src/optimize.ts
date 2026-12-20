import { distance, layout, lengthOf, mm, type Run } from './board.ts'
import type { Point, Project } from './editor.ts'
import { detectLoops } from './groups.ts'
import { alternatives, areaCm2, clashes, compact, corridor, exposure, fixedObstacles, selfContact, type Corridor } from './routeGeometry.ts'

export type Options={ids:string[], noLonger:boolean, area:boolean, extra:boolean}
export const defaults={noLonger:true,area:true,extra:false}
export type Request={project:Project,options:Options}
type Skip='pendingRun'|'lockedRun'|'reviewRun'|'crossedRun'|'checkExit'|'outsideScope'
type Note={id:string,reason:Skip,other?:string}
type Change={id:string,bends:Point[],before:number,after:number,oldTurns:number,newTurns:number}
type Area={name:string,before:number,after:number}
export type Result={changes:Change[],notes:Note[],areas:Area[]}

const tolerance=1e-6
const turns=(path:Point[])=>Math.max(0,path.length-2)
const mixed=(r:Run,v:Run)=>(r.c.family==='dc' && v.c.family==='audio') || (v.c.family==='dc' && r.c.family==='audio')

export function applyOptimization(p:Project,result:Result):Project {
  if (!p.board || !result.changes.length) return p
  const patches=new Map(result.changes.map(v=>[v.id,v.bends]))
  const routes=p.board.routes.map(r=>{
    const bends=patches.get(r.id)
    return bends && r.bends && !r.locked && !r.stale ? {...r,bends} : r
  })
  return {...p,board:{...p.board,routes}}
}

// Bounded local search on existing routes. Each candidate sees the most recent
// paths of all other cables, including unselected and non-editable ones.
export function optimize(p:Project,options:Options):Result {
  const view=layout(p),selected=new Set(options.ids)
  const wired=view.runs.filter(r=>r.route.bends)
  const paths=new Map(wired.map(r=>[r.id,compact(r.path)]))
  const pathOf=(id:string)=>paths.get(id)!
  const original=new Map(paths)
  const fixed=fixedObstacles(view)
  const notes:Note[]=[]
  const editable:{run:Run,space:Corridor,excess:number}[]=[]
  for (const r of view.runs) {
    const id=r.id
    if (!r.route.bends) notes.push({id,reason:'pendingRun'})
    else if (r.route.locked) notes.push({id,reason:'lockedRun'})
    else if (!selected.has(id)) notes.push({id,reason:'outsideScope'})
    else if (r.status!=='routed' || pathOf(id).length>66 || pathOf(id).length<2 ||
      r.a.part.warnings.size || r.b.part.warnings.size) notes.push({id,reason:'reviewRun'})
    else {
      const hit=wired.find(v=>v!==r && clashes(pathOf(id),pathOf(v.id)))
      if (hit || selfContact(pathOf(id))) {
        notes.push({id,reason:'crossedRun',other:hit?.id})
        continue
      }
      const space=corridor(view,r,fixed)
      if (!space) notes.push({id,reason:'checkExit'})
      else editable.push({run:r,space,excess:lengthOf(r.path)-distance(r.a.at,r.b.at)})
    }
  }
  const valid=new Set(view.valid.map(r=>r.id))
  const loops=detectLoops(p).loops.flatMap(loop=>{
    // No chord through a shared patch bay. Do not infer an area for an open,
    // unconfirmed, unreviewed or self-intersecting chain.
    const ids=loop.cables
    if (!loop.confirmed || ids.length!==loop.members.length+1 ||
        !ids.every(id=>valid.has(id)) ||
        ids.reduce((sum,id)=>sum+pathOf(id).length,0)>512) return []
    const before=areaCm2(ids.map(pathOf))
    if (before===undefined) return []
    return [{name:loop.title,ids,before,after:before,extra:0}]
  })

  function improve(r:Run,space:Corridor) {
    const id=r.id,source=pathOf(id)
    const loop=loops.find(v=>v.ids.includes(id))
    const preferArea=options.area && loop!==undefined
    const allowExtra=preferArea && options.extra
    const others=wired.filter(v=>v!==r)
    const nearby=others.filter(v=>mixed(r,v))
    const parallel=(path:Point[])=>nearby.reduce((n,v)=>n+exposure(path,pathOf(v.id)),0)
    const oldExposure=parallel(source),length=lengthOf(source)
    const seen=new Set([JSON.stringify(source)])
    let best=source,bestScore=0,bestArea=loop?.after
    let budget=2400
    for (const raw of alternatives(source,space,allowExtra)) {
      if (--budget<0) break
      const candidate=compact(raw)
      const extra=turns(candidate)-turns(source)
      if (extra>0 && (!allowExtra || loop!.extra+extra>2)) continue
      const len=lengthOf(candidate)
      if ((options.noLonger && len>length+tolerance) || (r.fixed!==undefined && len+r.route.slack>r.fixed)) continue
      if (candidate.length<2 || candidate.slice(1,-1).some(v=>v.some(x=>Math.abs(x-mm(x))>tolerance))) continue
      const key=JSON.stringify(candidate)
      if (seen.has(key)) continue
      seen.add(key)
      if (!space.valid(candidate) || others.some(v=>clashes(candidate,pathOf(v.id),6))) continue
      const delta=parallel(candidate)-oldExposure
      if (delta>tolerance) continue
      const area=loop && areaCm2(loop.ids.map(c=>c===id?candidate:pathOf(c)))
      if (loop && area===undefined) continue
      const gain=preferArea?loop.after-area!:0
      if (gain < -tolerance || (extra>0 && gain<=tolerance)) continue
      // Millimetres, 8 mm per bend and 0.25 mm per square centimetre.
      // The original wins ties. Never buy a worse route for exposure alone.
      const cost=len-length+8*extra-.25*gain
      if (cost>=-tolerance || cost+delta>=bestScore-tolerance) continue
      best=candidate
      bestScore=cost+delta
      bestArea=area
    }
    if (best===source) return false
    paths.set(id,best)
    if (loop) {
      loop.after=bestArea!
      loop.extra+=Math.max(0,turns(best)-turns(source))
    }
    return true
  }

  // Long detours first. Revisit a neighbour once after space is freed.
  editable.sort((a,b)=>b.excess-a.excess || (a.run.id<b.run.id?-1:1))
  for (let pass=0;pass<2;pass++) {
    let changed=false
    for (const {run,space} of editable) if (improve(run,space)) changed=true
    if (!changed) break
  }
  const changes=editable.flatMap(({run:r})=>{
    const path=pathOf(r.id),old=original.get(r.id)!
    if (path===old) return []
    const bends=path.slice(1,-1).map(([x,y]):Point=>[mm(x),mm(y)])
    return [{id:r.id,bends,before:mm(r.length),after:mm(lengthOf(path)+r.route.slack),
      oldTurns:turns(old),newTurns:turns(path)}]
  })
  const areas=loops.map(({name,before,after})=>({name,before,after}))
  const result={changes,notes,areas}
  if (changes.length) {
    const next=layout(applyOptimization(p,result))
    if (changes.some(c=>!next.valid.some(r=>r.id===c.id))) throw Error('Route validation failed')
  }
  return result
}
