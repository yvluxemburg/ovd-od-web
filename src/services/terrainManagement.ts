import type {GeoJSONFeature} from 'ol/format/GeoJSON'
import type {Coordinate} from '../config'
import type {AreaGeometry} from '../features/researchArea'
import {fetchBounded,query,ResponseTooLarge} from './network'
import {recordSource} from './sourceStatus'

export const terrainId='terrain-managers'
export const terrainService='https://gis.provincie-utrecht.nl/server/rest/services/Natuur/n01_2_2_natuur_beheer/MapServer/1'
export const terrainCredit='Provincie Utrecht – SNL'
export const terrainNote='Deze kaartlaag is gebaseerd op beschikbare SNL-beheerregistraties. Niet alle natuurterreinen en particuliere landgoederen zijn hierin opgenomen. De geregistreerde beheerder is niet noodzakelijk de juridische grondeigenaar of de feitelijke uitvoerder van het terreinbeheer.'
export const terrainStatuses=['Actief','Verlopen','Toekomstig','Onbekend'] as const
export type TerrainStatus=typeof terrainStatuses[number]
export type TerrainFilters={managers:string[];activeOnly:boolean}
export type TerrainRecord={manager:string;province:string;source:string;sourceUrl:string;type:string;scheme:string;start:string;end:string;updated:string;status:TerrainStatus}
export type TerrainPolygon={id:number;record:TerrainRecord;geometry:AreaGeometry}
type ArcPage={features?:GeoJSONFeature[];exceededTransferLimit?:boolean;properties?:{exceededTransferLimit?:boolean};error?:unknown}
const fields='objectid,naam_beheerder,regeling,begindatum,einddatum,mutatiedatum,beheertype,beheertype_omschrijving'
const request=(args:Record<string,string|number>)=>query(terrainService+'/query',args)
const read=async <T>(url:string,signal:AbortSignal,bytes=2_000_000)=>JSON.parse(await fetchBounded(url,signal,bytes,0)) as T
const sqlText=(value:string)=>"'"+value.replaceAll("'","''")+"'"
const text=(value:unknown)=>typeof value==='string'?value.trim().slice(0,200):''
const date=(value:unknown)=>typeof value==='number'&&Number.isFinite(value)&&Math.abs(value)<8.64e15?new Date(value).toISOString().slice(0,10):''
const today=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Amsterdam'}).format(new Date())
export function terrainStatus(start:string,end:string,day=today()):TerrainStatus{
  if(start&&end&&start>end)return 'Onbekend'
  if(end&&end<day)return 'Verlopen'
  if(start&&start>day)return 'Toekomstig'
  return start&&end?'Actief':'Onbekend'
}
export const isTerrainLayer=(layer:{id:string;url?:string;protocol?:string})=>
  layer.id===terrainId&&layer.url===terrainService&&layer.protocol==='ArcGIS MapServer'
export function includeTerrain(record:TerrainRecord,filters?:TerrainFilters){
  return (!filters?.activeOnly||terrainStatus(record.start,record.end)==='Actief')&&
    (!filters?.managers.length||filters.managers.includes(record.manager))
}
function normalize(feature:GeoJSONFeature):TerrainPolygon|undefined{
  const p=feature.properties,geometry=feature.geometry
  if(!p||!geometry||!['Polygon','MultiPolygon'].includes(geometry.type))return
  const id=p.objectid??feature.id,manager=text(p.naam_beheerder)
  if(!Number.isSafeInteger(id)||!manager)return
  const start=date(p.begindatum),end=date(p.einddatum)
  return {id:Number(id),geometry:geometry as AreaGeometry,record:{manager,province:'Utrecht',source:terrainCredit,sourceUrl:terrainService,
    type:[text(p.beheertype),text(p.beheertype_omschrijving)].filter(Boolean).join(' · '),scheme:text(p.regeling),
    start,end,updated:date(p.mutatiedatum),status:terrainStatus(start,end)}}
}
export function terrainFields(record:TerrainRecord,m2:number){
  const number=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2})
  const localized=(value:string)=>value?value.split('-').reverse().join('-'):'Onbekend'
  return [
    {label:'Natuurbeheertype',value:record.type||'Onbekend'},
    {label:'Oppervlakte beheerpolygoon',value:number.format(m2/10_000)+' ha · '+number.format(m2)+' m²'},
    {label:'Beheerovereenkomst · regeling',value:record.scheme||'Onbekend'},
    {label:'Begindatum',value:localized(record.start)},{label:'Einddatum',value:localized(record.end)},
    {label:'Status volgens brondatums',value:terrainStatus(record.start,record.end)},
    {label:'Provincie',value:record.province},{label:'Databron',value:record.source},
    {label:'Laatste mutatie volgens bron',value:localized(record.updated)},
  ]
}
type TerrainBatch={polygons:TerrainPolygon[];partial:boolean;at:string;cached:boolean}
const cache=new Map<string,TerrainBatch>()
export async function fetchTerrain(bounds:number[],signal:AbortSignal,point?:Coordinate,managers:string[]=[]):Promise<TerrainBatch>{
  const where=managers.length&&managers.length<=25?'naam_beheerder IN ('+managers.map(sqlText).join(',')+')':'1=1'
  const key=JSON.stringify([point??bounds,!!point,where])
  const previous=cache.get(key)
  if(previous&&Date.now()-Date.parse(previous.at)<300_000)return {...previous,cached:true}
  const base={f:'geojson',where,geometry:(point??bounds).join(','),geometryType:point?'esriGeometryPoint':'esriGeometryEnvelope',
    inSR:4326,outSR:4326,spatialRel:'esriSpatialRelIntersects',outFields:fields,returnGeometry:'true',orderByFields:'objectid'}
  const records=new Map<number,TerrainPolygon>()
  let offset=0,limit=120,partial=false
  for(let page=0;page<12;page++){
    signal.throwIfAborted()
    let response:ArcPage
    try{response=await read(request({...base,resultOffset:offset,resultRecordCount:limit}),signal)}
    catch(error){
      signal.throwIfAborted()
      if(error instanceof ResponseTooLarge&&limit!==20){limit=20;page--;continue}
      if(!offset)throw error
      partial=true;break
    }
    if(response.error||!Array.isArray(response.features)){
      if(!offset)throw Error('Provinciale SNL-query niet beschikbaar.')
      partial=true;break
    }
    for(const feature of response.features){
      const polygon=normalize(feature)
      if(polygon)records.set(polygon.id,polygon)
      else if(text(feature.properties?.naam_beheerder))partial=true
    }
    offset+=response.features.length
    const more=!!(response.exceededTransferLimit||response.properties?.exceededTransferLimit)||response.features.length>=limit
    if(!more)break
    if(!response.features.length||page===11){partial=true;break}
  }
  const value={polygons:[...records.values()],partial,at:new Date().toISOString(),cached:false}
  if(!partial){if(cache.size>=8)cache.delete(cache.keys().next().value!);cache.set(key,value)}
  return value
}

type ManagerStyle={name:string;color?:string}
let managerStyles:ManagerStyle[]|undefined
export function terrainColor(name:string){
  let hash=0
  for(const char of name)hash=(Math.imul(31,hash)+char.charCodeAt(0))|0
  return 'hsl('+((hash>>>0)%360)+' 67% 46%)'
}
export async function loadTerrainLegend(signal:AbortSignal){
  if(managerStyles)return managerStyles
  const metadata=await read<{drawingInfo?:{renderer?:{uniqueValueInfos?:{value?:unknown;symbol?:{color?:number[]}}[]}}}>(query(terrainService,{f:'json'}),signal)
  const entries=metadata.drawingInfo?.renderer?.uniqueValueInfos
  if(!Array.isArray(entries))throw Error('Provinciale legenda is niet beschikbaar.')
  const styles=entries.flatMap(entry=>{
    const name=text(entry.value),rgb=entry.symbol?.color?.slice(0,3)
    return name?[{name,color:rgb?.length===3&&rgb.every(n=>Number.isInteger(n)&&n>=0&&n<=255)?'rgb('+rgb.join(',')+')':undefined}]:[]
  })
  const names=await read<{features?:{attributes:{naam_beheerder?:unknown}}[]}>(request({
    f:'json',where:'1=1',outFields:'naam_beheerder',returnDistinctValues:'true',returnGeometry:'false',orderByFields:'naam_beheerder',resultRecordCount:200,
  }),signal)
  const all=new Map<string,ManagerStyle>(styles.map(style=>[style.name,style]))
  for(const entry of names.features??[]){
    const name=text(entry.attributes?.naam_beheerder)
    if(name&&!all.has(name))all.set(name,{name})
  }
  managerStyles=[...all.values()].sort((a,b)=>a.name.localeCompare(b.name,'nl'))
  return managerStyles
}
export async function searchTerrain(term:string,signal:AbortSignal){
  const value=term.trim()
  if(!/^[\p{L}\p{M}\p{N}\s.,&()'’\-]{3,100}$/u.test(value))return []
  const like="UPPER(naam_beheerder) LIKE '%"+value.toUpperCase().replaceAll("'","''")+"%'"
  const startedAt=Date.now()
  try{
    const data=await read<{features?:{attributes:{naam_beheerder?:unknown}}[];error?:unknown}>(request({
      f:'json',where:like,outFields:'naam_beheerder',returnDistinctValues:'true',returnGeometry:'false',orderByFields:'naam_beheerder',resultRecordCount:8,
    }),signal)
    if(!Array.isArray(data.features)||data.error)throw Error('SNL-zoekopdracht niet beschikbaar.')
    const results=await Promise.all(data.features.map(async ({attributes})=>{
      const name=text(attributes.naam_beheerder)
      const extent=await read<{extent?:{xmin:number;ymin:number;xmax:number;ymax:number}}>(request({
        f:'json',where:'naam_beheerder = '+sqlText(name),returnExtentOnly:'true',outSR:4326,
      }),signal)
      if(!extent.extent)return
      const {xmin,ymin,xmax,ymax}=extent.extent
      if(![xmin,ymin,xmax,ymax].every(Number.isFinite)||xmin>xmax||ymin>ymax)return
      return {label:name+' · SNL',coordinate:[(xmin+xmax)/2,(ymin+ymax)/2] as Coordinate,bounds:[xmin,ymin,xmax,ymax],terrainManager:name}
    }))
    recordSource('map:'+terrainId,results.some(Boolean)?'success':'empty',{startedAt})
    return results.flatMap(result=>result?[result]:[])
  }catch(error){if(!signal.aborted)recordSource('map:'+terrainId,'failure',{startedAt});throw error}
}

let province:AreaGeometry|undefined
export async function terrainProvince(signal:AbortSignal){
  if(province)return province
  const data=await read<{features?:GeoJSONFeature[]}>(
    'https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/provinciegebied/items?naam=Utrecht&limit=1',signal)
  const record=data.features?.find(item=>item.properties?.naam==='Utrecht')
  if(record?.geometry?.type!=='Polygon'&&record?.geometry?.type!=='MultiPolygon')throw Error('Provinciegrens Utrecht niet beschikbaar.')
  province=record.geometry
  return province
}
