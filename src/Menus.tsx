import { useLayoutEffect, useRef, useState } from 'react'
import { languages, type Translate } from './i18n.ts'

type Action = {
  id: 'new' | 'open' | 'save' | 'saveAs' | 'cableList' | 'create' | 'import'
  run: () => void
  shortcut?: string
  disabled?: boolean
}

export function Menu({id, t, actions, disabled}:{
  id:'project'|'libraryMenu', t:Translate, actions:Action[], disabled:boolean
}) {
  const [open,setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const first = useRef(0)
  const modifier = navigator.platform.startsWith('Mac') ? '⌘' : 'Ctrl+'
  function close() {
    setOpen(false)
    trigger.current?.focus()
  }
  useLayoutEffect(()=>{
    if (open) list.current?.querySelectorAll('button')[first.current]?.focus()
  },[open])
  return <div className="menu" onBlur={e=>{
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
  }} onKeyDown={e=>{
    if (open) e.stopPropagation()
    if (e.key==='ArrowDown'||e.key==='ArrowUp') {
      const step=e.key==='ArrowDown'?1:-1
      if (!open) {
        first.current = step===1 ? 0 : actions.length-1
        setOpen(true)
      } else {
        const items=Array.from(list.current!.querySelectorAll('button'))
        const index=items.findIndex(item=>item===document.activeElement)
        items[(index+step+items.length)%items.length].focus()
      }
    } else if (open && e.key==='Escape') close()
    else if (open && (e.key==='Home'||e.key==='End')) {
      list.current?.querySelectorAll('button')[e.key==='Home'?0:actions.length-1].focus()
    } else {
      if (open && e.key==='Tab') close()
      return
    }
    e.preventDefault()
  }}>
    <button ref={trigger} id={id} aria-haspopup="menu" aria-expanded={open} disabled={disabled}
      onClick={()=>{first.current=0;setOpen(!open)}}>
      {t(id)}
      <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
        <path d="m2 4 4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.6"/>
      </svg>
    </button>
    {open && <div ref={list} role="menu" aria-labelledby={id}>
      {actions.map(action=><button key={action.id} role="menuitem" tabIndex={-1}
        data-action={action.id} aria-disabled={action.disabled} onClick={()=>{
          if (!action.disabled) {close();action.run()}
        }}>
        {t(action.id)}
        {action.shortcut && <kbd>{modifier}{modifier==='⌘'?action.shortcut.replace('Shift+','⇧'):action.shortcut}</kbd>}
      </button>)}
    </div>}
  </div>
}

export function Settings({t,theme,setTheme,lang,language,close}:{
  t:Translate, theme:string, setTheme:(theme:string)=>void,
  lang:number, language:(language:number)=>void, close:()=>void
}) {
  const dialog=useRef<HTMLDialogElement>(null)
  useLayoutEffect(()=>{ dialog.current?.showModal() },[])
  function dismiss() {
    dialog.current?.close()
    close()
  }
  return <dialog className="settings" ref={dialog} aria-labelledby="settingsTitle" onCancel={dismiss}>
    <header>
      <h1 id="settingsTitle">{t('settings')}</h1><span className="grow"/>
      <button aria-label={t('close')} onClick={dismiss}>×</button>
    </header>
    <div className="preferences">
      <label>{t('theme')}
        <select name="theme" value={theme} onChange={e=>setTheme(e.target.value)}>
          {(['system','dark','light'] as const).map(key=><option key={key} value={key}>{t(key)}</option>)}
        </select>
      </label>
      <label>{t('language')}
        <select name="language" value={lang} onChange={e=>language(Number(e.target.value))}>
          {languages.map((name,i)=><option key={i} value={i}>{name}</option>)}
        </select>
      </label>
    </div>
    <footer><button className="primary" onClick={dismiss}>{t('close')}</button></footer>
  </dialog>
}
