import polygonClipping,{type MultiPolygon} from 'polygon-clipping'
import {booleanIntersects} from '@turf/boolean-intersects'
import type {Coordinate} from '../config'
import {fetchTerrain,terrainCredit,terrainId,terrainNote,terrainProvince,type TerrainPolygon,type TerrainStatus} from '../services/terrainManagement'
import {recordSource} from '../services/sourceStatus'
import type {AreaGeometry} from './researchArea'
import {toRD} from './geometry'
import {areaOf} from './population/scenarios'

export type TerrainSummary={name:string;polygons:number;m2:number;percent:number;types:string[];statuses:TerrainStatus[];atIncident:boolean}
export type TerrainAnalysis={rows:TerrainSummary[];overlapM2:number;state:'success'|'partial'|'empty'|'outside'|'unavailable';at?:string;cached?:boolean}
const areaLabel=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2})
export function terrainSummaryLines(result:TerrainAnalysis){
  return ['Terreinbeheerders · '+terrainCredit,terrainStateText(result),...result.rows.map(row=>[
    row.name,row.polygons+' polygonen',areaLabel.format(row.m2/10_000)+' ha',areaLabel.format(row.percent)+'% van zoekgebied',
    row.types.join(', ')||'Beheertype onbekend',row.statuses.join(', '),row.atIncident?'Op incidentlocatie':'Geen geregistreerd vlak op incidentlocatie',
  ].join(' · ')),...(result.overlapM2>0?['Overlap tussen verschillende beheerders · '+areaLabel.format(result.overlapM2/10_000)+' ha']:[]),terrainNote]
}
export function terrainStateText(result:TerrainAnalysis){
  const status={success:'SNL-beheerregistraties gevonden.',partial:'Deelresultaat. Aantallen en oppervlakten kunnen onvolledig zijn.',
    empty:'Geen beheerregistratie aangetroffen.',outside:'Zoekgebied ligt buiten de Utrechtse dekking.',unavailable:'SNL-bron tijdelijk niet beschikbaar.'}
  return status[result.state]+(result.at?' '+(result.cached?'Uit sessiecache · opgehaald ':'Opgehaald ')+new Date(result.at).toLocaleString('nl-NL')+'.':'')
}
export function terrainIncidentSummary(result:TerrainAnalysis){
  const onSite=result.rows.filter(row=>row.atIncident).map(row=>row.name)
  return ['Terreinbeheerders · '+terrainStateText(result),...(
    result.rows.length?[result.rows.length+' beheerders in zoekgebied',onSite.length?
      'Op de incidentlocatie · '+onSite.slice(0,8).join(', ')+(onSite.length>8?' en '+(onSite.length-8)+' andere':''):
      'Geen registratie op de incidentlocatie in de ontvangen selectie']:[])].join(' · ')
}
const projectedRings=(geometry:AreaGeometry):MultiPolygon=>(geometry.type==='Polygon'?[geometry.coordinates]:geometry.coordinates)
  .map(polygon=>polygon.map(ring=>ring.map(point=>toRD([point[0],point[1]]))))
export const terrainArea=(geometry:AreaGeometry)=>areaOf(projectedRings(geometry))
export function calculateTerrain(area:AreaGeometry,incident:Coordinate,records:TerrainPolygon[]){
  const projected=projectedRings(area)
  const total=areaOf(projected)
  const groups=new Map<string,{parts:MultiPolygon[];types:Set<string>;statuses:Set<TerrainStatus>;atIncident:boolean}>()
  let partial=false
  for(const {record,geometry} of records){
    try{
      if(!booleanIntersects(area,geometry))continue
      const part=polygonClipping.intersection(projected,projectedRings(geometry))
      const atPoint=booleanIntersects(geometry,{type:'Point',coordinates:incident})
      if(!part.length&&!atPoint)continue
      const group=groups.get(record.manager)??{parts:[],types:new Set(),statuses:new Set(),atIncident:false}
      group.parts.push(part)
      if(record.type)group.types.add(record.type)
      group.statuses.add(record.status)
      group.atIncident||=atPoint
      groups.set(record.manager,group)
    }catch{partial=true}
  }
  const rows:TerrainSummary[]=[]
  let seen:MultiPolygon=[],overlaps:MultiPolygon=[]
  for(const [name,group] of groups){
    try{
      const union=polygonClipping.union(group.parts[0],...group.parts.slice(1))
      const m2=areaOf(union)
      if(seen.length&&union.length){
        const intersection=polygonClipping.intersection(seen,union)
        if(intersection.length)overlaps=polygonClipping.union(overlaps,intersection)
      }
      seen=polygonClipping.union(seen,union)
      rows.push({name,polygons:group.parts.length,m2,percent:total>0?Math.min(100,m2/total*100):0,
        types:[...group.types].sort(),statuses:[...group.statuses].sort(),atIncident:group.atIncident})
    }catch{partial=true}
  }
  return {rows:rows.sort((a,b)=>b.m2-a.m2||a.name.localeCompare(b.name,'nl')),overlapM2:areaOf(overlaps),partial}
}

export async function analyzeTerrain(area:AreaGeometry,incident:Coordinate,bounds:number[],signal:AbortSignal):Promise<TerrainAnalysis>{
  const startedAt=Date.now()
  try{
    const batch=await fetchTerrain(bounds,signal)
    const {rows,overlapM2,partial}=calculateTerrain(area,incident,batch.polygons)
    let state:TerrainAnalysis['state']=partial||batch.partial?'partial':rows.length?'success':'empty'
    if(state==='empty'){
      try{if(!booleanIntersects(area,await terrainProvince(signal)))state='outside'}
      catch{signal.throwIfAborted();state='partial'}
    }
    recordSource('analysis:'+terrainId,state==='outside'?'empty':state,batch.cached?{checkedAt:Date.parse(batch.at)}:{startedAt})
    return {rows,overlapM2,state,at:batch.at,cached:batch.cached}
  }catch{
    signal.throwIfAborted()
    recordSource('analysis:'+terrainId,'failure',{startedAt})
    return {rows:[],overlapM2:0,state:'unavailable'}
  }
}
