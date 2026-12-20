import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { Selection } from './Canvas.tsx'
import { reference, type Group, type Project } from './editor.ts'
import { detectLoops, sameMembers, saveGroups, type Loop } from './groups.ts'
import type { Translate } from './i18n.ts'

type Props={
  p:Project, selection:Selection, t:Translate, save:(next:Project,group?:string)=>void, close:()=>void
}
export const toggle=(ids:string[],id:string)=>ids.includes(id)?ids.filter(i=>i!==id):[...ids,id]
const suggested=(v:Loop):Group=>({id:crypto.randomUUID(),name:v.title,members:v.members,loop:v.pair})

export function Groups({p,selection,t,save,close}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const {suggestions,review,loops}=useMemo(()=>detectLoops(p),[p])
  const existing=p.groups??[]
  const owner=(id:string)=>existing.find(g=>g.members.includes(id))
  const initial=existing.find(g=>g.id===selection.group) ?? (selection.item && owner(selection.item))
  const blank=():Group=>({id:crypto.randomUUID(),name:'',members:[]})
  const [draft,setDraft]=useState<Group>(()=>initial || {...blank(),members:
    (selection.members??(selection.item?[selection.item]:[])).filter(id=>!owner(id))})
  const [detect,setDetect]=useState(false)
  const [checks,setChecks]=useState(()=>suggestions.map(v=>v.confirmed))
  const chosen=suggestions.filter((_,i)=>checks[i])
  const editing=existing.find(g=>g.id===draft.id)
  const stale=editing?.loop && !loops.some(v=>v.pair.controller===editing.loop?.controller &&
    v.pair.send===editing.loop.send && v.pair.ret===editing.loop.ret && sameMembers(v.members,editing.members))
  const valid=detect?chosen.length>0:!!draft.name.trim() && draft.members.length>0
  const edit=(g:Group)=>{setDraft(g);setDetect(false)}
  useLayoutEffect(()=>dialog.current!.showModal(),[])
  return <dialog ref={dialog} className="groupDialog" onCancel={close} aria-labelledby="groupTitle">
    <form onSubmit={e=>{
      e.preventDefault()
      if (!valid) return
      const groups=detect?chosen.map(suggested):[draft]
      save(saveGroups(p,groups),groups[0].id)
    }}>
      <header><h1 id="groupTitle">{t('groups')}</h1><span className="grow"/>
        <button type="button" aria-label={t('close')} onClick={close}>×</button>
      </header>
      <div className="groupBody">
        <nav aria-label={t('groups')}>
          <button type="button" aria-pressed={!detect&&!editing} onClick={()=>edit(blank())}>＋ {t('newGroup')}</button>
          <button type="button" id="detectLoops" aria-pressed={detect} onClick={()=>setDetect(true)}>
            {t('detectLoops')} · {suggestions.length}</button>
          {!!existing.length && <h2>{t('groups')}</h2>}
          {existing.map(g=><button type="button" key={g.id} aria-pressed={!detect&&editing===g} onClick={()=>edit(g)}>
            {g.name}<small>{g.members.length} {t('devices')}</small></button>)}
        </nav>
        {detect ? <section>
          <h1>{t('detectLoops')}</h1>
          <p>{t(!suggestions.length && !review.length?'loopEmpty':'loopIntro')}</p>
          {suggestions.map((v,i)=><div key={i} className="loopSuggestion row">
            <label className="row grow">
              <input type="checkbox" checked={checks[i]} onChange={()=>setChecks(checks.map((c,j)=>i===j?!c:c))}/>
              <span><b>{v.ports}</b>
                <small>{v.members.map(id=>reference(p.instances.find(a=>a.id===id)!)).join(' → ')}</small>
                {!v.confirmed && <small className="warning">{t('loopVerify')}</small>}</span>
            </label>
            <button type="button" onClick={()=>edit(suggested(v))}>{t('editGroup')}</button>
          </div>)}
          {review.map(({ports,issue},i)=><div className="loopSuggestion" key={i}>
            {ports}<small>{t(issue)}</small></div>)}
        </section> : <section>
          <label>{t('name')}<input name="groupName" maxLength={72} placeholder={t('newGroup')} value={draft.name}
            onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
          <p>{t('groupHint')}</p>
          {stale && <small className="warning">{t('loopChanged')}</small>}
          <h2>{t('members')} · {draft.members.length}</h2>
          {p.instances.map(item=>{
            const used=owner(item.id)
            const other=used && used!==editing
            return <label className="row memberOption" key={item.id}>
              <input type="checkbox" disabled={other} checked={draft.members.includes(item.id)}
                onChange={()=>setDraft({...draft,members:toggle(draft.members,item.id),loop:undefined})}/>
              <b>{reference(item)}</b><span className="grow">{item.label}</span>{other && <small>{used.name}</small>}
            </label>
          })}
        </section>}
      </div>
      <footer>
        {!detect && editing && <button id="ungroup" type="button" className="danger"
          onClick={()=>save({...p,groups:existing.filter(g=>g!==editing)})}>{t('ungroup')}</button>}
        <span className="grow"/><button type="button" onClick={close}>{t('cancel')}</button>
        <button className="primary" disabled={!valid}>{t('apply')}{detect?' · '+chosen.length:''}</button>
      </footer>
    </form>
  </dialog>
}
