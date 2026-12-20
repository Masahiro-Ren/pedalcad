import { optimize, type Request } from './optimize.ts'

self.onmessage=({data:{project,options}}:MessageEvent<Request>)=>{
  self.postMessage(optimize(project,options))
}
