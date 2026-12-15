import { useState } from 'react'
import { clearance, distance, grid, lengthOf, mm, rim, type Layout, type Part, type Run } from './board.ts'
import type { Board, Placement, Route } from './editor.ts'
import { Pedal, familyColor } from './graphics.tsx'
import { Icon } from './BoardArt.tsx'
import type { Key, Translate } from './i18n.ts'
import type { Selection } from './Canvas.tsx'

const format=(n:number)=>n.toLocaleString(undefined,{maximumFractionDigits:1})+' mm'
type PanelProps={data:Layout,part?:Part,run?:Run,t:Translate,pick:(s:Selection)=>void}
export function Inventory({data:{parts,runs,valid},part,run,t,pick}:PanelProps) {
  const [hidden,hide]=useState(false)
  return <aside className={'inventory library'+(hidden?' collapsed':'')}>
    <div className="row">
      {!hidden && <><h2>{t('boardList')}</h2><small>{parts.length}</small><span className="grow"/></>}
      <button aria-label={t('boardList')} aria-expanded={!hidden} onClick={()=>hide(!hidden)}><Icon name="panel"/></button>
    </div>
    {!hidden && <div className="catalog">
      {parts.map(i=><button className="boardRow" key={i.id} aria-pressed={part===i} onClick={()=>pick({item:i.id})}>
        <Pedal device={i.d}/><span className="grow">{i.d.model}<small>{i.d.tags?.[0]||t(i.d.kind as Key)}</small></span>
        <small>{i.ref}</small>
        <b title={t(i.placed?'placed':'staged')} className={i.warnings.size?'warning':i.placed?'ok':''}>
          {i.warnings.size?'!':i.placed?'●':'○'}
        </b>
      </button>)}
      <div className="row runHeader"><h2>{t('runs')}</h2><span className="grow"/><small>{valid.length} / {runs.length}</small></div>
      {runs.map(r=><button className="boardRow runRow" key={r.id} data-run={r.id} aria-pressed={run===r}
        onClick={()=>pick({cable:r.id})} title={r.a.label+' → '+r.b.label}>
        <i style={{background:familyColor(r.c.family)}}/>
        <span className="grow">{r.a.part.ref} → {r.b.part.ref}</span>
        <small className={r.status==='reviewRun'?'warning':''}>{r.status==='routed'?format(r.length):t(r.status)}</small>
      </button>)}
    </div>}
  </aside>
}
function Numeric({label,value,change,disabled,min=-100000}:{
  label:string,value:number,change:(v:number)=>void,disabled?:boolean,min?:number
}) {
  return <label>{label}<input type="number" key={value} defaultValue={value} step=".1" disabled={disabled}
    min={min} max="100000" onKeyDown={e=>{
      if (e.key==='Escape') e.currentTarget.value=String(value)
      if (['Escape','Enter'].includes(e.key)) e.currentTarget.blur()
    }} onBlur={e=>{
      const v=mm(e.target.valueAsNumber)
      e.target.value=String(value)
      if (v<=100000 && v!==value && v>=min) change(v)
    }}/></label>
}
function Stat({label,value}:{label:string,value:string}) {
  return <div className="row stat"><span>{label}</span><span className="grow"/><b>{value}</b></div>
}
const presets=[[400,360],[460,300],[600,400]]
type InspectorProps=PanelProps & {
  put:(change:Partial<Placement>)=>void,update:(change:Partial<Route>)=>void,
  resize:(w:number,h:number)=>void,dimensions:(list:Board['dimensions'])=>void,
  start:(r:Run)=>void,rot:()=>void,drawing:boolean
}
export function BoardInspector({data,part,run,t,pick,put,update,resize,dimensions,start,rot,drawing}:InspectorProps) {
  const {board:b,runs,total,valid}=data
  const preset=presets.findIndex(([w,h])=>w===b.width && h===b.depth)
  const pos=part?.place
  const route=run?.route
  const fixedRuns=runs.filter(r=>r.fixed)
  return <aside className="inspector boardDetails">
    <div className="row"><h2>{t('inspector')}</h2><span className="grow"/>
      {(part||run) && <button aria-label={t('close')} onClick={()=>pick({})}>×</button>}
    </div>
    {part && pos?<section key={part.id}>
      <h1>{part.d.model}</h1><small>{part.ref} · {part.d.brand}</small>
      <small>{[part.w,part.h,part.d.footprintMm?.height].filter(Boolean).join(' × ')} mm</small>
      <h2>{t('center')} · mm</h2>
      <div className="fields">
        <Numeric label="X" value={pos.center[0]} disabled={pos.locked} change={x=>put({center:[x,pos.center[1]]})}/>
        <Numeric label="Y" value={pos.center[1]} disabled={pos.locked} change={y=>put({center:[pos.center[0],y]})}/>
        <button disabled={pos.locked} onClick={rot} title="R">{t('rotate')} {pos.rotation}°</button>
        <button onClick={()=>put({locked:!pos.locked})} title="L">{t(pos.locked?'unlock':'lock')}</button>
      </div>
      {!part.placed && <p className="warning">{t('staged')}</p>}
      {[...part.warnings].map(k=><p key={k} className="warning">{t(k==='rim'||k==='clearance'?'obstruction':k)}
        {k==='rim'||k==='clearance'?' · '+t(k):''}</p>)}
      <h2>{t('pins')}</h2>
      {part.jacks.map(j=><button className="port" key={j.port.id} disabled={!j.cable} onClick={()=>pick({cable:j.cable})}>
        <span className="indicator" style={{color:familyColor(j.port.family)}}/>{j.port.label}
        <span className="grow"/><small>{j.cable?j.port.connector:t('unused')}</small>
      </button>)}
    </section>:run && route?<section key={run.id}>
      <h1 style={{color:familyColor(run.c.family)}}>{run.c.name||t(run.c.family)}</h1>
      <p>{run.a.label} → {run.b.label}</p><small>{t(run.status)}</small>
      {route.bends && <>
        <Stat label={t('route')} value={format(lengthOf(run.path))}/>
        <Stat label={run.fixed?t('lead'):t('detachable')} value={format(run.length)}/>
        {run.blocked && <p className="warning">{t('blocked')}</p>}
        {run.short && <p className="warning">{t('shortLead')}</p>}
      </>}
      {run.estimated && <p className="warning">{t('estimated')}</p>}
      {!run.ready && <p className="warning">{t('placeFirst')}</p>}
      <Numeric label={t('slack')+' (mm)'} min={0} value={route.slack} disabled={route.locked||drawing}
        change={slack=>update({slack})}/>
      <div className="stack">
        {drawing?<button onClick={()=>pick({cable:run.id})}>{t('cancel')} · Esc</button>:<>
          <button className="primary" disabled={route.locked||!run.ready} onClick={()=>start(run)}>
            {t(route.bends?'redraw':'route')} · W
          </button>
          {route.bends && <>
            {route.stale && <button disabled={run.blocked||run.short||run.estimated} onClick={()=>update({stale:false})}>{t('accept')}</button>}
            <button onClick={()=>update({locked:!route.locked})}>{t(route.locked?'unlock':'lock')} · L</button>
            <button className="danger" disabled={route.locked} onClick={()=>update({bends:null})}>{t('removeRoute')}</button>
            {!route.locked && <small>{t('editHint')}</small>}
          </>}
        </>}
      </div>
    </section>:<section>
      <h1>{t('board')}</h1><small>{t('flat')}</small>
      <label>{t('preset')}<select value={preset} onChange={e=>{
        const pair=presets[Number(e.target.value)]
        if (pair) resize(pair[0],pair[1])
      }}>
        <option disabled value={-1}>{t('customSize')}</option>
        {presets.map(([w,h],i)=><option key={w} value={i}>{['Studio','Compact','Tour'][i]} · {w} × {h}</option>)}
      </select></label>
      <div className="fields">
        <Numeric min={13} label={t('width')+' (mm)'} value={b.width} change={w=>resize(w,b.depth)}/>
        <Numeric min={13} label={t('depth')+' (mm)'} value={b.depth} change={h=>resize(b.width,h)}/>
      </div>
      <Stat label={t('snap')} value={format(grid)}/><Stat label={t('rim')} value={format(rim)}/>
      <Stat label={t('clearance')} value={format(clearance)}/>
      <small>{t('margins')}</small>
      {!!b.dimensions.length && <h2>{t('measure')}</h2>}
      {b.dimensions.map(([a,c],i)=><div className="row" key={i}>
        {format(distance(a,c))}<span className="grow"/>
        <button aria-label={t('delete')} onClick={()=>dimensions(b.dimensions.filter((_,j)=>j!==i))}>×</button>
      </div>)}
    </section>}
    <div className="runTotal">
      <Stat label={t('routed')} value={valid.length+' / '+runs.length}/>
      <progress value={valid.length} max={runs.length||1}/>
      <Stat label={t('detachable')} value={format(total)}/>
      {fixedRuns.map(r=><Stat key={r.id} label={t('lead')+' · '+(r.a.port.fixedMm?r.a:r.b).part.ref}
        value={(r.route.bends?format(r.length):'—')+' / '+format(r.fixed!)}/>)}
      <small>{t('estimate')}</small>
    </div>
  </aside>
}
