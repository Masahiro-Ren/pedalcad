import { useLayoutEffect, useRef, useState } from 'react'
import { cableAt, labelAt, samePin } from './model.mjs'
import { assignLabel, endpointInfo, netName, reference, removeLabel,
  type Cable, type Endpoint, type Project } from './editor.ts'
import { familyColor } from './graphics.tsx'
import type { Key, Translate } from './i18n.ts'

type Props={
  p:Project, pin:Endpoint, t:Translate, save:(p:Project)=>void, close:()=>void
}

export function LabelEditor({p,pin,t,save,close}:Props) {
  const dialog=useRef<HTMLDialogElement>(null)
  const input=useRef<HTMLInputElement>(null)
  const cable:Cable|undefined=cableAt(p,pin)
  const existing=labelAt(p,pin)
  const [name,setName]=useState<string>(cable?netName(p,cable):existing?.name??'')
  const {port}=endpointInfo(p,pin)
  function describe(end:Endpoint) {
    const {item,port}=endpointInfo(p,end)
    return reference(item)+' · '+port.label
  }
  useLayoutEffect(()=>{
    dialog.current!.showModal()
    input.current!.select()
  },[])
  const available=(p.labels??[]).filter(l=>!samePin(pin,l.pin))
  const match=available.find(l=>l.name===name.trim())
  let next:Project|undefined,error:Key|undefined
  if (name.trim()) {
    try {next=assignLabel(p,pin,name)}
    catch (err) {error=(err as Error).message as Key}
  }
  return <dialog ref={dialog} className="labelDialog" aria-labelledby="labelTitle" onCancel={close}>
    <form onSubmit={e=>{e.preventDefault();if (next) save(next)}}>
      <header><h1 id="labelTitle">{t('netLabel')}</h1><span className="grow"/>
        <button type="button" aria-label={t('close')} onClick={close}>×</button>
      </header>
      <section>
        <div className="row">
          <span className="indicator" style={{color:familyColor(port.family)}}/>
          <b>{describe(pin)}</b><small>{t(port.family)} · {port.role==='thru'?'THRU':t(port.role)}</small>
        </div>
        <label>{t('net')}
          <input autoFocus ref={input} name="labelName" value={name} maxLength={72} placeholder="L1_SEND"
            onChange={e=>setName(e.target.value)}/>
        </label>
        {error?<small role="alert">{t(error)}</small>:
          match?<b className="pairTarget">{t('connectPair')} · {describe(match.pin)}</b>:
          <small>{t(cable?'pairedHint':'pairHint')}</small>}
        {!cable && available.length>0 && <>
          <h2>{t('unpaired')}</h2>
          <div className="labelChoices">
            {available.map(l=>{
              const target=endpointInfo(p,l.pin).port
              return <button key={l.name} type="button" aria-pressed={match===l} onClick={()=>{
                setName(l.name);input.current!.focus()
              }}>
                <span className="indicator" style={{color:familyColor(target.family)}}/>
                {l.name}<span className="grow"/><small>{describe(l.pin)}</small>
              </button>
            })}
          </div>
        </>}
      </section>
      <footer>
        {existing && <button type="button" className="danger" onClick={()=>save(removeLabel(p,pin))}>{t('removeLabel')}</button>}
        <span className="grow"/>
        <button type="button" onClick={close}>{t('cancel')}</button>
        <button className="primary" type="submit" disabled={!next}>{t(match&&!cable?'connectPair':'applyLabel')}</button>
      </footer>
    </form>
  </dialog>
}
