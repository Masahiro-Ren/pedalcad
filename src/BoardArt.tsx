import type { Part } from './board.ts'
import type { Board, Point } from './editor.ts'
import { distance, jackPosition, mm } from './board.ts'

const paths={
  schematic:'M3 3h7v6H3zM14 15h7v6h-7zM10 6h8v9M6 9v9h8',
  board:'M2 4h20v16H2zM6 8h4v8H6zm8 0h4v8h-4z',
  movePart:'M4 3l16 8-7 2-3 7z',
  route:'M8 6a3 3 0 1 1-6 0 3 3 0 0 1 6 0m14 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0M8 6h7l-6 12h7',
  measure:'M2 15 15 2l7 7L9 22zM6 11l3 3m1-7 3 3m1-7 3 3',
  optimize:'M3 6h9a3 3 0 0 1 0 6H8a3 3 0 0 0 0 6h13m-4-4 4 4-4 4M3 10V2',
  panel:'M2 4h20v16H2zM9 4v16m8-11-3 3 3 3'
}
export function Icon({name}:{name:keyof typeof paths}) {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
    strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={paths[name]}/></svg>
}
export function Surface({board}:{board:Board}) {
  const {width:w,depth:h}=board
  return <>
    <defs>
      <linearGradient id="metal" x2="1" y2=".1">
        {['#7a8897','#eff3f7','#97a4b0','#d3dae3','#8996a4','#f2f6fb'].map((c,i)=>
          <stop key={c} offset={i/5} stopColor={c}/>)}
      </linearGradient>
      <linearGradient id="finish" x2=".25" y2="1">
        <stop stopColor="#fff" stopOpacity=".28"/><stop offset=".45" stopColor="#fff" stopOpacity="0"/>
        <stop offset="1" stopColor="#101523" stopOpacity=".22"/>
      </linearGradient>
      <radialGradient id="steel" cx=".33" cy=".26" r=".8">
        <stop stopColor="white"/><stop offset=".65" stopColor="#a5b0ba"/><stop offset="1" stopColor="#485466"/>
      </radialGradient>
      <pattern id="tread" width="6" height="5" patternUnits="userSpaceOnUse">
        <rect width="6" height="5" fill="#222737"/><path d="M0 1h6" stroke="#495364" strokeWidth="1.5"/>
      </pattern>
      <pattern id="fabric" width="4" height="4" patternUnits="userSpaceOnUse">
        <rect width="4" height="4" fill="#101216"/><path d="M0 1l1 -1M2 3l1 -1" stroke="#23262b" strokeWidth=".8"/>
      </pattern>
      <pattern id="boardGrid" width="20" height="20" patternUnits="userSpaceOnUse">
        <circle r=".8" cx="10" cy="10" fill="#9eb2ca55"/>
      </pattern>
    </defs>
    <BoardPlate board={board}/>
    <Dimension a={[0,-16]} b={[w,-16]} base/>
    <Dimension a={[-16,h]} b={[-16,0]} base/>
  </>
}

export function BoardPlate({board:{width:w,depth:h}}:{board:Board}) {
  return <>
    <rect width={w} height={h} rx="7" fill="url(#metal)" stroke="#9da8b6"/>
    <rect x="2" y="2" width={w-4} height={h-4} rx="5" fill="#58616b" stroke="#272f3a"/>
    <rect x="5" y="5" width={w-10} height={h-10} rx="3" fill="url(#fabric)" stroke="#c8d2dc" strokeWidth="2"/>
    {[3.6,w-3.6].map(x=>[3.6,h-3.6].map(y=><g key={x+','+y}>
      <circle cx={x} cy={y} r="2" fill="url(#steel)"/><path d={`M${x-1} ${y-1}l2 2m-2 0l2 -2`} stroke="#20283a" strokeWidth=".6"/>
    </g>))}
  </>
}

// An opaque edge keeps the upper cable distinct even when selection dims it.
export function CableStroke({path,color,width,opacity=1,dash}:{
  path:Point[],color:string,width:number,opacity?:number,dash?:string
}) {
  const points=path.join(' ')
  return <g fill="none" strokeLinejoin="round" pointerEvents="none">
    <polyline points={points} stroke="#080c12" strokeWidth={width+1.8}/>
    <polyline points={points} stroke={color} strokeWidth={width} strokeOpacity={opacity} strokeDasharray={dash}/>
  </g>
}

export function Dimension({a,b,base=false}:{a:Point,b:Point,base?:boolean}) {
  const n=distance(a,b),angle=Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
  const color=base?'#bac9d9':'#79dcff'
  return <g pointerEvents="none" transform={`translate(${a}) rotate(${angle})`}>
    <path d={`M0 -4v8M0 0H${n}m0 -4v8`} stroke={color} strokeWidth=".9"/>
    <g transform={`translate(${n/2} 0) rotate(${Math.abs(angle)>90?180:0})`}>
      <rect x="-27" y="-6" width="54" height="12" rx="3" fill="#1c2431"/>
      <text textAnchor="middle" y="3" fill={color} fontSize="8" fontWeight="600">{mm(n)} mm</text>
    </g>
  </g>
}
function Switch({x,y,size}:{x:number,y:number,size:number}) {
  return <g className="footswitch" transform={`translate(${x} ${y}) scale(${size})`}>
    <circle cy="-17" r="2.5" fill="#172336"/><circle cy="-17" r="1.65" fill="#baffcb"/>
    <circle cy="1" r="8.5" fill="#10162688"/>
    <circle r="8" fill="url(#metal)" stroke="#243044" strokeWidth=".7"/>
    <circle r="5.7" fill="#374152"/><circle r="4.5" fill="url(#steel)" stroke="#eff6ff" strokeWidth=".6"/>
  </g>
}

function plate(text:string,x:number,y:number,size:number,width:number,fill='#172338') {
  const label=text.toUpperCase()
  const units=Array.from(label).reduce((n,c)=>n+(c.charCodeAt(0)>255?1:.78),0)
  return <text x={x} y={y} fill={fill} textAnchor="middle" fontWeight="750"
    fontSize={Math.min(size,width/Math.max(1,units))}>{label}</text>
}

function EffectFace({part:{d,w,h,ref}}:{part:Part}) {
  // Wide pedals have room for one row. Narrow pedals stagger the third knob.
  const row=w>=72 || w>h*.82
  const size=Math.min(1,w/(row?68:48),h/(row?86:104))
  const inset=3*size
  const knobs=row?[[.22,.19,-32],[.5,.19,43],[.78,.19,10]]:[[.3,.15,-32],[.7,.15,43],[.5,.30,10]]
  const labelY=h*(row ? .43 : .49)
  return <>
    <rect x={inset} y={inset} width={w-2*inset} height={h-2*inset} rx={inset}
      fill="none" stroke="#11233c55" strokeWidth={.7*size}/>
    {knobs.map(([x,y,angle])=><g key={x} className="knob" transform={`translate(${x*w} ${y*h}) scale(${size})`}>
      <circle cy="1" r="8" fill="#10162699"/><circle r="7.6" fill="#121923" stroke="#546070" strokeWidth=".6"/>
      <circle r="5.8" fill="#2f3845" stroke="#080d17" strokeWidth=".7"/>
      <path d="M0 -7V-2" transform={`rotate(${angle})`} stroke="white" strokeWidth="1.4"/>
    </g>)}
    {plate(d.model,w/2,labelY,9*size,w*.82)}
    {plate(d.tags?.[0]??d.brand,w/2,labelY+8*size,4.4*size,w*.8)}
    <Switch x={w/2} y={Math.min(h*.79,h-21*size)} size={size}/>
    {plate(ref,w/2,h-6.5*size,4.6*size,w*.8)}
  </>
}

function face(part:Part,color:string) {
  const {d,w,h,ref}=part, name=d.model
  if (d.kind==='effect') return <EffectFace part={part}/>
  if (d.kind==='expression pedal') {
    const size=Math.min(1,w/50,h/100)
    return <>
      <rect x={w*.1} y={h*.05} width={w*.8} height={h*.78} rx={4*size} fill="url(#tread)" stroke="#212839" strokeWidth={2*size}/>
      <rect x={w*.18} y={h*.41-8*size} width={w*.64} height={16*size} rx={2*size} fill="#181f2c"/>
      {plate(name,w/2,h*.41+3*size,8*size,w*.58,color)}
      {plate(ref+' · EXP',w/2,h*.92,5.3*size,w*.75)}
    </>
  }
  if (d.kind==='power supply') {
    const bottom=d.ports.map(port=>({port,...jackPosition(d,port)})).filter(p=>p.exit==='bottom')
    const size=Math.min(1,h/44,w/65)
    return <>
      <rect x={w*.04} y={h*.1} width={w*.92} height={h*.4} rx={2*size} fill="#1c222f"/>
      {plate(d.brand,w*.265,h*.3+2.3*size,6.5*size,w*.4,'#b3c2d4')}
      {plate(name,w*.725,h*.3+3.4*size,10*size,w*.4,color)}
      {bottom.map(({port,pos:[x]})=><g key={port.id}>
        <circle cx={x} cy={h*.63} r={2.3*size} fill="#baffcb" stroke="#172336" strokeWidth={size}/>
        {plate(port.label,x,h*.84,5.6*size,w*.85/bottom.length)}
      </g>)}
    </>
  }
  if (d.kind==='controller') {
    const wide=w>3*h
    const size=Math.min(1,w/(wide?130:85),h/(wide?42:54))
    const title=d.ports.some(p=>p.family==='midi')?name+' / MIDI':name
    return <>
      {plate(title,wide?w*.19:w/2,wide?h*.48:h*.25,7*size,w*(wide ? .31 : .8))}
      {wide && plate(ref,w*.19,h*.7,5*size,w*.3)}
      {(wide?[.45,.67,.89]:[.21,.5,.79]).map(x=><Switch key={x} x={w*x} y={h*.68} size={size}/>)}
    </>
  }
  if (d.kind==='junction box') return <>
    {plate(name,w/2,h*.35,Math.min(9,h*.18),w*.5)}
    {d.ports.map(port=>{
      const {pos:[x,y],exit}=jackPosition(d,port)
      const left=exit==='left',right=exit==='right'
      return <g key={port.id}>{plate(port.label,left?w*.15:right?w*.85:x,
        exit==='bottom'?h*.86:exit==='top'?h*.2:y+Math.min(2,h*.04),Math.min(5.5,h*.12),w*.21)}</g>
    })}
  </>
  return <>
    {plate(name,w/2,h*.36,Math.min(9,h*.2),w*.82)}
    {plate(ref,w/2,h*.68,Math.min(6,h*.16),w*.48)}
  </>
}

export function Enclosure({part}:{part:Part}) {
  const {d,w,h}=part,color=d.color??'#75cdbc'
  const radius=Math.min(5,w/5,h/5)
  return <g className="enclosure" transform={`translate(${-w/2} ${-h/2})`}>
    <rect width={w} height={h} rx={radius} fill={color}/>
    <rect width={w} height={h} rx={radius} fill="url(#finish)" stroke="#ffffff80" strokeWidth={radius*.16}/>
    {face(part,color)}
  </g>
}
