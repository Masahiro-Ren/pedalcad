import {expect,it} from 'vitest'
import {sundaySet,wiredExample} from '../src/demo.mjs'
import {cableAt,disconnect,labelAt,remove} from '../src/model.mjs'
import {assignLabel,checkLink,deviceOf,edit,editCable,initial,netName,parseProject,redo,removeLabel,
  showFlags,symbol,undo,type Endpoint,type Project} from '../src/editor.ts'
import {layout} from '../src/board.ts'
import {flagLayout} from '../src/flags.ts'

const pin=(instanceId:string,portId:string)=>({instanceId,portId})
const reload=(p:Project)=>parseProject(JSON.stringify(p))
const blank=():Project=>({...sundaySet(),connections:[]})

it('keeps automatic legacy display and permits per-cable overrides without touching Board',()=>{
  let p=reload(wiredExample() as Project)
  const before=layout(p)
  for(const [i,c] of p.connections.entries()){
    expect(showFlags(p,c,false,false)).toBe(c.family==='dc'||i>=7)
    expect(showFlags(p,c,true,true)).toBe(false)
    p=editCable(p,c,{display:'label',name:'LOOP_'+i})
    expect(showFlags(p,p.connections[i],true,true)).toBe(true)
    p=editCable(p,p.connections[i],{display:'wire'})
    expect(showFlags(p,p.connections[i],false,false)).toBe(false)
  }
  const reopened=reload(p)
  expect(reopened.board).toEqual(before.board)
  const after=layout(reopened)
  expect(after.total).toBe(1880)
  expect(after.runs.map(r=>[r.id,r.path,r.length])).toEqual(before.runs.map(r=>[r.id,r.path,r.length]))
  expect(showFlags(p,editCable(p,p.connections[2],{display:undefined}).connections[2],false,false)).toBe(true)
})

it('pairs each signal family by name from either end with one undo step',()=>{
  const original:Project=sundaySet()
  for(const c of original.connections) {
    const one=reload(assignLabel(blank(),c.to,'  L1_SEND  '))
    expect(labelAt(one,c.to).name).toBe('L1_SEND')
    expect(layout(one).runs).toHaveLength(0)
    const h=edit(initial(one),assignLabel(one,c.from,'L1_SEND'))
    const two=reload(h.current)
    expect(two.labels).toEqual([])
    expect(two.connections).toEqual([{...c,id:'C1',name:'L1_SEND',display:'label'}])
    expect(layout(two).runs).toHaveLength(1)
    expect(undo(h).current).toEqual(one)
    expect(redo(undo(h)).current).toEqual(two)
  }
})

it('keeps send and return independent and rejects a third endpoint, invalid direction, family and DC',()=>{
  const a=pin('P01','out'),b=pin('P02','in'),c=pin('P03','in'),d=pin('P02','out')
  const one=assignLabel(blank(),a,'SEND')
  expect(checkLink(one,a,b)).toBe('labelBusy')
  expect(()=>assignLabel(one,d,'SEND')).toThrow('direction')
  expect(()=>assignLabel(one,pin('P02','midi'),'SEND')).toThrow('family')
  const dc=assignLabel(one,pin('PS1','dc4'),'9V')
  expect(()=>assignLabel(dc,pin('P02','dc'),'9V')).toThrow('mismatch')
  const two=assignLabel(one,b,'SEND')
  expect(()=>assignLabel(two,c,'SEND')).toThrow('labelTaken')
  const loop=assignLabel(assignLabel(two,d,'RETURN'),c,'RETURN')
  expect(loop.connections).toHaveLength(2)
  expect(()=>editCable(loop,loop.connections[0],{name:'RETURN'})).toThrow('labelTaken')
  const renamed=assignLabel(loop,b,'LOOP 1 IN')
  expect(cableAt(renamed,a).name).toBe('LOOP 1 IN')
  expect(cableAt(renamed,a).id).toBe(cableAt(loop,b).id)
  expect(disconnect(renamed,loop.connections[0].id).connections).toHaveLength(1)
  expect(remove(one,'P01').labels).toEqual([])
  expect(removeLabel(one,a).labels).toEqual([])
  expect(assignLabel(one,b,'send').labels).toHaveLength(2)
})

it('validates saved labels and keeps pending names distinct from new automatic names',()=>{
  const a=pin('P01','in')
  const p=assignLabel(blank(),a,'C1')
  const c={id:'C1',from:pin('P01','out'),to:pin('P02','in'),family:'audio' as const}
  const linked=reload({...p,connections:[c]})
  expect(netName(linked,c)).not.toBe('C1')
  for(const end of [a,c.from,pin('bad','in'),pin('P02','bad')]){
    expect(()=>reload({...linked,labels:[...p.labels!,{pin:end,name:'B'}]})).toThrow()
  }
  expect(()=>reload({...linked,connections:[{...c,display:'invalid'} as never]})).toThrow()
  expect(()=>reload({...linked,connections:[{...c,name:'C1'}]})).toThrow()
})

it('staggers labels for closely spaced facing tips in Sunday Set',()=>{
  const p:Project=sundaySet()
  const items=p.instances.map(i=>symbol(deviceOf(p,i),i))
  const tip=({instanceId,portId}:Endpoint)=>items.find(s=>s.item.id===instanceId)!.tips.find(t=>t.port.id===portId)!
  const {from,to}=p.connections[0]
  const flags=flagLayout(items,new Map([[tip(from),'L1_SEND'],[tip(to),'L1_SEND']]))
  const [a,b]=Array.from(flags.values())
  expect(Math.abs(a.box.y-b.box.y)).toBeGreaterThanOrEqual(a.box.h)
})
