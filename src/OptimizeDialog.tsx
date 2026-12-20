import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { BoardPlate, CableStroke, Enclosure } from './BoardArt.tsx'
import { mm, type Layout, type Run } from './board.ts'
import { selectedMembers, toggleId, type Project, type Selection } from './editor.ts'
import type { Translate } from './i18n.ts'
import { applyOptimization, defaults, type Options, type Result } from './optimize.ts'
import Optimizer from './optimize.worker.ts?worker&inline'

type Props={p:Project,data:Layout,t:Translate,selection:Selection,close:()=>void,save:(next:Project)=>void}
const describe=(r:Run)=>r.id+' · '+r.a.part.ref+' → '+r.b.part.ref

function Comparison({data,result,original,focus,t}:{
  data:Layout,result?:Result,original:boolean,focus?:string,t:Translate
}) {
  const {width:w,depth:h}=data.board
  const changes=new Map(result?.changes.map(c=>[c.id,c]))
  const show=(r:Run)=>changes.has(r.id) && (!focus || r.id===focus)
  const paths=data.drawOrder.filter(r=>r.route.bends)
  return <svg className="routeComparison" viewBox={[-10,-10,w+20,h+20].join(' ')} aria-label={t(original?'original':'proposed')}>
    <BoardPlate board={data.board}/>
    {data.parts.filter(i=>i.placed).map(i=><g key={i.id} transform={'translate('+i.place.center+') rotate('+i.place.rotation+')'}>
      <Enclosure part={i}/>
    </g>)}
    {paths.map(r=>{
      const change=changes.get(r.id)
      const next=!original && change && [r.a.at,...change.bends,r.b.at]
      const active=show(r)
      return <g key={r.id} data-cable={r.id}>
        <title>{describe(r)}</title>
        <CableStroke path={active || !next?r.path:next} color={active?'#ffc06a':'#9aacc3'}
          width={active?3:1.8} opacity={active?1:.56} dash={next && active?'5 4':undefined}/>
        {next && active && <g className="suggestedPath"><CableStroke path={next} color="#6ef2c6" width={3}/></g>}
      </g>
    })}
    {paths.filter(show).flatMap(r=>[r.a,r.b].map((jack,i)=>
      <circle key={r.id+'-'+i} cx={jack.at[0]} cy={jack.at[1]} r="3" fill="white" stroke="#101921"/>))}
  </svg>
}

export function OptimizeDialog({p,data,selection,t,close,save}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const byId=new Map(data.runs.map(r=>[r.id,r]))
  const available=data.runs.filter(r=>r.route.bends && !r.route.locked && r.status==='routed')
  const [draft,edit]=useState<Options>(()=>{
    const members=selectedMembers(p,selection)
    const ids=available.filter(r=>selection.cable?r.id===selection.cable:
      !members.length || members.includes(r.a.part.id) || members.includes(r.b.part.id)).map(r=>r.id)
    return {...defaults,ids}
  })
  const [job,submit]=useState(draft)
  const [result,finish]=useState<Result>()
  const [failed,fail]=useState(false)
  const [original,showOriginal]=useState(false)
  const [focus,highlight]=useState<string>()
  useLayoutEffect(()=>dialog.current!.showModal(),[])
  useEffect(()=>{
    let worker:Worker|undefined
    try {
      worker=new Optimizer()
      worker.onmessage=({data}:MessageEvent<Result>)=>{finish(data);worker?.terminate()}
      worker.onerror=()=>{fail(true);worker?.terminate()}
      worker.postMessage({project:p,options:job})
    } catch {fail(true)}
    return ()=>worker?.terminate()
  },[p,job])
  const dirty=draft!==job
  const changes=result?.changes??[]
  const notes=result?.notes.filter(n=>n.reason!=='outsideScope' && n.reason!=='pendingRun')??[]
  const sum=(k:'before'|'after'|'oldTurns'|'newTurns')=>mm(changes.reduce((v,c)=>v+c[k],0))
  const update=()=>{
    finish(undefined);fail(false);highlight(undefined);showOriginal(false);submit(draft)
  }
  return <dialog className="optimizeDialog" ref={dialog} aria-labelledby="optTitle" onCancel={close}>
    <header>
      <h1 id="optTitle">{t('optimize')}</h1><span className="grow"/>
      <button aria-label={t('close')} onClick={close}>×</button>
    </header>
    <div className="optBody">
      <section className="optBoard">
        <div className="row">
          {(['original','proposed'] as const).map(k=><button key={k} aria-pressed={original===(k==='original')}
            onClick={()=>showOriginal(k==='original')}>{t(k)}</button>)}
        </div>
        <Comparison {...{data,result,original,focus,t}}/>
        <div className="row optLegend">
          {dirty?<b className="warning">{t('oldPreview')}</b>:!!changes.length &&
            <><span>{t('oldPath')}</span>{!original && <span>{t('newPath')}</span>}</>}
        </div>
      </section>
      <section className="optDetails">
        <div className="row optScope"><strong>{t('routeScope')}</strong><span className="grow"/>{draft.ids.length} / {data.runs.length}</div>
        {!!changes.length && <h2>{t('changedRuns')} · {changes.length}</h2>}
        <div role="status" aria-live="polite">
          {failed?<p role="alert">{t('computeFailed')}</p>:!result?<p>{t('computing')}</p>:!changes.length?
            <p>{t('noChanges')}</p>:<>
              <div className="optStat"><span>{t('lengthMm')}</span><b>{sum('before')} → {sum('after')} mm</b></div>
              <div className="optStat"><span>{t('turns')}</span><b>{sum('oldTurns')} → {sum('newTurns')}</b></div>
            </>}
        </div>
        {!!result?.areas.length && <section className="areaMetrics">
          {result.areas.map((a,i)=><div className="optStat" key={i}><span>{a.name}</span>
            <b>{a.before.toFixed(2)} → {a.after.toFixed(2)} cm²</b></div>)}
          <small>{t('areaNote')}</small>
        </section>}
        <div className="optList">
          {changes.map(c=><button key={c.id} className="optCable" aria-pressed={c.id===focus}
            onClick={()=>highlight(focus===c.id?undefined:c.id)}>
            <span>{describe(byId.get(c.id)!)}</span>
            <small>{c.before} → {c.after} mm · {t('turns')} {c.oldTurns} → {c.newTurns}</small>
          </button>)}
        </div>
        {!!notes.length && <details>
          <summary>{t('keptRuns')} · {notes.length}</summary>
          {notes.map(n=><div key={n.id} className="optStat">
            <span>{describe(byId.get(n.id)!)}</span><small>{t(n.reason)}{n.other?' · '+n.other:''}</small>
          </div>)}
        </details>}
        <details className="optAdvanced">
          <summary>{t('advanced')}</summary>
          {(['noLonger','area','extra'] as const).map(k=><label className="row" key={k}>
            <input type="checkbox" name={k} checked={draft[k] && (k==='noLonger' || !!result?.areas.length) && (k!=='extra'||draft.area)}
              disabled={k!=='noLonger' && (!result?.areas.length || (k==='extra'&&!draft.area))}
              onChange={()=>edit({...draft,[k]:!draft[k]})}/>
            {t(k==='area'?'preferArea':k==='extra'?'extraTurns':k)}
          </label>)}
          {result && !result.areas.length && <small>{t('needsLoop')}</small>}
          <div className="row">
            <button disabled={!available.length} onClick={()=>edit({...draft,ids:available.map(r=>r.id)})}>{t('selectAll')}</button>
            <button onClick={()=>edit({...draft,ids:[]})}>{t('clearChecks')}</button>
          </div>
          {available.map(r=><label className="row" key={r.id}>
            <input type="checkbox" data-scope={r.id} checked={draft.ids.includes(r.id)}
              onChange={()=>edit({...draft,ids:toggleId(draft.ids,r.id)})}/>
            {describe(r)}
          </label>)}
        </details>
      </section>
    </div>
    <footer><span className="grow">{t('optimizeHint')}</span>
      <button id="cancelOptimize" onClick={close}>{t('cancel')}</button>
      {dirty?<button className="primary" id="refreshRoutes" disabled={!draft.ids.length} onClick={update}>{t('refreshRoutes')}</button>:
        <button className="primary" id="applyOptimize" disabled={!changes.length}
          onClick={()=>{if (result && changes.length) save(applyOptimization(p,result))}}>{t('apply')}</button>}
    </footer>
  </dialog>
}
