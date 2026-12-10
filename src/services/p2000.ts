import type {Coordinate} from '../config'
import {fetchBounded,HttpResponseError,query} from './network'

export const p2000Source='https://zwaailicht.nl/'
const api=p2000Source+'api/v1/'
export const p2000Refresh=60_000
export const p2000Window=3*60*60_000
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
export const p2000Title=(alert:P2000Alert)=>[p2000Services[alert.service].name,alert.category,alert.city].filter(Boolean).join(' · ')

async function get(path:string,signal:AbortSignal){
  const url=new URL(path,api)
  return record(JSON.parse(await fetchBounded(url.href,signal,1_000_000,0)))
}
export async function fetchP2000(signal:AbortSignal,now=Date.now()){
  const url=query(api+'alerts',{limit:100,from:new Date(now-p2000Window).toISOString()})
  const data=await get(url,signal)
  if(!Array.isArray(data.results))throw Error('Ongeldig antwoord van Zwaailicht.nl.')
  return [...new Map(data.results.slice(0,100).flatMap(value=>{
    const alert=parseAlert(value)
    const age=alert?now-Date.parse(alert.at):Infinity
    return alert&&age>=-120_000&&age<=p2000Window?[[alert.id,alert] as const]:[]
  })).values()].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at))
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
