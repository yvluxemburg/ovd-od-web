import GeoJSON,{type GeoJSONGeometry} from 'ol/format/GeoJSON'
import type {Coordinate} from '../config'
import {fetchBounded,query} from './network'
import {observeSource} from './sourceStatus'
import {surfaceWaterCollections} from './waterIncident'

export const nationalWaterMetadata='https://data.overheid.nl/dataset/46137-waterkwaliteitsbeheer-rijk-2024-actualisatie-omgevingsregeling'
export const waterAuthorityGuidance='https://iplo.nl/thema/water/handreiking-lozingen/voordat-lozing-start-verandert/bevoegd-gezag-omgevingswet/bevoegd-gezag-lozingen/'
const national='https://geo.rijkswaterstaat.nl/services/ogc/gdr/omgevingswet/ows'
const bgt='https://api.pdok.nl/lv/bgt/ogc/v1/collections/waterdeel/items'
export const waterAuthoritySources=[
  ['water-point:bgt','BGT-waterdelen · Kadaster / PDOK',bgt,true],
  ['water-point:waterdeel','Waterdelen · Waterschappen / PDOK',surfaceWaterCollections+'/waterdeel/items',false],
  ['water-point:waterbody','Oppervlaktewaterlichamen · Waterschappen / PDOK',surfaceWaterCollections+'/oppervlaktewaterlichaam/items',false],
] as const
export const nationalWaterStatus=['water-point:national','Waterkwaliteitsbeheer Rijk · Rijkswaterstaat'] as const
const formatter=new GeoJSON()
const limit=40
type Feature={geometry?:GeoJSONGeometry;properties?:Record<string,unknown>}
type PointMatch={water:boolean; managers:string[]; complete:boolean}
export type WaterAuthority=
  |{status:'none'}|{status:'unavailable'}
  |{status:'national'|'regional'|'review'; managers:string[]; nationalChecked:boolean}

async function waterAtPoint(url:string,position:Coordinate,topography:boolean,signal:AbortSignal):Promise<PointMatch>{
  const [lon,lat]=position
  const delta=0.000015
  const endpoint=query(url,{bbox:[lon-delta,lat-delta,lon+delta,lat+delta].join(','),f:'json',limit})
  const data=JSON.parse(await fetchBounded(endpoint,signal,2_000_000,0)) as {
    type?:string;features?:Feature[];links?:{rel?:string}[];numberMatched?:number
  }
  if(data.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Ongeldig bronantwoord')
  let complete=!(data.features.length>limit||data.links?.some(link=>link.rel==='next')
    ||Number(data.numberMatched)>data.features.length||(data.numberMatched==null&&data.features.length>=limit))
  let water=false
  const managers=new Set<string>()
  for(const feature of data.features.slice(0,limit)){
    const shape=feature.geometry,p=feature.properties??{}
    if(!shape){complete=false;continue}
    if(shape.type!=='Polygon'&&shape.type!=='MultiPolygon')continue
    if(topography?(p.eind_registratie||p.termination_date||p.status!=='bestaand'||p.type==='greppel, droge sloot'):
      (p.eindregistratie||['historisch','gepland','vervallen'].includes(String(p.statusobject))))continue
    try{
      if(!formatter.readGeometry(shape)?.intersectsCoordinate(position))continue
    }catch{complete=false;continue}
    water=true
    const name=typeof p.waterbeheerder==='string'?p.waterbeheerder.trim():''
    if(name)managers.add(name)
  }
  return {water,managers:[...managers],complete}
}

async function nationalWaterAtPoint([lon,lat]:Coordinate,signal:AbortSignal){
  const filter='<fes:Filter xmlns:fes="http://www.opengis.net/fes/2.0" xmlns:gml="http://www.opengis.net/gml/3.2">'
    +'<fes:Intersects><fes:ValueReference>shape</fes:ValueReference><gml:Point srsName="urn:ogc:def:crs:OGC::CRS84">'
    +'<gml:pos>'+lon+' '+lat+'</gml:pos></gml:Point></fes:Intersects></fes:Filter>'
  const url=query(national,{SERVICE:'WFS',VERSION:'2.0.0',REQUEST:'GetFeature',
    TYPENAMES:'waterkwaliteitsbeheer_rijk',RESULTTYPE:'hits',FILTER:filter})
  const xml=new DOMParser().parseFromString(await fetchBounded(url,signal,50_000,0),'application/xml').documentElement
  const count=xml.getAttribute('numberMatched')
  if(xml.localName!=='FeatureCollection'||xml.namespaceURI!=='http://www.opengis.net/wfs/2.0'||count===null||!/^\d+$/.test(count)){
    throw Error('Ongeldig bronantwoord')
  }
  return Number(count)>0
}

export async function fetchWaterAuthority(position:Coordinate,signal:AbortSignal):Promise<WaterAuthority>{
  const [topography,waterdeel,waterbody]=await Promise.all(waterAuthoritySources.map(([id,,url,topography])=>
    observeSource(id,signal,()=>waterAtPoint(url,position,topography,signal),
      match=>!match.complete?'partial':match.water?'success':'empty').catch(()=>null),
  ))
  signal.throwIfAborted()
  if(!topography?.water&&!waterdeel?.water){
    return {status:topography?.complete&&waterdeel?.complete?'none':'unavailable'}
  }
  const regional=[waterdeel,waterbody]
  const managers=[...new Set(regional.flatMap(source=>source?.managers??[]))]
  const nationalMatch=await observeSource(nationalWaterStatus[0],signal,()=>nationalWaterAtPoint(position,signal),
    match=>match?'success':'empty').catch(()=>null)
  signal.throwIfAborted()
  if(nationalMatch)return {status:'national',managers,nationalChecked:true}
  const confirmed=managers.length===1&&regional.every(source=>source?.complete)
  const looksRegional=confirmed&&/^(?:(?:hoogheemraadschap|waterschap)\b|(?:wetterskip|hoogheemraad)\b)/i.test(managers[0])
  return {status:nationalMatch===false&&looksRegional?'regional':'review',managers,nationalChecked:nationalMatch!==null}
}
