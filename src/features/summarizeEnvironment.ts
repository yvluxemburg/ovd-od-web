import type {Analysis, Coverage, Result} from './environment'
import {facilityGroups} from './publicFacilities'

export const environmentGroups=[
  {id:'vulnerable',label:'Kwetsbare gebouwen en locaties',layer:'vulnerable',priority:true},
  {id:'schools',label:facilityGroups.schools.label,layer:'schools',priority:true},
  {id:'childcare',label:facilityGroups.childcare.label,layer:'childcare',priority:true},
  {id:'care',label:facilityGroups.care.label,layer:'care',priority:true},
  {id:'risk',label:'Geregistreerde risicoactiviteiten (REV)',layer:'rev',priority:true},
  {id:'nature',label:'Natura 2000',layer:'nature-vector',priority:true},
  {id:'water',label:'Oppervlaktewater',layer:'water',priority:true},
  {id:'housing',label:'BAG-panden met woonfunctie',layer:'buildings',priority:true},
  {id:'buildings',label:'Overige BAG-panden',layer:'buildings',priority:false},
  {id:'roads',label:'Wegdelen',layer:'bgt',priority:false},
  {id:'other',label:'Overige bronnen',layer:'',priority:false},
] as const
type GroupId=typeof environmentGroups[number]['id']
export type EnvironmentSection=typeof environmentGroups[number]&{
  objects:Result[];coverage:Coverage['coverage']|'outside-scope';status:string;source?:string;updated?:string
}
function groupFor(result:Result):GroupId {
  if(result.layerId==='buildings')return result.type==='BAG-pand met woonfunctie'?'housing':'buildings'
  return environmentGroups.find(group=>group.layer && group.layer===result.layerId)?.id??'other'
}
export function summarizeEnvironment(analysis:Analysis){
  const sections=environmentGroups.map((group):EnvironmentSection=>{
    const objects=analysis.results.filter(result=>groupFor(result)===group.id)
      .sort((a,b)=>a.meters-b.meters)
    const queried=group.layer?analysis.coverage.find(coverage=>coverage.layerId===group.layer):undefined
    const relevant=!analysis.sector||analysis.sector.mode!=='upwind'||group.id==='risk'
    return {...group,objects,source:queried?.source,updated:queried?.updated,coverage:queried?.coverage??(relevant?'unavailable':'outside-scope'),status:queried?.status??(relevant?'Geen aangesloten bron bevraagd.':'Buiten deze zoekopdracht.')}
  }).filter(group=>group.coverage!=='outside-scope'&&(group.id!=='other'||group.objects.length))
  const attention=sections.filter(section=>section.priority)
  return {
    attention,
    context:sections.filter(section=>!section.priority),
    hasAttention:attention.some(section=>section.objects.length>0),
    hasCoverage:attention.some(section=>section.coverage==='returned'||section.coverage==='partial'),
    limited:analysis.coverage.length===0||analysis.coverage.some(c=>c.coverage!=='returned')||attention.some(section=>section.coverage!=='returned'),
    mapObjects:attention.flatMap(section=>section.objects.slice(0,4)),
  }
}

