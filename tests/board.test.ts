import {expect,it} from 'vitest'
import {sundaySet,wiredExample} from '../src/demo.mjs'
import {connect,disconnect,move,remove} from '../src/model.mjs'
import {edit,initial,parseProject,redo,undo,type Project} from '../src/editor.ts'
import {cableList,enters,layout,lengthOf,putPart,putRoute,resizeBoard,snapPoint} from '../src/board.ts'

const example=()=>parseProject(JSON.stringify(wiredExample()))

it('paints physical DC below signals and above guides regardless of length or edit order',()=>{
  const p=example()
  p.board!.routes.find(r=>r.id==='C4')!.bends=null
  for (const reversed of [false,true]) {
    if (reversed) {p.connections.reverse();p.board!.routes.reverse()}
    const saved=JSON.stringify(p)
    const {drawOrder}=layout(p)
    const index=(id:string)=>drawOrder.findIndex(r=>r.id===id)
    expect(index('C4')).toBe(0)
    const dc=drawOrder.filter(r=>r.route.bends && r.c.family==='dc')
    const signals=drawOrder.filter(r=>r.c.family!=='dc')
    for (const power of dc) for (const signal of signals) {
      expect(index(power.id)).toBeLessThan(index(signal.id))
    }
    expect(JSON.stringify(p)).toEqual(saved)
  }
})
it('exports literal labels and leaves fixed and pending runs out of the purchase column',()=>{
  const p=example()
  p.connections[0].name='=A1,"B"'
  p.board!.routes[1].bends=null
  p.board!.routes[2].stale=true
  const rows=cableList(layout(p)).trimEnd().split('\r\n')
  expect(rows).toHaveLength(10)
  expect(rows[1]).toContain('"\u0027=A1,""B"""')
  expect(rows[1]).toMatch(/,270$/)
  expect(rows[2]).toContain('"Unrouted",20,"","",""')
  expect(rows[3]).toContain('"Review",20,135,"",""')
  expect(rows[7]).toMatch(/,145,300,""$/)
})
it('stages a legacy schematic without editing it and keeps remaining devices still',()=>{
  const p=parseProject(JSON.stringify(sundaySet()))
  const {parts,runs,placed}=layout(p)
  expect([parts.length,runs.length,placed]).toEqual([7,9,0])
  expect(p.board).toBeUndefined()
  expect(putRoute(p,runs[0],{bends:[]})).toBe(p)
  const one=putPart(p,parts[0],{center:[330,145]})
  expect(layout(one).parts[1].place).toEqual(parts[1].place)
  const two=putPart(one,parts[1],{center:[200,145]})
  // C2 still runs across C1 to the staged third pedal at this height.
  expect(layout(two).drawOrder.at(-1)?.id).toBe('C1')
  const h=edit(initial(two),putRoute(two,layout(two).runs[0],{bends:[]}))
  expect(layout(h.current).total).toBe(90)
  expect(layout(h.current).valid).toHaveLength(1)
  expect(layout(undo(h).current).valid).toHaveLength(0)
  expect(layout(redo(undo(h)).current).total).toBe(90)
})
it('sums the nine authored paths, excluding fixed leads and internal pass-throughs',()=>{
  const p=example()
  const {runs,parts,total,valid}=layout(p)
  expect(runs.map(r=>r.length)).toEqual([270,270,135,65,165,135,145,425,415])
  expect(runs[6].fixed).toBe(300)
  expect(valid).toHaveLength(9)
  expect(parts.every(i=>!i.warnings.size)).toBe(true)
  expect(total).toBe(1880)
  expect(layout(putRoute(p,runs[6],{slack:176})).runs[6].short).toBe(true)
  expect(layout(putRoute(p,runs[0],{slack:0})).total).toBe(1860)
  expect(lengthOf([[0,0],[1,1],[2,0]])).toBeCloseTo(2*Math.SQRT2)
  const q=move(p,'P01',[2000,-450])
  q.instances[0].ref='Custom'
  expect(layout(q).total).toBe(total)
  expect(layout(q).runs[0].a.label).toContain('Custom')
})
it('rotates physical exits and preserves locked paths for review after movement',()=>{
  const p=example()
  const locked=putRoute(p,layout(p).runs[0],{locked:true})
  expect(putRoute(locked,layout(locked).runs[0],{bends:null})).toBe(locked)
  const moved=putPart(locked,layout(locked).parts[0],{rotation:90})
  const {parts,runs}=layout(moved)
  expect(parts[0].box).toMatchObject({w:110,h:60})
  expect(parts[0].jacks[0].at).toEqual([350,175])
  expect(parts[0].jacks[0].plug).toEqual({x:344,y:175,w:12,h:13})
  expect(runs.filter(r=>r.route.stale).map(r=>r.id)).toEqual(['C1','C3','C8'])
  expect(runs[0].route).toMatchObject({locked:true,bends:p.board!.routes[0].bends})
  const frozen=putPart(moved,parts[0],{locked:true})
  expect(putPart(frozen,layout(frozen).parts[0],{center:[120,100]})).toBe(frozen)
  expect(layout(resizeBoard(frozen,460,300)).valid).toHaveLength(0)
})
it('rejects bad board data and removes obsolete paths when IDs are reused',()=>{
  const p=example()
  const roundtrip=(p:Project)=>parseProject(JSON.stringify(p))
  p.board!.dimensions=[[[10,10],[30.1,20]]]
  expect(roundtrip(p)).toEqual(p)
  const c=p.connections[0]
  const again=connect(disconnect(p,c.id),c.id,c.from,c.to)
  expect(layout(roundtrip(again)).runs.at(-1)?.route.bends).toBeNull()
  const deleted=roundtrip(remove(p,'P01'))
  expect(deleted.board!.placements).toHaveLength(6)
  expect(deleted.board!.routes).toHaveLength(6)
  for (const patch of [{depth:-10},{routes:[p.board!.routes[0],p.board!.routes[0]]},
    {dimensions:[[[0,0],[1,0.111]]]},{placements:[]},{placements:[{...p.board!.placements[0],rotation:45}]}]) {
    expect(()=>roundtrip({...p,board:{...p.board!,...patch} as Project['board']})).toThrow()
  }
})
it('reports rim, clearance, plug and interrupted paths separately',()=>{
  const p=example()
  const {parts,runs}=layout(p)
  expect(layout(putPart(p,parts[0],{center:[33,145]})).parts[0].warnings.has('rim')).toBe(true)
  expect(layout(putPart(p,parts[0],{center:[260,145]})).parts[0].warnings.has('clearance')).toBe(true)
  expect(layout(putPart(p,parts[0],{center:[280,145]})).parts[0].warnings.has('plug')).toBe(true)
  expect(layout(putRoute(p,runs[0],{bends:[[200,145]]})).runs[0].blocked).toBe(true)
  const box={x:0,y:0,w:10,h:10}
  expect(enters([-1,0],[11,0],box)).toBe(false)
  expect(enters([-1,-1],[11,11],box)).toBe(true)
  expect(snapPoint([4.33,7.52],true)).toEqual([5,10])
  expect(snapPoint([4.33,7.52],false)).toEqual([4.3,7.5])
})
