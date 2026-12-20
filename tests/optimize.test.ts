import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { wiredExample } from '../src/demo.mjs'
import { edit, initial, parseProject, redo, undo, type Project } from '../src/editor.ts'
import { cableList, layout, type Run } from '../src/board.ts'
import { areaCm2, clashes, corridor, exposure } from '../src/routeGeometry.ts'
import { applyOptimization, defaults, optimize, type Options } from '../src/optimize.ts'

const sunday=()=>wiredExample() as Project
const loops=()=>parseProject(readFileSync('examples/loop-routing.pedalcad','utf8'))
const reopened=(p:Project)=>parseProject(JSON.stringify(p))
const preview=(p:Project,ids=p.connections.map(c=>c.id),options:Partial<Options>={})=>
  optimize(p,{...defaults,ids,...options})
const run=(p:Project,id:string)=>layout(p).runs.find(r=>r.id===id)!
const route=(p:Project,id:string)=>p.board!.routes.find(r=>r.id===id)!

it('previews without mutation and applies only selected bends as one undoable edit',()=>{
  const p=sunday()
  route(p,'C1').slack=33.7
  route(p,'C2').locked=true
  route(p,'C3').bends=null
  route(p,'C8').stale=true
  const old=JSON.stringify(p)
  const result=preview(p,['C1','C2','C3','C8'])
  expect(JSON.stringify(p)).toBe(old)
  expect(result.changes).toEqual([{id:'C1',before:283.7,after:103.7,bends:[],oldTurns:4,newTurns:0}])
  expect(result.notes).toEqual(expect.arrayContaining([
    {id:'C2',reason:'lockedRun'},{id:'C3',reason:'pendingRun'},
    {id:'C8',reason:'reviewRun'},{id:'C9',reason:'outsideScope'}
  ]))
  const next=applyOptimization(p,result)
  const expected=JSON.parse(old)
  route(expected,'C1').bends=[]
  expect(reopened(next)).toEqual(expected)
  expect(next.board!.placements).toBe(p.board!.placements)
  expect(next.connections).toBe(p.connections)
  expect(cableList(layout(next))).toContain('103.7')
  const history=edit(initial(p),next)
  expect(undo(history).current).toBe(p)
  expect(redo(undo(history)).current).toBe(next)
  expect(applyOptimization(next,preview(next,['C1']))).toBe(next)
})

it('shortens unnecessary diagonal detours and leaves airwires and review paths alone',()=>{
  const p=sunday()
  route(p,'C1').bends=[[280,160],[270,197],[250,177]]
  expect(preview(p,['C1']).changes[0].bends).toEqual([])
  route(p,'C1').bends=[[300,150],[190,150]]
  expect(run(p,'C1').blocked).toBe(true)
  expect(preview(p,['C1']).changes).toHaveLength(0)
  delete p.board
  expect(preview(p).changes).toHaveLength(0)
})

it('preserves existing crossings and avoids new ones with unselected power cables',()=>{
  const p=sunday()
  const power=route(p,'C3')
  power.locked=true
  power.bends=[[245,75],[265,75],[265,220],[280,220],[280,75],[330,75]]
  const result=preview(p,['C1'])
  expect(result.changes).toHaveLength(0)
  expect(result.notes).toContainEqual({id:'C1',reason:'crossedRun',other:'C3'})
  power.bends=[[245,75],[265,75],[265,160],[275,160],[275,75],[330,75]]
  const next=applyOptimization(p,preview(p,['C1']))
  const obstacle=run(p,'C3').path
  expect(clashes([run(p,'C1').a.at,run(p,'C1').b.at],obstacle)).toBe(true)
  expect(run(next,'C1').length).toBeLessThan(run(p,'C1').length)
  expect(clashes(run(next,'C1').path,obstacle,6)).toBe(false)
  expect(exposure(run(next,'C1').path,obstacle)).toBeLessThanOrEqual(exposure(run(p,'C1').path,obstacle))
  expect(route(next,'C3')).toBe(power)
})

it('requires explicit permission to trade a little length for fewer bends',()=>{
  const p=sunday()
  p.connections=p.connections.slice(0,1)
  p.board!.routes=p.board!.routes.slice(0,1)
  p.board!.placements=p.board!.placements.filter(i=>['P01','P02'].includes(i.id))
  p.board!.placements.find(i=>i.id==='P02')!.center[1]+=40
  route(p,'C1').bends=[[280,137],[265,145],[245,156]]
  expect(preview(p).changes).toEqual([])
  const [c]=preview(p,['C1'],{noLonger:false}).changes
  expect(c.after).toBeGreaterThan(c.before)
  expect(c.newTurns).toBeLessThan(c.oldTurns)
  expect(c.bends).toEqual([[285,125],[245,165]])
})

it('rotates the jack exit and plug envelope with each device',()=>{
  const p=sunday()
  const b=p.board!
  const rotate=([x,y]:[number,number]):[number,number]=>[360-y,x]
  b.depth=400;b.width=360
  b.placements.forEach(part=>{part.rotation=90;part.center=rotate(part.center)})
  b.routes.forEach(r=>{if(r.bends) r.bends=r.bends.map(rotate)})
  const result=preview(p,['C1'])
  expect(result.changes[0]).toMatchObject({id:'C1',bends:[],before:270,after:90})
  const next=applyOptimization(p,result)
  expect(run(next,'C1').path).toEqual([[235,300],[235,230]])
  expect(next.board!.placements).toEqual(p.board!.placements)
})

it('checks actual segment gaps, contacts, diagonal intersections and parallel exposure',()=>{
  expect(clashes([[0,0],[10,10]],[[0,10],[10,0]])).toBe(true)
  expect(clashes([[0,0],[10,0]],[[4,0],[12,0]])).toBe(true)
  expect(clashes([[0,0],[10,0]],[[10,0],[10,5]])).toBe(true)
  expect(clashes([[0,0],[10,0]],[[2,5.9],[3,5.9]],6)).toBe(true)
  expect(clashes([[0,0],[10,0]],[[2,6],[3,6]],6)).toBe(false)
  expect(exposure([[0,0],[30,0]],[[20,10],[0,10]])).toBe(10)
  expect(exposure([[0,0],[30,0]],[[20,10],[20,-10]])).toBe(0)
  expect(areaCm2([[[0,0],[100,0]],[[100,100],[0,100]]])).toBe(100)
  expect(areaCm2([[[0,0],[100,100],[0,100],[100,0]]])).toBeUndefined()
})

it('reproduces the two-level return path only when extra turns are allowed',()=>{
  const p=loops()
  // The five cables attached to the Space group include two DC feeds.
  const members=p.groups![1].members
  const ids=p.connections.filter(c=>members.includes(c.from.instanceId)||members.includes(c.to.instanceId)).map(c=>c.id)
  expect(ids).toEqual(['A04','A05','A06','D03','D04'])
  const plain=preview(p,ids,{area:false}),normal=preview(p,ids),extra=preview(p,ids,{extra:true})
  const loopLength=(q:Project)=>layout(q).runs.filter(r=>r.c.family==='audio' && ids.includes(r.id))
    .reduce((sum,r)=>sum+r.length,0)
  expect(loopLength(p)).toBe(755)
  for (const result of [plain,normal,extra]) {
    expect(result.changes.map(c=>c.id).sort()).toEqual(['A04','A06'])
    expect(loopLength(applyOptimization(p,result))).toBe(711)
  }
  expect(plain.areas[1].after).toBeCloseTo(426.13)
  expect(normal.areas[1].before).toBeCloseTo(416.63)
  expect(normal.areas[1].after).toBeCloseTo(318.56)
  expect(extra.areas[1].after).toBeCloseTo(224.51)
  expect(extra.areas[0].before).toEqual(extra.areas[0].after)
  expect(normal.changes.every(c=>c.newTurns<=c.oldTurns)).toBe(true)
  expect(extra.changes.reduce((n,c)=>n+c.newTurns-c.oldTurns,0)).toBe(2)
  expect(extra.changes.every(c=>ids.includes(c.id) && c.after<=c.before)).toBe(true)
  expect(preview(p,ids,{area:false,extra:true})).toEqual(plain)
  const next=reopened(applyOptimization(p,extra))
  expect(layout(next).valid).toHaveLength(12)
  expect(next.groups).toEqual(p.groups)
  expect(route(next,'A06').bends!.length).toBe(5)
  expect(preview(next,ids).areas[1].before).toBeCloseTo(extra.areas[1].after)
})

it('excludes incomplete loops and unconfirmed legacy hints from area scoring',()=>{
  const p=loops()
  route(p,'A05').bends=null
  expect(preview(p).areas.map(v=>v.name)).toEqual(['SW1 · Loop 1'])
  delete p.groups
  delete p.definitions.find(d=>d.loopPairs)!.loopPairs
  expect(preview(p).areas).toHaveLength(0)
})

it('keeps the board routable and deterministic after evaluating every editable cable',()=>{
  const dcCost=(r:Run,list:Run[])=>list.filter(c=>c.c.family==='dc').reduce((n,c)=>n+exposure(r.path,c.path),0)
  for (const p of [sunday(),loops()]) {
    const result=preview(p)
    expect(result).toEqual(preview(reopened(p)))
    expect(result.changes.length).toBeGreaterThan(0)
    const next=reopened(applyOptimization(p,result))
    const before=layout(p),after=layout(next)
    expect(after.valid).toHaveLength(before.valid.length)
    expect(after.total).toBeLessThanOrEqual(before.total)
    for (const r of after.runs) {
      const old=run(p,r.id)
      expect(r.length).toBeLessThanOrEqual(old.length+.0001)
      expect(r.route.slack).toBe(old.route.slack)
      if (r.c.family==='audio') expect(dcCost(r,after.runs)).toBeLessThanOrEqual(dcCost(old,before.runs)+.0001)
      if (!result.changes.some(c=>c.id===r.id)) continue
      expect(corridor(after,r)!.valid(r.path)).toBe(true)
      expect(after.runs.filter(v=>v!==r).some(v=>clashes(r.path,v.path,6))).toBe(false)
    }
  }
})
