import type {Coordinate} from '../../config'
import type {Incident} from '../../storage'
import type {Weather} from '../../services/sources'
import {areaVertices,readSearchBoundary,type AreaGeometry} from '../researchArea'
import {methods,type PopulationResult,type PopulationSummary} from './calculate'
import {cbsSource,fieldKeys,populationFields} from './catalog'

export const populationNote='Geregistreerde woonbevolking op de CBS-peildatum. Het werkelijk aantal aanwezige personen is onbekend.'
export const populationLimit=10
export type PopulationSnapshot={
  id:string;incidentId:string;location:Coordinate;savedAt:string;notes:string;result:PopulationResult;
  wind?:{at:string;direction:number;speed:number}
}
const number=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:0})
const areaFormat=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:3})
export const formattedCount=(value:number|null)=>value===null?'Onbekend':number.format(value)
export const coverage=(row:PopulationSummary)=>Math.min(1,row.fields.aantalInwoners.coverage/row.area)
export const formattedCoverage=(part:number)=>part>=.9995&&part<.999999?'meer dan 99,9%':
  new Intl.NumberFormat('nl-NL',{style:'percent',maximumFractionDigits:1}).format(part)
export function populationText(result:PopulationResult,summary:PopulationSummary){
  const {estimate}=summary.fields.aantalInwoners
  const partial=coverage(summary)<.999999||result.sources.cbs!=='complete'
  const residents=estimate===null?'Inwoneraantal onbekend.':
    'Circa '+formattedCount(estimate)+' geregistreerde inwoners'+(partial?' op basis van het gepubliceerde deel van dit gebied.':'.')
  const vulnerable=summary.revCounts?('REV'+(result.sources.rev==='partial'?' (deelresultaat)':'')+': '+summary.revCounts.kwetsbaar+
    ' kwetsbare en '+summary.revCounts['zeer kwetsbaar']+' zeer kwetsbare registraties. '):'REV: gegevens niet beschikbaar. '
  return summary.name+' ('+areaFormat.format(summary.area/1e6)+' km²). '+residents+' Geografische dekking van inwonercijfers '+formattedCoverage(coverage(summary))+
    '. '+vulnerable+populationNote+' '+cbsSource+', 1 januari '+result.year+', '+result.resolution+' m. '+methods[result.method]+
    ' · '+summary.bag+' BAG-wegingen en '+summary.areaWeighted+' oppervlaktewegingen aan de rand.'
}
export function populationRows(result:PopulationResult){
  return [['Selectie','Gebied','Oppervlakte (m²)','Statistiek','Schatting uit gepubliceerde velden','Dekking oppervlakte (%)','Afgeschermde velden',
    'Overige onbeschikbare velden','Peildatum','Resolutie (m)','Gevraagde methode','BAG-gewogen randcellen','Oppervlaktegewogen randcellen','Bron','Opgevraagd (UTC)'],
  ...(['summaries','zones'] as const).flatMap(type=>result[type].flatMap(row=>fieldKeys.map(key=>[
     type==='zones'?'Afstandszone':'Gebied',row.name,Math.round(row.area),populationFields[key],
     row.fields[key].estimate===null?'':Math.round(row.fields[key].estimate),
     Math.min(100,Math.round(1000*row.fields[key].coverage/row.area)/10),row.fields[key].withheld,row.fields[key].unavailable,
     result.year+'-01-01',result.resolution,methods[result.method],row.bag,row.areaWeighted,cbsSource,result.at]))),
  [],['Gebied','Kwetsbaar (REV)','Zeer kwetsbaar (REV)','Ruimtelijke ondergrens gepubliceerde cellen','Ruimtelijke bovengrens','CBS','BAG','REV'],
  ...result.summaries.map(row=>[row.name,row.revCounts?.kwetsbaar,row.revCounts?.['zeer kwetsbaar'],row.low,row.high,...Object.values(result.sources)]),
  [populationNote]]
}
export function populationPrintText(result:PopulationResult,incident?:string){
  return ['Bevolkingsanalyse'+(incident?' · '+incident:''),new Date(result.at).toLocaleString('nl-NL'),
    populationNote,...result.summaries.flatMap(row=>['',populationText(result,row),...fieldKeys.map(key=>
      populationFields[key]+' · '+formattedCount(row.fields[key].estimate)+' · '+formattedCoverage(Math.min(1,row.fields[key].coverage/row.area))+' dekking'),
      ...(row.revUses??[]).map(use=>'REV '+use.label+' · '+use.count+' registraties')])].join('\n')
}
export function populationFeatures(result:PopulationResult){
  return result.plans.map(({geometry},index)=>({type:'Feature' as const,geometry,properties:{
    ...result.summaries[index],source:cbsSource,year:result.year,resolution:result.resolution,method:result.method,
    methodologyVersion:result.version,sources:result.sources,at:result.at,note:populationNote,
  }}))
}
export function recordPopulation(incident:Incident,result:PopulationResult,notes:string,weather:Weather|null){
  const existing=incident.population??[]
  if(existing.length>=populationLimit)return incident
  const savedAt=new Date().toISOString(),id=crypto.randomUUID()
  const snapshot:PopulationSnapshot={id,incidentId:incident.id,location:[...incident.location],savedAt,notes:notes.trim().slice(0,1000),result:structuredClone(result),
    ...(weather?{wind:{at:weather.current.at,direction:weather.current.direction,speed:weather.current.speed}}:{})}
  return {...incident,population:[snapshot,...existing],log:[...incident.log,{id:crypto.randomUUID(),at:savedAt,category:'Waarneming',
    text:'Bevolkingsanalyse vastgelegd · '+result.resolution+' m · '+result.year+' · '+id.slice(0,8)}]}
}

const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const finite=(value:unknown,max=1e12)=>typeof value==='number'&&Number.isFinite(value)&&value>=0&&value<=max
const text=(value:unknown,max:number):value is string=>typeof value==='string'&&value.length<=max
const time=(value:unknown)=>text(value,40)&&Number.isFinite(Date.parse(value))
const coordinate=(point:unknown):point is Coordinate=>Array.isArray(point)&&point.length===2&&Number.isFinite(point[0])&&Number.isFinite(point[1])&&Math.abs(point[0])<=180&&Math.abs(point[1])<=85
function validGeometry(value:unknown,administrative=false){
  if(!object(value)||!['Polygon','MultiPolygon'].includes(String(value.type))||!Array.isArray(value.coordinates))return false
  try{
    const points=areaVertices(value as unknown as AreaGeometry)
    if(points.length>(administrative?750:130)||!points.every(coordinate)||!points.length)return false
    if(administrative)return true
    const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    return !!readSearchBoundary(value,[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2])
  }catch{return false}
}
export function validPopulationSnapshot(row:Record<string,unknown>,incidentId:unknown){
  if(row.incidentId!==incidentId||!time(row.savedAt)||!text(row.notes,1000)||!coordinate(row.location)||!object(row.result))return false
  const r=row.result
  if(!time(r.at)||!Number.isInteger(r.year)||Number(r.year)<2000||Number(r.year)>2100||r.version!==1||
    ![100,500].includes(Number(r.resolution))||typeof r.method!=='string'||!Object.hasOwn(methods,r.method)||
    !object(r.sources)||!['cbs','bag','rev'].every(key=>['complete','partial','failed','skipped'].includes(String((r.sources as Record<string,unknown>)[key]))))return false
  if(!Array.isArray(r.plans)||!r.plans.length||r.plans.length>7||!r.plans.every(plan=>object(plan)&&text(plan.name,160)&&
    (plan.administrative===undefined||plan.administrative===true)&&validGeometry(plan.geometry,plan.administrative===true)&&
    (plan.radius===undefined||finite(plan.radius,10000))))return false
  const validRow=(value:unknown)=>{
    if(!object(value)||!text(value.name,160)||!finite(value.area)||Number(value.area)<=0||!object(value.fields))return false
    const fields=value.fields
    return ['intersected','full','bag','areaWeighted'].every(key=>finite(value[key],6000))&&
      ['low','high','areaResidents'].every(key=>value[key]===null||finite(value[key]))&&fieldKeys.every(key=>{
        const metric=fields[key]
        return object(metric)&&(metric.estimate===null||finite(metric.estimate))&&finite(metric.coverage)&&finite(metric.withheld,6000)&&finite(metric.unavailable,6000)
      })&&(value.revCounts===null||object(value.revCounts)&&['kwetsbaar','zeer kwetsbaar','beperkt kwetsbaar','Onbekend'].every(key=>finite((value.revCounts as Record<string,unknown>)[key],1500)))&&
      (value.revUses===undefined||Array.isArray(value.revUses)&&value.revUses.length<=20&&value.revUses.every(use=>object(use)&&text(use.label,100)&&finite(use.count,1500)))
  }
  return Array.isArray(r.summaries)&&r.summaries.length===r.plans.length&&r.summaries.every(validRow)&&Array.isArray(r.zones)&&r.zones.length<=7&&
    r.zones.every(validRow)&&(row.wind===undefined||object(row.wind)&&time(row.wind.at)&&finite(row.wind.direction,360)&&finite(row.wind.speed,500))
}
