// Serve only the standalone preview for local browser automation.
import {createServer} from 'node:http'
import {readFile} from 'node:fs/promises'

const server=createServer(async(req,res)=>{
  const body=req.url==='/' && await readFile(new URL('../out/PedalCAD-preview.html',import.meta.url)).catch(()=>null)
  if (!body) {res.writeHead(404).end();return}
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
  res.end(body)
})
server.listen(4178,'127.0.0.1',()=>console.log('Renderer test at http://127.0.0.1:4178/'))
process.on('SIGINT',()=>server.close())
