import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { edit, initial, parseProject, redo, undo, type Group, type Project } from '../src/editor.ts'
import { disconnect, remove, trace, validateDevice } from '../src/model.mjs'
import { detectLoops, moveMembers, saveGroups } from '../src/groups.ts'
import { sundaySet } from '../src/demo.mjs'

const sample=()=>parseProject(readFileSync('examples/two-loops.pedalcad','utf8'))
const reload=(p:Project)=>parseProject(JSON.stringify(p))
const manual:Group={id:'g',name:'Hands on',members:['P01','P04']}

it('recognizes ordered loops independently of order, labels, names or schematic coordinates',()=>{
  const p=sample()
  p.connections.reverse().forEach((c,i)=>{c.name='x'+i;c.display='wire'})
  p.instances.reverse().forEach((item,i)=>{item.ref='Ref'+i;item.label='Custom'})
  p.definitions[0].ports.forEach(port=>port.label='Renamed')
  const {suggestions}=detectLoops(reload(p))
  expect(suggestions.map(g=>g.members)).toEqual([['P01','P02'],['P03','P04']])
  expect(suggestions.every(g=>g.confirmed && g.cables.length===3)).toBe(true)
  expect(trace(p,{instanceId:'SW1',portId:'send1'}).cables).toHaveLength(1)
  expect(detectLoops(sundaySet()).loops).toEqual([])
})

it('handles breaks, wrong returns, multi-output devices and manual overrides conservatively',()=>{
  const p=sample()
  expect(detectLoops(disconnect(p,p.connections[1].id)).review[0].issue).toBe('loopOpen')
  const conflict=saveGroups(p,[manual])
  expect(detectLoops(conflict).suggestions).toEqual([])
  expect(detectLoops(conflict).review.map(r=>r.issue)).toEqual(['loopTaken','loopTaken'])
  const swapped=sample()
  const [a,b]=swapped.connections.filter(c=>c.to.instanceId==='SW1')
  ;[a.to,b.to]=[b.to,a.to]
  expect(detectLoops(reload(swapped)).review.every(r=>r.issue==='loopWrong')).toBe(true)
  const pedal=p.definitions[1]
  pedal.ports.push({id:'other',label:'Right',role:'output',family:'audio'})
  expect(detectLoops(p).review[0].issue).toBe('loopComplex')
})

it('crosses only a declared junction bridge without claiming the box as a member',()=>{
  const p=sample()
  const d=p.definitions.find(d=>d.id===p.instances[1].definitionId)!
  d.kind='junction box'
  expect(detectLoops(p).review[0].issue).toBe('loopComplex')
  d.internalLinks=[[p.connections[0].to.portId,p.connections[1].from.portId]]
  expect(detectLoops(reload(p)).suggestions[0]).toMatchObject({members:['P02'],cables:p.connections.slice(0,3).map(c=>c.id)})
})

it('requires confirmation of legacy port hints and rechecks paths even after grouping',()=>{
  const p=sample()
  delete p.definitions[0].loopPairs
  const [v]=detectLoops(p).suggestions
  expect(v.confirmed).toBe(false)
  const next=reload(saveGroups(p,[{id:'l1',name:'First',members:v.members,loop:v.pair}]))
  expect(detectLoops(next).loops[0].confirmed).toBe(true)
  const broken=disconnect(next,v.cables[0])
  expect(detectLoops(broken).loops).toHaveLength(1)
  expect(broken.groups).toEqual(next.groups)
  expect(reload(remove(next,'SW1')).groups![0].loop).toBeUndefined()
})

it('moves schematic members together, supports history and prunes deleted IDs',()=>{
  const p=sample()
  p.board={width:400,depth:360,routes:[],placements:[],dimensions:[]}
  const v=saveGroups(p,[manual])
  const next=moveMembers(v,manual.members,[10,-20])
  expect(next.instances[1].position).toEqual([230,275])
  expect(next.instances[4].position).toEqual([530,480])
  expect(next.instances[2]).toBe(p.instances[2])
  expect(next.connections).toBe(p.connections)
  expect(next.board).toBe(p.board)
  const h=edit(initial(p),next)
  expect(undo(h).current).toBe(p)
  expect(redo(undo(h)).current).toBe(next)
  const reduced=reload(remove(next,'P01'))
  expect(reduced.groups![0].members).toEqual(['P04'])
  expect(reload(remove(reduced,'P04')).groups).toEqual([])
})

it('rejects malformed or conflicting group data and overlapping port pairs',()=>{
  const p=sample()
  for (const members of [[],['P01','P01'],['unknown']]) {
    expect(()=>reload({...p,groups:[{...manual,members}]})).toThrow()
  }
  expect(()=>saveGroups(p,[manual,{...manual,id:'b'}])).toThrow()
  expect(()=>reload({...p,groups:[manual,{...manual,id:'b'}]})).toThrow()
  for (const loopPairs of [[['send1','send2']],[['send1','return1'],['send2','return1']]]) {
    expect(()=>validateDevice({...p.definitions[0],loopPairs})).toThrow()
  }
})
