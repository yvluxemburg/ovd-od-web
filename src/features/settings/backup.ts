import {updateCatalog,validateConfig,type Coordinate} from '../../config'
import type {LocalData} from '../../storage'
import {p2000Services} from '../../services/p2000'
import {actionLimit,actionPriorities,actionStatuses,bobFields,sitrepLimit,validActionDeadline} from '../incidents/incidentWork'
import {snapshotLimit,validSnapshot} from '../incidents/incidentSnapshots'
import {sampleLimit,sampleNumberKey,validSample} from '../incidents/incidentSamples'
import {handoverLimit} from '../incidents/incidentHandover'
import {archiveTimestamp} from '../incidents/incidentArchive'
import {mapObjectLimit,validIncidentMapObject} from '../incidents/incidentMapObjects'
import {populationLimit,validPopulationSnapshot} from '../population/report'
import {photoLimit,validIncidentPhoto} from '../incidents/incidentPhotos'
import {documentLimit,readIncidentDocument} from '../incidents/incidentDocuments'

export const maximumBackupBytes=12_000_000
export function makeBackup(data:LocalData){
  const portable={...data}
  delete portable.mapProfileRestore
  return {format:'ovd-od-local-backup',version:1,savedAt:new Date().toISOString(),data:portable}
}
const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const text=(value:unknown):value is string=>typeof value==='string'&&value.length<=40_000
const id=(value:unknown):value is string=>typeof value==='string'&&/^[\w-]{1,120}$/.test(value)
const fields=(value:Record<string,unknown>,names:string[])=>names.every(name=>text(value[name]))
const list=(value:unknown,isValid:(row:unknown)=>boolean,max=2_000):value is unknown[]=>Array.isArray(value)&&value.length<=max&&value.every(isValid)
const items=(value:unknown,isValid:(row:Record<string,unknown>)=>boolean,max?:number):value is {id:string}[]=>{
  const found=new Set<string>()
  return list(value,row=>{
    if(!object(row)||!id(row.id)||found.has(row.id)||!isValid(row))return false
    found.add(row.id)
    return true
  },max)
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
const bounded=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max
const timestamp=(value:unknown)=>bounded(value,40)&&Number.isFinite(Date.parse(value))
const actionItem=(row:Record<string,unknown>)=>bounded(row.title,180)&&!!row.title.trim()&&bounded(row.owner,120)&&bounded(row.notes,1000)&&
  bounded(row.deadline,10)&&validActionDeadline(row.deadline)&&actionPriorities.some(value=>value===row.priority)&&
  actionStatuses.some(value=>value===row.status)&&timestamp(row.createdAt)&&timestamp(row.updatedAt)&&
  (row.status==='Afgerond'?timestamp(row.completedAt):row.completedAt===undefined)
function validIncidentWork(item:Record<string,unknown>){
  if(item.actionItems!==undefined&&!items(item.actionItems,actionItem,actionLimit))return false
  if(item.snapshots!==undefined&&!items(item.snapshots,validSnapshot,snapshotLimit))return false
  if(item.mapObjects!==undefined&&!items(item.mapObjects,validIncidentMapObject,mapObjectLimit))return false
  if(item.population!==undefined&&!items(item.population,row=>validPopulationSnapshot(row,item.id),populationLimit))return false
  if(item.photos!==undefined&&!items(item.photos,validIncidentPhoto,photoLimit))return false
  if(item.documents!==undefined&&!items(item.documents,row=>!!readIncidentDocument(row),documentLimit))return false
  const numbers=new Set<string>()
  if(item.samples!==undefined&&!items(item.samples,sample=>{
    if(!validSample(sample))return false
    const key=sampleNumberKey(String(sample.number))
    if(numbers.has(key))return false
    numbers.add(key)
    return true
  },sampleLimit))return false
  const actionIds=new Set(item.actionItems?.map(action=>action.id))
  const snapshotIds=new Set(item.snapshots?.map(snapshot=>snapshot.id))
  const sampleIds=new Set(item.samples?.map(sample=>sample.id))
  const mapObjectIds=new Set(item.mapObjects?.map(object=>object.id))
  const snapshotReference=(value:unknown)=>value===undefined||id(value)&&snapshotIds.has(value)
  return items(item.log,entry=>fields(entry,['at','category','text'])&&(entry.correctionOf===undefined||id(entry.correctionOf))&&
    (entry.actionItemId===undefined||id(entry.actionItemId)&&actionIds.has(entry.actionItemId))&&snapshotReference(entry.snapshotId)&&
    (entry.sampleId===undefined||id(entry.sampleId)&&sampleIds.has(entry.sampleId))&&
    (entry.mapObjectId===undefined||id(entry.mapObjectId)&&mapObjectIds.has(entry.mapObjectId)))&&
    (item.bob===undefined||object(item.bob)&&Object.entries(item.bob).every(([key,value])=>bobFields.some(([known])=>known===key)&&bounded(value,4000)))&&
    (item.sitrep===undefined||object(item.sitrep)&&bounded(item.sitrep.text,sitrepLimit)&&timestamp(item.sitrep.generatedAt)&&timestamp(item.sitrep.updatedAt)&&snapshotReference(item.sitrep.snapshotId))&&
    (item.handover===undefined||object(item.handover)&&bounded(item.handover.text,handoverLimit)&&timestamp(item.handover.generatedAt)&&timestamp(item.handover.updatedAt))
}

export function parseBackup(value:unknown):LocalData{
  if(!object(value)||value.format!=='ovd-od-local-backup'||value.version!==1||!object(value.data))throw Error('Onbekend back-upformaat of schemaversie.')
  const data=value.data
  const incidentFields=['number','date','start','type','address','description','status','escalation','organizations','actions','observations','decisions','concerns','closed']
  if(!items(data.incidents,item=>fields(item,incidentFields)&&coordinate(item.location)&&list(item.checklist,text)&&
    (item.archivedAt===undefined||archiveTimestamp(item.archivedAt))&&validIncidentWork(item)&&
    (item.p2000===undefined||list(item.p2000,attachment)))||
    !items(data.complaints,item=>fields(item,['type','address','at','observations'])&&coordinate(item.location)&&list(item.checklist,text))){
    throw Error('De back-up bevat ongeldige testregistraties.')
  }
  const incidents=data.incidents as LocalData['incidents']
  const mark=data.mapIncident
  if(mark!==undefined&&(!object(mark)||('id' in mark?!id(mark.id)||!incidents.some(item=>item.id===mark.id):!coordinate(mark.location)||!text(mark.address)))){
    throw Error('De back-up bevat een ongeldige incidentlocatie.')
  }
  const archivedPin=object(mark)&&'id' in mark&&incidents.some(item=>item.id===mark.id&&item.archivedAt)
  return {config:updateCatalog(validateConfig(data.config)),incidents,
    complaints:data.complaints as LocalData['complaints'],mapIncident:archivedPin?undefined:mark as LocalData['mapIncident']}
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
    ...(!replaceConfig&&existing.mapProfileRestore?{mapProfileRestore:existing.mapProfileRestore}:{}),
  }
}
