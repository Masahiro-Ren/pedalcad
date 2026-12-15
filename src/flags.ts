import { sideNormal, type Tip, type symbol } from './editor.ts'

type Box={x:number,y:number,w:number,h:number}
type Symbol=ReturnType<typeof symbol>
export type FlagLayout={name:string,tip:Tip,length:number,offset:number,box:Box}
const overlaps=(a:Box,b:Box)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h

// A flag is usually straight out from its pin. Stagger nearby flags on
// short patch cables so their names and both pin targets remain visible.
export function flagLayout(items:Symbol[],names:Map<Tip,string>) {
  const flags=new Map<Tip,FlagLayout>()
  const obstacles:Box[]=items.flatMap(i=>[
    {x:i.x-i.w-3,y:i.y-i.h-3,w:i.w*2+6,h:i.h*2+6},
    ...i.tips.map(t=>({x:t.x-7,y:t.y-7,w:14,h:14}))
  ])
  for (const [tip,name] of names) {
    const [dx,dy]=sideNormal[tip.side]
    const units=Array.from(name).reduce((n,c)=>n+(c.charCodeAt(0)>255?12:8),0)
    const desired=Math.min(166,Math.max(70,units+20))
    function candidate(length:number,offset:number):FlagLayout {
      const x=tip.x-dy*offset,y=tip.y+dx*offset
      const box=dx?{x:x+(dx>0?8:-length),y:y-12,w:length-8,h:24}
        :{x:x-12,y:y+(dy>0?8:-length),w:24,h:length-8}
      return {tip,name,length,offset,box}
    }
    let chosen:FlagLayout|undefined
    for (const offset of [0,-26,26,-52,52,-78,78,-104,104]) {
      for (const length of desired>74?[desired,74]:[desired]) {
        const flag=candidate(length,offset)
        if (!obstacles.some(box=>overlaps(flag.box,box))) {chosen=flag;break}
      }
      if (chosen) break
    }
    chosen??=candidate(desired,0)
    obstacles.push(chosen.box)
    flags.set(tip,chosen)
  }
  return flags
}

export function includeFlags(view:Box,flags:Map<Tip,FlagLayout>) {
  let {x,y}=view,right=x+view.w,bottom=y+view.h
  for (const {box} of flags.values()) {
    x=Math.min(x,box.x-10);y=Math.min(y,box.y-10)
    right=Math.max(right,box.x+box.w+10);bottom=Math.max(bottom,box.y+box.h+10)
  }
  return {x,y,w:right-x,h:bottom-y}
}
