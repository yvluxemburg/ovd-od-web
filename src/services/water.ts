import type {Coordinate} from '../config'
import {distance,ring} from '../features/geometry'
import {json,query} from './network'

const endpoint='https://geo.rijkswaterstaat.nl/services/ogc/hws/DDAPI20/ows'
const crs='urn:ogc:def:crs:OGC::CRS84'
const limit=150
const acceptedQuality=new Set(['00','10','20','25','30','40'])
export const waterKinds={WATHTE:'Waterhoogte',Q:'Afvoer (debiet)'} as const
export type WaterKind=keyof typeof waterKinds
export type WaterReading={
  key:string; name:string; code:string; position:Coordinate; meters:number; value:number|null;
  unit:string; datum:string; at:string|null; quality:string; status:string; description:string;
}
export type WaterResult={
  center:Coordinate; radius:number; kind:WaterKind; fetchedAt:string;
  readings:WaterReading[]; limited:boolean;
}
type Feature={geometry?:{type?:unknown;coordinates?:unknown[]};properties?:Record<string,unknown>}
const str=(v:unknown)=>typeof v==='string'?v.trim():''
export function normalizeWaterReading(f:Feature,center:Coordinate,radius:number,kind:WaterKind):WaterReading|null{
  const p=f.properties??{}
  const [lon,lat]=f.geometry?.coordinates??[]
  if(f.geometry?.type!=='Point'||typeof lon!=='number'||typeof lat!=='number'
    ||!Number.isFinite(lon)||!Number.isFinite(lat)||Math.abs(lon)>180||Math.abs(lat)>90||p.GROOTHEIDCODE!==kind)return null
  const position:Coordinate=[lon,lat]
  const meters=distance(center,position)
  const code=str(p.CODE), name=str(p.NAAM)||code
  if(meters>radius||!name||!code)return null
  const quality=str(p.KWALITEITSWAARDE_CODE)
  const rawTime=str(p.TIJDSTIP_LAATSTE_METING)
  const at=/(?:Z|[+-]\d{2}:\d{2})$/i.test(rawTime)&&Number.isFinite(Date.parse(rawTime))?rawTime:null
  const rawValue=p.WAARDE_LAATSTE_METING
  const unit=str(p.EENHEIDCODE)
  const datum=str(p.HOEDANIGHEIDCODE)
  const value=typeof rawValue==='number'&&Number.isFinite(rawValue)&&Math.abs(rawValue)<999999999&&acceptedQuality.has(quality)&&!!unit&&!!at?rawValue:null
  return {key:[code,unit,datum,...position].join('|'),name,code,position,meters,value,unit,datum,at,quality,
    status:str(p.STATUSWAARDE),description:str(p.PARAMETER_WAT_OMSCHRIJVING)}
}
export function waterFreshness(at:string|null,now=Date.now()){
  const age=at?now-Date.parse(at):NaN
  if(!Number.isFinite(age)||age < -10*60_000)return 'invalid'
  return age>2*3600_000?'stale':'recent'
}
export async function fetchWater(center:Coordinate,radius:number,kind:WaterKind,signal:AbortSignal):Promise<WaterResult>{
  if(!Number.isFinite(radius)||radius<1000||radius>50000)throw Error('Ongeldige onderzoeksafstand.')
  const circle=ring(center,radius)
  const xs=circle.map(p=>p[0]),ys=circle.map(p=>p[1])
  const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)].map(v=>v.toFixed(5))
  const url=query(endpoint,{service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:'locatiesmetlaatstewaarneming',
    outputFormat:'application/json',srsName:crs,count:limit,
    CQL_FILTER:"GROOTHEIDCODE='"+kind+"' AND COMPARTIMENTCODE='OW' AND BBOX(GEOMETRY,"+bounds.join(',')+",'"+crs+"')",
    sortBy:'TIJDSTIP_LAATSTE_METING D'})
  const result=await json<{type?:string;features?:Feature[];numberMatched?:number}>(url,signal)
  if(result.type!=='FeatureCollection'||!Array.isArray(result.features))throw Error('Onverwacht antwoord van Rijkswaterstaat.')
  const unique=new Map<string,WaterReading>()
  for(const feature of result.features.slice(0,limit)){
    const row=normalizeWaterReading(feature,center,radius,kind)
    if(!row)continue
    const previous=unique.get(row.key)
    if(!previous||Date.parse(row.at??'')>(previous.at?Date.parse(previous.at):-Infinity))unique.set(row.key,row)
  }
  return {center,radius,kind,fetchedAt:new Date().toISOString(),readings:[...unique.values()].sort((a,b)=>a.meters-b.meters),
    limited:result.features.length>=limit||Number(result.numberMatched)>result.features.length}
}

