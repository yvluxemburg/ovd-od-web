import {updateCatalog,validateConfig,type Coordinate} from '../../config'
import type {LocalData} from '../../storage'
import {p2000Services} from '../../services/p2000'

export const maximumBackupBytes=12_000_000
export const makeBackup=(data:LocalData)=>({format:'ovd-od-local-backup',version:1,savedAt:new Date().toISOString(),data})
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const text=(value:unknown):value is string=>typeof value==='string'&&value.length<=40_000
const id=(value:unknown):value is string=>typeof value==='string'&&/^[\w-]{1,120}$/.test(value)
const fields=(value:Record<string,unknown>,names:string[])=>names.every(name=>text(value[name]))
const list=(value:unknown,isValid:(row:unknown)=>boolean,max=2_000):value is unknown[]=>Array.isArray(value)&&value.length<=max&&value.every(isValid)
const items=(value:unknown,isValid:(row:Record<string,unknown>)=>boolean)=>{
  const found=new Set<string>()
  return list(value,row=>{
    if(!object(row)||!id(row.id)||found.has(row.id)||!isValid(row))return false
    found.add(row.id)
    return true
  })
}
const coordinate=(value:unknown):value is Coordinate=>Array.isArray(value)&&value.length===2&&value.every(n=>typeof n==='number'&&Number.isFinite(n))&&Math.abs(value[0])<=180&&Math.abs(value[1])<=85
const sourceUrl=(value:unknown)=>{
  if(!text(value))return false
  try{
    const url=new URL(value)
    return url.origin==='https://zwaailicht.nl'&&!url.username&&!url.password
  }catch{return false}
}
const service=(value:unknown)=>typeof value==='string'&&Object.hasOwn(p2000Services,value)
const alert=(value:unknown)=>object(value)&&id(value.id)&&sourceUrl(value.url)&&service(value.service)&&fields(value,['at','priority','category','city'])&&
  (value.position===null||coordinate(value.position))&&list(value.units,text)
const attachment=(value:unknown)=>object(value)&&alert(value.alert)&&text(value.at)&&['linked','standalone','unavailable'].includes(String(value.contextStatus))&&
  list(value.units,unit=>object(unit)&&text(unit.name)&&list(unit.services,service,8)&&(unit.url===undefined||sourceUrl(unit.url)))&&
  (value.cluster===undefined||object(value.cluster)&&id(value.cluster.id)&&sourceUrl(value.cluster.url)&&typeof value.cluster.count==='number'&&
    Number.isSafeInteger(value.cluster.count)&&value.cluster.count>=0&&list(value.cluster.alerts,alert))

export function parseBackup(value:unknown):LocalData{
  if(!object(value)||value.format!=='ovd-od-local-backup'||value.version!==1||!object(value.data))throw Error('Onbekend back-upformaat of schemaversie.')
  const data=value.data
  const incidentFields=['number','date','start','type','address','description','status','escalation','organizations','actions','observations','decisions','concerns','closed']
  if(!items(data.incidents,item=>fields(item,incidentFields)&&coordinate(item.location)&&list(item.checklist,text)&&
    items(item.log,entry=>fields(entry,['at','category','text'])&&(entry.correctionOf===undefined||id(entry.correctionOf)))&&
    (item.p2000===undefined||list(item.p2000,attachment)))||
    !items(data.complaints,item=>fields(item,['type','address','at','observations'])&&coordinate(item.location)&&list(item.checklist,text))){
    throw Error('De back-up bevat ongeldige testregistraties.')
  }
  const mark=data.mapIncident
  if(mark!==undefined&&(!object(mark)||('id' in mark?!id(mark.id)||!data.incidents.some(item=>object(item)&&item.id===mark.id):!coordinate(mark.location)||!text(mark.address)))){
    throw Error('De back-up bevat een ongeldige incidentlocatie.')
  }
  return {config:updateCatalog(validateConfig(data.config)),incidents:data.incidents as LocalData['incidents'],
    complaints:data.complaints as LocalData['complaints'],mapIncident:mark as LocalData['mapIncident']}
}

function appendNew<T extends {id:string}>(existing:T[],imported:T[]){
  const entries=new Map(existing.map(item=>[item.id,item]))
  const fresh=imported.filter(item=>{
    const duplicate=entries.get(item.id)
    if(!duplicate)return true
    if(JSON.stringify(duplicate)!==JSON.stringify(item))throw Error('Een registratie met hetzelfde ID is gewijzigd. De import is gestopt om bestaande gegevens te beschermen.')
    return false
  })
  return [...existing,...fresh]
}

export function combineBackup(existing:LocalData,imported:LocalData,replaceConfig:boolean):LocalData{
  return {
    config:replaceConfig?imported.config:existing.config,
    incidents:appendNew(existing.incidents,imported.incidents),
    complaints:appendNew(existing.complaints,imported.complaints),
    mapIncident:existing.mapIncident??imported.mapIncident,
  }
}
