import {fromLonLat} from 'ol/proj'
import type {Coordinate} from '../config'
import {fetchBounded,query} from './network'

export const waterboards='https://service.pdok.nl/hwh/waterschappen-waterschapsgrenzen-imso/wms/v2_0'

export async function boundaryNames(position:Coordinate,url:string,layer:string,field:string,signal:AbortSignal){
  const [x,y]=fromLonLat(position)
  const endpoint=query(url,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',CRS:'EPSG:3857',
    BBOX:[x-50,y-50,x+50,y+50].join(','),WIDTH:101,HEIGHT:101,I:50,J:50,FORMAT:'image/png',
    INFO_FORMAT:'application/json',FEATURE_COUNT:5,LAYERS:layer,QUERY_LAYERS:layer,buffer:0})
  const data=JSON.parse(await fetchBounded(endpoint,signal,5_000_000,0))
  if(!Array.isArray(data.features))throw Error('Ongeldig bronantwoord')
  return [...new Set<string>(data.features.flatMap((f:{properties?:Record<string,unknown>})=>{
    const value=f.properties?.[field]
    return typeof value==='string'&&value.trim()?[value.trim()]:[]
  }))]
}
