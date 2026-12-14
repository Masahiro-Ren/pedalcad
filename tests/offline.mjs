// Make a standalone test copy of the renderer, with browser file pickers.
// The Electron build keeps its original CSP and uses only the preload bridge.
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'

const dist = new URL('../dist/',import.meta.url)
const html = await readFile(new URL('index.html',dist),'utf8')
const script = html.match(/<script [^>]*src="([^"]+)"><\/script>/)
const style = html.match(/<link rel="stylesheet" [^>]*href="([^"]+)">/)
if (!script || !style) throw Error('Expected a single Vite script and stylesheet')
const host = await readFile(new URL('preview-host.js',import.meta.url),'utf8')
const renderer = await readFile(new URL(script[1],dist),'utf8')
const css = await readFile(new URL(style[1],dist),'utf8')
const icon = html.match(/<link rel="icon" href="([^"]+)"/)[1]
const png = await readFile(new URL(icon,dist))
const source = ('{\n'+host+'\n}\n'+renderer).replaceAll('\r\n','\n').replace(/<\/script/gi,'<\\/script')
const hash = createHash('sha256').update(source).digest('base64')
const page = html.replace("script-src 'self'", "script-src 'sha256-"+hash+"'")
  .replace(icon,()=> 'data:image/png;base64,'+png.toString('base64'))
  .replace(script[0],()=>'<script type="module">'+source+'</script>')
  .replace(style[0],()=>'<style>'+css+'</style>')
const out = new URL('../out/',import.meta.url)
await mkdir(out,{recursive:true})
await writeFile(new URL('PedalCAD-preview.html',out),page)
console.log('Open out/PedalCAD-preview.html in a browser for offline UI testing.')
