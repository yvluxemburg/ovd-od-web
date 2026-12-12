import http from 'node:http'
import {createReadStream,existsSync,statSync} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
import {pathToFileURL} from 'node:url'
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'}
export function createPreview(targets,unavailable=()=>false){
  return http.createServer((request,response)=>{
    const path=new URL(request.url,'http://127.0.0.1').pathname
    const target=[...targets].find(([scope])=>path.startsWith(scope))
    if(!target){response.writeHead(404).end();return}
    if(unavailable(path)){response.writeHead(503).end();return}
    const [scope,root]=target
    let name
    try{name=decodeURIComponent(path.slice(scope.length))||'index.html'}
    catch{response.writeHead(400).end();return}
    const file=resolve(root,name)
    if(!file.startsWith(root+sep)||!existsSync(file)||!statSync(file).isFile()){response.writeHead(404).end();return}
    response.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream','cache-control':'no-store'})
    createReadStream(file).pipe(response)
  })
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const primaryPath=process.env.OVD_TEST_PATH??'/ovd-od/'
  const targets=new Map([[primaryPath,resolve(process.env.OVD_TEST_DIST??'dist')]])
  if(process.env.OVD_TEST_OTHER_DIST)targets.set('/ovd-od-production/',resolve(process.env.OVD_TEST_OTHER_DIST))
  createPreview(targets).listen(Number(process.env.OVD_TEST_PORT??4173),'127.0.0.1')
}
