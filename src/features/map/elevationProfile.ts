import type {Coordinate} from '../../config'
import {fetchBounded,query} from '../../services/network'
import {observeSource} from '../../services/sourceStatus'
import {fromRD,toRD} from '../geometry'

export const elevationService='https://service.pdok.nl/rws/actueel-hoogtebestand-nederland/wms/v1_0'
export const elevationSourcePage='https://www.pdok.nl/ogc-webservices/-/article/actueel-hoogtebestand-nederland-ahn'
export const elevationCredit='AHN · maaiveld (DTM 0,5 m) · Rijkswaterstaat / PDOK'
export type ElevationSample={meters:number;rd:Coordinate}
export type ElevationPoint=ElevationSample&({state:'height';height:number}|{state:'missing'|'failed'})
export type ElevationResult={points:ElevationPoint[];at:string}

export function sampleElevationLine(line:Coordinate[]):ElevationSample[]{
  const vertices=line.map(toRD)
  if(vertices.some(([x,y])=>!Number.isFinite(x)||!Number.isFinite(y)||x< -20000||x>320000||y<280000||y>650000)){
    throw Error('Kies een lijn binnen het Nederlandse kaartgebied.')
  }
  const segments=vertices.slice(1).map((end,i)=>{
    const start=vertices[i]
    return {start,end,length:Math.hypot(end[0]-start[0],end[1]-start[1])}
  }).filter(segment=>segment.length>0)
  const total=segments.reduce((sum,segment)=>sum+segment.length,0)
  if(total<10||total>10000)throw Error('Kies een lijn van 10 meter tot 10 kilometer.')
  const intervals=Math.min(20,Math.ceil(total/10))
  let segmentIndex=0, previous=0
  return Array.from({length:intervals+1},(_,i)=>{
    const meters=i*total/intervals
    while(segmentIndex<segments.length-1&&meters>previous+segments[segmentIndex].length){
      previous+=segments[segmentIndex++].length
    }
    const {start,end,length}=segments[segmentIndex]
    const fraction=Math.min(1,(meters-previous)/length)
    return {meters,rd:[start[0]+(end[0]-start[0])*fraction,start[1]+(end[1]-start[1])*fraction]}
  })
}

export function elevationUrl([x,y]:Coordinate){
  return query(elevationService,{
    SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',LAYERS:'dtm_05m',QUERY_LAYERS:'dtm_05m',
    CRS:'EPSG:28992',BBOX:[x-10.25,y-9.75,x+9.75,y+10.25].map(v=>v.toFixed(3)).join(','),
    WIDTH:40,HEIGHT:40,I:20,J:20,INFO_FORMAT:'application/json',FEATURE_COUNT:1,
  })
}

export function readElevation(input:unknown):number|null{
  const collection=input as {type?:unknown;features?:{properties?:{value_list?:unknown}}[]}|null
  if(collection?.type!=='FeatureCollection'||!Array.isArray(collection.features))throw Error('Ongeldig antwoord van AHN.')
  if(!collection.features.length)return null
  const value=collection.features[0]?.properties?.value_list
  const parsed=typeof value==='number'||(typeof value==='string'&&value.trim())?Number(value):NaN
  // Keep below-NAP values. Exclude out-of-domain and raster NoData markers.
  return Number.isFinite(parsed)&&parsed>=-100&&parsed<=500?parsed:null
}

export async function fetchElevationProfile(samples:ElevationSample[],signal:AbortSignal):Promise<ElevationResult>{
  return observeSource('ahn-profile',signal,async()=>{
    const requestSignal=AbortSignal.any([signal,AbortSignal.timeout(30000)])
    const points:ElevationPoint[]=new Array(samples.length)
    let next=0
    await Promise.all(Array.from({length:Math.min(4,samples.length)},async()=>{
      while(next<samples.length&&!requestSignal.aborted){
        const index=next++
        const sample=samples[index]
        try{
          const height=readElevation(JSON.parse(await fetchBounded(elevationUrl(sample.rd),requestSignal,12000,0)))
          points[index]=height===null?{...sample,state:'missing'}:{...sample,state:'height',height}
        }catch{points[index]={...sample,state:'failed'}}
      }
    }))
    signal.throwIfAborted()
    for(let i=next;i<samples.length;i++)points[i]={...samples[i],state:'failed'}
    return {points,at:new Date().toISOString()}
  },({points})=>{
    const heights=points.filter(point=>point.state==='height').length
    if(heights===points.length)return 'success'
    if(points.every(point=>point.state==='failed'))return 'failure'
    return points.every(point=>point.state==='missing')?'empty':'partial'
  })
}

export function elevationRows(result:ElevationResult){
  return [['Afstand langs de lijn (m)','Maaiveldhoogte (m NAP)','RD X','RD Y','Lengtegraad','Breedtegraad','Status','Bron','Broninformatie','Opgevraagd op (UTC)'],
    ...result.points.map(point=>[Number(point.meters.toFixed(2)),point.state==='height'?Number(point.height.toFixed(2)):'',
      ...point.rd.map(value=>Number(value.toFixed(2))),...fromRD(point.rd).map(value=>Number(value.toFixed(6))),
      point.state==='height'?'Waarde ontvangen':point.state==='missing'?'Geen rasterwaarde':'Opvraag mislukt',elevationCredit,elevationSourcePage,result.at])]
}
