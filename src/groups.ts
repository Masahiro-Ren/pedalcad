import { deviceOf, reference, type Device, type Group, type LoopPair, type Point, type Project } from './editor.ts'

export type Loop = {
  pair:LoopPair, title:string, ports:string, members:string[], cables:string[], confirmed:boolean
}
export type Review = {ports:string, issue:'loopOpen'|'loopWrong'|'loopComplex'|'loopTaken'|'loopGrouped'}

export const sameMembers = (a:string[],b:string[]) => a.length===b.length && a.every(id=>b.includes(id))
const samePair = (a:LoopPair|undefined,b:LoopPair) =>
  a?.controller===b.controller && a.send===b.send && a.ret===b.ret

// Legacy components can offer a hint for review. Never treat a port name as a
// confirmed pairing for physical calculations. Net names play no part here.
function hints(d:Device) {
  if (d.kind==='junction box' || d.internalLinks?.length) return []
  const audio=d.ports.filter(p=>p.family==='audio')
  const number=(label:string,role:string)=>(
    role==='output'?/^(?:send|snd)[ _-]*(\d*)$/i:/^(?:return|ret|rtn)[ _-]*(\d*)$/i
  ).exec(label.trim())?.[1]
  const pairs:string[][]=[]
  for (const send of audio.filter(p=>p.role==='output')) {
    const key=number(send.label,send.role)
    if (key===undefined) continue
    const matches=audio.filter(p=>number(p.label,p.role)===key)
    const ret=matches.find(p=>p.role==='input')
    if (matches.length===2 && ret) pairs.push([send.id,ret.id])
  }
  return pairs
}

export function detectLoops(p:Project) {
  const devices=new Map(p.instances.map(i=>[i.id,deviceOf(p,i)]))
  const key=(item:string,port:string)=>JSON.stringify([item,port])
  const edges=new Map(p.connections.filter(c=>c.family==='audio').map(c=>[key(c.from.instanceId,c.from.portId),c]))
  const groups=p.groups??[]
  const loops:Loop[]=[], review:Review[]=[], suggestions:Loop[]=[]
  const walk=(pair:LoopPair,members:string[],cables:string[]):Review['issue']|undefined=>{
    let next=key(pair.controller,pair.send)
    const seen=new Set<string>()
    for (;;) {
      const edge=edges.get(next)
      if (!edge) return 'loopOpen'
      if (seen.has(edge.id)) return 'loopComplex'
      seen.add(edge.id)
      cables.push(edge.id)
      const {instanceId:id,portId}=edge.to
      if (id===pair.controller) {
        if (portId!==pair.ret) return 'loopWrong'
        return members.length ? undefined : 'loopComplex'
      }
      const d=devices.get(id)!
      const bridge=d.internalLinks?.find(link=>link[0]===portId)
      if (d.kind==='junction box' && bridge) {
        next=key(id,bridge[1])
        continue
      }
      const audio=d.ports.filter(port=>port.family==='audio')
      const out=audio.find(port=>port.role==='output')
      if (d.kind!=='effect' || audio.length!==2 || !out || bridge || d.loopPairs?.length) return 'loopComplex'
      members.push(id)
      next=key(id,out.id)
    }
  }
  for (const item of p.instances) {
    const d=devices.get(item.id)!
    const pairs=d.loopPairs??hints(d)
    for (const [i,[send,ret]] of pairs.entries()) {
      const pair={controller:item.id,send,ret}
      const ports=[reference(item),...pairs[i].map(id=>d.ports.find(port=>port.id===id)!.label)].join(' · ')
      const title=reference(item)+' · Loop '+(i+1)
      const members:string[]=[], cables:string[]=[]
      const issue=walk(pair,members,cables)
      if (issue) {review.push({ports,issue});continue}
      const confirmed=!!d.loopPairs || groups.some(g=>samePair(g.loop,pair) && sameMembers(g.members,members))
      loops.push({pair,title,ports,members,cables,confirmed})
    }
  }
  for (const v of loops) {
    const used=groups.find(g=>v.members.some(id=>g.members.includes(id)))
    const shared=loops.some(w=>v!==w && v.members.some(id=>w.members.includes(id)))
    if (shared || used) review.push({ports:v.ports,issue:!shared && used && sameMembers(used.members,v.members)?'loopGrouped':'loopTaken'})
    else suggestions.push(v)
  }
  return {loops,suggestions,review}
}

export function saveGroups(p:Project,changes:Group[]):Project {
  const groups=[...(p.groups??[])]
  for (const g of changes) {
    const index=groups.findIndex(v=>v.id===g.id)
    if (index!==-1) groups.splice(index,1)
    const used=new Set(groups.flatMap(v=>v.members))
    const members=new Set(g.members)
    if (!g.name.trim() || !members.size || members.size!==g.members.length ||
        g.members.some(id=>used.has(id) || !p.instances.some(i=>i.id===id))) throw Error('Invalid group')
    groups.splice(index<0?groups.length:index,0,{...g,name:g.name.trim()})
  }
  return {...p,groups}
}

export function moveMembers(p:Project,members:string[],delta:Point):Project {
  return {...p,instances:p.instances.map(item=>{
    if (!members.includes(item.id)) return item
    const [x,y]=item.position
    return {...item,position:[x+delta[0],y+delta[1]]}
  })}
}
