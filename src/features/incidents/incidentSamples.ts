import type {Coordinate} from '../../config'
import type {Incident} from '../../storage'
import {coordinateLabel,toRD} from '../geometry'

export const sampleKinds=['Oppervlaktewater','Grondwater','Bodem','Lucht','Materiaal','Overig'] as const
export const sampleLimit=100
export const sampleNotice='Lokale testregistratie ter ondersteuning. Gebruik het voorgeschreven monsternemingsprotocol en de formele registratie voor overdracht en het laboratorium.'
export type SampleInput={
  number:string; kind:typeof sampleKinds[number]; position:Coordinate; takenAt:string;
  description:string; conditions:string; observations:string; transfer:string;
}
export type IncidentSample=SampleInput&{id:string;createdAt:string;updatedAt:string}

const bounded=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max
const isoTime=(value:unknown)=>bounded(value,24)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value
const validPosition=(value:unknown):value is Coordinate=>Array.isArray(value)&&value.length===2&&
  value.every(item=>typeof item==='number'&&Number.isFinite(item))&&Math.abs(value[0])<=180&&Math.abs(value[1])<=85
export const sampleNumberKey=(number:string)=>number.trim().toUpperCase()

function validInput(sample:Record<string,unknown>){
  return bounded(sample.number,60)&&!!sample.number.trim()&&sampleKinds.some(kind=>kind===sample.kind)&&
    validPosition(sample.position)&&isoTime(sample.takenAt)&&bounded(sample.description,500)&&
    [sample.conditions,sample.observations,sample.transfer].every(value=>bounded(value,1000))
}

export const validSample=(sample:Record<string,unknown>)=>validInput(sample)&&isoTime(sample.createdAt)&&
  isoTime(sample.updatedAt)&&String(sample.createdAt)<=String(sample.updatedAt)

export function recordSample(incident:Incident,input:SampleInput,event:{id:string;logId:string;at:string;editing:boolean}):Incident{
  const samples=incident.samples??[]
  const previous=samples.find(sample=>sample.id===event.id)
  const {number,kind,position,takenAt,description,conditions,observations,transfer}=input
  const fields:SampleInput={number:number.trim(),kind,position:[...position],takenAt,description:description.trim(),
    conditions:conditions.trim(),observations:observations.trim(),transfer:transfer.trim()}
  if(!validInput(fields)||Boolean(previous)!==event.editing||(!previous&&samples.length>=sampleLimit)||
    samples.some(sample=>sample.id!==event.id&&sampleNumberKey(sample.number)===sampleNumberKey(number)))return incident
  if(previous&&(Object.keys(fields) as (keyof SampleInput)[]).every(key=>key==='position'
    ?previous.position.every((value,index)=>value===fields.position[index]):previous[key]===fields[key]))return incident
  const sample:IncidentSample={...fields,id:event.id,createdAt:previous?.createdAt??event.at,updatedAt:event.at}
  const title=previous?'Monsterregistratie bijgewerkt':'Monster geregistreerd'
  return {...incident,
    samples:previous?samples.map(existing=>existing===previous?sample:existing):[...samples,sample],
    log:[...incident.log,{id:event.logId,at:event.at,category:'Monsterneming',text:`${title} · ${sample.number} · ${sample.kind}`,sampleId:sample.id}],
  }
}

export function sampleRD(position:Coordinate){
  const [x,y]=toRD(position).map(Math.round)
  return x>=-20000&&x<=320000&&y>=280000&&y<=650000?[x,y]:undefined
}

export function sampleRows(samples:IncidentSample[]){
  return [
    ['Monster-ID','Monsternummer','Type','Genomen op','Lengtegraad','Breedtegraad','RD x (m)','RD y (m)',
      'Omschrijving','Omstandigheden','Bevindingen','Overdrachtsnotitie','Geregistreerd op','Bijgewerkt op'],
    ...samples.map(sample=>[sample.id,sample.number,sample.kind,sample.takenAt,...sample.position,
      ...(sampleRD(sample.position)??['','']),sample.description,sample.conditions,sample.observations,sample.transfer,sample.createdAt,sample.updatedAt]),
  ]
}

export function sampleFeatures(samples:IncidentSample[]){
  return samples.map(({position,...properties})=>({type:'Feature',geometry:{type:'Point',coordinates:position},
    properties:{...properties,recordType:'monsterneming',rd:sampleRD(position)}}))
}

export const samplePosition=(position:Coordinate)=>{
  const rd=sampleRD(position)
  return `WGS84 ${coordinateLabel(position)}${rd?' · RD '+rd.join(', '):''}`
}
