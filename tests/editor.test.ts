import {expect,it} from 'vitest'
import {library,sundaySet} from '../src/demo.mjs'
import {emptyProject,move,remove,validateDevice} from '../src/model.mjs'
import {alignmentTargets,initial,insert,join,edit,redo,undo,netName,parseProject,snapAxis,symbol,wire,checkLink} from '../src/editor.ts'
import {translator} from '../src/i18n.ts'

const pin=(instanceId:string,portId:string)=>({instanceId,portId})

it('round-trips two user devices, their shared snapshot, labels and connection',()=>{
  const d={...library[0],id:'custom',model:'踏板'}
  const one=insert(emptyProject(),d,[0,0])
  const two=insert(one,d,[270,0])
  const wired=join(two,pin('P02','in'),pin('P01','out'))
  const reopened=parseProject(JSON.stringify(wired))
  expect(reopened).toEqual(wired)
  expect(reopened.definitions).toHaveLength(1)
  expect(reopened.connections[0].from).toEqual(pin('P01','out'))
  const h=edit(initial(wired),remove(wired,'P01'))
  expect(h.current.connections).toHaveLength(0)
  expect(undo(h).current).toEqual(wired)
  expect(redo(undo(h)).current).toEqual(h.current)
  expect(edit(undo(h),two).future).toHaveLength(0)
})

it('routes from pin tips with orthogonal bends and retains override names',()=>{
  const p=parseProject(JSON.stringify(sundaySet()))
  expect(netName(p,p.connections[3])).toBe('PS1.2')
  expect(netName(p,p.connections[7])).toBe('JB1.A')
  p.instances[3].ref='PWR'
  expect(netName(p,p.connections[3])).toBe('PWR.2')
  expect(netName(p,{...p.connections[3],name:'Supply'})).toBe('Supply')
  const a=symbol(p.definitions[0],p.instances[0]).tips[1]
  const b=symbol(p.definitions[1],p.instances[1]).tips[0]
  expect(wire(a,b)).toBe('M244 300H306')
  const send=symbol(p.definitions[6],p.instances[6]).tips[1]
  const input=symbol(p.definitions[0],p.instances[0]).tips[0]
  // The junction return path must bend in the gap between the two rows.
  expect(wire(send,input)).toMatch(/^M306 538L296 538V38\d(\.\d+)?H26V300L36 300$/)
  p.instances[3].ref='P01'
  expect(()=>parseProject(JSON.stringify(p))).toThrow('reference')
})

it('keeps the demo on grid and snaps to off-grid audio pins in older projects',()=>{
  const demo=parseProject(JSON.stringify(sundaySet()))
  for (const item of demo.instances) {
    for (const n of item.position) expect(snapAxis(n,true)).toBe(n)
  }
  const p=move(demo,'P02',[410,291])
  const [,rows]=alignmentTargets(p,p.instances[0])
  expect(snapAxis(290,false,rows)).toBe(290)
  expect(snapAxis(280,true,rows)).toBe(280)
  const y=snapAxis(290,true,rows)
  expect(y).toBe(291)
  const moved=move(p,'P01',[130,y])
  const a=symbol(moved.definitions[0],moved.instances[0]).tips[1]
  const b=symbol(moved.definitions[1],moved.instances[1]).tips[0]
  expect(wire(a,b)).toBe('M234 301H306')
  expect(wire({...a,y:300},b)).toContain('V301')
})

it('aligns vertical connections by pin offset, not by device center',()=>{
  const p=parseProject(JSON.stringify(sundaySet()))
  const [columns]=alignmentTargets(p,p.instances[5])
  const x=snapAxis(460,true,columns)
  expect(x).toBe(458)
  const moved=move(p,'X01',[x,520])
  const a=symbol(moved.definitions[5],moved.instances[5]).tips[0]
  const b=symbol(moved.definitions[1],moved.instances[1]).tips.find(t=>t.pin.portId==='exp')!
  expect(wire(a,b)).toBe('M458 448V362')
  expect(snapAxis(460,true,[458,461])).toBe(461)
})

it('protects occupied pins and rejects incompatible connections before editing',()=>{
  const p=sundaySet()
  expect(checkLink(p,pin('P01','in'),pin('P02','out'))).toBe('occupied')
  expect(checkLink(p,pin('PS1','dc4'),pin('JB1','input'))).toBe('family')
  const demo={...p,connections:[]}
  expect(checkLink(demo,pin('P01','in'),pin('P02','in'))).toBe('direction')
  expect(checkLink(demo,pin('PS1','dc4'),pin('P01','dc'))).toBe('mismatch')
  expect(checkLink(demo,pin('PS1','dc1'),pin('P01','dc'))).toBeNull()
  expect(()=>validateDevice({...library[0],color:'invalid'})).toThrow()
})

it('renders all three language choices',()=>{
  expect([0,1,2].map(i=>translator(i)('schematic'))).toEqual(['Schematic','回路図','原理图'])
})
