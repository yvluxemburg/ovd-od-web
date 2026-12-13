import type {Analysis, Coverage, Result} from './environment'
import {bagLocations,protectionZones} from './environment'
import {asbestosLayerId} from '../services/asbestos'

export const environmentGroups=[
  {id:'vulnerable',label:'Geregistreerde kwetsbare plekken',description:'Gebouwen en terreinen met een kwetsbaarheidsklasse in het landelijke register.',layer:'vulnerable',priority:true,color:'#a52971'},
  {id:'schools',label:'Scholen',description:'Plekken waar leerlingen en personeel aanwezig kunnen zijn.',layer:'schools',priority:true,color:'#2558c2'},
  {id:'childcare',label:'Kinderopvang',description:'Opvanglocaties voor jonge kinderen.',layer:'childcare',priority:true,color:'#bf5100'},
  {id:'care',label:'Zorglocaties',description:'Onder meer ziekenhuizen, klinieken en verpleeghuizen.',layer:'care',priority:true,color:'#007e6c'},
  {id:'risk',label:'Risicovolle activiteiten',description:'Locaties uit het landelijke register, bijvoorbeeld opslag van gevaarlijke stoffen.',layer:'rev',priority:true,color:'#b71f25'},
  {id:'nature',label:'Beschermde natuur',description:'Natuurgebieden met de status Natura 2000.',layer:'nature-vector',priority:true,color:'#48771b'},
  {id:'water',label:'Water in de omgeving',description:'Oppervlaktewater zoals sloten, plassen, kanalen en rivieren.',layer:'water',priority:true,color:'#087ba6'},
  {id:'groundwater',label:'Grondwaterbescherming',description:'Beschermingszones volgens de provincie Utrecht. De bron heeft regionale dekking.',layer:protectionZones,priority:true,color:'#217a72'},
  {id:'asbestos',label:'Asbestdaken',description:'ODU-inventarisatie voor Utrecht. De kaart bevat verdenkingen en geen categorie voor bevestigd asbest.',layer:asbestosLayerId,priority:false,color:'#8b5a19'},
  {id:'bag',label:'BAG-locaties in gebruik',description:'Unieke verblijfsobjecten. Een locatie met meerdere gebruiksdoelen telt mee bij elk van die functies.',layer:bagLocations,priority:false,color:'#7754a5'},
  {id:'housing',label:'Woongebouwen',description:'Panden met een geregistreerde woonfunctie. Eén pand kan meerdere woningen bevatten.',layer:'buildings',priority:true,color:'#805429'},
  {id:'buildings',label:'Overige gebouwen',description:'Panden waarvoor deze bronselectie geen woonfunctie vermeldt.',layer:'buildings',priority:false,color:'#59647b'},
  {id:'roads',label:'Wegen en paden',description:'Stukken weg of pad zoals die op de basiskaart staan.',layer:'bgt',priority:false,color:'#434c55'},
  {id:'other',label:'Overige kaartgegevens',description:'Resultaten uit extra kaartbronnen die voor analyse zijn ingesteld.',layer:'',priority:false,color:'#714ca7'},
] as const
export type EnvironmentGroup=typeof environmentGroups[number]
export type EnvironmentGroupId=EnvironmentGroup['id']
export type EnvironmentMarker=Result & {markerId:number; group:EnvironmentGroup}
const initialEnvironmentMarkers=12
export type EnvironmentSection=EnvironmentGroup&{
  objects:EnvironmentMarker[];coverage:Coverage['coverage']|'outside-scope';status:string;source?:string;updated?:string
}
export function classificationCounts(objects:Result[]){
  const totals=new Map<string,number>()
  for(const object of objects){
    for(const name of object.classifications??[])totals.set(name,(totals.get(name)??0)+1)
  }
  return [...totals].map(([label,count])=>({label,count})).sort((a,b)=>b.count-a.count||a.label.localeCompare(b.label,'nl'))
}
function groupFor(result:Result):EnvironmentGroupId {
  if(result.layerId==='buildings')return result.type==='BAG-pand met woonfunctie'?'housing':'buildings'
  return environmentGroups.find(group=>group.layer && group.layer===result.layerId)?.id??'other'
}
export function summarizeEnvironment(analysis:Analysis){
  const grouped=new Map<EnvironmentGroupId,EnvironmentMarker[]>()
  analysis.results.forEach((result,markerId)=>{
    const id=groupFor(result)
    const group=environmentGroups.find(group=>group.id===id)!
    const markers=grouped.get(id)??[]
    markers.push({...result,markerId,group})
    grouped.set(id,markers)
  })
  const sections=environmentGroups.map((group):EnvironmentSection=>{
    const objects=(grouped.get(group.id)??[]).sort((a,b)=>a.meters-b.meters)
    const queried=group.layer?analysis.coverage.find(coverage=>coverage.layerId===group.layer):undefined
    const relevant=!analysis.sector||analysis.sector.mode!=='upwind'||group.id==='risk'
    return {...group,objects,source:queried?.source,updated:queried?.updated,coverage:queried?.coverage??(relevant?'unavailable':'outside-scope'),status:queried?.status??(relevant?'Geen aangesloten bron bevraagd.':'Buiten deze zoekopdracht.')}
  }).filter(group=>group.coverage!=='outside-scope'&&group.coverage!=='skipped'&&(group.id!=='other'||group.objects.length))
  const attention=sections.filter(section=>section.priority)
  return {
    attention,
    context:sections.filter(section=>!section.priority),
    hasAttention:attention.some(section=>section.objects.length>0),
    hasCoverage:attention.some(section=>section.coverage==='returned'||section.coverage==='partial'),
    skipped:analysis.coverage.some(source=>source.coverage==='skipped'),
    limited:analysis.coverage.length===0||analysis.coverage.some(c=>c.coverage==='partial'||c.coverage==='unavailable')||attention.some(section=>section.coverage!=='returned'),
  }
}

export function environmentMapCount(group:EnvironmentSection,expanded:boolean){
  return expanded?group.objects.length:group.priority?Math.min(initialEnvironmentMarkers,group.objects.length):0
}

export function environmentObjectType(item:EnvironmentMarker){
  if(item.group.id==='housing')return 'Woongebouw'
  if(item.group.id==='buildings')return 'Gebouw'
  if(item.group.id==='roads')return 'Weg of pad'
  if(item.group.id==='water')return 'Oppervlaktewater'
  if(item.group.id==='vulnerable'&&item.type==='REV-registratie kwetsbare locatie')return 'Geregistreerde kwetsbare plek'
  if(item.group.id==='risk'&&item.type==='REV-locatie activiteit')return 'Locatie met een risicovolle activiteit'
  return item.type
}

