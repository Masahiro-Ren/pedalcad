import { createRoot } from 'react-dom/client'
import { useEffect, useState } from 'react'
import { Canvas } from './Canvas.tsx'
import { Groups } from './Groups.tsx'
import { BoardEditor } from './BoardEditor.tsx'
import { cableList, layout } from './board.ts'
import { Icon } from './BoardArt.tsx'
import { ComponentEditor } from './ComponentEditor.tsx'
import { LabelEditor } from './LabelEditor.tsx'
import { Pedal, familyColor } from './graphics.tsx'
import { library, sundaySet, wiredExample } from './demo.mjs'
import { cableAt, disconnect, emptyProject, labelAt, remove, samePin, searchLibrary, validateDevice } from './model.mjs'
import { checkLink, deviceOf, editCable, endpointInfo, insert, join, netName, other, parseProject, reference,
  selectedMembers, type Cable, type Device, type Endpoint, type Point, type Project, type Selection } from './editor.ts'
import { useProject } from './store.ts'
import { translator, type Key } from './i18n.ts'
import { Menu, Settings } from './Menus.tsx'
import './style.css'
import './board.css'

const host = window.desktop
const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')!.href
const serialize = (value:unknown) => JSON.stringify(value,null,2)
const preferred = navigator.language.startsWith('ja') ? 1 : navigator.language.startsWith('zh') ? 2 : 0
const recoveryKey = 'pedalcad.recovery'
const initialRecovery = localStorage.getItem(recoveryKey)

function Field({name,value,save}:{name:string,value:string,save:(text:string)=>void}) {
  return <label>{name}<input key={value} defaultValue={value} maxLength={72}
    onKeyDown={e=>{
      if (e.nativeEvent.isComposing) return
      if (e.key==='Escape') e.currentTarget.value=value
      if (e.key==='Enter'||e.key==='Escape') e.currentTarget.blur()
    }}
    onBlur={e=>{
      const next=e.target.value.trim()
      e.target.value=value
      if (next && next!==value) save(next)
    }}/></label>
}

function App() {
  const [lang,language] = useState(Number(localStorage.getItem('lang')??preferred))
  const t = translator(lang)
  const [theme,setTheme] = useState(localStorage.getItem('theme')??'system')
  const [osLight,setOsLight] = useState(matchMedia('(prefers-color-scheme: light)').matches)
  useEffect(()=>{
    const media=matchMedia('(prefers-color-scheme: light)')
    const update=()=>setOsLight(media.matches)
    media.addEventListener('change',update)
    return ()=>media.removeEventListener('change',update)
  },[])
  const [auto,autosave] = useState(localStorage.getItem('auto')!=='false')
  const [libraryReady,ready] = useState(false)
  const [collapsed,setCollapsed] = useState(false)
  const [settings,setSettings] = useState(false)
  const [personal,setPersonal] = useState<Device[]>([])
  const [query,search] = useState('')
  const [modal,editor] = useState<{source?:Device}>()
  const [selection,choose] = useState<Selection>({item:'P02'})
  const [pending,wire] = useState<Endpoint>()
  const [labeling,setLabeling]=useState(false)
  const [labelPin,setLabelPin]=useState<Endpoint>()
  const [notice,report] = useState<Key>()
  const [session,reframe] = useState(0)
  const [board,setBoard] = useState(false)
  const [boardSession,resetBoard] = useState(0)
  const [busy,wait] = useState(false)
  const [grouping,setGrouping]=useState(false)
  const {history,saved,commit,markSaved,reset,step} = useProject()
  const p = history.current
  const dirty = p!==saved
  const catalog:Device[] = [...personal,...library]
  const devices:Device[] = searchLibrary(catalog,query)
  const item = p.instances.find(i=>i.id===selection.item)
  const device = item && deviceOf(p,item)
  const cable = p.connections.find(c=>c.id===selection.cable)
  const group=p.groups?.find(g=>g.id===selection.group)
  const owner=item && p.groups?.find(g=>g.members.includes(item.id))
  const members=selectedMembers(p,selection)
  function openGroups() {
    if (!p.instances.length) return
    wire(undefined);setLabeling(false);setGrouping(true)
  }

  function select(s:Selection={}) {choose(s);wire(undefined);report(undefined)}
  function toggleLabels() {
    wire(undefined);report(undefined);setLabeling(!labeling)
  }
  function editLabel(end:Endpoint) {
    wire(undefined);report(undefined);setLabelPin(end)
  }
  function saveLabel(next:Project) {
    if (!labelPin) return
    const linked=cableAt(next,labelPin)
    commit(next)
    select(linked?{cable:linked.id}:{item:labelPin.instanceId})
    setLabelPin(undefined)
  }
  function changeCable(patch:Partial<Pick<Cable,'display'|'name'>>) {
    if (!cable) return
    try {commit(editCable(p,cable,patch));report(undefined)}
    catch (err) {report((err as Error).message as Key)}
  }
  function replace(next:Project, source:'new'|'open'|'recovery'='new') {
    setLabeling(false);setLabelPin(undefined)
    host.projectChanged(source==='open')
    setBoard(!!next.board);resetBoard(n=>n+1)
    reset(next,source==='recovery');select();reframe(n=>n+1)
  }
  useEffect(()=>{
    if (initialRecovery && confirm(t('recover'))) {
      try { replace(parseProject(initialRecovery),'recovery') } catch { report('invalid') }
    }
    host.library().then(list=>{
      const loaded:Device[]=[]
      const seen=new Set(library.map(d=>d.id))
      for (const json of list) {
        try {
          const d:Device = validateDevice(JSON.parse(json))
          if (seen.has(d.id)) throw Error('duplicate')
          loaded.push(d);seen.add(d.id)
        } catch {report('invalid')}
      }
      setPersonal(loaded)
      ready(true)
    }).catch(()=>report('failure'))
  },[])
  useEffect(()=>{
    document.documentElement.lang=['en','ja','zh-CN'][lang]
    localStorage.setItem('lang',String(lang))
    localStorage.setItem('theme',theme)
    document.title=(dirty?'• ':'')+(p.name||t('untitled'))+' — PedalCAD'
    host.dirty(dirty || !!modal,t('discard'))
  },[lang,theme,p,dirty,modal])
  useEffect(()=>{
    try {
      localStorage.setItem('auto',String(auto))
      if (dirty && auto) localStorage.setItem(recoveryKey,JSON.stringify(p))
      else localStorage.removeItem(recoveryKey)
    } catch {report('failure')}
  },[p,dirty,auto])

  async function fileAction(action:()=>Promise<void>) {
    if (busy) return
    wait(true);report(undefined)
    try { await action() } catch { report('failure') } finally {wait(false)}
  }
  async function load(kind:'new'|'open'|'demo'|'wired') {
    if (dirty && !confirm(t('discard'))) return
    if (kind==='new') replace(emptyProject())
    else if (kind==='wired') replace(wiredExample())
    else if (kind==='demo') replace({...sundaySet(),name:'Sunday Set'})
    else {
      const file=await host.open('project')
      if (!file) return
      try { replace(parseProject(file.json),'open') } catch {report('invalid')}
    }
  }
  async function save(asCopy=false) {
    const current=useProject.getState().history.current
    if (await host.save('project',serialize(current),current.name||t('untitled'),!asCopy)) markSaved(current)
  }
  async function exportCables() {
    await host.save('cables',cableList(layout(p)),(p.name||t('untitled'))+' - cables')
  }
  async function addLibrary(d:Device) {
    await host.add(serialize(d))
    setPersonal(prev=>[d,...prev]);search('');setCollapsed(false);editor(undefined);report(undefined)
  }
  async function importComponent() {
    const file=await host.open('component')
    if (!file) return
    let d:Device
    try {d=validateDevice(JSON.parse(file.json))} catch {report('invalid');return}
    if (catalog.some(v=>v.id===d.id)) {
      if (!confirm(t('conflict'))) return
      d={...d,id:crypto.randomUUID(),revision:1,model:d.model+' '+t('copy')}
    }
    await addLibrary(d)
  }
  function add(id:string,position?:Point) {
    const d=catalog.find(entry=>entry.id===id)
    if (!d) return
    const last=p.instances.at(-1)
    const origin:Point=last ? [last.position[0]+270,last.position[1]] : [0,0]
    try {
      const next=insert(p,d,position??origin)
      commit(next);select({item:next.instances.at(-1)!.id})
      if (!position) reframe(n=>n+1)
    } catch {report('invalid')}
  }
  function pin(end:Endpoint) {
    if (labeling || (!pending && labelAt(p,end))) {editLabel(end);return}
    if (!pending) {
      const c=cableAt(p,end)
      if (c) select({cable:c.id})
      else {select({item:end.instanceId});wire(end)}
      return
    }
    if (samePin(pending,end)) {select({item:end.instanceId});return}
    const error=checkLink(p,pending,end)
    if (error) {report(error);return}
    const next=join(p,pending,end)
    commit(next);select({cable:next.connections.at(-1)!.id})
  }
  function del() {
    if (item) commit(remove(p,item.id))
    if (cable) commit(disconnect(p,cable.id))
    select()
  }
  function back(direction:'undo'|'redo') {select();step(direction)}
  useEffect(()=>{
    function keys(e:KeyboardEvent) {
      if (modal||labelPin||settings||grouping||busy||e.defaultPrevented||e.isComposing ||
        (e.target instanceof Element && e.target.closest('dialog'))) return
      const k=e.key.toLowerCase()
      if ((e.ctrlKey||e.metaKey) && k==='s') {
        e.preventDefault()
        // Inspector fields commit their final value on blur.
        if (e.target instanceof HTMLInputElement) e.target.blur()
        void fileAction(()=>save(e.shiftKey))
        return
      }
      if (e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement) return
      if (e.ctrlKey||e.metaKey) {
        if (k==='z') back(e.shiftKey?'redo':'undo')
        else if (k==='y') back('redo')
        else if (k==='g'&&!board) openGroups()
        else if (k==='o') void fileAction(()=>load('open'))
        else if (k==='n') void fileAction(()=>load('new'))
        else return
      } else if (board) return
      else if (k==='escape') {select();setLabeling(false)}
      else if (k==='l'&&!e.altKey&&!e.repeat) toggleLabels()
      else if (k==='delete'||k==='backspace') del()
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown',keys)
    return ()=>window.removeEventListener('keydown',keys)
  })
  function describe(end:Endpoint) {
    const info=endpointInfo(p,end)
    return reference(info.item)+' · '+info.port.label
  }
  function rename(values:{ref?:string,label?:string}) {
    if (values.ref && p.instances.some(i=>reference(i)===values.ref)) {report('invalid');return}
    commit({...p,instances:p.instances.map(i=>i===item?{...i,...values}:i)})
    report(undefined)
  }

  return <div className={'shell '+(theme==='system' ? osLight?'light':'dark' : theme)}>
    <header className="appBar">
      <div className="row">
        <img src={icon} width="35" height="35" alt=""/><b className="brand">PedalCAD</b>
        <span className="divider"/>
        <Menu t={t} id="project" disabled={busy} actions={[
          {id:'new',shortcut:'N',run:()=>fileAction(()=>load('new'))},
          {id:'open',shortcut:'O',run:()=>fileAction(()=>load('open'))},
          {id:'save',shortcut:'S',run:()=>fileAction(save)},
          {id:'saveAs',shortcut:'Shift+S',run:()=>fileAction(()=>save(true))},
          {id:'cableList',disabled:!p.connections.length,run:()=>fileAction(exportCables)}
        ]}/>
        <Menu t={t} id="libraryMenu" disabled={busy||!libraryReady} actions={[
          {id:'create',run:()=>editor({})},
          {id:'import',run:()=>fileAction(importComponent)}
        ]}/>
        <button id="settings" aria-haspopup="dialog" onClick={()=>setSettings(true)}>{t('settings')}</button>
      </div>
      <button className="projectName" onClick={()=>select()}>{dirty?'• ':''}{p.name||t('untitled')}</button>
      <div className="row">
        <button title={t('undo')} aria-label={t('undo')} className="history" disabled={!history.past.length} onClick={()=>back('undo')}>↶</button>
        <button title={t('redo')} aria-label={t('redo')} className="history" disabled={!history.future.length} onClick={()=>back('redo')}>↷</button>
        <div className="views">
          {(['schematic','board'] as const).map(view=><button key={view} id={view}
            aria-pressed={board===(view==='board')} onClick={()=>{select(selection);setLabeling(false);setBoard(view==='board')}}>
            <Icon name={view}/>{t(view)}
          </button>)}
        </div>
      </div>
    </header>
    <main hidden={board}>
      <aside className={collapsed?'library collapsed':'library'} aria-label={t('library')}>
        <div className="row">
          {!collapsed && <><h2>{t('library')}</h2><span className="grow"/><small>{devices.length}</small></>}
          <button className="toggleLibrary" aria-expanded={!collapsed} onClick={()=>setCollapsed(!collapsed)}
            title={t(collapsed?'showLibrary':'hideLibrary')} aria-label={t(collapsed?'showLibrary':'hideLibrary')}>
            <svg width="19" height="19" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <rect x="1.75" y="2.75" width="16.5" height="14.5" rx="2"/>
              <path d="M7 3v14"/>
              <path d={collapsed?'m11 7 3 3-3 3':'m14 7-3 3 3 3'}/>
            </svg>
          </button>
        </div>
        <input className="search" type="search" value={query} placeholder={t('search')} onChange={e=>search(e.target.value)}/>
        <div className="catalog">
          {!devices.length && <p>{t('none')}</p>}
          {[personal,library as Device[]].map((group,i)=>{
            const filtered=devices.filter(d=>group.includes(d))
            return filtered.length>0 && <section key={i}>
              <h2>{t(i?'examples':'custom')}</h2>
              {filtered.map(d=><div key={d.id} className="entry" draggable
                onDragStart={e=>e.dataTransfer.setData('application/x-pedalcad',d.id)}>
                <button className="entryName" title={t('add')} onClick={()=>add(d.id)}>
                  <Pedal device={d}/><span>{d.model}<small>{d.brand} · {d.tags?.[0]||t(d.kind as Key)}</small></span>
                </button>
                <button title={t('duplicate')} aria-label={t('duplicate')+' '+d.model}
                  onClick={()=>editor({source:d})}>⧉</button>
              </div>)}
            </section>
          })}
        </div>
      </aside>
      <Canvas key={session} {...{p,commit,t,selection,select,pending,pin,add,labeling,toggleLabels,editLabel,openGroups}}/>
      <aside className="inspector">
        <div className="row"><h2>{t('inspector')}</h2><span className="grow"/>
          {(members.length>0||cable) && <button onClick={()=>select()}>×</button>}</div>
        {group || selection.members ? <section>
          <h1>{group?.name??t('newGroup')}</h1>
          <div className="stack">
            <button className="primary" onClick={openGroups}>{t(group?'editGroup':'newGroup')}</button>
            <small>{t('groupHint')}</small>
            <h2>{t('members')} · {members.length}</h2>
            {members.map(id=>{
              const i=p.instances.find(v=>v.id===id)!
              return <button key={id} onClick={()=>select({item:id})}>{reference(i)} · {i.label}</button>
            })}
          </div>
        </section> : item && device ? <section key={item.id}>
          <div className="hero"><Pedal device={device}/></div>
          <h1>{device.model}</h1><small>{device.brand} · {t(device.kind as Key)}</small>
          {owner && <button className="memberOf" onClick={()=>select({group:owner.id})}>{owner.name} ↗</button>}
          <div className="identity">
            <Field name={t('ref')} value={reference(item)} save={ref=>rename({ref})}/>
            <Field name={t('name')} value={item.label} save={label=>rename({label})}/>
          </div>
          {device.footprintMm && <small>{[device.footprintMm.width,device.footprintMm.depth,device.footprintMm.height].filter(Boolean).join(' × ')} mm</small>}
          <h2>{t('pins')} · {device.ports.length}</h2>
          {device.ports.map(port=>{
            const end={instanceId:item.id,portId:port.id}
            const c:Cable|undefined=cableAt(p,end)
            return <button className="port" key={port.id} onClick={()=>pin(end)}
              onContextMenu={e=>{e.preventDefault();editLabel(end)}}>
              <span className="indicator" style={{color:familyColor(port.family),background:c?familyColor(port.family):'none'}}/>
              <span>{port.label}<small>{c?describe(other(c,end)):labelAt(p,end)?.name??t('unused')}</small></span>
              <span className="grow"/><small>{port.connector}</small>
            </button>
          })}
          <div className="stack">
            <button onClick={()=>editor({source:device})}>{t('duplicate')}</button>
            <button onClick={()=>void fileAction(async()=>{await host.save('component',serialize(device),device.model)})}>{t('export')}</button>
            <button className="danger" onClick={del}>{t('delete')}</button>
          </div>
        </section> : cable ? <section key={cable.id}>
          <h1 style={{color:familyColor(cable.family)}}>{t(cable.family)}</h1>
          <Field name={t('net')} value={netName(p,cable)} save={name=>changeCable({name})}/>
          <h2>{t('displayAs')}</h2>
          <div className="displayMode" role="group" aria-label={t('displayAs')}>
            {(['auto','wire','label'] as const).map(mode=>
              <button key={mode} data-display={mode} aria-pressed={(cable.display??'auto')===mode}
                onClick={()=>changeCable({display:mode==='auto'?undefined:mode})}>
                {t(mode==='auto'?'autoDisplay':mode==='wire'?'wireDisplay':'netLabel')}
              </button>)}
          </div>
          <small>{t('autoHint')}</small>
          <div className="stack">
            {[cable.from,cable.to].map((end,i)=><button key={i} onClick={()=>select({item:end.instanceId})}>
              {describe(end)} · {endpointInfo(p,end).item.label}
            </button>)}
            <small>{t('unverified')}</small>
            <button className="danger" onClick={del}>{t('disconnect')}</button>
          </div>
        </section> : <section>
          <h1>{t('project')}</h1>
          <Field name={t('name')} value={p.name||t('untitled')} save={name=>commit({...p,name})}/>
          <div className="stack">
            <label className="row"><input type="checkbox" checked={auto} onChange={e=>autosave(e.target.checked)}/>{t('autosave')}</label>
            <button onClick={()=>void fileAction(()=>load('demo'))}>{t('demo')}</button>
            <button id="wiredDemo" onClick={()=>void fileAction(()=>load('wired'))}>{t('wiredDemo')}</button>
            <small>{t('select')}</small>
            {!!p.groups?.length && <h2>{t('groups')}</h2>}
            {p.groups?.map(g=><button key={g.id} onClick={()=>select({group:g.id})}>{g.name}</button>)}
          </div>
        </section>}
      </aside>
    </main>
    <BoardEditor key={boardSession} active={board} disabled={busy||!!modal||settings}
      {...{p,commit,t,selection,select,notice}}/>
    {!board && <footer><span role="status" className={notice?'warning':''}>{notice?t(notice):labeling?t('labelHint'):pending?t('wiring'):t('hint')}</span>
      {!!p.labels?.length && <span className="warning">{p.labels.length} {t('unpaired')}</span>}
      <span className="grow"/><strong>{p.instances.length} {t('devices')}</strong> · {p.connections.length} {t('cables')}</footer>}
    {grouping && <Groups {...{p,selection,t}} close={()=>setGrouping(false)}
      save={(next,group)=>{commit(next);select({group});setGrouping(false)}}/>}
    {modal && <ComponentEditor source={modal.source} t={t} save={addLibrary} cancel={()=>editor(undefined)}/>}
    {labelPin && <LabelEditor p={p} pin={labelPin} t={t} save={saveLabel} close={()=>setLabelPin(undefined)}/>}
    {settings && <Settings {...{t,theme,setTheme,lang,language}} close={()=>setSettings(false)}/>}
  </div>
}

createRoot(document.getElementById('root')!).render(<App/>)
