import GeoJSON,{type GeoJSONGeometry} from 'ol/format/GeoJSON'
import {fromLonLat,toLonLat} from 'ol/proj'
import type {Coordinate} from '../config'
import {distance,ring} from '../features/geometry'
import {boundaryNames,waterboards} from './boundaries'
import {json,query} from './network'
import {observeSource} from './sourceStatus'
import {fetchWater,waterKinds,type WaterReading} from './water'

export const surfaceWaterSource='https://www.pdok.nl/ogc-webservices/-/article/waterschappen-oppervlaktewateren-imwa'
export const waterworksSource='https://www.pdok.nl/ogc-apis/-/article/waterschappen-kunstwerken-imwa'
export const waterinfoSource='https://waterinfo.rws.nl/'
export const surfaceWaterCollections='https://api.pdok.nl/hwh/waterschappen-oppervlaktewateren-imwa/ogc/v1/collections'
const works='https://api.pdok.nl/hwh/waterschappen-kunstwerken-imwa/ogc/v2/collections'
export const waterObjectSources=[
  ['waterdeel','Waterdelen','Waterdeel','water',surfaceWaterCollections,surfaceWaterSource],
  ['oppervlaktewaterlichaam','Oppervlaktewaterlichamen','Oppervlaktewaterlichaam','water',surfaceWaterCollections,surfaceWaterSource],
  ['gemaal','Gemalen','Gemaal','works',works,waterworksSource],
  ['stuw','Stuwen','Stuw','works',works,waterworksSource],
  ['sluis','Sluizen','Sluis','works',works,waterworksSource],
  ['duiker','Duikers','Duiker','works',works,waterworksSource],
] as const
export const waterIncidentMeasurements=['WATHTE','Q'] as const
const limit=100
const format=new GeoJSON()
const projection={dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'}
type Feature={id?:string|number; geometry?:GeoJSONGeometry; properties?:Record<string,unknown>}
type GroupKind='water'|'works'|'measurement'
type WaterObject={
  key:string; name:string; code:string; position:Coordinate; meters:number;
  manager?:string; registered?:string; status?:string; geometry?:GeoJSONGeometry; reading?:WaterReading;
}
type WaterGroup={
  id:string; label:string; kind:GroupKind; source:string; url:string;
  coverage:'returned'|'partial'|'unavailable'; objects:WaterObject[]
}
export type WaterIncident={
  center:Coordinate; radius:number; measurementRadius:number; at:string;
  waterboard:string[]|null; groups:WaterGroup[]
}
export type WaterOverlay={result:WaterIncident; focus:WaterObject|null}
const str=(v:unknown)=>typeof v==='string'?v.trim():''

function normalize(feature:Feature,id:string,label:string,center:Coordinate,radius:number):WaterObject|null{
  if(!feature.geometry)return null
  const origin=fromLonLat(center)
  const geometry=format.readGeometry(feature.geometry,projection)
  if(!geometry)throw Error('Ongeldige watergeometrie')
  const coordinate=geometry.intersectsCoordinate(origin)?origin:geometry.getClosestPoint(origin)
  const position=toLonLat(coordinate) as Coordinate
  if(!position.every(Number.isFinite))return null
  const meters=distance(center,position)
  if(!Number.isFinite(meters)||meters>radius)return null
  const p=feature.properties??{}
  const code=str(p.code)
  const registered=str(p.tijdstipregistratie)
  return {key:id+':'+(feature.id??(str(p.nen3610id)||str(p.guid)||[code,...position].join('|'))),
    name:str(p.naam)||str(p.bgtplustypewater)||str(p.bgttypewater)||label,code,position,meters,
    manager:str(p.waterbeheerder),registered:Number.isFinite(Date.parse(registered))?registered:undefined,
    status:str(p.statusobject),geometry:feature.geometry}
}

export async function fetchWaterIncident(center:Coordinate,radius:number,signal:AbortSignal):Promise<WaterIncident>{
  if(!Number.isFinite(radius)||radius<250||radius>5000)throw Error('Ongeldige onderzoeksafstand.')
  const circle=ring(center,radius)
  const xs=circle.map(p=>p[0]),ys=circle.map(p=>p[1])
  const bbox=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].join(',')
  const measurementRadius=Math.max(radius,10000)
  const [waterboard,groups]=await Promise.all([
    boundaryNames(center,waterboards,'waterschap','naam',signal,'water-analysis:waterboard').catch(()=>null),
    Promise.all([
      ...waterObjectSources.map(async ([id,label,singular,kind,base,url]):Promise<WaterGroup>=>{
        const group={id,label,kind,url,source:'Waterschappen · PDOK'}
        return observeSource('water-analysis:'+id,signal,async():Promise<WaterGroup>=>{
          const response=await json<{type?:string;features?:Feature[];numberMatched?:number;links?:{rel?:string}[]}>(
            query(base+'/'+id+'/items',{f:'json',bbox,limit}),signal)
          if(response.type!=='FeatureCollection'||!Array.isArray(response.features))throw Error('Ongeldig bronantwoord')
          let partial=response.features.length>limit||Number(response.numberMatched)>response.features.length||response.links?.some(link=>link.rel==='next')
            ||(response.numberMatched==null&&response.features.length>=limit)
          const objects=new Map<string,WaterObject>()
          for(const feature of response.features.slice(0,limit)){
            try{
              const item=normalize(feature,id,singular,center,radius)
              if(item)objects.set(item.key,item)
              if(!feature.geometry)partial=true
            }catch{partial=true}
          }
          return {...group,coverage:partial?'partial':'returned',objects:[...objects.values()].sort((a,b)=>a.meters-b.meters)}
        },result=>result.coverage==='partial'?'partial':result.objects.length?'success':'empty')
          .catch(()=>({...group,coverage:'unavailable',objects:[]}))
      }),
      ...waterIncidentMeasurements.map(async (id):Promise<WaterGroup>=>{
        const group={id,label:waterKinds[id],kind:'measurement' as const,url:waterinfoSource,source:'Rijkswaterstaat WaterWebservices'}
        try{
          const result=await observeSource('water-analysis:'+id,signal,()=>fetchWater(center,measurementRadius,id,signal),
            result=>result.limited?'partial':result.readings.length?'success':'empty')
          return {...group,coverage:result.limited?'partial':'returned',objects:result.readings.map(reading=>({
            key:id+':'+reading.key,code:reading.code,name:reading.name,position:reading.position,meters:reading.meters,reading,
          }))}
        }catch{return {...group,coverage:'unavailable',objects:[]}}
      }),
    ]),
  ])
  signal.throwIfAborted()
  return {center,radius,measurementRadius,at:new Date().toISOString(),waterboard,groups}
}
