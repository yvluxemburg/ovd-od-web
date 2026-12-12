import type {Coordinate} from '../../config'
import {fetchBounded,query} from '../../services/network'
import {observeSource} from '../../services/sourceStatus'
import {fromRD,toRD} from '../geometry'
import {cbsType,cbsWfs,fieldKeys,gridKey,readPublished,type PopulationField,type PublishedValue,type Resolution} from './catalog'
import type {AreaGeometry} from '../researchArea'
import type {GeoJSONPoint,GeoJSONMultiPoint} from 'ol/format/GeoJSON'

export type Bounds=[number,number,number,number]
export type Cell={id:string;bounds:Bounds;values:Record<PopulationField,PublishedValue>}
export type SourceState='complete'|'partial'|'failed'|'skipped'
export type Retrieval<T>={items:T[];state:SourceState}
type Feature={type:'Feature';id?:string;properties?:Record<string,unknown>;geometry?:unknown}
type Collection={type:'FeatureCollection';features:Feature[];numberMatched?:number;links?:{rel:string;href:string}[]}
const rd='EPSG:28992'
const outcome=<T,>({items,state}:Retrieval<T>)=>state==='complete'?(items.length?'success':'empty'):state==='failed'?'failure':'partial'

async function collection(url:string,signal:AbortSignal){
  const data=JSON.parse(await fetchBounded(url,signal,4_000_000,0)) as Collection
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Onverwacht formaat van de bron.')
  return data
}

export function gridBounds(id:string,size:Resolution):Bounds|undefined{
  const match=/^E(\d{4})N(\d{4})$/.exec(id)
  if(!match)return
  const x=Number(match[1])*100,y=Number(match[2])*100
  if(x%size||y%size)return
  return [x,y,x+size,y+size]
}

export const bagEndpoint='https://api.pdok.nl/kadaster/bag/ogc/v2/collections/verblijfsobject/items'
export const revEndpoint='https://rev-portaal.nl/geoserver/wfs'
export const revType='rev_public:kgl_public'
export const revClasses=['kwetsbaar','zeer kwetsbaar','beperkt kwetsbaar'] as const
export function revCategory(value:unknown){
  if(typeof value!=='string')return 'Onbekend'
  const key=value.toLowerCase().replace(/\s/g,'')
  return revClasses.find(item=>item.replace(/\s/g,'')===key)??'Onbekend'
}
export type RevObject={id:string;category:typeof revClasses[number]|'Onbekend';use:string;geometry:AreaGeometry|GeoJSONPoint|GeoJSONMultiPoint}
export type Home={id:string;point:Coordinate}

export const cbsSourceKey=(resolution:Resolution)=>'population:cbs-'+resolution
export async function fetchCells(bounds:Bounds,size:Resolution,signal:AbortSignal):Promise<Retrieval<Cell>>{
  return observeSource(cbsSourceKey(size),signal,async():Promise<Retrieval<Cell>>=>{
    const endpoint=cbsWfs(size), idField=gridKey(size)
    const args={service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:cbsType(size),srsName:rd,bbox:bounds.join(',')+','+rd}
    const hitReply=await fetchBounded(query(endpoint,{...args,resultType:'hits'}),signal,40000,0)
    const hits=hitReply.match(/\bnumberMatched="(\d+)"/)
    if(!hits)throw Error('PDOK gaf geen controleerbaar aantal CBS-vierkanten.')
    const total=Number(hits[1])
    const cells=new Map<string,Cell>()
    const count=750
    for(let startIndex=0;startIndex<Math.min(total,6000);startIndex+=count){
      signal.throwIfAborted()
      try{
        const page=await collection(query(endpoint,{...args,outputFormat:'application/json',
          propertyName:[idField,...fieldKeys].join(','),sortBy:idField,count,startIndex}),signal)
        for(const feature of page.features){
          const props=feature.properties
          const id=props?.[idField]
          if(!props||typeof id!=='string'||!Object.hasOwn(props,'aantalInwoners'))continue
          const bounds=gridBounds(id,size)
          if(bounds)cells.set(id,{id,bounds,values:Object.fromEntries(fieldKeys.map(key=>[key,readPublished(props[key])])) as Cell['values']})
        }
        if(page.features.length<Math.min(count,total-startIndex))break
      }catch(error){if(!cells.size)throw error;break}
    }
    return {items:[...cells.values()],state:cells.size===total?'complete':!cells.size&&total?'failed':'partial'}
  },outcome)
}

function geographicBounds([x0,y0,x1,y1]:Bounds):Bounds{
  const vertices=([ [x0,y0],[x0,y1],[x1,y0],[x1,y1] ] as Coordinate[]).map(fromRD)
  return [Math.min(...vertices.map(p=>p[0]))-.0001,Math.min(...vertices.map(p=>p[1]))-.0001,
    Math.max(...vertices.map(p=>p[0]))+.0001,Math.max(...vertices.map(p=>p[1]))+.0001]
}

export async function fetchHomes(bounds:Bounds,signal:AbortSignal):Promise<Retrieval<Home>>{
  return observeSource('population:bag',signal,async():Promise<Retrieval<Home>>=>{
    const homes=new Map<string,Home>()
    const seen=new Set<string>()
    let url=query(bagEndpoint,{bbox:geographicBounds(bounds).join(','),f:'json',limit:500})
    for(let i=0;i<8;i++){
      const {features,links}=await collection(url,signal)
      for(const feature of features){
        const p=feature.properties
        const geometry=feature.geometry as {type?:string;coordinates?:Coordinate}|undefined
        const uses=Array.isArray(p?.gebruiksdoel)?p.gebruiksdoel:typeof p?.gebruiksdoel==='string'?p.gebruiksdoel.split(/[,;|]/):[]
        if(!uses.some(value=>value==='woonfunctie'||typeof value==='string'&&value.trim()==='woonfunctie'))continue
        if(!['Verblijfsobject in gebruik','Verblijfsobject in gebruik (niet ingemeten)'].includes(String(p?.status)))continue
        if(typeof p?.identificatie!=='string'||geometry?.type!=='Point'||!geometry.coordinates?.every(Number.isFinite))continue
        homes.set(p.identificatie,{id:p.identificatie,point:toRD(geometry.coordinates)})
      }
      const next=links?.find(link=>link.rel==='next')
      if(!next)return {items:[...homes.values()],state:'complete'}
      const link=new URL(next.href,url)
      const expected=new URL(bagEndpoint)
      if(link.origin!==expected.origin||link.pathname!==expected.pathname||seen.has(link.href))break
      seen.add(link.href);url=link.href
    }
    return {items:[...homes.values()],state:'partial'}
  },outcome)
}

export async function fetchVulnerability(bounds:Bounds,signal:AbortSignal):Promise<Retrieval<RevObject>>{
  return observeSource('population:rev',signal,async():Promise<Retrieval<RevObject>>=>{
    const cells=new Map<string,RevObject>()
    const count=300
    for(let i=0;i<5;i++){
      const page=await collection(query(revEndpoint,{service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:revType,
        outputFormat:'application/json',srsName:rd,bbox:bounds.join(',')+','+rd,count,startIndex:i*count,
        propertyName:'geometrie,identificatie,id_pand_bag,categorie_kwetsbaarheid,meest_kwetsbare_gebruiksfunctie',sortBy:'identificatie'}),signal)
      for(const feature of page.features){
        const p=feature.properties
        const id=p?.id_pand_bag||p?.identificatie||feature.id
        const geometry=feature.geometry as RevObject['geometry']|undefined
        if(typeof id!=='string'||!geometry||!['Polygon','MultiPolygon','Point','MultiPoint'].includes(geometry.type))continue
        const category=revCategory(p?.categorie_kwetsbaarheid)
        const use=typeof p?.meest_kwetsbare_gebruiksfunctie==='string'?p.meest_kwetsbare_gebruiksfunctie.slice(0,100):''
        const existing=cells.get(id)
        if(!existing||category==='zeer kwetsbaar'||existing.category==='Onbekend')cells.set(id,{id,category,use,geometry})
      }
      if(page.features.length<count||typeof page.numberMatched==='number'&&(i+1)*count>=page.numberMatched){
        return {items:[...cells.values()],state:'complete'}
      }
    }
    return {items:[...cells.values()],state:'partial'}
  },outcome)
}
