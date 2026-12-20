import { useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { selectedMembers, type Selection } from './Canvas.tsx'
import type { Board, Placement, Point, Project, Route } from './editor.ts'
import { distance, layout, mm, putPart, putRoute, resizeBoard, snapPoint, type Layout, type Run } from './board.ts'
import { Dimension, Enclosure, Icon, Surface } from './BoardArt.tsx'
import { BoardInspector, Inventory } from './BoardPanels.tsx'
import { OptimizeDialog } from './OptimizeDialog.tsx'
import type { Key, Translate } from './i18n.ts'
import { samePin } from './model.mjs'

type Props={
  active:boolean,disabled:boolean,p:Project,commit:(p:Project)=>void,t:Translate,
  selection:Selection,select:(s:Selection)=>void,notice?:Key
}
type Camera={x:number,y:number,z:number}
type Tool='movePart'|'route'|'measure'
type Draft={reverse:boolean,bends:Point[]}
type Drag={start:Point,cam:Camera,part?:string,bend?:number,preview?:Project}
const colors={audio:'#70e7bc',dc:'#ffb669',midi:'#bdabff',expression:'#ff9cc9'}
const points=(list:Point[])=>list.join(' ')
const relative=(a:Point,b:Point):Point=>[a[0]-b[0],a[1]-b[1]]

function fit({board,parts,runs}:Layout,[w,h]:number[]):Camera {
  let left=-32,right=board.width,top=-32,bottom=board.depth
  function include([x,y]:Point) {
    left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
  }
  for (const {box:r} of parts) {
    include([r.x-8,r.y-8]);include([r.x+r.w+8,r.y+r.h+8])
  }
  for (const run of runs) run.route.bends?.forEach(include)
  for (const pair of board.dimensions) pair.forEach(include)
  const z=Math.max(.0001,Math.min(5,(w-48)/(right-left),(h-80)/(bottom-top)))
  return {x:(w-(left+right)*z)/2,y:(h-32-(top+bottom)*z)/2,z}
}
export function BoardEditor({p,active,disabled,selection,select,t,commit,notice}:Props) {
  const svg=useRef<SVGSVGElement>(null)
  const [size,setSize]=useState([1,1])
  const [camera,setCamera]=useState<Camera>()
  const [tool,setTool]=useState<Tool>('movePart')
  const [snap,setSnap]=useState(true),[guides,setGuides]=useState(true),[plugs,setPlugs]=useState(false)
  const [drag,setDrag]=useState<Drag>()
  const [draft,setDraft]=useState<Draft>()
  const [startPoint,setStartPoint]=useState<Point>()
  const [cursor,setCursor]=useState<Point>([0,0])
  const [message,report]=useState<Key>()
  const [optimizing,setOptimizing]=useState(false)
  const base=useMemo(()=>active?layout(p):null,[active,p])
  const preview=useMemo(()=>drag?.preview?layout(drag.preview):null,[drag?.preview])
  const data=preview??base
  const part=data?.parts.find(i=>i.id===selection.item)
  const run=data?.runs.find(r=>r.id===selection.cable)
  const cam=camera??(base?fit(base,size):{x:0,y:0,z:1})
  const end=draft && (draft.reverse?run?.a:run?.b)
  const start=draft && (draft.reverse?run?.b:run?.a)
  useLayoutEffect(()=>{
    if (!active) return
    const obs=new ResizeObserver(([e])=>setSize([e.contentRect.width,e.contentRect.height]))
    obs.observe(svg.current!)
    return ()=>obs.disconnect()
  },[active])
  function cancel() {
    setTool('movePart');setDraft(undefined);setDrag(undefined);setStartPoint(undefined);report(undefined)
  }
  useLayoutEffect(()=>{cancel();setOptimizing(false)},[p,active])
  useLayoutEffect(()=>{if (!selection.cable) setDraft(undefined)},[selection.cable])
  function pick(s:Selection={}) {cancel();select(s)}
  function put(patch:Partial<Placement>) {
    if (part) commit(putPart(p,part,patch))
  }
  function update(patch:Partial<Route>) {
    if (run) commit(putRoute(p,run,patch))
  }
  function rot() {if (part) put({rotation:(part.place.rotation+90)%360})}
  function resize(w:number,h:number) {commit(resizeBoard(p,w,h));setCamera(undefined)}
  function dimensions(list:Board['dimensions']) {commit({...p,board:{...data!.board,dimensions:list}})}
  function begin(r:Run,reverse=false) {
    pick({cable:r.id})
    if (!r.ready) {report('placeFirst');return}
    if (r.route.locked) {report('unlock');return}
    setDraft({reverse,bends:[]});setCursor(reverse?r.b.at:r.a.at)
    setTool('route');setGuides(true)
  }
  function mode(next:Tool) {
    if (next==='route' && run) {begin(run);return}
    cancel()
    if (next!=='movePart') select({})
    setTool(next)
  }
  function zoom(factor:number,[u,v]:Point=[size[0]/2,size[1]/2]) {
    const z=Math.min(16,Math.max(.0001,cam.z*factor))
    setCamera({x:u-(u-cam.x)*z/cam.z,y:v-(v-cam.y)*z/cam.z,z})
  }
  useEffect(()=>{
    if (!active || disabled || optimizing) return
    function key(e:KeyboardEvent) {
      if (e.defaultPrevented || e.isComposing || e.ctrlKey || e.metaKey || e.altKey ||
        (e.target instanceof Element && e.target.closest('input,select,dialog,[role=menu]'))) return
      const k=e.key.toLowerCase()
      if (k==='escape') pick()
      else if (drag) return
      else if (k==='f') setCamera(undefined)
      else if (k==='v') mode('movePart')
      else if (k==='w' && !draft) mode('route')
      else if (k==='m') mode('measure')
      else if (draft && k==='backspace') setDraft({...draft,bends:draft.bends.slice(0,-1)})
      else if (tool!=='movePart') return
      else if (k==='r') rot()
      else if (k==='l' && part) put({locked:!part.place.locked})
      else if (k==='l' && run?.route.bends) update({locked:!run.route.locked})
      else if ((k==='delete'||k==='backspace') && run?.route.bends) update({bends:null})
      else if (part && ['arrowup','arrowdown','arrowleft','arrowright'].includes(k)) {
        const [x,y]=part.place.center, step=e.shiftKey?0.1:snap?5:1
        put({center:[mm(x+(k==='arrowright'?step:k==='arrowleft'?-step:0)),
          mm(y+(k==='arrowdown'?step:k==='arrowup'?-step:0))]})
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown',key)
    return ()=>window.removeEventListener('keydown',key)
  })
  if (!active || !data) return null
  const {board,parts,runs,placed}=data
  function local(e:{clientX:number,clientY:number}):Point {
    const rect=svg.current!.getBoundingClientRect()
    return [e.clientX-rect.left,e.clientY-rect.top]
  }
  function position(e:{clientX:number,clientY:number}):Point {
    const [u,v]=local(e)
    return snapPoint([(u-cam.x)/cam.z,(v-cam.y)/cam.z],snap)
  }
  function down(e:PointerEvent<SVGSVGElement>) {
    if (disabled || drag || e.button>1) return
    const hit=(e.target as Element).closest<SVGElement>('[data-hit]')?.dataset
    const jack=hit?.hit==='jack'?parts[Number(hit.part)].jacks[Number(hit.jack)]:undefined
    const line=runs.find(r=>r.id===(jack?.cable??hit?.line))
    const pt=position(e)
    function capture(extra:Partial<Drag>={}) {
      svg.current!.setPointerCapture(e.pointerId)
      setDrag({start:local(e),cam,...extra})
    }
    report(undefined)
    if (e.button===1) {capture();return}
    if (tool==='measure') {
      const point=jack?snapPoint(jack.at,false):pt
      if (!startPoint) setStartPoint(point)
      else if (distance(startPoint,point)) dimensions([...board.dimensions,[startPoint,point]])
      return
    }
    if (draft && run && end) {
      if (jack && samePin(jack.pin,end.pin)) {
        update({bends:draft.reverse?[...draft.bends].reverse():draft.bends})
        cancel()
      } else if (!jack) setDraft({...draft,bends:[...draft.bends,pt]})
      return
    }
    if (tool==='route') {
      if (line) begin(line,!!jack && samePin(jack.pin,line.b.pin))
      else report(jack?'unused':'routeHint')
      return
    }
    if (hit?.hit==='bend' && run && !run.route.locked) {capture({bend:Number(hit.bend)});return}
    if (line) {
      pick({cable:line.id})
      return
    }
    if (hit?.part!==undefined) {
      const i=parts[Number(hit.part)]
      pick({item:i.id})
      if (!i.place.locked) capture({part:i.id})
    } else {pick();capture()}
  }
  function move(e:PointerEvent<SVGSVGElement>) {
    setCursor(position(e))
    if (!drag) return
    const [dx,dy]=relative(local(e),drag.start)
    if (!drag.preview && Math.abs(dx)+Math.abs(dy)<2) return
    if (drag.part) {
      const i=base!.parts.find(v=>v.id===drag.part)!
      const [x,y]=i.place.center
      const center=snapPoint([x+dx/drag.cam.z,y+dy/drag.cam.z],snap)
      setDrag({...drag,preview:putPart(p,i,{center})})
    } else if (drag.bend!==undefined && run?.route.bends) {
      const bends=run.route.bends.slice()
      bends[drag.bend]=position(e)
      setDrag({...drag,preview:putRoute(p,run,{bends})})
    } else setCamera({...drag.cam,x:drag.cam.x+dx,y:drag.cam.y+dy})
  }
  const members=selectedMembers(p,selection)
  const related=new Set(parts.filter(i=>members.includes(i.id)).flatMap(i=>i.jacks.map(j=>j.cable)))
  const highlight=(id?:string)=>!!id && (id===run?.id || related.has(id))
  const hint=notice??message
  return <>
    <main className="boardEditor">
      <Inventory {...{data,part,run,t,pick}}/>
      <section className="work">
        <div className="tools boardTools">
          {(['movePart','route','measure'] as const).map((id,i)=><button key={id} data-tool={id} aria-pressed={tool===id}
            title={t(id)+' · '+'VWM'[i]} onClick={()=>mode(id)}><Icon name={id}/>{t(id)}</button>)}
          <button id="optimize" aria-haspopup="dialog" disabled={!!draft || !!drag || !runs.some(r=>r.route.bends)}
            onClick={()=>{cancel();setOptimizing(true)}}><Icon name="optimize"/>{t('optimize')}</button>
          <span className="grow"/>
          <label><input type="checkbox" checked={snap} onChange={()=>setSnap(!snap)}/>{t('snap')}</label>
          <label><input type="checkbox" checked={guides} onChange={()=>setGuides(!guides)}/>{t('airwires')}</label>
          <label><input type="checkbox" checked={plugs} onChange={()=>setPlugs(!plugs)}/>{t('plugs')}</label>
        </div>
        <div className="stage boardStage">
          <svg ref={svg} className={'boardCanvas '+tool} onPointerDown={down} onPointerMove={move}
            onPointerUp={()=>{if (drag?.preview) commit(drag.preview);setDrag(undefined)}}
            onPointerCancel={()=>setDrag(undefined)} onWheel={e=>{if(!drag) zoom(e.deltaY>0?1/1.15:1.15,local(e))}}
            onContextMenu={e=>{e.preventDefault();if (draft) cancel()}}>
            <g transform={`translate(${cam.x} ${cam.y}) scale(${cam.z})`}>
              <rect x={-cam.x/cam.z} y={-cam.y/cam.z} width={size[0]/cam.z} height={size[1]/cam.z} fill="url(#boardGrid)"/>
              <Surface board={board}/>
              {placed<parts.length && <text x={board.width+52} y="-3" fontWeight="600" fill="#b9c7d8" fontSize="11">
                {t('staged')} · {parts.length-placed}
              </text>}
              {parts.map((i,index)=><g key={i.id} data-hit="part" data-part={index} data-id={i.id}
                transform={`translate(${i.place.center}) rotate(${i.place.rotation})`}>
                <Enclosure part={i}/>
                {(members.includes(i.id) || !!i.warnings.size) && <rect className={members.includes(i.id)?'pickedPart':''} x={-i.w/2-3} y={-i.h/2-3} width={i.w+6} height={i.h+6}
                  rx="6" fill="none" stroke={i.warnings.size?'#ff975b':'#8fffea'} strokeWidth="2" vectorEffect="non-scaling-stroke"/>}
                {i.place.locked && <path d={`M${-i.w/2+4} ${-i.h/2+8}h9v7h-9z m2 0v-3a2.5 2.5 0 0 1 5 0v3`} stroke="white" fill="#192333"/>}
              </g>)}
              {plugs && parts.map(i=>i.jacks.map(({port,plug:r,cable})=>cable && !port.fixedMm &&
                <rect key={port.id} x={r.x} y={r.y} width={r.w} height={r.h} rx="1.5" stroke={colors[port.family]}
                  fill={colors[port.family]} fillOpacity=".22" pointerEvents="none"/>))}
              {data.drawOrder.map(r=>{
                const selected=highlight(r.id),guide=!r.route.bends
                if (guide && !guides && !selected) return null
                const color=guide?(selected?'#ffffff':'#dde5f3'):r.status==='reviewRun'?'#ff9760':colors[r.c.family]
                const opacity=(run || selection.group) && !selected ? .38 : draft && r===run ? .28 : guide && !selected ? .72 : 1
                return <g key={r.id} className={guide?'airwire':'physicalRun'} opacity={opacity}>
                  {!guide && <polyline points={points(r.path)} stroke="#030612" fill="none" strokeWidth="4.5" strokeLinejoin="round"/>}
                  <polyline points={points(r.path)} stroke={color} fill="none" strokeLinejoin="round"
                    vectorEffect={guide?'non-scaling-stroke':undefined} strokeWidth={guide?(selected?1.8:1):r===run?3.4:2.7}
                    strokeDasharray={r.route.stale?'6 3':undefined} pointerEvents="none"/>
                  {r.path.slice(1).map(([x,y],i)=><line key={i} data-hit="line" data-line={r.id} data-segment={i}
                    x1={r.path[i][0]} y1={r.path[i][1]} x2={x} y2={y} stroke="transparent"
                    strokeWidth="11" vectorEffect="non-scaling-stroke"
                    onDoubleClick={e=>{
                      if (tool!=='movePart'||!r.route.bends||r.route.locked) return
                      const bends=r.route.bends.slice()
                      bends.splice(i,0,position(e))
                      commit(putRoute(p,r,{bends}))
                    }}/>)}
                </g>
              })}
              {draft && run && start && <polyline points={points([start.at,...draft.bends,cursor])}
                stroke={colors[run.c.family]} strokeWidth="2.6" strokeLinejoin="round" fill="none" pointerEvents="none"/>}
              {parts.map((i,k)=>i.jacks.map((j,n)=>{
                const color=colors[j.port.family],activeJack=highlight(j.cable)
                return <g key={j.port.id} transform={`translate(${j.at})`} data-hit="jack" data-part={k} data-jack={n}
                  data-pin={i.id+'.'+j.port.id}>
                  <title>{i.ref} · {j.port.label}</title>
                  {end && samePin(j.pin,end.pin) && <circle r="9" stroke="white" fill="none" strokeDasharray="4 2"/>}
                  {activeJack && <circle r="6.3" stroke={color} fill="none" strokeWidth="1.3"/>}
                  <circle r="4.6" fill="#131929" stroke="#d6dfef" strokeWidth=".65"/>
                  <circle r="3.2" fill={j.cable?color:'#10161f'} stroke={color} strokeWidth=".8"/>
                  <circle r={Math.max(5,Math.min(8,7/cam.z))} fill="transparent"/>
                </g>
              }))}
              {tool==='movePart' && run && !run.route.locked && run.route.bends?.map(([x,y],n)=>
                <circle key={n} cx={x} cy={y} data-hit="bend" data-bend={n} r="4" stroke="#101921" fill="white"
                  onContextMenu={e=>{e.preventDefault();update({bends:run.route.bends!.filter((_,i)=>i!==n)})}}/>)}
              {board.dimensions.map(([a,b],i)=><Dimension key={i} a={a} b={b}/>)}
              {startPoint && <Dimension a={startPoint} b={cursor}/>}
            </g>
          </svg>
          <span className="coord">{cursor[0]} × {cursor[1]} mm</span>
          <div className="zoom">
            <button onClick={()=>zoom(.8)}>−</button><span>{Math.round(cam.z*100)}%</span>
            <button onClick={()=>zoom(1.25)}>+</button><button title="F" onClick={()=>setCamera(undefined)}>{t('fit')}</button>
          </div>
        </div>
        <div className="legend">
          <span><i/>{t('airwires')}</span>
          {Object.entries(colors).map(([k,c])=><span key={k}><i style={{background:c}}/>{t(k as Key)}</span>)}
        </div>
      </section>
      <BoardInspector {...{data,part,run,t,pick,put,update,resize,dimensions,rot}} start={begin} drawing={!!draft}/>
    </main>
    {optimizing && <OptimizeDialog {...{p,t,data,selection}} close={()=>setOptimizing(false)}
      save={next=>{setOptimizing(false);commit(next)}}/>}
    <footer className="boardFooter">
      <span role="status" className={hint?'warning':''}>{hint?t(hint):!parts.length?t('fromSchema'):
        end?t('bendHint')+' '+end.label:tool==='route'?t('routeHint'):tool==='measure'?t('rulerHint'):t('moveHint')}</span>
      <span className="grow"/>
      <strong>{placed}/{parts.length} {t('placed')} · {runs.filter(r=>!r.route.bends).length} {t('pendingRun')} · {runs.filter(r=>r.status==='reviewRun').length} {t('reviewRun')}</strong>
    </footer>
  </>
}
