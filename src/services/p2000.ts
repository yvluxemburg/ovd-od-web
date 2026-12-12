import type {Coordinate} from '../config'
import type Geometry from 'ol/geom/Geometry'
import GeoJSON from 'ol/format/GeoJSON'
import {getDistance} from 'ol/sphere'
import {fetchBounded,HttpResponseError,query} from './network'

export const p2000Source='https://zwaailicht.nl/'
const api=p2000Source+'api/v1/'
export const p2000Refresh=60_000
export const p2000Window=48*60*60_000
export const p2000ProvinceTarget=120
const provincePageLimit=8
const provinceEndpoint='https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/provinciegebied/items'
export const p2000Provinces={
  PV22:'Drenthe',PV24:'Flevoland',PV21:'Fryslân',PV25:'Gelderland',PV20:'Groningen',PV31:'Limburg',
  PV30:'Noord-Brabant',PV27:'Noord-Holland',PV23:'Overijssel',PV26:'Utrecht',PV29:'Zeeland',PV28:'Zuid-Holland',
} as const
export type P2000Province=keyof typeof p2000Provinces
export const p2000Notice='Openbare P2000-alarmering. De bron leidt locaties, eenheden en verbanden af. Feitelijke inzet en aanwezigheid zijn hiermee onbevestigd.'
export const p2000Services={
  brandweer:{name:'Brandweer',color:'#af310f'},ambulance:{name:'Ambulance',color:'#006c92'},
  politie:{name:'Politie',color:'#2a4996'},lifeliner:{name:'Lifeliner',color:'#725900'},
  knrm:{name:'KNRM',color:'#006c5f'},overig:{name:'Overige hulpdienst',color:'#634382'},
} as const
export type P2000Service=keyof typeof p2000Services
export type P2000Alert={
  id:string; url:string; at:string; service:P2000Service; priority:string; category:string; city:string;
  position:Coordinate|null; units:string[];
}
export type P2000Unit={name:string; services:P2000Service[]; url?:string}
export type P2000Attachment={
  alert:P2000Alert; at:string; units:P2000Unit[];
  contextStatus:'linked'|'standalone'|'unavailable';
  cluster?:{id:string;url:string;alerts:P2000Alert[];count:number};
}
const clean=(value:unknown,max=120)=>typeof value==='string'?value.trim().replace(/\s+/g,' ').slice(0,max):''
function record(value:unknown):Record<string,unknown>{
  return value&&typeof value==='object'&&!Array.isArray(value)?value as Record<string,unknown>:{}
}
function service(value:unknown):P2000Service{
  const id=clean(record(value).id)
  return Object.hasOwn(p2000Services,id)?id as P2000Service:'overig'
}
function sourceUrl(value:unknown){
  if(typeof value!=='string'||!value)return ''
  try{
    const url=new URL(value,p2000Source)
    if(url.origin===new URL(p2000Source).origin&&!url.pathname.startsWith('/api/')&&!url.username&&!url.password)return url.href
  }catch{return ''}
  return ''
}
const idOf=(value:unknown)=>typeof value==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(value)?value:''
const names=(input:unknown):string[]=>Array.isArray(input)?[...new Set(input.map(value=>clean(value)).filter(Boolean))]:[]
function parseAlert(value:unknown):P2000Alert|null{
  const raw=record(value),location=record(raw.location)
  const id=idOf(raw.id),url=sourceUrl(record(raw._links).html),at=clean(raw.observed_at,60)
  if(!id||!url||!Number.isFinite(Date.parse(at)))return null
  const discipline=service(raw.service)
  const precise=discipline==='brandweer'||discipline==='knrm'
  const lat=location.latitude,lon=location.longitude
  const position:Coordinate|null=typeof lat==='number'&&typeof lon==='number'&&lat>=49&&lat<=56&&lon>=2&&lon<=8
    ?[Number(lon.toFixed(precise?3:2)),Number(lat.toFixed(precise?3:2))]:null
  return {id,url,at,service:discipline,priority:clean(raw.priority,16),category:precise?clean(record(raw.incident_type).name):'',
    city:clean(location.city),position,units:names(raw.units)}
}
export function recentP2000(at:string,now:number){
  const age=now-Date.parse(at)
  return age>=-120_000&&age<=p2000Window
}
const newest=(a:P2000Alert,b:P2000Alert)=>Date.parse(b.at)-Date.parse(a.at)
export function mergeP2000(groups:P2000Alert[][],now:number,limit?:number){
  const unique=new Map<string,P2000Alert>()
  for(const alerts of groups)for(const alert of alerts)if(recentP2000(alert.at,now))unique.set(alert.id,alert)
  return [...unique.values()].sort(newest).slice(0,limit)
}
export const p2000Title=(alert:P2000Alert)=>[p2000Services[alert.service].name,alert.category,alert.city].filter(Boolean).join(' · ')

async function get(path:string,signal:AbortSignal){
  const url=new URL(path,api)
  return record(JSON.parse(await fetchBounded(url.href,signal,1_000_000,0)))
}
export async function fetchP2000(signal:AbortSignal,now=Date.now()){
  const url=query(api+'alerts',{limit:100,from:new Date(now-p2000Window).toISOString()})
  const data=await get(url,signal)
  if(!Array.isArray(data.results))throw Error('Ongeldig antwoord van Zwaailicht.nl.')
  return mergeP2000([data.results.slice(0,100).flatMap(value=>parseAlert(value)??[])],now)
}
export type P2000ProvinceResult={alerts:P2000Alert[];boundary:Geometry;coverage:'source-end'|'target'|'limit'|'partial';updated:number}
const boundaryFormat=new GeoJSON()
async function loadProvince(code:P2000Province,signal:AbortSignal){
  const url=query(provinceEndpoint,{identificatie:code,limit:2,f:'json'})
  const data=record(JSON.parse(await fetchBounded(url,signal,2_000_000,0)))
  const feature=Array.isArray(data.features)&&data.features.length===1?data.features[0]:null
  if(record(feature?.properties).identificatie!==code||!['Polygon','MultiPolygon'].includes(feature?.geometry?.type)){
    throw Error('PDOK leverde geen bruikbare provinciegrens.')
  }
  const geometry=boundaryFormat.readGeometry(feature.geometry,{dataProjection:'EPSG:4326',featureProjection:'EPSG:4326'})
  if(!geometry||!geometry.getExtent().every(Number.isFinite))throw Error('PDOK leverde geen bruikbare provinciegrens.')
  return geometry
}
function circles(geometry:Geometry){
  const boxes=[geometry.getExtent()]
  const result:{lat:number;lon:number;radius:number}[]=[]
  while(boxes.length){
    const [west,south,east,north]=boxes.shift()!
    const lon=(west+east)/2,lat=(south+north)/2
    const radius=Math.ceil(Math.max(...[south,north].map(y=>getDistance([lon,lat],[west,y])/1000))+1)
    if(radius<=50)result.push({lat,lon,radius})
    else if(result.length+boxes.length+2>provincePageLimit)throw Error('Provinciegrens vraagt te veel zoekgebieden.')
    else if(getDistance([west,south],[east,south])>getDistance([west,south],[west,north])){
      boxes.push([west,south,lon,north],[lon,south,east,north])
    }else boxes.push([west,south,east,lat],[west,lat,east,north])
  }
  return result
}
function nextSearch(value:unknown,initial:string){
  if(typeof value!=='string'||!value||value.length>2400)return undefined
  try{
    const candidate=new URL(value,api),expected=new URL(initial)
    if(candidate.origin!==expected.origin||candidate.pathname!==expected.pathname||candidate.username||candidate.password||candidate.hash||
      !candidate.searchParams.get('cursor'))return undefined
    for(const key of ['lat','lon','radius','limit'])if(!candidate.searchParams.has(key)||
      Number(candidate.searchParams.get(key))!==Number(expected.searchParams.get(key)))return undefined
    for(const key of ['from','to'])if(Date.parse(candidate.searchParams.get(key)??'')!==Date.parse(expected.searchParams.get(key)??''))return undefined
    return candidate.href
  }catch{return undefined}
}
let lastProvinceRequest=0
async function paceProvinceRequest(signal:AbortSignal){
  // Keep history requests below the shared provider limit, leaving room for individual links and the live list.
  const wait=Math.max(0,lastProvinceRequest+1900-Date.now())
  if(wait)await new Promise<void>((resolve,reject)=>{
    const abort=()=>{clearTimeout(timer);reject(signal.reason)}
    const timer=setTimeout(()=>{signal.removeEventListener('abort',abort);resolve()},wait)
    signal.addEventListener('abort',abort,{once:true})
    if(signal.aborted)abort()
  })
  signal.throwIfAborted()
  lastProvinceRequest=Date.now()
}
export async function fetchProvinceP2000(code:P2000Province,signal:AbortSignal,now=Date.now()):Promise<P2000ProvinceResult>{
  const geometry=await loadProvince(code,signal)
  const from=new Date(now-p2000Window).toISOString(),to=new Date(now+120_000).toISOString()
  const queue=circles(geometry).map(circle=>{
    const initial=query(api+'search',{...circle,from,to,limit:100})
    return {initial,url:initial}
  })
  const unique=new Map<string,P2000Alert>()
  const visited=new Set<string>()
  let partial=false
  for(let page=0;page<provincePageLimit&&queue.length&&unique.size<p2000ProvinceTarget;page++){
    const {initial,url}=queue.shift()!
    await paceProvinceRequest(signal)
    try{
      visited.add(url)
      const data=await get(url,signal)
      if(!Array.isArray(data.results))throw Error('Ongeldig regionaal antwoord van Zwaailicht.nl.')
      for(const value of data.results.slice(0,100)){
        const row=record(value)
        if(row.type!=='alert')continue
        const location=record(row.location)
        const {longitude,latitude}=location
        if(typeof longitude!=='number'||typeof latitude!=='number'||!geometry.intersectsCoordinate([longitude,latitude]))continue
        const alert=parseAlert(row)
        if(alert?.position&&recentP2000(alert.at,now))unique.set(alert.id,alert)
      }
      const cursor=record(data.pagination).next
      const next=nextSearch(cursor,initial)
      if(next&&!visited.has(next))queue.push({initial,url:next})
      else if(cursor)partial=true
    }catch(error){
      signal.throwIfAborted()
      if(!unique.size)throw error
      partial=true
      break
    }
  }
  const alerts=[...unique.values()].sort(newest).slice(0,p2000ProvinceTarget)
  const coverage=partial?'partial':alerts.length>=p2000ProvinceTarget?'target':queue.length?'limit':'source-end'
  return {alerts,boundary:geometry,coverage,updated:Date.now()}
}
export async function fetchP2000Alert(id:string,signal:AbortSignal){
  if(!idOf(id))throw Error('Ongeldige meldingscode.')
  const alert=parseAlert(await get('alerts/'+id,signal))
  if(!alert||alert.id!==id)throw Error('Dit kaartpunt is niet meer beschikbaar bij Zwaailicht.nl.')
  return alert
}

export async function fetchP2000Attachment(selected:P2000Alert,signal:AbortSignal):Promise<P2000Attachment>{
  if(!idOf(selected.id))throw Error('Ongeldige meldingscode.')
  const path='alerts/'+selected.id
  const alert=await fetchP2000Alert(selected.id,signal)
  const units=new Map<string,P2000Unit>()
  const add=(name:string,services:P2000Service[],url?:string)=>{
    const key=name.toLocaleLowerCase('nl-NL')
    const current=units.get(key)
    units.set(key,{name:current?.name??name,services:[...new Set([...(current?.services??[]),...services])],
      ...(url||current?.url?{url:url??current?.url}:{})})
  }
  alert.units.forEach(name=>add(name,[alert.service]))
  const at=new Date().toISOString()
  let incident:Record<string,unknown>
  try{incident=await get(path+'/incident',signal)}
  catch(error){
    signal.throwIfAborted()
    return {alert,at,units:[...units.values()],contextStatus:error instanceof HttpResponseError&&error.status===404?'standalone':'unavailable'}
  }
  const id=idOf(incident.id),url=sourceUrl(record(incident._links).html)
  if(!id||!url)return {alert,at,units:[...units.values()],contextStatus:'unavailable'}
  try{
    const context=await get('incidents/'+id+'/context',signal)
    if(idOf(context.id)!==id||!Array.isArray(context.alerts)||!Array.isArray(context.units))throw Error('Ongeldig broncluster.')
    const alerts=[...new Map(context.alerts.flatMap(value=>{
      const item=parseAlert(value)
      return item?[[item.id,item] as const]:[]
    })).values()]
    alerts.forEach(item=>item.units.forEach(name=>add(name,[item.service])))
    context.units.forEach(value=>{
      const row=record(value),name=clean(row.name)
      if(name)add(name,Array.isArray(row.services)?row.services.map(service):[],sourceUrl(record(row._links).html))
    })
    const count=typeof context.alert_count==='number'&&Number.isSafeInteger(context.alert_count)
      ?Math.max(alerts.length,context.alert_count):alerts.length
    return {alert,at,units:[...units.values()],contextStatus:'linked',cluster:{id,url,alerts,count}}
  }catch{
    signal.throwIfAborted()
    return {alert,at,units:[...units.values()],contextStatus:'unavailable'}
  }
}

export const p2000ContextLabel=(attachment:P2000Attachment)=>attachment.contextStatus==='linked'?'Meldingen gegroepeerd door Zwaailicht.nl':
  attachment.contextStatus==='standalone'?'Zwaailicht.nl geeft deze melding los weer':'Broncluster kon niet worden opgehaald'

export function p2000LinkedAlerts(attachment:P2000Attachment){
  return [attachment.alert,...(attachment.cluster?.alerts??[]).filter(alert=>alert.id!==attachment.alert.id)]
    .sort((a,b)=>a.at.localeCompare(b.at))
}
