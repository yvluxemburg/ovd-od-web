import type {Coordinate} from '../config'
import {json, query} from './network'

const api='https://api.luchtmeetnet.nl/open_api'
const stationPattern=/^[A-Z0-9]{3,20}$/
export const pollutants = {
  PM10:'PM10', PM25:'PM2,5', NO2:'NO₂', SO2:'SO₂', CO:'CO', NH3:'NH₃', O3:'O₃', C6H6:'Benzeen',
} as const
export type Pollutant=keyof typeof pollutants
export type Station={number:string; location:string}
export type StationDetails={position:Coordinate|null; type:string; organization:string; components:Pollutant[]}
export type AirValue={value:number; start:string|null; end:string}
type Page<T>={data:T[]; pagination:{last_page:number}}

export async function listStations(signal:AbortSignal){
  const first=await json<Page<Station>>(api+'/stations?page=1',signal)
  const count=first.pagination.last_page
  if(!Number.isInteger(count)||count<1||count>10)throw Error('Onverwachte omvang van de stationslijst.')
  const rest=await Promise.all(Array.from({length:count-1},(_,i)=>json<Page<Station>>(query(api+'/stations',{page:i+2}),signal)))
  return [...new Map([first,...rest].flatMap(page=>page.data)
    .filter(s=>typeof s.number==='string'&&stationPattern.test(s.number)&&typeof s.location==='string')
    .map(s=>[s.number,s])).values()].sort((a,b)=>a.location.localeCompare(b.location,'nl'))
}
function stationUrl(number:string){
  if(!stationPattern.test(number))throw Error('Ongeldig stationnummer.')
  return api+'/stations/'+number
}
export async function stationDetails(number:string,signal:AbortSignal):Promise<StationDetails>{
  const {data}=await json<{data:{geometry?:{coordinates?:unknown[]}; type?:string; organisation?:string; components?:string[]}}>(stationUrl(number),signal)
  const [lon,lat]=data.geometry?.coordinates??[]
  const position=typeof lon==='number'&&typeof lat==='number'&&Number.isFinite(lon)&&Number.isFinite(lat)
    &&Math.abs(lon)<=180&&Math.abs(lat)<=85?[lon,lat] as Coordinate:null
  return {position,type:data.type??'Onbekend',organization:data.organisation??'Onbekend',
    components:(Object.keys(pollutants) as Pollutant[]).filter(f=>data.components?.includes(f))}
}
const parseTime=(value:unknown)=>typeof value==='string'&&/(?:Z|[+-]\d{2}:\d{2})$/i.test(value)&&Number.isFinite(Date.parse(value))?value:null
export function latestAirMeasurement(rows:{formula?:unknown;value?:unknown;timestamp_measured?:unknown;timestamp_measured_end?:unknown;timestamp_measured_start?:unknown}[],formula:Pollutant):AirValue|null{
  const valid=rows.flatMap(row=>{
    const end=parseTime(row.timestamp_measured_end)??parseTime(row.timestamp_measured)
    return end&&row.formula===formula&&typeof row.value==='number'&&Number.isFinite(row.value)
      ?[{value:row.value,end,start:parseTime(row.timestamp_measured_start)}]:[]
  })
  return valid.sort((a,b)=>Date.parse(b.end)-Date.parse(a.end))[0]??null
}
export async function airMeasurement(number:string,formula:Pollutant,signal:AbortSignal){
  const {data}=await json<{data:Parameters<typeof latestAirMeasurement>[0]}>(query(stationUrl(number)+'/measurements',{
    page:1,formula,order:'timestamp_measured',order_direction:'desc',
  }),signal)
  return latestAirMeasurement(data,formula)
}
export function airFreshness(end:string,now=Date.now()){
  const age=now-Date.parse(end)
  if(!Number.isFinite(age)||age < -10*60_000)return 'invalid'
  return age>3*3600_000?'stale':'recent'
}

