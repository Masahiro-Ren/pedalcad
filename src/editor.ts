import { cableAt, connect, definitionFor, labelAt, place, readProject, samePin } from './model.mjs'

export type Point = [number, number]
export type Side = 'top' | 'bottom' | 'left' | 'right'
export type Family = 'audio' | 'dc' | 'midi' | 'expression'
export type Port = {
  id: string, label: string, family: Family, role: 'input' | 'output' | 'thru',
  connector?: string, jackMm?: Point, exit?: string, fixedMm?: number,
  specs?: { voltage?: number, currentMa?: number, polarity?: string }
}
export type SymbolPin = {portId: string, side: Side, offset: number}
export type Device = {
  schemaVersion: number, id: string, brand: string, model: string, kind: string,
  revision: number, color?: string, tags?: string[], ports: Port[],
  footprintMm?: { width: number, depth: number, height?: number },
  symbolPins?: SymbolPin[], internalLinks?: string[][], loopPairs?: string[][]
}
export type Item = { id: string, ref?: string, definitionId: string, revision: number, position: Point, label: string }
export type Endpoint = {instanceId: string, portId: string}
export type NetLabel = {pin:Endpoint, name:string}
export type Cable = {id: string, from: Endpoint, to: Endpoint, family: Family, name?: string, display?:'wire'|'label'}
export type Placement = {id:string, center:Point, rotation:number, locked:boolean}
export type Route = {id:string, bends:Point[] | null, slack:number, locked:boolean, stale:boolean}
export type Board = {width:number, depth:number, placements:Placement[], routes:Route[], dimensions:[Point,Point][]}
export type LoopPair = {controller:string, send:string, ret:string}
export type Group = {id:string, name:string, members:string[], loop?:LoopPair}
export type Project = {schemaVersion: number, name?: string, definitions: Device[], instances: Item[], connections: Cable[], board?:Board, labels?:NetLabel[], groups?:Group[]}
export type Selection = {item?:string, cable?:string, group?:string, members?:string[]}
export function selectedMembers(p:Project,s:Selection) {
  return p.groups?.find(g=>g.id===s.group)?.members ?? s.members ?? (s.item?[s.item]:[])
}
export const toggleId=(ids:string[],id:string)=>ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]

export type History = {past: Project[], current: Project, future: Project[]}
export const initial = (current: Project): History => ({past: [], current, future: []})
export function edit(h: History, current: Project): History {
  if (current === h.current) return h
  return {past: [...h.past.slice(-99), h.current], current, future: []}
}
export function undo(h: History): History {
  const current = h.past.at(-1)
  return current ? {past: h.past.slice(0,-1), current, future: [h.current, ...h.future]} : h
}
export function redo(h: History): History {
  const [current, ...future] = h.future
  return current ? {past: [...h.past, h.current], current, future} : h
}

export const reference = (item: Item) => item.ref ?? item.id
export const deviceOf = (p: Project, item: Item): Device => definitionFor(p, item)

export function parseProject(json: string): Project {
  const project: Project = readProject(json)
  const refs = new Set<string>()
  for (const item of project.instances) {
    const ref = reference(item)
    if (typeof ref !== 'string' || !ref.trim() || refs.has(ref)) throw Error('reference')
    refs.add(ref)
  }
  for (const v of [project.name, ...project.connections.map(c => c.name)]) {
    if (v !== undefined && typeof v !== 'string') throw Error('name')
  }
  return project
}

export function insert(p: Project, d: Device, position: Point): Project {
  const prefix = new Map([['power supply','PS'], ['junction box','JB'], ['controller','M'],
    ['expression pedal','X']]).get(d.kind) ?? 'P'
  let n = 1
  const refs = new Set(p.instances.flatMap(i => [i.id, reference(i)]))
  while (refs.has(prefix + String(n).padStart(2,'0'))) n++
  return place(p, d, prefix + String(n).padStart(2,'0'), position)
}

export function endpointInfo(p: Project, end: Endpoint) {
  const item = p.instances.find(i => i.id === end.instanceId)!
  const d = deviceOf(p, item)
  return {item, d, port: d.ports.find(port => port.id === end.portId)!}
}

export function checkLink(p: Project, a: Endpoint, b: Endpoint) {
  const x = endpointInfo(p,a).port, y = endpointInfo(p,b).port
  if (cableAt(p,a) || cableAt(p,b)) return 'occupied'
  if (labelAt(p,a) || labelAt(p,b)) return 'labelBusy'
  if (x.family !== y.family) return 'family'
  if ((x.role === 'input') === (y.role === 'input')) return 'direction'
  if (x.family === 'dc') {
    const [out, input] = x.role === 'input' ? [y.specs,x.specs] : [x.specs,y.specs]
    if ((out?.voltage && input?.voltage && out.voltage !== input.voltage) ||
        (out?.currentMa && input?.currentMa && out.currentMa < input.currentMa) ||
        (out?.polarity && input?.polarity && out.polarity !== input.polarity)) return 'mismatch'
  }
  return null
}

export function join(p: Project, a: Endpoint, b: Endpoint): Project {
  const problem = checkLink(p,a,b)
  if (problem) throw Error(problem)
  let i = 1
  while (p.connections.some(c => c.id === 'C' + i)) i++
  return connect(p, 'C' + i, a, b)
}

export function other(c: Cable, pin: Endpoint) {
  return samePin(c.from, pin) ? c.to : c.from
}
function defaultName(p: Project, c: Cable) {
  for (const end of [c.from,c.to]) {
    const {d,item,port} = endpointInfo(p,end)
    if (d.kind === 'power supply') return reference(item) + '.' + (d.ports.indexOf(port)+1)
    if (d.kind === 'junction box') {
      const n = d.internalLinks?.findIndex(pair => pair.includes(port.id)) ?? -1
      if (n >= 0) return reference(item) + '.' + String.fromCharCode(65+n)
    }
  }
  return c.id
}

export function netName(p: Project, c: Cable) {
  if (c.name) return c.name
  const base=defaultName(p,c)
  // An explicit label keeps its meaning even when references or auto IDs change.
  let name=base, n=2
  while (p.labels?.some(l=>l.name===name) || p.connections.some(o=>o.name===name)) name=base+'-'+n++
  return name
}

export function showFlags(p:Project,c:Cable,power:boolean,junction:boolean) {
  if (c.display) return c.display==='label'
  if ([c.from,c.to].some(end=>endpointInfo(p,end).d.kind==='junction box')) return !junction
  return c.family==='dc' && !power
}

export function editCable(p:Project,c:Cable,patch:Partial<Pick<Cable,'display'|'name'>>):Project {
  const name=patch.name?.trim()
  if (patch.name!==undefined && (!name || name.length>72)) throw Error('invalid')
  if (name && (p.labels?.some(l=>l.name===name) ||
    p.connections.some(o=>o.id!==c.id && netName(p,o)===name))) throw Error('labelTaken')
  const next={...c,...patch}
  if (name) next.name=name
  if (c.name===next.name && c.display===next.display) return p
  return {...p,connections:p.connections.map(o=>o.id===c.id?next:o)}
}

export function removeLabel(p:Project,pin:Endpoint):Project {
  return {...p,labels:p.labels?.filter(l=>!samePin(l.pin,pin))}
}

export function assignLabel(p:Project,pin:Endpoint,value:string):Project {
  const name=value.trim()
  if (!name || name.length>72) throw Error('invalid')
  const cable=cableAt(p,pin)
  if (cable) return editCable(p,cable,{display:'label',name})
  if (p.connections.some(c=>netName(p,c)===name)) throw Error('labelTaken')
  if (labelAt(p,pin)?.name===name) return p
  const rest=removeLabel(p,pin)
  const match=rest.labels?.find(l=>l.name===name)
  if (!match) return {...rest,labels:[...rest.labels??[],{pin,name}]}
  // join checks direction, occupancy, family and DC specifications, just as
  // drawing a wire does. Both labels become one undoable connection.
  const linked=join(removeLabel(rest,match.pin),match.pin,pin)
  return editCable(linked,linked.connections.at(-1)!,{name,display:'label'})
}

export const sideNormal: Record<Side, Point> = {left:[-1,0], right:[1,0], top:[0,-1], bottom:[0,1]}
export function pinsFor(d: Device): SymbolPin[] {
  if (d.symbolPins) return d.symbolPins
  const side = (port: Port): Side => port.family === 'dc' ? (port.role === 'input' ? 'top':'bottom')
    : port.role === 'input' ? 'left':'right'
  return d.ports.map(port => {
    const group = d.ports.filter(other => side(other) === side(port))
    return {portId:port.id, side:side(port), offset:(group.indexOf(port)-(group.length-1)/2)*
      (port.family === 'dc' ? 62 : 30)}
  })
}

export type Tip = {x: number, y: number, side: Side, port: Port, pin: Endpoint}
export function symbol(d: Device, item: Item) {
  const pins = pinsFor(d)
  const [x,y] = item.position
  let w = 86, h = 54
  for (const {side,offset} of pins) {
    if (sideNormal[side][0]) h = Math.max(h, Math.abs(offset)+32)
    else w = Math.max(w, Math.abs(offset)+32)
  }
  const tips: Tip[] = pins.map(({portId,side,offset}) => {
    const [dx,dy] = sideNormal[side]
    return {x:x+dx*(w+18)+(dy ? offset:0), y:y+dy*(h+18)+(dx ? offset:0), side,
      port:d.ports.find(port => port.id === portId)!, pin:{instanceId:item.id,portId}}
  })
  return {x,y,w,h,tips,item,d}
}

// Compute once at drag start. Align the actual pins, even when their offsets
// or a saved project's coordinates aren't multiples of the grid spacing.
export function alignmentTargets(p: Project, item: Item) {
  const targets: [number[], number[]] = [[], []]
  for (const a of symbol(deviceOf(p,item),item).tips) {
    const cable = cableAt(p,a.pin)
    if (!cable) continue
    const end = other(cable,a.pin)
    if (end.instanceId === item.id) continue
    const peer = endpointInfo(p,end)
    const b = symbol(peer.d,peer.item).tips.find(t=>t.pin.portId===end.portId)!
    const [ax,ay] = sideNormal[a.side], [bx,by] = sideNormal[b.side]
    if (ax*bx === -1) targets[1].push(b.y-(a.y-item.position[1]))
    if (ay*by === -1) targets[0].push(b.x-(a.x-item.position[0]))
  }
  return targets
}

export function snapAxis(value: number, enabled: boolean, targets: number[] = []) {
  if (!enabled) return Math.round(value)
  const step = 10
  let result = Math.round(value/step)*step
  let distance = step/2
  for (const target of targets) {
    const gap = Math.abs(value-target)
    if (gap<=distance) {
      result = target
      distance = gap
    }
  }
  return result
}

export function wire(a: Tip, b: Tip) {
  const [ax,ay] = sideNormal[a.side], [bx,by] = sideNormal[b.side]
  if (ax*bx===-1 && a.y===b.y && (b.x-a.x)*ax>0) return 'M'+a.x+' '+a.y+'H'+b.x
  if (ay*by===-1 && a.x===b.x && (b.y-a.y)*ay>0) return 'M'+a.x+' '+a.y+'V'+b.y
  const x = a.x+ax*10, y = a.y+ay*10, u = b.x+bx*10, v = b.y+by*10
  // Leave both same-facing pins on their outward side before crossing the
  // space between rows. A single midpoint bend would go through a symbol.
  if (a.side===b.side) {
    const row = Math.min(y,v)+Math.abs(y-v)*.36
    const column = Math.min(x,u)+Math.abs(x-u)*.36
    const bridge = ax ? 'V'+row+'H'+u+'V'+v : 'H'+column+'V'+v+'H'+u
    return 'M'+a.x+' '+a.y+'L'+x+' '+y+bridge+'L'+b.x+' '+b.y
  }
  const mid = ax && bx ? 'H'+(x+u)/2+'V'+v : ay && by ? 'V'+(y+v)/2+'H'+u :
    ax ? 'H'+u : 'V'+v
  return 'M'+a.x+' '+a.y+'L'+x+' '+y+mid+'L'+u+' '+v+'L'+b.x+' '+b.y
}

export function bounds(items: ReturnType<typeof symbol>[]) {
  if (!items.length) return {x:0,y:0,w:900,h:640}
  const x = Math.min(...items.map(i=>i.x-i.w))-102
  const margin = (i:typeof items[number], side:Side) => {
    const tips = i.tips.filter(t=>t.side===side)
    if (!tips.length) return 22
    return tips.some(t=>t.port.family==='dc' || i.d.kind==='junction box') ? 98 : 40
  }
  const y = Math.min(...items.map(i=>i.y-i.h-margin(i,'top')))
  return {x,y,w:Math.max(...items.map(i=>i.x+i.w))+102-x,
    h:Math.max(...items.map(i=>i.y+i.h+margin(i,'bottom')))-y}
}
