import { sideNormal, type Device, type Tip } from './editor.ts'
import type { FlagLayout } from './flags.ts'

export const familyColor = (f: string) => 'var(--'+f+')'
export const dash = {audio:'',dc:'7 4',midi:'2 4',expression:'9 4 2 4'}

export function Pedal({device:d}: {device: Device}) {
  const wide = d.kind !== 'effect' && d.kind !== 'expression pedal'
  const w = wide ? 74:48, h = wide ? 44:78
  const color = d.color ?? '#75cdbc'
  return <svg className="pedal" viewBox="-44 -46 88 92" aria-hidden="true">
    <rect x={-w/2-4} y="-4" width={w+8} height="11" rx="2" fill="#82919a"/>
    <rect x={-w/2} y={4-h/2} width={w} height={h} rx="5" fill="#0f1724" opacity=".55"/>
    <rect x={-w/2} y={-h/2} width={w} height={h} rx="5" fill={color}/>
    <rect x={3-w/2} y={3-h/2} width={w-6} height={h-6} rx="4" fill="none" stroke="#000" opacity=".25"/>
    {d.kind==='effect' ? <>
      {[-13,0,13].map(x=><g key={x}><circle cx={x} cy="-24" r="5.6" fill="#222932"/><path stroke="white" d={'M'+x+' -28v3'}/></g>)}
      <text y="-2" textAnchor="middle" fontSize="8" fontWeight="800" fill="#182432">{d.model.slice(0,8)}</text>
      <circle cy="10" r="2.5" fill="#fffee1"/><circle cy="23" r="7" fill="#35404a"/>
      <circle cy="22" r="5" fill="#e7ecef"/><circle cy="22" r="3" fill="#a6b4be"/>
    </> : d.kind==='expression pedal' ? <rect x="-16" y="-30" width="32" height="60" fill="#272f38" rx="4"/> :
      <>{[-23,-8,8,23].map(x=><circle key={x} cx={x} cy="8" r="4.5" fill="#26313a"/>)}
      <text textAnchor="middle" fontSize="8" y="-5" fontWeight="bold" fill="#192332">{d.model.slice(0,11)}</text></>}
  </svg>
}

export function PinMark({tip,filled,active=false}: {tip:Tip, filled:boolean, active?:boolean}) {
  const {x,y,port,side} = tip, [dx,dy] = sideNormal[side]
  const color = familyColor(port.family)
  return <g>
    <path d={'M'+x+' '+y+'l'+(-18*dx)+' '+(-18*dy)} stroke={color} strokeWidth="1.8"/>
    <circle cx={x} cy={y} r={active?7:5} stroke={color} fill={filled?color:'var(--panel)'} strokeWidth="2"/>
    <text x={x-26*dx} y={y-31*dy+4} fill={color} textAnchor={dx===0?'middle':dx<0?'start':'end'} fontSize="11" fontWeight="600">
      {port.label.slice(0,dx?7:10)}
    </text>
    <circle cx={x} cy={y} r="13" fill="transparent"/>
    <title>{port.label} · {port.connector}</title>
  </g>
}

export function Flag({flag,unpaired=false,selected=false}: {flag:FlagLayout,unpaired?:boolean,selected?:boolean}) {
  const {tip,name,length,offset}=flag
  const {x,y,side,port} = tip
  const [dx,dy] = sideNormal[side]
  const rotate = dx<0 ? 180 : dx ? 0 : dy*90
  const color = familyColor(port.family)
  const center=(length+14)/2
  const chars=Array.from(name)
  const caption=chars.length>18 ? chars.slice(0,10).join('')+'…'+chars.slice(-7).join('') : name
  const units=Array.from(caption).reduce((n,c)=>n+(c.charCodeAt(0)>255?12:8),0)
  return <g className="netFlag" transform={'translate('+x+' '+y+') rotate('+rotate+')'}>
    {offset!==0 && <path d={'M0 0V'+offset+'h5'} fill="none" stroke={color} strokeWidth="1.5"/>}
    <g transform={'translate(0 '+offset+')'}>
      <path d={'M5 0 14 -10H'+length+'V10H14Z'} fill={selected?color:'var(--panel)'} stroke={color}
        strokeDasharray={unpaired?'4 3':undefined} strokeWidth={selected?2:1.4}/>
      <text x={center} y="4" textAnchor="middle" fontSize="12" fontWeight="600" fill={selected?'var(--bg)':color}
        textLength={units>length-18?length-18:undefined} lengthAdjust="spacingAndGlyphs"
        transform={dx<0 || dy>0 ? 'rotate(180 '+center+' 0)':undefined}>{caption}</text>
    </g>
    <title>{name}</title>
  </g>
}
