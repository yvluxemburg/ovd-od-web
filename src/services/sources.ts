import type {Coordinate} from '../config'
import {json,query} from './network'
export type Place={label:string; coordinate:Coordinate;bounds?:number[];terrainManager?:string}
export type Suggestion={id:string;label:string}
const locationApi='https://api.pdok.nl/bzk/locatieserver/search/v3_1'
export const searchEndpoint=locationApi+'/free'
type LocationDoc={id?:string;weergavenaam:string;centroide_ll?:string}
async function locationDocs(endpoint:string,args:Record<string,string|number>,signal:AbortSignal){
  const {response}=await json<{response:{docs:LocationDoc[]}}>(query(endpoint,args),signal)
  return response.docs
}
function asPlace({weergavenaam,centroide_ll}:LocationDoc):Place|undefined{
  const point=centroide_ll?.match(/^POINT\s*\(\s*(-?[\d.]+)\s+(-?[\d.]+)\s*\)$/i)
  if(!point)return
  const lon=Number(point[1]),lat=Number(point[2])
  if(Number.isFinite(lon)&&Number.isFinite(lat)&&Math.abs(lon)<=180&&Math.abs(lat)<=85)return {label:weergavenaam,coordinate:[lon,lat]}
}
export async function searchPlaces(term:string,signal:AbortSignal){
  const docs=await locationDocs(searchEndpoint,{q:term,rows:8,fl:'weergavenaam,centroide_ll'},signal)
  return docs.map(asPlace).filter((p):p is Place=>!!p)
}
export async function suggestPlaces(term:string,signal:AbortSignal):Promise<Suggestion[]>{
  const docs=await locationDocs(locationApi+'/suggest',{q:term,rows:7,fl:'id,weergavenaam'},signal)
  return docs.flatMap(d=>d.id&&d.weergavenaam?[{id:d.id,label:d.weergavenaam}]:[])
}
export async function lookupPlace(id:string,signal:AbortSignal){
  const docs=await locationDocs(locationApi+'/lookup',{id,fl:'weergavenaam,centroide_ll'},signal)
  const place=docs[0]&&asPlace(docs[0])
  if(!place)throw Error('PDOK leverde geen coördinaten voor deze locatie.')
  return place
}
export type WeatherPoint={at:string; speed:number; gust:number; direction:number; temperature:number; rain:number; humidity:number}
export type Weather={position:Coordinate; received:string; current:WeatherPoint; hours:WeatherPoint[]}
export const weatherEndpoint='https://api.open-meteo.com/v1/forecast'
const fields=['wind_speed_10m','wind_gusts_10m','wind_direction_10m','temperature_2m','precipitation','relative_humidity_2m'] as const
type Field=typeof fields[number]
type WeatherHours=Record<Field,number[]>&{time:string[]}
function weatherPoint(time:string,values:number[]):WeatherPoint{
  if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(time)||!Number.isFinite(Date.parse(time+'Z'))||!values.every(Number.isFinite)){
    throw Error('Onvolledige meteorologische gegevens.')
  }
  const [speed,gust,direction,temperature,rain,humidity]=values
  return {at:time+'Z',speed,gust,direction,temperature,rain,humidity}
}
export async function getWeather(position:Coordinate,signal:AbortSignal):Promise<Weather>{
  const [lon,lat]=position
  const keys=fields.join(',')
  const {current,hourly}=await json<{current: Record<Field,number>&{time:string};hourly:WeatherHours}>(
    query(weatherEndpoint,{latitude:lat.toFixed(3),longitude:lon.toFixed(3),current:keys,hourly:keys,forecast_days:2,timezone:'GMT',wind_speed_unit:'kmh'}),signal)
  return {position,received:new Date().toISOString(),current:weatherPoint(current.time,fields.map(f=>current[f])),
    hours:hourly.time.filter(t=>t+'Z'>current.time+'Z').slice(0,24).map(t=>weatherPoint(t,fields.map(f=>hourly[f][hourly.time.indexOf(t)])))}
}
export async function getWeatherHistory([lon,lat]:Coordinate,signal:AbortSignal,now=Date.now()){
  const {hourly}=await json<{hourly?:WeatherHours}>(query(weatherEndpoint,{
    latitude:lat.toFixed(3),longitude:lon.toFixed(3),hourly:fields.join(','),past_days:7,forecast_days:1,timezone:'GMT',wind_speed_unit:'kmh',
  }),signal)
  if(!hourly||!Array.isArray(hourly.time)||hourly.time.length>192||!fields.every(key=>Array.isArray(hourly[key]))){
    throw Error('Open-Meteo leverde geen bruikbare uurreeks.')
  }
  const hours=new Map<string,WeatherPoint>()
  const currentHour=Math.floor(now/3_600_000)*3_600_000
  hourly.time.forEach((time,i)=>{
    const at=Date.parse(time+'Z')
    if(at>=currentHour-7*24*60*60_000&&at<currentHour){
      try{const row=weatherPoint(time,fields.map(key=>hourly[key][i]));hours.set(row.at,row)}catch{/* Ignore gaps, never replace them with zero. */}
    }
  })
  return [...hours.values()].sort((a,b)=>a.at.localeCompare(b.at)).slice(-168)
}
export const isWeatherTimeStale=(at:string,now=Date.now())=>Math.abs(now-Date.parse(at))>90*60*1000
export const isStale=(p:WeatherPoint,now=Date.now())=>isWeatherTimeStale(p.at,now)
export const knmiWarningsUrl='https://www.knmi.nl/nederland-nu/weer/waarschuwingen'
export const knmiRadarUrl='https://www.knmi.nl/nederland-nu/weer/actueel-weer/neerslagradar'
export const resources=[
  ['ODU · bodemlocaties en dossiers','https://www.bodeminformatieutrecht.nl/'],
  ['ODU · geluidskaart','https://geo.odu.nl/portal/apps/experiencebuilder/experience/?id=036b2a03ebb24b898dd01c016ac612ec'],
  ['ODU · luchtkwaliteitskaart','https://geo.odu.nl/portal/apps/experiencebuilder/experience/?id=0d766ce6e3b0443bba004071cd2e2e46'],
  ['ODU · omgevingsveiligheid','https://geo.odu.nl/portal/apps/experiencebuilder/experience/?id=d117f34c6f234c8abb129f091a64dcbc'],
  ['Provincie Utrecht · Geo-Point','https://geo-point.provincie-utrecht.nl/'],
  ['KNMI · waarschuwingen',knmiWarningsUrl],
  ['Rijkswaterstaat · verkeer','https://www.rijkswaterstaat.nl/wegen/verkeersinformatie-en-werkzaamheden'],
  ['Rijkswaterstaat · waterstanden en afvoeren','https://waterinfo.rws.nl/'],
  ['Rijkswaterstaat · vaarweginformatie','https://www.vaarweginformatie.nl/'],
  ['NS · actuele verstoringen','https://www.ns.nl/reisinformatie/actuele-situatie-op-het-spoor/'],
  ['NL-Alert','https://www.nl-alert.nl/'],
  ['Atlas Leefomgeving · kaarten en risico’s','https://www.atlasleefomgeving.nl/kaarten'],
  ['Luchtmeetnet · luchtkwaliteit','https://www.luchtmeetnet.nl/'],
  ['RIVM · geluidbelastingkaarten','https://www.rivm.nl/cvgg/richtlijn-omgevingslawaai'],
  ['PDOK · status van diensten','https://www.pdok.nl/status-overzicht'],
]
