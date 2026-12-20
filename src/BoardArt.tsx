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
export function Surface({board:{width:w,depth:h}}:{board:Board}) {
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
    <rect width={w} height={h} rx="7" fill="url(#metal)" stroke="#9da8b6"/>
    <rect x="2" y="2" width={w-4} height={h-4} rx="5" fill="#58616b" stroke="#272f3a"/>
    <rect x="5" y="5" width={w-10} height={h-10} rx="3" fill="url(#fabric)" stroke="#c8d2dc" strokeWidth="2"/>
    {[3.6,w-3.6].map(x=>[3.6,h-3.6].map(y=><g key={x+','+y}>
      <circle cx={x} cy={y} r="2" fill="url(#steel)"/><path d={`M${x-1} ${y-1}l2 2m-2 0l2 -2`} stroke="#20283a" strokeWidth=".6"/>
    </g>))}
    <Dimension a={[0,-16]} b={[w,-16]} base/>
    <Dimension a={[-16,h]} b={[-16,0]} base/>
  </>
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
function Switch({x,y}:{x:number,y:number}) {
  return <g transform={`translate(${x} ${y})`}>
    <circle cy="-17" r="2.5" fill="#172336"/><circle cy="-17" r="1.65" fill="#baffcb"/>
    <circle cy="1" r="8.5" fill="#10162688"/>
    <circle r="8" fill="url(#metal)" stroke="#243044" strokeWidth=".7"/>
    <circle r="5.7" fill="#374152"/><circle r="4.5" fill="url(#steel)" stroke="#eff6ff" strokeWidth=".6"/>
  </g>
}
function plate(text:string,x:number,y:number,size:number,width:number,fill='#172338') {
  return <text x={x} y={y} fill={fill} textAnchor="middle" fontWeight="750"
    fontSize={Math.min(size,width/Math.max(1,[...text].length)*1.32)}>{text.toUpperCase()}</text>
}
export function Enclosure({part}:{part:Part}) {
  const {d,w,h,ref}=part, color=d.color??'#75cdbc'
  const effect=d.kind==='effect',exp=d.kind==='expression pedal',power=d.kind==='power supply'
  const W=effect||exp?60:power?120:100,H=effect||exp?110:55
  const name=d.model
  return <g transform={`translate(${-w/2} ${-h/2}) scale(${w/W} ${h/H})`}>
    <rect y="1.5" width={W} height={H} rx="5" fill="#252c39"/>
    <rect x=".5" y=".5" width={W-1} height={H-1} rx="4.5" fill={color} stroke="#ffffff80"/>
    <rect width={W} height={H} rx="5" fill="url(#finish)"/>
    {effect?<>
      <rect x="3" y="3" width="54" height="103" rx="3" fill="none" stroke="#11233c55" strokeWidth=".7"/>
      {[[18,16,-32],[42,16,43],[30,32,10]].map(([x,y,a])=><g key={x} transform={`translate(${x} ${y}) rotate(${a})`}>
        <circle cy="1" r="8" fill="#10162699"/><circle r="7.6" fill="#121923" stroke="#546070" strokeWidth=".6"/>
        <circle r="5.8" fill="#2f3845" stroke="#080d17" strokeWidth=".7"/>
        <path d="M0 -7V-2" stroke="white" strokeWidth="1.4"/>
      </g>)}
      {plate(name,30,52,9,49)}{plate(d.tags?.[0]??d.brand,30,60,4.4,48)}
      <Switch x={30} y={86}/>{plate(ref,30,101,4.6,48)}
    </>:exp?<>
      <rect x="6" y="5" width="48" height="86" rx="4" fill="url(#tread)" stroke="#212839" strokeWidth="2"/>
      <rect x="11" y="37" width="38" height="16" rx="2" fill="#181f2c"/>
      {plate(name,30,48,8,35,color)}{plate(ref+' · EXP',30,101,5.3,45)}
    </>:power?<>
      <rect x="5" y="6" width="110" height="22" rx="2" fill="#1c222f"/>
      {plate(d.brand,32,20,6.5,46,'#b3c2d4')}{plate(name,87,21,10,48,color)}
      {d.ports.map(port=>{
        const {pos,exit}=jackPosition(d,port)
        if (exit!=='bottom') return null
        const step=110/d.ports.length,x=pos[0]*W/w
        return <g key={port.id}><circle cx={x} cy="36" r="2.3" fill="#baffcb" stroke="#172336"/>
          {plate(port.label,x,47,5.6,Math.max(1,step-3))}</g>
      })}
    </>:d.kind==='controller'?<>
      {plate(d.ports.some(p=>p.family==='midi')?name+' / MIDI':name,50,14,7,80)}
      {[21,50,79].map(x=><Switch key={x} x={x} y={37}/>)}
    </>:d.kind==='junction box'?<>
      {plate(name,50,18,9,76)}
      {d.ports.map(port=>{
        const {pos,exit}=jackPosition(d,port)
        const x=pos[0]*W/w,y=pos[1]*H/h
        return <g key={port.id}>{plate(port.label,exit==='left'?15:exit==='right'?85:x,
          exit==='bottom'?H-8:exit==='top'?12:y+2,5.5,19)}</g>
      })}
    </>:<>
      {plate(name,50,18,9,82)}{plate(ref,50,35,6,48)}
    </>}
  </g>
}
