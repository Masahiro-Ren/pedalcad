import { clearance, distance, enters, mm, rim, type Layout, type Rect, type Run } from './board.ts'
import type { Point } from './editor.ts'

const epsilon=1e-6
const cross=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
const dot=(a:Point,b:Point,c:Point)=>(b[0]-a[0])*(c[0]-a[0])+(b[1]-a[1])*(c[1]-a[1])
export function compact(path:Point[]) {
  const result:Point[]=[]
  for (const c of path) {
    const b=result.at(-1),a=result.at(-2)
    if (b && distance(b,c)<epsilon) continue
    if (a && b && Math.abs(cross(a,b,c))<epsilon && dot(b,a,c)<0) result.pop()
    result.push(c)
  }
  return result
}

function pointGap(p:Point,a:Point,b:Point) {
  const len=distance(a,b)
  if (len<epsilon || dot(a,b,p)<=0) return distance(a,p)
  if (dot(b,a,p)<=0) return distance(b,p)
  return Math.abs(cross(a,b,p))/len
}

// Include contact, shared segments and diagonal crossings. A zero gap checks
// intersection only, a positive gap also reserves space around the centreline.
function conflict(a:Point,b:Point,c:Point,d:Point,gap:number) {
  if (Math.max(a[0],b[0])+gap<Math.min(c[0],d[0])-epsilon ||
      Math.max(c[0],d[0])+gap<Math.min(a[0],b[0])-epsilon ||
      Math.max(a[1],b[1])+gap<Math.min(c[1],d[1])-epsilon ||
      Math.max(c[1],d[1])+gap<Math.min(a[1],b[1])-epsilon) return false
  if (cross(a,b,c)*cross(a,b,d)<0 && cross(c,d,a)*cross(c,d,b)<0) return true
  return Math.min(pointGap(c,a,b),pointGap(d,a,b),pointGap(a,c,d),pointGap(b,c,d))<Math.max(epsilon,gap-epsilon)
}
export function clashes(path:Point[],other:Point[],gap=0) {
  for (let i=1;i<path.length;i++) for (let j=1;j<other.length;j++) {
    if (conflict(path[i-1],path[i],other[j-1],other[j],gap)) return true
  }
  return false
}
export function selfContact(path:Point[],closed=false,gap=0) {
  for (let i=1;i<path.length;i++) {
    const [a,b]=[path[i-1],path[i]]
    const c=path[i+1]??(closed?path[1]:undefined)
    if (c && Math.abs(cross(a,b,c))<epsilon && dot(b,a,c)>0) return true
    for (let j=i+2;j<path.length;j++) {
      if (closed && i===1 && j===path.length-1) continue
      if (conflict(a,b,path[j-1],path[j],gap)) return true
    }
  }
  return false
}

// Straight chords between jacks close the projected polygon. Self-intersecting
// projections are ambiguous and should never be reported as an area saving.
export function areaCm2(paths:Point[][]) {
  const points=compact(paths.flat())
  if (points.length<3) return
  if (distance(points[0],points.at(-1)!)>epsilon) points.push(points[0])
  if (selfContact(points,true)) return
  let twice=0
  for (let i=1;i<points.length;i++) twice+=cross(points[0],points[i-1],points[i])
  if (Math.abs(twice)>epsilon) return Math.abs(twice)/200
}

// Weighted length of parallel audio/DC runs within 20 mm, in millimetres.
export function exposure(path:Point[],other:Point[]) {
  let total=0
  for (let i=1;i<path.length;i++) for (let j=1;j<other.length;j++) {
    const a=path[i-1], b=path[i], c=other[j-1], d=other[j]
    const length=distance(a,b)
    if (length<epsilon || Math.abs(cross(a,b,c)-cross(a,b,d))>epsilon) continue
    const gap=Math.abs(cross(a,b,c))/length
    if (gap>=20) continue
    const start=dot(a,b,c)/length,end=dot(a,b,d)/length
    const overlap=Math.min(length,Math.max(start,end))-Math.max(0,Math.min(start,end))
    total+=Math.max(0,overlap)*(1-gap/20)
  }
  return total
}

function expand(box:Rect):Rect {
  const g=clearance-epsilon
  return {x:box.x-g,y:box.y-g,w:box.w+2*g,h:box.h+2*g}
}
type Obstacle={box:Rect,body?:string,cable?:string}
function escape(jack:Run['a']) {
  const {at,plug}=jack
  const dx=plug.x+plug.w/2-at[0],dy=plug.y+plug.h/2-at[1]
  if (Math.hypot(dx,dy)<epsilon) return
  // Use the rotated jack normal and reserve the existing plug envelope.
  const offset=jack.port.fixedMm?8:2*Math.hypot(dx,dy)+2
  const end:Point=[mm(at[0]+(Math.abs(dx)>epsilon?Math.sign(dx)*offset:0)),
    mm(at[1]+(Math.abs(dy)>epsilon?Math.sign(dy)*offset:0))]
  if (Math.abs(cross(at,end,[at[0]+dx,at[1]+dy]))>epsilon) return
  return end
}

// Parts and plugs stay fixed for the entire optimization, including the second pass.
export function fixedObstacles(view:Layout) {
  const obstacles:Obstacle[]=[]
  for (const part of view.parts) {
    obstacles.push({box:expand(part.box),body:part.id})
    for (const jack of part.jacks) {
      if (jack.cable && !jack.port.fixedMm) obstacles.push({box:expand(jack.plug),cable:jack.cable})
    }
  }
  return obstacles
}

export function corridor(view:Layout,r:Run,fixed=fixedObstacles(view)) {
  const a=r.a.at,b=r.b.at,start=escape(r.a),end=escape(r.b)
  if (!start || !end) return
  const obstacles=fixed.filter(o=>o.cable!==r.id)
  function valid(path:Point[]) {
    if (path.length<2 || selfContact(path,false,clearance)) return false
    const edge=rim+clearance
    for (let i=1;i<path.length;i++) {
      const u=path[i-1],v=path[i]
      if (distance(u,v)<8-epsilon) return false
      if (i<path.length-1 && (v[0]<edge || v[0]>view.board.width-edge || v[1]<edge || v[1]>view.board.depth-edge)) return false
      for (const {box,body} of obstacles) {
        const first=i===1 && body===r.a.part.id,last=i===path.length-1 && body===r.b.part.id
        if (first || last) {
          if (enters(u,v,first?r.a.part.box:r.b.part.box)) return false
        } else if (enters(u,v,box)) return false
      }
      // A later segment may not turn back through the cable's own plug.
      if ((i>1 && enters(u,v,r.a.plug)) || (i<path.length-1 && enters(u,v,r.b.plug))) return false
    }
    for (const [jack,stub,point] of [[a,start!,path[1]],[b,end!,path.at(-2)!]]) {
      if (Math.abs(cross(jack,stub,point))>epsilon || dot(jack,stub,point)<dot(jack,stub,stub)-epsilon) return false
    }
    return true
  }
  return {start,end,obstacles,valid}
}

export type Corridor=NonNullable<ReturnType<typeof corridor>>
// Work in both axes. The nearest rails from boxes, plug edges and existing
// bends keep the candidate count bounded even for a large board.
export function* alternatives(path:Point[],space:Corridor,extra:boolean) {
  const a=path[0],b=path.at(-1)!,{start:s,end:t}=space
  yield [a,b]
  if (path.some((v,i)=>i>0 && v[0]!==path[i-1][0] && v[1]!==path[i-1][1])) yield [a,s,t,b]
  yield [a,s,[s[0],t[1]] as Point,t,b]
  yield [a,s,[t[0],s[1]] as Point,t,b]
  const axisPoint=(axis:number,v:number,u:Point):Point=>axis===0?[v,u[1]]:[u[0],v]
  const rails=[0,1].map(axis=>{
    const values=new Set<number>([s[axis],t[axis],mm((s[axis]+t[axis])/2)])
    for (const {box} of space.obstacles) {
      const low=axis===0?box.x:box.y
      const high=low+(axis===0?box.w:box.h)
      values.add(mm(low));values.add(mm(high))
    }
    for (const p of path) values.add(p[axis])
    const span=(v:number)=>Math.abs(s[axis]-v)+Math.abs(v-t[axis])
    return [...values].sort((x,y)=>span(x)-span(y)||x-y).slice(0,48)
  })
  for (const axis of [0,1]) {
    for (const v of rails[axis]) yield [a,s,axisPoint(axis,v,s),axisPoint(axis,v,t),t,b]
  }
  for (let i=0;i<path.length-1;i++) {
    const u=path[i],v=path[i+1]
    // Shortcuts on a hand-drawn path, including partial diagonal sections.
    for (let j=i+2;j<path.length;j++) {
      const w=path[j]
      const left=path.slice(0,i+1),right=path.slice(j)
      if (u[0]===w[0] || u[1]===w[1]) yield [...left,...right]
      yield [...left,[u[0],w[1]] as Point,...right]
      yield [...left,[w[0],u[1]] as Point,...right]
    }
    if (i>0 && i+2<path.length) {
      for (const axis of [0,1]) if (u[axis]===v[axis]) {
        for (const x of rails[axis]) yield [...path.slice(0,i),axisPoint(axis,x,u),axisPoint(axis,x,v),...path.slice(i+2)]
      }
    }
    // Replace one corner with three to follow an enclosure more closely.
    if (!extra || i+2>=path.length) continue
    const w=path[i+2],axis=u[0]===v[0]?0:1
    if (u[axis]!==v[axis] || w[1-axis]!==v[1-axis]) continue
    const between=(d:number,x:number,y:number)=>d>Math.min(x,y) && d<Math.max(x,y)
    const xs=rails[axis].filter(x=>between(x,u[axis],w[axis])).slice(0,12)
    const ys=rails[1-axis].filter(y=>between(y,u[1-axis],w[1-axis])).slice(0,12)
    for (const x of xs) for (const y of ys) {
      const p=axisPoint(1-axis,y,u),q=axisPoint(axis,x,w)
      yield [...path.slice(0,i+1),p,axisPoint(axis,x,p),q,...path.slice(i+2)]
    }
  }
}
