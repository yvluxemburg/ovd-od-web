import {readFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'

const version=/^(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})\.(0|[1-9]\d{0,8})$/
const productionPath='/ovd-od-production/'

export function versionParts(value){
  if(typeof value!=='string'||!version.test(value))throw Error('Alleen stabiele SemVer-versies zijn geldig.')
  return value.split('.').map(Number)
}

export function assertMetadata(info,expectedVersion){
  versionParts(expectedVersion)
  if(!info||info.environment!=='production'||info.version!==expectedVersion||info.basePath!==productionPath||
    !/^[a-f0-9]{40}$/.test(info.commit)||!/^ovd3-production-[a-f0-9]{24}$/.test(info.serviceWorker)||
    !Number.isSafeInteger(info.storageSchema)||info.storageSchema<1||
    !Number.isSafeInteger(info.rollbackCompatibility)||info.rollbackCompatibility<1||!Number.isFinite(Date.parse(info.builtAt))){
    throw Error('Ongeldige metadata voor het productieartifact.')
  }
}

export function assertTransition(next,current,rollback,first){
  assertMetadata(next,next.version)
  if(!current){
    if(rollback||!first)throw Error('Een bekende huidige productieversie is vereist.')
    return
  }
  assertMetadata(current,current.version)
  const left=versionParts(next.version)
  const right=versionParts(current.version)
  const mismatch=left.findIndex((value,i)=>value!==right[i])
  const order=mismatch<0?0:left[mismatch]-right[mismatch]
  if(!rollback&&order<=0)throw Error('Een vrijgave vereist een hogere versie.')
  if(rollback&&(order>=0||next.storageSchema!==current.storageSchema||next.rollbackCompatibility!==current.rollbackCompatibility)){
    throw Error('Rollback geblokkeerd wegens versie of incompatibele browseropslag.')
  }
}

export async function assertSite(dir,expectedVersion){
  const read=name=>readFile(dir+'/'+name,'utf8')
  const [info,manifest,html,worker]=await Promise.all([read('build-info.json').then(JSON.parse),read('manifest.webmanifest').then(JSON.parse),read('index.html'),read('sw.js')])
  assertMetadata(info,expectedVersion)
  if(manifest.id!=='./?pwa=production'||manifest.scope!=='./'||manifest.start_url!=='./'||manifest.name!=='OvD-OD'||
     !html.includes(productionPath+'assets/')||!worker.includes(info.serviceWorker)||worker.includes('"ovd3-dev-"')){
    throw Error('Productie-PWA en artifactmetadata komen niet overeen.')
  }
  return info
}

if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const [site,expected,current,mode,first]=process.argv.slice(2)
  const next=await assertSite(site,expected)
  if(mode)assertTransition(next,current==='-'?null:JSON.parse(await readFile(current,'utf8')),mode==='rollback',first==='true')
  console.log('Gevalideerd:',next.version,next.commit)
}
