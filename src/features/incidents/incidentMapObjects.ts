import type {Coordinate} from '../../config'
import type {Incident} from '../../storage'
import type {ObjectDetails,ObjectSource} from '../map/objectInfo'

export const mapObjectLimit=30
export type MapObjectSelection={source:Pick<ObjectSource,'id'|'name'|'credit'>;object:ObjectDetails;position:Coordinate;observedAt:string}
export type IncidentMapObject=MapObjectSelection&{id:string;savedAt:string}

export function sameMapObject(a:MapObjectSelection,b:MapObjectSelection){
  return a.source.id===b.source.id&&a.source.name===b.source.name&&a.source.credit===b.source.credit&&
    a.position.every((coordinate,index)=>coordinate===b.position[index])&&a.object.title===b.object.title&&
    a.object.fields.length===b.object.fields.length&&a.object.fields.every((field,i)=>
      field.label===b.object.fields[i].label&&field.value===b.object.fields[i].value)
}

export function recordMapObject(incident:Incident,selection:MapObjectSelection,id:string,savedAt:string,logId:string):Incident{
  const existing=incident.mapObjects??[]
  if(incident.archivedAt||existing.length>=mapObjectLimit||existing.some(item=>sameMapObject(item,selection)))return incident
  const item={...structuredClone(selection),id,savedAt}
  if(!validIncidentMapObject(item))return incident
  return {...incident,mapObjects:[...existing,item],log:[...incident.log,{
    id:logId,at:savedAt,category:'Waarneming',text:'Kaartobject vastgelegd · '+item.object.title+' · '+item.source.name,mapObjectId:id,
  }]}
}

const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const text=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max
const time=(value:unknown):value is string=>text(value,40)&&Number.isFinite(Date.parse(value))
const number=(value:unknown,limit:number)=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<=limit
export function validIncidentMapObject(value:unknown):value is IncidentMapObject{
  if(!object(value)||!text(value.id,120)||!(/^[\w-]+$/).test(value.id)||!time(value.observedAt)||!time(value.savedAt)||
    Date.parse(value.savedAt)<Date.parse(value.observedAt)||!Array.isArray(value.position)||value.position.length!==2||
    !number(value.position[0],180)||!number(value.position[1],85))return false
  const {source,object:detail}=value
  return object(source)&&text(source.id,80)&&/^[\w-]+$/.test(source.id)&&text(source.name,200)&&text(source.credit,200)&&
    object(detail)&&text(detail.title,360)&&Array.isArray(detail.fields)&&detail.fields.length>0&&detail.fields.length<=14&&
    detail.fields.every(field=>object(field)&&text(field.label,100)&&text(field.value,360))
}

export function incidentMapFeatures(objects:IncidentMapObject[]){
  return objects.map(({position,...properties})=>({type:'Feature',geometry:{type:'Point',coordinates:position},
    properties:{...properties,kind:'Kaartobject bij incident',locationMeaning:'Bevraagd kaartpunt'}}))
}
