import http from 'node:http'
import {createReadStream,existsSync,statSync} from 'node:fs'
import {resolve,extname,sep} from 'node:path'
const root=resolve('dist')
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json','.png':'image/png','.json':'application/json'}
http.createServer((request,response)=>{
  const path=new URL(request.url,'http://127.0.0.1').pathname
  if(!path.startsWith('/ovd-od/')){response.writeHead(404).end();return}
  const name=decodeURIComponent(path.slice('/ovd-od/'.length))||'index.html'
  const file=resolve(root,name)
  if(!file.startsWith(root+sep)||!existsSync(file)||!statSync(file).isFile()){response.writeHead(404).end();return}
  response.writeHead(200,{'content-type':mime[extname(file)]??'application/octet-stream'})
  createReadStream(file).pipe(response)
}).listen(4173,'127.0.0.1')
