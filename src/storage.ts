import type { Config, Coordinate } from './config'
import type {P2000Attachment} from './services/p2000'
import {namespaces} from './environment'
import {storageSchema} from './buildTargets'
import type {ActionItem,Bob,Sitrep} from './features/incidents/incidentWork'
import type {IncidentSnapshot} from './features/incidents/incidentSnapshots'
import type {IncidentSample} from './features/incidents/incidentSamples'
import type {IncidentMapObject} from './features/incidents/incidentMapObjects'
import type {Handover} from './features/incidents/incidentHandover'
import type {MapProfileRestore} from './features/map/mapProfiles'
import type {PopulationSnapshot} from './features/population/report'
import type {IncidentPhoto} from './features/incidents/incidentPhotos'
import type {IncidentDocument} from './features/incidents/incidentDocuments'
export const logCategories=['Melding','Alarmering','Waarneming','Telefonisch contact','Overleg','Actie','Besluit','Opschaling','Overdracht','Monsterneming','Aankomst','Vertrek','Afronding','Correctie']
export type Entry={id:string; at:string; category:string; text:string; correctionOf?:string; actionItemId?:string;snapshotId?:string;sampleId?:string;mapObjectId?:string}
export type Incident={id:string; number:string; date:string; start:string; type:string; location:Coordinate; address:string; description:string;
  status:string; escalation:string; organizations:string; actions:string; observations:string; decisions:string; concerns:string; p2000?:P2000Attachment[];
  closed:string; archivedAt?:string; log:Entry[]; checklist:string[]; actionItems?:ActionItem[]; bob?:Bob; sitrep?:Sitrep;snapshots?:IncidentSnapshot[];
  samples?:IncidentSample[];handover?:Handover;mapObjects?:IncidentMapObject[];population?:PopulationSnapshot[];photos?:IncidentPhoto[];documents?:IncidentDocument[]}
export type Complaint={id:string; type:string; location:Coordinate; address:string; at:string; observations:string; checklist:string[]}
export type IncidentLocation={location:Coordinate;address:string}
export type LocalData={config:Config; incidents:Incident[]; complaints:Complaint[]; mapIncident?:IncidentLocation|{id:string};mapProfileRestore?:MapProfileRestore}
let database:Promise<IDBDatabase>|undefined
function open(){
  database??=new Promise((resolve,reject)=>{
    const req=indexedDB.open(namespaces.database,storageSchema)
    req.onupgradeneeded=()=>req.result.createObjectStore('state')
    req.onsuccess=()=>{req.result.onversionchange=()=>{req.result.close();database=undefined};resolve(req.result)}
    req.onerror=()=>{database=undefined;reject(req.error)}
  })
  return database
}
export async function readLocal(){
  const db=await open()
  return new Promise<LocalData|undefined>((resolve,reject)=>{
    const req=db.transaction('state').objectStore('state').get('local')
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
export async function storeLocal(data:LocalData|undefined){
  const db=await open()
  return new Promise<void>((resolve,reject)=>{
    const tx=db.transaction('state','readwrite')
    if(data) tx.objectStore('state').put(data,'local')
    else tx.objectStore('state').delete('local')
    tx.oncomplete=()=>resolve()
    tx.onabort=()=>reject(tx.error)
    tx.onerror=()=>reject(tx.error)
  })
}
