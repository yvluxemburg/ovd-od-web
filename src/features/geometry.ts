import proj4 from 'proj4'
import {getDistance, offset} from 'ol/sphere'
import type {Coordinate} from '../config'
export const rd='EPSG:28992'
proj4.defs(rd,'+proj=sterea +lat_0=52.15616055555555 +lon_0=5.38763888888889 +k=0.9999079 +x_0=155000 +y_0=463000 +ellps=bessel +towgs84=565.4171,50.3319,465.5524,-0.398957,0.343988,-1.8774,4.0725 +units=m +no_defs')
export const toRD=(p:Coordinate)=>proj4('EPSG:4326',rd,p) as Coordinate
export const fromRD=(p:Coordinate)=>proj4(rd,'EPSG:4326',p) as Coordinate
export function parseCoordinate(input:string):Coordinate|undefined {
  const match=input.trim().match(/^(?:(RD|WGS84|GPS)\s*:?\s*)?(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)$/i)
  if(!match) return
  const prefix=match[1]?.toUpperCase()
  const a=Number(match[2].replace(',','.')), b=Number(match[3].replace(',','.'))
  if(prefix==='RD'||(!prefix&&(Math.abs(a)>180||Math.abs(b)>180))){
    if(a < -20000 || a > 320000 || b < 280000 || b > 650000) throw Error('RD-coördinaten vallen buiten het ondersteunde gebied.')
    return fromRD([a,b])
  }
  if(Math.abs(a)>85 || Math.abs(b)>180) throw Error('Voer WGS84 in als breedtegraad, lengtegraad.')
  return [b,a]
}
export const coordinateLabel=([lon,lat]:Coordinate)=>lat.toFixed(5)+', '+lon.toFixed(5)
export const downwind=(direction:number)=>(direction+180)%360
export const compass=(degrees:number)=>['N','NO','O','ZO','Z','ZW','W','NW'][Math.round(degrees/45)%8]
export function ring(center:Coordinate, radius:number, direction=0, angle=360){
  const arc=Array.from({length:73},(_,i)=>offset(center,radius,(direction-angle/2+angle*i/72)*Math.PI/180))
  return angle>=360?[...arc.slice(0,-1),arc[0]]:[center,...arc,center]
}
export const distance=(a:Coordinate,b:Coordinate)=>getDistance(a,b)
export function displayDistance(m:number,units:'metric'|'imperial'){
  if(units==='imperial') return m>=1609.344 ? (m/1609.344).toFixed(2)+' mi' : Math.round(m/0.3048)+' ft'
  return m>=1000?(m/1000).toFixed(2)+' km':Math.round(m)+' m'
}
