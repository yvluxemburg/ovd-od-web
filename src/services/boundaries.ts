import {fromLonLat} from 'ol/proj'
import type {Coordinate} from '../config'
import {fetchBounded,query} from './network'
import {observeSource} from './sourceStatus'

export const waterboards='https://service.pdok.nl/hwh/waterschappen-waterschapsgrenzen-imso/wms/v2_0'
const boundaries='https://service.pdok.nl/kadaster/brk-bestuurlijke-gebieden/wms/v1_0'
const atlas='https://data.rivm.nl/geo/alo/wms'
const safety='https://service.pdok.nl/cbs/gebiedsindelingen/2025/wms/v1_0'
export const boundarySources=[
  ['municipality','Gemeente',boundaries,'Gemeentegebied','Kadaster · PDOK','naam','https://organisaties.overheid.nl/Gemeenten/'],
  ['province','Provincie',boundaries,'Provinciegebied','Kadaster · PDOK','naam','https://organisaties.overheid.nl/Provincies/'],
  ['environment-service','Omgevingsdienst',atlas,'rivm_omgevingsdiensten_actueel','RIVM · Atlas Leefomgeving','od_naam','https://www.omgevingsdienst.nl/omgevingsdiensten/'],
  ['safety','Veiligheidsregio',safety,'veiligheidsregio_gegeneraliseerd','CBS · PDOK (2025)','statnaam','https://www.rijksoverheid.nl/themas/recht-veiligheid-en-defensie/veiligheidsregios-en-crisisbeheersing/veiligheidsregios'],
  ['waterboard','Waterschap',waterboards,'waterschap','Waterschappen · PDOK','naam','https://waterschappen.nl/mijn-waterschap/'],
] as const

export function boundaryNames(position:Coordinate,url:string,layer:string,field:string,signal:AbortSignal,statusId:string){
  const [x,y]=fromLonLat(position)
  const endpoint=query(url,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',CRS:'EPSG:3857',
    BBOX:[x-50,y-50,x+50,y+50].join(','),WIDTH:101,HEIGHT:101,I:50,J:50,FORMAT:'image/png',
    INFO_FORMAT:'application/json',FEATURE_COUNT:5,LAYERS:layer,QUERY_LAYERS:layer,buffer:0})
  return observeSource(statusId,signal,async()=>{
    const data=JSON.parse(await fetchBounded(endpoint,signal,5_000_000,0))
    if(!Array.isArray(data?.features))throw Error('Ongeldig bronantwoord')
    const values:string[]=data.features.flatMap((f:{properties?:Record<string,unknown>}|null)=>{
      const value=f?.properties?.[field]
      return typeof value==='string'&&value.trim()?[value.trim()]:[]
    })
    return {names:[...new Set(values)],partial:values.length!==data.features.length||Number(data.numberMatched??data.totalFeatures)>data.features.length}
  },result=>result.partial?'partial':result.names.length?'success':'empty').then(result=>result.names)
}
