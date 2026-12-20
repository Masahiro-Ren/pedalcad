import { useLayoutEffect, useRef, useState, type PointerEvent } from 'react'
import { cableAt, move, samePin, trace } from './model.mjs'
import { alignmentTargets, bounds, checkLink, deviceOf, netName, showFlags, snapAxis, symbol, wire,
  type Endpoint, type Point, type Project, type Tip } from './editor.ts'
import { dash, familyColor, Flag, PinMark } from './graphics.tsx'
import { flagLayout, includeFlags } from './flags.ts'
import type { Translate } from './i18n.ts'

import { moveMembers } from './groups.ts'
import { toggle } from './Groups.tsx'

export type Selection = {item?:string, cable?:string, group?:string, members?:string[]}
export function selectedMembers(p:Project,s:Selection) {
  return p.groups?.find(g=>g.id===s.group)?.members ?? s.members ?? (s.item?[s.item]:[])
}
type Props = {
  p: Project, commit: (project:Project)=>void, t: Translate, selection: Selection,
  select: (s:Selection)=>void, pending?:Endpoint, pin:(end:Endpoint)=>void,
  add: (id:string, position:Point)=>void, openGroups:()=>void
  labeling:boolean, toggleLabels:()=>void, editLabel:(pin:Endpoint)=>void
}
type Drag = {pointer:number, start:Point, origin:Point, id?:string, members?:string[], targets?:ReturnType<typeof alignmentTargets>}
type Camera = {x:number,y:number,z:number}

export function Canvas({p,commit,t,selection,select,pending,pin,add,labeling,toggleLabels,editLabel,openGroups}:Props) {
  const svg = useRef<SVGSVGElement>(null)
  const [size,resize] = useState([1,1])
  const [camera,setCamera] = useState<Camera>()
  const [snap,setSnap] = useState(true)
  const [power,setPower] = useState(false)
  const [junction,setJunction] = useState(false)
  const [drag,setDrag] = useState<Drag>()
  const [preview,setPreview] = useState<Project>()
  const [mouse,setMouse] = useState<Point>()
  useLayoutEffect(()=>{
    const observer = new ResizeObserver(([e])=>resize([e.contentRect.width,e.contentRect.height]))
    observer.observe(svg.current!)
    return ()=>observer.disconnect()
  },[])
  const project = preview ?? p
  const items = project.instances.map(i=>symbol(deviceOf(project,i),i))
  const tips = items.flatMap(i=>i.tips)
  const tipOf = (end:Endpoint) => tips.find(tip=>samePin(tip.pin,end))!
  const [width,height] = size
  const names=new Map<Tip,string>()
  for (const c of project.connections) {
    if (!showFlags(project,c,power,junction)) continue
    const name=netName(project,c)
    names.set(tipOf(c.from),name)
    names.set(tipOf(c.to),name)
  }
  for (const label of project.labels??[]) names.set(tipOf(label.pin),label.name)
  const flags=flagLayout(items,names)
  const box = includeFlags(bounds(items),flags)
  const members=selectedMembers(p,selection)
  const frames=(project.groups??[]).map(g=>{
    const list=items.filter(i=>g.members.includes(i.item.id))
    const x=Math.min(...list.map(i=>i.x-i.w))-18
    const top=list.flatMap(i=>i.tips.filter(t=>t.side==='top').map(t=>flags.get(t)?.box.y??t.y-6))
    const y=Math.min(...list.map(i=>i.y-i.h-8),...top)-12
    const w=Math.max(...list.map(i=>i.x+i.w))+18-x
    const h=Math.max(...list.map(i=>i.y+i.h))+19-y
    if (y-30<box.y) {box.h+=box.y-y+30; box.y=y-30}
    box.h=Math.max(box.h,y+h+12-box.y)
    return {g,x,y,w,h}
  })
  const z = Math.min(width/box.w,height/box.h,1.4)
  const view = camera ?? {x:(width-box.w*z)/2-box.x*z,y:(height-box.h*z)/2-box.y*z,z}
  function point(clientX:number,clientY:number):Point {
    const r = svg.current!.getBoundingClientRect()
    return [(clientX-r.left-view.x)/view.z,(clientY-r.top-view.y)/view.z]
  }
  function zoom(factor:number, x=width/2,y=height/2) {
    const next = Math.max(.08,Math.min(4,view.z*factor))
    setCamera({x:x-(x-view.x)*next/view.z, y:y-(y-view.y)*next/view.z,z:next})
  }
  function start(e:PointerEvent, id?:string, group?:string) {
    if (e.button!==0 && e.button!==1) return
    const item = e.button===0 ? p.instances.find(i=>i.id===id) : undefined
    if (item && (e.shiftKey||e.ctrlKey||e.metaKey)) {
      const next=toggle(members,item.id)
      select(next.length===1?{item:next[0]}:next.length?{members:next}:{})
      return
    }
    const groupItems=e.button===0?p.groups?.find(g=>g.id===group)?.members:undefined
    if (e.button===0) select(groupItems?{group}:{item:item?.id})
    setCamera(view)
    setDrag({pointer:e.pointerId, start:[e.clientX,e.clientY], origin:item?.position ?? [view.x,view.y],
      id:item?.id,members:groupItems,targets:item && snap ? alignmentTargets(p,item) : undefined})
    svg.current!.setPointerCapture(e.pointerId)
  }
  function onMove(e:PointerEvent) {
    if (pending) setMouse(point(e.clientX,e.clientY))
    if (!drag || drag.pointer!==e.pointerId) return
    const dx=e.clientX-drag.start[0], dy=e.clientY-drag.start[1]
    if (drag.members) setPreview(Math.hypot(dx,dy)>2?
      moveMembers(p,drag.members,[snapAxis(dx/view.z,snap),snapAxis(dy/view.z,snap)]):undefined)
    else if (!drag.id) setCamera({...view,x:drag.origin[0]+dx,y:drag.origin[1]+dy})
    else if (Math.hypot(dx,dy)>2) setPreview(move(p,drag.id,
      [snapAxis(drag.origin[0]+dx/view.z,snap,drag.targets?.[0]),
        snapAxis(drag.origin[1]+dy/view.z,snap,drag.targets?.[1])]))
    else setPreview(undefined)
  }
  const selected = p.connections.find(c=>c.id===selection.cable)
  const traced = selected ? trace(p,selected.from).cables : []
  function drawTip(tip:Tip) {
    const active = !!pending && (samePin(pending,tip.pin) || !checkLink(p,pending,tip.pin))
    const cable = cableAt(p,tip.pin)
    return <g key={tip.port.id} className="pin" onContextMenu={e=>{e.preventDefault();editLabel(tip.pin)}} onPointerDown={e=>{
      e.stopPropagation()
      if (e.button===0) { setMouse(undefined); pin(tip.pin) }
    }}>
      <PinMark tip={tip} filled={!!cable || active} active={active || !!(cable && traced.includes(cable.id))}/>
    </g>
  }

  return <section className="work">
    <div className="tools">
      <strong>{t('schematic')}</strong>
      <button id="groups" disabled={!items.length} onClick={openGroups} title={t('groupHint')+' · Ctrl+G'}>
        <svg width="17" height="16" viewBox="0 0 18 16" fill="none" stroke="currentColor" aria-hidden="true">
          <rect x="1" y="1" width="16" height="14" rx="2" strokeDasharray="3 2"/>
          <path d="M5 5h3v6H5zM10 5h3v6h-3z" fill="currentColor"/>
        </svg>{t('groups')}</button>
      <button id="labelTool" aria-pressed={labeling} onClick={toggleLabels} title={t('labelHint')}>
        <svg width="18" height="16" viewBox="0 0 20 16" aria-hidden="true">
          <path d="M1 8 7 2H19V14H7Z" fill="none" stroke="currentColor" strokeWidth="1.6"/>
          <circle cx="7" cy="8" r="1.5" fill="currentColor"/>
        </svg>{t('netLabel')} <kbd>L</kbd>
      </button>
      <label title={t('autoHint')}><input type="checkbox" checked={power} onChange={e=>setPower(e.target.checked)}/>{t('power')}</label>
      <label title={t('autoHint')}><input type="checkbox" checked={junction} onChange={e=>setJunction(e.target.checked)}/>{t('junction')}</label>
      <label><input type="checkbox" checked={snap} onChange={e=>setSnap(e.target.checked)}/>{t('snap')}</label>
    </div>
    <div className="stage">
      <svg ref={svg} className="canvas" aria-label={t('schematic')}
        style={{backgroundSize: 20*view.z+'px '+20*view.z+'px',backgroundPosition:(view.x-10*view.z)+'px '+(view.y-10*view.z)+'px'}}
        onWheel={e=>{const r=e.currentTarget.getBoundingClientRect(); zoom(Math.exp(-e.deltaY*.0015),e.clientX-r.left,e.clientY-r.top)}}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{
          e.preventDefault()
          const id = e.dataTransfer.getData('application/x-pedalcad')
          if (id) {setCamera(view);add(id,point(e.clientX,e.clientY).map(n=>snapAxis(n,snap)) as Point)}
        }}
        onPointerDown={e=>start(e)} onPointerMove={onMove}
        onPointerCancel={()=>{setDrag(undefined);setPreview(undefined)}}
        onPointerUp={e=>{
          if (drag?.pointer!==e.pointerId) return
          if (preview) commit(preview)
          setPreview(undefined);setDrag(undefined)
        }}>
        <g transform={'translate('+view.x+' '+view.y+') scale('+view.z+')'}>
          {frames.map(({g,x,y,w,h})=>{
            const active=g.id===selection.group, tab=Math.min(w,Math.max(88,Array.from(g.name).length*13+26))
            return <g className="groupFrame" key={g.id}>
              <rect x={x} y={y} width={w} height={h} rx="12" fill="var(--audio)" fillOpacity={active ? .08 : .035}
                stroke="var(--audio)" strokeOpacity={active?1:.6} strokeDasharray="6 4" pointerEvents="none"/>
              <g className="groupHandle" onPointerDown={e=>{e.stopPropagation();start(e,undefined,g.id)}}>
                <rect x={x+8} y={y-20} width={tab-8} height="24" rx="6" fill={active?'var(--audio)':'var(--pick)'} stroke="var(--audio)"/>
                <text x={x+tab/2+4} y={y-3} textAnchor="middle" fontSize="13" fontWeight="600"
                  fill={active?'var(--contrast)':'var(--audio)'}>{g.name.length>Math.floor((tab-16)/13)?
                    g.name.slice(0,Math.floor((tab-16)/13)-1)+'…':g.name}</text>
                <title>{g.name}</title>
              </g>
            </g>
          })}
          {project.connections.map(c=>{
            const a = tipOf(c.from), b = tipOf(c.to)
            const first=flags.get(a),second=flags.get(b)
            const name = netName(project,c)
            const color = familyColor(c.family)
            return <g key={c.id} className={traced.includes(c.id)?'connection traced':'connection'}
              onPointerDown={e=>{e.stopPropagation();if (e.button===0) select({cable:c.id})}}>
              {first && second ? <><Flag flag={first} selected={selected===c}/><Flag flag={second} selected={selected===c}/></> : <>
                <path d={wire(a,b)} fill="none" stroke="transparent" strokeWidth="15"/>
                <path d={wire(a,b)} fill="none" stroke={color} strokeWidth={traced.includes(c.id)?3:1.8}
                  strokeDasharray={dash[c.family]} strokeLinejoin="round" strokeLinecap="round"/>
              </>}
              <title>{name}</title>
            </g>
          })}
          {project.labels?.map(l=><g key={l.name} className="unpaired" onPointerDown={e=>{
            e.stopPropagation();if (e.button===0) editLabel(l.pin)
          }}>
            <Flag flag={flags.get(tipOf(l.pin))!} unpaired/>
          </g>)}
          {items.map(({item,d,x,y,w,h,tips:ports})=>{
            const active = members.includes(item.id)
            const refY = ports.some(t=>t.side==='top' && t.x<x-15) ? y+h-12 : y-h+21
            return <g key={item.id}>
              <g className="device" onPointerDown={e=>{e.stopPropagation();start(e,item.id)}}>
                <rect x={x-w} y={y-h} width={2*w} height={2*h} rx="6"
                  fill={active?'var(--pick)':'var(--panel)'} stroke={active?'var(--audio)':'var(--border)'} strokeWidth={active?2.4:1.6}/>
                <rect x={x-w+10} y={refY-11} width="6" height="13" rx="1" fill={d.color ?? 'var(--audio)'}/>
                <text x={x-w+22} y={refY} fill="var(--soft)" fontSize="12">{(item.ref??item.id).slice(0,7)}</text>
                <text x={x} y={y-1} textAnchor="middle" fill="var(--ink)" fontSize="18" fontWeight="650">
                  {item.label.length>13?item.label.slice(0,12)+'…':item.label}
                </text>
                <text x={x} y={y+19} textAnchor="middle" fill="var(--soft)" fontSize="11">{d.brand.slice(0,14)}</text>
                <title>{item.label} · {d.brand} {d.model}</title>
              </g>
              {ports.map(drawTip)}
            </g>
          })}
          {pending && mouse && <path pointerEvents="none" d={'M'+tipOf(pending).x+' '+tipOf(pending).y+'H'+mouse[0]+'V'+mouse[1]}
            fill="none" stroke={familyColor(tipOf(pending).port.family)} strokeDasharray="5 4" strokeWidth="1.7"/>}
        </g>
      </svg>
      {!items.length && <p className="empty">{t('empty')}</p>}
      <div className="zoom">
        <button onClick={()=>zoom(.8)}>−</button><span>{Math.round(view.z*100)}%</span>
        <button onClick={()=>zoom(1.25)}>+</button><button onClick={()=>setCamera(undefined)}>{t('fit')}</button>
      </div>
    </div>
    <div className="legend">{(['audio','dc','midi','expression'] as const).map(f=>
      <span key={f}><svg width="24" height="8"><path d="M0 4H24" strokeWidth="2" stroke={familyColor(f)} strokeDasharray={dash[f]}/></svg>{t(f)}</span>)}
    </div>
  </section>
}
