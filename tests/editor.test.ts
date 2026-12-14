import {expect,it} from 'vitest'
import {library,sundaySet} from '../src/demo.mjs'
import {emptyProject,remove,validateDevice} from '../src/model.mjs'
import {initial,insert,join,edit,redo,undo,netName,parseProject,symbol,wire,checkLink} from '../src/editor.ts'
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
  expect(wire(a,b)).toBe('M244 301L254 301H275V301L296 301L306 301')
  const send=symbol(p.definitions[6],p.instances[6]).tips[1]
  const input=symbol(p.definitions[0],p.instances[0]).tips[0]
  // The junction return path must bend in the gap between the two rows.
  expect(wire(send,input)).toMatch(/^M306 540L296 540V38\d(\.\d+)?H26V301L36 301$/)
  p.instances[3].ref='P01'
  expect(()=>parseProject(JSON.stringify(p))).toThrow('reference')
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
