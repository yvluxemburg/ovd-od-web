import type {Config,Coordinate} from '../../config'
import {isStale,type Weather} from '../../services/sources'
import type {Incident} from '../../storage'
import type {Analysis,Coverage,WindSector} from '../environment'
import {compass,downwind} from '../geometry'
import {analysisBoundary,describeAnalysisArea,readSearchBoundary,type SearchBoundary} from '../researchArea'
import {classificationCounts,environmentGroups,environmentObjectType,summarizeEnvironment} from '../summarizeEnvironment'
import {populationLine,type EnvironmentPopulation} from '../environmentPopulation'
import {fieldKeys} from '../population/catalog'
import {terrainIncidentSummary,terrainSummaryLines,type TerrainAnalysis} from '../terrainAnalysis'
import {terrainStatuses} from '../../services/terrainManagement'
import {planningBrief,validPlanningReading,type PlanningReading} from '../planning/location'
import {planningWarning} from '../planning/catalog'

export const snapshotLimit=20
const pointsPerCategory=12
const categoryLimit=environmentGroups.length
const resultLimit=36_000
export type MapSnapshotView={position:Coordinate;zoom:number;rotation:number}
type SnapshotLayer={id:string;name:string;source:string;opacity:number;base:boolean;license?:string}
type SnapshotPoint={position:Coordinate;meters:number;type:string;name:string;source:string;updated:string;reference?:string}
type SnapshotCategory={id:string;label:string;total:number;points:SnapshotPoint[];breakdown?:{label:string;count:number}[]}
export type SnapshotAnalysis={at:string;radius:number;total:number;coverage:Coverage[];categories:SnapshotCategory[];sector?:WindSector;polygon?:SearchBoundary;population?:EnvironmentPopulation;terrain?:TerrainAnalysis}
export type SnapshotWeather={source:'Open-Meteo';received:string;position:Coordinate;current:Weather['current'];staleAtCapture:boolean}
export type IncidentSnapshot={
  id:string;at:string;label:string;location:Coordinate;address:string;layers:SnapshotLayer[];
  view?:MapSnapshotView;weather?:SnapshotWeather;analysis?:SnapshotAnalysis;planning?:PlanningReading[];
}

const samePosition=(a:Coordinate,b:Coordinate)=>a[0]===b[0]&&a[1]===b[1]
const limitText=(value:string)=>value.slice(0,250)
export function createSnapshot(incident:Incident,context:{
  id:string;at:string;label:string;config:Config;view?:MapSnapshotView;weather:Weather|null;analysis:Analysis|null;
}):IncidentSnapshot{
  const {id,at,label,config,view,weather,analysis}=context
  const visibleLayers=config.layers.filter(layer=>layer.base?layer.id===config.baseline:layer.active).slice(0,9)
  const snapshot:IncidentSnapshot={
    id,at,label:label.trim().slice(0,120),location:[...incident.location],address:incident.address.slice(0,300),
    layers:visibleLayers.map(layer=>({
      id:layer.id,name:layer.name,source:layer.credit,opacity:layer.opacity,base:!!layer.base,...(layer.license?{license:layer.license}:{}),
    })),
    ...(view?{view:{...view,position:[...view.position] as Coordinate}}:{}),
  }
  if(weather&&samePosition(weather.position,incident.location)){
    snapshot.weather={source:'Open-Meteo',received:weather.received,position:[...weather.position],current:{...weather.current},staleAtCapture:isStale(weather.current,Date.parse(at))}
  }
  if(analysis&&samePosition(analysis.center,incident.location)){
    if(analysis.planning)snapshot.planning=[structuredClone(analysis.planning)]
    const {attention,context:groups}=summarizeEnvironment(analysis)
    snapshot.analysis={
      at:analysis.at,radius:analysis.radius,total:analysis.results.length,
      coverage:analysis.coverage.map(source=>({...source,source:limitText(source.source),status:limitText(source.status)})),
      ...(analysis.population?{population:structuredClone(analysis.population)}:{}),
      ...(analysis.terrain?{terrain:structuredClone(analysis.terrain)}:{}),
      ...(analysis.sector?{sector:{...analysis.sector}}:{}),
      ...(analysis.polygon?{polygon:structuredClone(analysis.polygon)}:{}),
      categories:[...attention,...groups].filter(group=>group.objects.length).map(group=>({
        id:group.id,label:group.label,total:group.objects.length,
        ...(analysis.population?{breakdown:classificationCounts(group.objects).slice(0,100)}:{}),
        points:group.objects.slice(0,pointsPerCategory).map(item=>({
          position:[...item.position],meters:item.meters,type:limitText(environmentObjectType(item)),name:limitText(item.name),
          source:limitText(item.source),updated:limitText(item.updated),...(item.reference?{reference:limitText(item.reference)}:{}),
        })),
      })),
    }
  }
  return snapshot
}

export function recordSnapshot(incident:Incident,snapshot:IncidentSnapshot,logId:string,includeAnalysisInLog=false):Incident{
  const saved=incident.snapshots??[]
  if(saved.length>=snapshotLimit||saved.some(item=>item.id===snapshot.id)||!samePosition(incident.location,snapshot.location))return incident
  const label=snapshot.label?'Bronmomentopname vastgelegd · '+snapshot.label:'Bronmomentopname vastgelegd'
  return {...incident,snapshots:[...saved,snapshot],log:[...incident.log,{
    id:logId,at:snapshot.at,category:'Waarneming',text:includeAnalysisInLog&&snapshot.analysis&&(snapshot.analysis.population||snapshot.analysis.terrain||snapshot.planning)?[label,snapshotRange(snapshot.analysis),
      ...(snapshot.planning??[]).map(planningBrief),...environmentLogLines(snapshot.analysis)].join('\n').slice(0,40_000):label,snapshotId:snapshot.id,
  }]}
}
export function recordPlanningReading(incident:Incident,snapshot:IncidentSnapshot,reading:PlanningReading,logId:string,existingId?:string):Incident{
  const saved=incident.snapshots??[]
  const existing=existingId?saved.find(item=>item.id===existingId):undefined
  if(incident.status==='Afgesloten'||!samePosition(incident.location,snapshot.location)||
    (existingId?!existing||(existing.planning?.length??0)>=4:saved.length>=snapshotLimit))return incident
  if(existing?.planning?.some(item=>item.at===reading.at&&samePosition(item.position,reading.position)))return incident
  const next={...(existing??snapshot),planning:[...(existing?.planning??[]),structuredClone(reading)]}
  return {...incident,snapshots:existing?saved.map(item=>item.id===existing.id?next:item):[...saved,next],
    log:[...incident.log,{id:logId,at:snapshot.at,category:'Waarneming',text:'Planologische informatie vastgelegd · '+planningBrief(reading),snapshotId:next.id}]}
}

function environmentLogLines(analysis:SnapshotAnalysis){
  const categories=analysis.categories.map(group=>group.label+' · '+group.total+(group.breakdown?.length?
    ' ('+group.breakdown.map(row=>row.label+' '+row.count).join(', ')+')':''))
  const sources=analysis.coverage.filter(source=>source.coverage!=='map-only'&&source.coverage!=='skipped').map(source=>source.source+' · '+source.status)
  return [populationLine(analysis.population),...(analysis.terrain?terrainSummaryLines(analysis.terrain):[]),...categories,...sources].filter(Boolean)
}

export function snapshotWind(weather:SnapshotWeather){
  return weather.current.speed+' km/u uit '+compass(weather.current.direction)+' naar '+compass(downwind(weather.current.direction))
}
export const savedPointCount=(analysis:SnapshotAnalysis)=>analysis.categories.reduce((total,group)=>total+group.points.length,0)
export const snapshotRange=(analysis:SnapshotAnalysis)=>analysis.polygon?describeAnalysisArea(analysis):
  analysis.radius+' m'+(analysis.sector?' · '+(analysis.sector.mode==='upwind'?'indicatieve herkomst':'indicatieve benedenwindse richting')+' '+compass(analysis.sector.direction)+' · '+analysis.sector.angle+'°':' · cirkel')
export function snapshotAnalysisSummary(analysis:SnapshotAnalysis){
  const searched=analysis.coverage.some(source=>source.coverage==='returned'||source.coverage==='partial')
  const skipped=analysis.coverage.some(source=>source.coverage==='skipped')?' · bronselectie beperkt door gebruiker':''
  const population=populationLine(analysis.population)
  if(!analysis.total&&!searched)return 'Geen bruikbare bronselectie vastgelegd.'+skipped+(population?' · '+population:'')
  const count=savedPointCount(analysis)
  const result=analysis.total?`${analysis.total} ${analysis.total===1?'resultaat':'resultaten'} in de bronselectie · ${count} ${count===1?'kaartpunt':'kaartpunten'} bewaard`
    :'Geen resultaten ontvangen uit de bevraagde bronnen'
  const limited=analysis.coverage.some(source=>source.coverage==='partial'||source.coverage==='unavailable')?' · beperkte brondekking':''
  return result+limited+skipped+(population?' · '+population:'')+(analysis.terrain?' · '+terrainIncidentSummary(analysis.terrain):'')
}

export function snapshotGeo(snapshot:IncidentSnapshot){
  const metadata={snapshotId:snapshot.id,snapshotAt:snapshot.at,snapshotLabel:snapshot.label}
  const features:Record<string,unknown>[]=[{
    type:'Feature',geometry:{type:'Point',coordinates:snapshot.location},properties:{...metadata,kind:'Incidentlocatie bij vastleggen',address:snapshot.address},
  }]
  for(const planning of snapshot.planning??[])features.push({type:'Feature',geometry:{type:'Point',coordinates:planning.position},
    properties:{...metadata,kind:'Planologische puntbevraging',planning,planningWarning}})
  const analysis=snapshot.analysis
  if(analysis){
    features.push({type:'Feature',geometry:analysisBoundary(snapshot.location,analysis.radius,analysis.sector,analysis.polygon),
      properties:{...metadata,kind:'Onderzoeksgebied',analysisAt:analysis.at,radius:analysis.radius,sector:analysis.sector,coverage:analysis.coverage,
        population:analysis.population,terrain:analysis.terrain,categories:analysis.categories.map(({id,label,total,breakdown})=>({id,label,total,breakdown})),
        totalResults:analysis.total,storedPoints:savedPointCount(analysis)}})
    for(const category of analysis.categories)for(const {position,...properties} of category.points){
      features.push({type:'Feature',geometry:{type:'Point',coordinates:position},properties:{...metadata,...properties,category:category.label,kind:'Vastgelegd kaartpunt'}})
    }
  }
  return {type:'FeatureCollection',features}
}

const object=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const text=(value:unknown,max=250):value is string=>typeof value==='string'&&value.length<=max
const number=(value:unknown,min:number,max:number):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max
const timestamp=(value:unknown)=>text(value,40)&&Number.isFinite(Date.parse(value))
const point=(value:unknown):value is Coordinate=>Array.isArray(value)&&value.length===2&&number(value[0],-180,180)&&number(value[1],-90,90)
const id=(value:unknown):value is string=>text(value,120)&&/^[\w-]+$/.test(value)
const rows=(value:unknown,max:number,check:(row:Record<string,unknown>)=>boolean)=>Array.isArray(value)&&value.length<=max&&value.every(row=>object(row)&&check(row))
const optionalText=(value:unknown)=>value===undefined||text(value)
const numericFields=(value:Record<string,unknown>,fields:string[])=>fields.every(field=>typeof value[field]==='number'&&Number.isFinite(value[field]))

function validEnvironmentPopulation(value:unknown){
  if(!object(value))return false
  if(value.status==='unavailable')return text(value.message)
  const {fields}=value
  return value.status==='available'&&number(value.year,2000,2100)&&Number.isInteger(value.year)&&
    (value.resolution===100||value.resolution===500)&&timestamp(value.at)&&typeof value.cached==='boolean'&&typeof value.partial==='boolean'&&
    number(value.bag,0,6000)&&number(value.areaWeighted,0,6000)&&Number.isInteger(value.bag)&&Number.isInteger(value.areaWeighted)&&
    rows(fields,fieldKeys.length,field=>fieldKeys.some(key=>key===field.key)&&
      (field.estimate===null||number(field.estimate,0,100_000_000))&&number(field.coverage,0,1))&&
    Array.isArray(fields)&&new Set(fields.map(field=>field.key)).size===fieldKeys.length
}

export function validSnapshot(value:unknown):value is IncidentSnapshot{
  if(!object(value)||!id(value.id)||!timestamp(value.at)||!text(value.label,120)||!point(value.location)||!text(value.address,300)||
    !rows(value.layers,9,layer=>id(layer.id)&&text(layer.name)&&text(layer.source)&&typeof layer.base==='boolean'&&number(layer.opacity,0,1)&&optionalText(layer.license)))return false
  const {view,weather,analysis}=value
  if(value.planning!==undefined&&(!Array.isArray(value.planning)||value.planning.length>4||!value.planning.every(validPlanningReading)))return false
  if(view!==undefined&&(!object(view)||!point(view.position)||!number(view.zoom,0,30)||!number(view.rotation,-Math.PI*2,Math.PI*2)))return false
  if(weather!==undefined&&(!object(weather)||weather.source!=='Open-Meteo'||!timestamp(weather.received)||!point(weather.position)||
    !samePosition(weather.position,value.location)||typeof weather.staleAtCapture!=='boolean'||!object(weather.current)||!timestamp(weather.current.at)||
    !numericFields(weather.current,['speed','gust','direction','temperature','rain','humidity'])))return false
  if(analysis===undefined)return true
  if(!object(analysis)||!timestamp(analysis.at)||!number(analysis.radius,10,20_000)||!number(analysis.total,0,resultLimit)||!Number.isInteger(analysis.total)||
    analysis.population!==undefined&&!validEnvironmentPopulation(analysis.population))return false
  const {terrain}=analysis
  if(terrain!==undefined&&(!object(terrain)||!['success','partial','empty','outside','unavailable'].some(state=>state===terrain.state)||
    !number(terrain.overlapM2,0,2e9)||terrain.at!==undefined&&!timestamp(terrain.at)||terrain.cached!==undefined&&typeof terrain.cached!=='boolean'||
    !rows(terrain.rows,1440,row=>text(row.name)&&number(row.polygons,1,1440)&&Number.isInteger(row.polygons)&&number(row.m2,0,2e9)&&
      number(row.percent,0,100)&&typeof row.atIncident==='boolean'&&Array.isArray(row.types)&&row.types.length<=250&&row.types.every(type=>text(type,401))&&
      Array.isArray(row.statuses)&&row.statuses.length<=terrainStatuses.length&&row.statuses.every(status=>terrainStatuses.some(value=>value===status)))))return false
  if(analysis.polygon!==undefined){
    if(analysis.sector!==undefined)return false
    try{if(readSearchBoundary(analysis.polygon,value.location).radius!==analysis.radius)return false}catch{return false}
  }
  const counts=new Map<string,number>()
  const validCategories=rows(analysis.categories,categoryLimit,group=>{
    if(!id(group.id)||counts.has(group.id)||!text(group.label)||!number(group.total,1,resultLimit)||!Number.isInteger(group.total)||
      group.breakdown!==undefined&&!rows(group.breakdown,100,row=>text(row.label)&&number(row.count,1,Number(group.total))&&Number.isInteger(row.count))||
      !rows(group.points,pointsPerCategory,p=>point(p.position)&&number(p.meters,0,25_000)&&text(p.type)&&text(p.name)&&text(p.source)&&text(p.updated)&&optionalText(p.reference))||
      !Array.isArray(group.points)||group.points.length!==Math.min(group.total,pointsPerCategory))return false
    counts.set(group.id,group.total)
    return true
  })
  const {sector}=analysis
  return validCategories&&[...counts.values()].reduce((sum,count)=>sum+count,0)===analysis.total&&
    rows(analysis.coverage,110,s=>id(s.layerId)&&text(s.source)&&text(s.status)&&optionalText(s.updated)&&['returned','partial','unavailable','skipped','map-only'].some(status=>status===s.coverage))&&
    (sector===undefined||object(sector)&&(sector.mode==='upwind'||sector.mode==='downwind')&&number(sector.direction,0,360)&&number(sector.angle,1,360)&&timestamp(sector.weatherAt))
}
