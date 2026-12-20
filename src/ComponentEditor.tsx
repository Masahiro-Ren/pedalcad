import { useEffect, useRef, useState } from 'react'
import { families, kinds, validateDevice } from './model.mjs'
import { pinsFor, symbol, type Device, type Port, type Side, type SymbolPin } from './editor.ts'
import type { Key, Translate } from './i18n.ts'
import { Pedal, PinMark } from './graphics.tsx'
import { jackPosition, jackSides } from './board.ts'

const sides:Side[] = ['left','right','top','bottom']
const uid = () => crypto.randomUUID()
function blank():Device {
  return {id:uid(), schemaVersion:1, brand:'', model:'', revision:1, kind:'effect', color:'#70d7be',
    footprintMm:{width:60,depth:110,height:38},
    ports:[
      {id:'in',label:'IN',family:'audio',role:'input',connector:'TS'},
      {id:'out',label:'OUT',family:'audio',role:'output',connector:'TS'},
      {id:'dc',label:'DC IN',family:'dc',role:'input',connector:'Barrel'}
    ]}
}

type Props = {source?: Device, t:Translate, cancel:()=>void, save:(d:Device)=>Promise<void>}
export function ComponentEditor({source,t,cancel,save}:Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [d,set] = useState<Device>(()=>source ? {...structuredClone(source), id:uid(), revision:1,
    model:source.model+' '+t('copy')} : blank())
  const [tags,setTags] = useState(d.tags?.join(', ')??'')
  const [error,report] = useState('')
  const [busy,wait] = useState(false)
  const [drag,setDrag] = useState<string>()
  useEffect(()=>{ dialog.current?.showModal() },[])
  const patch = (data:Partial<Device>)=>set({...d,...data})
  const pins = pinsFor(d)
  const {w,h,tips} = symbol(d,{id:'preview',definitionId:d.id,position:[0,0],revision:1,label:d.model})
  const pin = (id:string)=>pins.find(p=>p.portId===id)!
  const setPin = (id:string,data:Partial<SymbolPin>)=>patch({
    symbolPins:pins.map(p=>p.portId===id?{...p,...data}:p)
  })
  const links = d.internalLinks??[]
  const loops = d.loopPairs??[]
  function updatePort(id:string,data?:Partial<Port>) {
    const keepLink = data && !data.family && !data.role
    patch({ports:data?d.ports.map(p=>p.id===id?{...p,...data}:p):d.ports.filter(p=>p.id!==id),
      symbolPins:data?pins:pins.filter(p=>p.portId!==id),
      loopPairs:keepLink?d.loopPairs:d.loopPairs?.filter(pair=>!pair.includes(id)),
      internalLinks:keepLink?links:links.filter(pair=>!pair.includes(id))})
  }
  function addPort() {
    const id = uid()
    const offsets = pins.filter(p=>p.side==='right').map(p=>p.offset)
    patch({ports:[...d.ports,{id,label:'OUT '+(d.ports.length+1),family:'audio',role:'output',connector:'TS'}],
      symbolPins:[...pins,{portId:id,side:'right',offset:Math.max(-22,...offsets)+32}]})
  }
  async function submit() {
    const device = {...d,symbolPins:pins,brand:d.brand.trim(),model:d.model.trim(),
      ports:d.ports.map(port=>{
        if (!d.footprintMm) return port
        const {pos,exit}=jackPosition(d,port)
        return {...port,jackMm:pos,exit}
      }),
      tags:tags.split(/[,，、]/).map(s=>s.trim()).filter(Boolean)}
    try { validateDevice(device) } catch (err) {report(t('invalid')+' · '+(err as Error).message);return}
    wait(true)
    try {await save(device)} catch {report(t('failure'));wait(false)}
  }

  return <dialog ref={dialog} onCancel={e=>{e.preventDefault();if(!busy) cancel()}}>
    <form onSubmit={e=>{e.preventDefault();void submit()}}>
      <header><h1>{source?t('duplicate'):t('create')}</h1><span className="grow"/>
        <button type="button" onClick={cancel} disabled={busy}>×</button></header>
      <div className="formBody">
        <div>
          <div className="fields">
            <label>{t('brand')}<input required autoFocus value={d.brand} onChange={e=>patch({brand:e.target.value})}/></label>
            <label>{t('model')}<input required value={d.model} onChange={e=>patch({model:e.target.value})}/></label>
            <label>{t('kind')}<select value={d.kind} onChange={e=>patch({kind:e.target.value})}>
              {kinds.map(k=><option key={k} value={k}>{t(k as Key)}</option>)}
            </select></label>
            <label>{t('tags')}<input value={tags} onChange={e=>setTags(e.target.value)}/></label>
          </div>
          <h2>{t('shape')}</h2>
          <div className="fields size">
            {(['width','depth','height'] as const).map(k=><label key={k}>{t(k)}
              <input type="number" min="0.1" step="0.1" value={d.footprintMm?.[k]||''}
                required={!!d.footprintMm && k!=='height'} onChange={e=>patch({
                  footprintMm:{width:0,depth:0,...d.footprintMm,[k]:Number(e.target.value)||undefined}
                })}/>
            </label>)}
            <label>{t('color')}<input type="color" value={d.color??'#70d7be'} onChange={e=>patch({color:e.target.value})}/></label>
          </div>
          <div className="row"><h2>{t('pins')} · {d.ports.length}</h2><span className="grow"/>
            <button type="button" onClick={addPort}>+ {t('addPort')}</button></div>
          {d.ports.map(port=>{
            const {id,role,family} = port, loc = pin(id)
            const update = (values:Partial<Port>)=>updatePort(id,values)
            const {pos,exit}=jackPosition(d,port)
            return <div className="portEdit" key={id}>
              <label>{t('name')}<input required value={port.label} onChange={e=>update({label:e.target.value})}/></label>
              <label>{t('signal')}<select value={family} onChange={e=>update({family:e.target.value as Port['family'],
                role:role==='thru'?'output':role,specs:undefined})}>
                {families.map(f=><option key={f} value={f}>{t(f as Key)}</option>)}
              </select></label>
              <label>{t('pins')}<select value={role} onChange={e=>update({role:e.target.value as Port['role']})}>
                <option value="input">{t('input')}</option><option value="output">{t('output')}</option>
                {family==='midi' && <option value="thru">THRU</option>}
              </select></label>
              <button className="danger" aria-label={t('delete')} type="button" onClick={()=>updatePort(id)}>×</button>
              <label>{t('connector')}<input value={port.connector??''} onChange={e=>update({connector:e.target.value||undefined})}/></label>
              <label>{t('side')}<select value={loc.side} onChange={e=>setPin(id,{side:e.target.value as Side})}>
                {sides.map(s=><option key={s} value={s}>{t(s)}</option>)}
              </select></label>
              <label>{t('offset')}<input type="number" min="-500" max="500" value={loc.offset}
                onChange={e=>setPin(id,{offset:Number(e.target.value)})}/></label>
              <span/>
              {d.footprintMm && <div className="jackEdit">
                <small>{t('jack')}</small>
                {(['width','depth'] as const).map((k,i)=><label key={k}>{i?'Y':'X'}
                  <input type="number" step=".1" min="0" max={d.footprintMm?.[k]} value={pos[i]}
                    onChange={e=>{
                      const next:[number,number]=[...pos]
                      next[i]=Number(e.target.value)
                      update({jackMm:next})
                    }}/>
                </label>)}
                <label>{t('exit')}<select value={exit} onChange={e=>update({exit:e.target.value})}>
                  {jackSides.map(side=><option key={side} value={side}>{t(side)}</option>)}
                </select></label>
                <label>{t('lead')} (mm)<input type="number" min=".1" step=".1" value={port.fixedMm??''}
                  onChange={e=>update({fixedMm:Number(e.target.value)||undefined})}/></label>
              </div>}
              {family==='dc' && (['voltage','currentMa'] as const).map(k=>
                <label key={k}>{k==='voltage'?'V':'mA'}<input type="number" min=".1" step=".1" value={port.specs?.[k]??''}
                  onChange={e=>update({specs:{...port.specs,[k]:Number(e.target.value)||undefined}})}/></label>)}
              {family==='audio' && role==='output' && !links.some(l=>l.includes(id)) &&
                <label>{t('loopReturn')}<select value={loops.find(pair=>pair[0]===id)?.[1]??''}
                  onChange={e=>patch({loopPairs:[...loops.filter(pair=>pair[0]!==id),...(e.target.value?[[id,e.target.value]]:[])]})}>
                  <option value="">—</option>
                  {d.ports.filter(p=>p.family==='audio' && p.role==='input' && !links.some(l=>l.includes(p.id)) &&
                    !loops.some(l=>l[1]===p.id && l[0]!==id)).map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
                </select></label>}
              {role==='input' && !loops.some(l=>l.includes(id)) && <label>{t('pass')}<select value={links.find(pair=>pair[0]===id)?.[1]??''}
                onChange={e=>patch({internalLinks:[...links.filter(pair=>pair[0]!==id),...(e.target.value?[[id,e.target.value]]:[])]})}>
                <option value="">—</option>
                {d.ports.filter(p=>p.family===family&&p.role!=='input'&&!links.some(l=>l[1]===p.id&&l[0]!==id)&&!loops.some(l=>l.includes(p.id)))
                  .map(p=><option key={p.id} value={p.id}>{p.label}</option>)}
              </select></label>}
            </div>
          })}
        </div>
        <div className="preview">
          <Pedal device={d}/>
          <strong>{d.brand} {d.model}</strong>
          <svg className="symbolPreview" viewBox={[-w-40,-h-40,2*w+80,2*h+80].join(' ')}
            onPointerMove={e=>{
              if (!drag) return
              const pt = new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
              const vertical = Math.abs(pt.y/h)>Math.abs(pt.x/w)
              setPin(drag,{side:vertical?(pt.y>0?'bottom':'top'):(pt.x>0?'right':'left'),
                offset:Math.max(-500,Math.min(500,Math.round(vertical?pt.x:pt.y)))})
            }} onPointerUp={()=>setDrag(undefined)} onPointerCancel={()=>setDrag(undefined)}>
            <rect x={-w} y={-h} width={2*w} height={2*h} fill="var(--panel)" stroke="var(--border)" rx="5"/>
            <text textAnchor="middle" y="5" fill="var(--ink)">{d.model.slice(0,12)}</text>
            {tips.map(tip=><g key={tip.port.id} className="pin" onPointerDown={e=>{
              e.currentTarget.ownerSVGElement!.setPointerCapture(e.pointerId);setDrag(tip.port.id)
            }}><PinMark tip={tip} filled={drag===tip.port.id}/></g>)}
          </svg>
          <small>{t('pinHelp')}</small>
        </div>
      </div>
      <footer><span role="alert">{error}</span><span className="grow"/>
        <button type="button" disabled={busy} onClick={cancel}>{t('cancel')}</button>
        <button type="submit" className="primary" disabled={busy}>{t('addLibrary')}</button>
      </footer>
    </form>
  </dialog>
}
