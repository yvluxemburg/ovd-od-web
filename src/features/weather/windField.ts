import type {Coordinate} from '../../config'
import {json,query} from '../../services/network'
import {weatherEndpoint} from '../../services/sources'

export type WindVector={position:Coordinate;speed:number;direction:number}
type WindSample={at:string;speed:number;direction:number}
export type WindGrid={times:string[];frames:WindVector[][];received:number}
type RawWind={current?:{time?:string;wind_speed_10m?:number;wind_direction_10m?:number};
  hourly?:{time?:string[];wind_speed_10m?:number[];wind_direction_10m?:number[]}}
export const windStops=[
  {speed:0,rgb:[75,172,221]},
  {speed:10,rgb:[36,125,196]},
  {speed:20,rgb:[22,151,117]},
  {speed:35,rgb:[224,167,42]},
  {speed:55,rgb:[203,65,56]},
  {speed:80,rgb:[143,55,142]},
]
function parse(time:unknown,speed:unknown,direction:unknown):WindSample|undefined{
  if(typeof time!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)||!Number.isFinite(Date.parse(time+'Z'))
    ||typeof speed!=='number'||!Number.isFinite(speed)||speed<0
    ||typeof direction!=='number'||!Number.isFinite(direction)||direction<0||direction>360)return
  return {at:time+'Z',speed,direction:(direction+180)%360}
}
export function normalizeWindGrid(positions:Coordinate[],raw:RawWind[],received=Date.now()):WindGrid{
  if(raw.length!==positions.length)throw Error('Het aantal antwoorden van Open-Meteo klopt niet.')
  const points=raw.map((r,i)=>{
    const current=parse(r.current?.time,r.current?.wind_speed_10m,r.current?.wind_direction_10m)
    const hours=new Map<string,WindSample>()
    r.hourly?.time?.forEach((time,i)=>{
      const sample=parse(time,r.hourly?.wind_speed_10m?.[i],r.hourly?.wind_direction_10m?.[i])
      if(sample)hours.set(sample.at,sample)
    })
    return {position:positions[i],current,hours}
  })
  const at=points.find(p=>p.current)?.current?.at
  if(!at||Math.abs(received-Date.parse(at))>90*60_000)throw Error('Geen recent windmodel beschikbaar.')
  const hours=[...new Set(points.flatMap(p=>[...p.hours.keys()]))].filter(t=>t>at).sort().slice(0,6)
  const frames=[at,...hours].map((time,index)=>points.flatMap(p=>{
    const sample=index===0?p.current:p.hours.get(time)
    return sample?.at===time?[{position:p.position,speed:sample.speed,direction:sample.direction}]:[]
  }))
  return {times:[at,...hours],frames,received}
}
export async function fetchWindGrid(positions:Coordinate[],signal:AbortSignal){
  if(!positions.length||positions.length>16)throw Error('Ongeldig raster voor windkaart.')
  const variables='wind_speed_10m,wind_direction_10m'
  const result=await json<RawWind[]|RawWind>(query(weatherEndpoint,{
    latitude:positions.map(p=>p[1].toFixed(3)).join(','),longitude:positions.map(p=>p[0].toFixed(3)).join(','),
    current:variables,hourly:variables,forecast_days:2,timezone:'GMT',wind_speed_unit:'kmh',
  }),signal)
  return normalizeWindGrid(positions,Array.isArray(result)?result:[result])
}

