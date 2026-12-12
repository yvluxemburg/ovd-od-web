import {booleanIntersects} from '@turf/boolean-intersects'
import {lineIntersect} from '@turf/line-intersect'
import type {GeoJSONGeometry} from 'ol/format/GeoJSON'
import type Geometry from 'ol/geom/Geometry'
import Polygon from 'ol/geom/Polygon'
import {getArea} from 'ol/sphere'
import type {Coordinate} from '../config'
import {displayDistance,distance,ring} from './geometry'

export type ResearchArea={radius:number;outline:Coordinate[];label?:string}
export const polygonSize=(outline:Coordinate[])=>getArea(new Polygon([outline]),{projection:'EPSG:4326'})
export const polygonGeometry=(outline:number[][])=>({type:'Polygon' as const,coordinates:[outline]})
const same=(a:Coordinate,b:Coordinate)=>a[0]===b[0]&&a[1]===b[1]
const validPoint=(value:unknown):value is Coordinate=>Array.isArray(value)&&value.length===2&&
  value.every(v=>Number.isFinite(v))&&Math.abs(value[0])<=180&&Math.abs(value[1])<=85

export function hasCrossingOutline(outline:number[][]){
  const edges=outline.slice(0,-1).map((point,index)=>({type:'LineString' as const,coordinates:[point,outline[index+1]]}))
  return edges.some((edge,i)=>edges.slice(i+2,i===0?-1:undefined).some(other=>booleanIntersects(edge,other)))
}

export function readResearchArea(input:unknown,center:Coordinate):ResearchArea{
  if(!Array.isArray(input)||input.length<4||input.length>81||!input.every(validPoint)||!same(input[0],input[input.length-1])){
    throw Error('Gebruik een gesloten zoekgebied met 3 tot 80 hoekpunten.')
  }
  const outline:Coordinate[]=input.map(([lon,lat])=>[lon,lat])
  const vertices=outline.slice(0,-1)
  const radius=Math.max(10,Math.ceil(Math.max(...vertices.map(point=>distance(center,point)))))
  const longitudes=vertices.map(point=>point[0])
  if(!Number.isFinite(radius)||radius>20000||Math.max(...longitudes)-Math.min(...longitudes)>180){
    throw Error('Het zoekgebied moet binnen 20 km van de incidentlocatie liggen.')
  }
  if(new Set(vertices.map(point=>point.join(','))).size!==vertices.length)throw Error('Een hoekpunt mag maar één keer voorkomen.')
  if(hasCrossingOutline(outline)){
    throw Error('De lijnen van het zoekgebied kruisen elkaar. Kies of teken een ander zoekgebied.')
  }
  if(polygonSize(outline)<1)throw Error('Het zoekgebied heeft geen bruikbare oppervlakte.')
  return {radius,outline}
}

export function analysisOutline(center:Coordinate,radius:number,sector?:{direction:number;angle:number},polygon?:Coordinate[]){
  return polygon??ring(center,radius,sector?.direction,sector?.angle)
}

export function describeAnalysisArea(analysis:{radius:number;polygon?:Coordinate[]},units:'metric'|'imperial'='metric'){
  if(!analysis.polygon)return displayDistance(analysis.radius,units)
  const m2=polygonSize(analysis.polygon)
  const size=units==='imperial'?Math.round(m2/0.092903)+' ft²':m2>=1e6
    ?(m2/1e6).toLocaleString('nl-NL',{maximumFractionDigits:2})+' km²':Math.round(m2).toLocaleString('nl-NL')+' m²'
  return 'Zoekgebied op de kaart · '+size
}

export function pointInResearchArea(outline:Coordinate[],center:Coordinate,geometry:Geometry,shape:GeoJSONGeometry,nearest:Coordinate){
  const area=polygonGeometry(outline)
  const includes=(point:Coordinate)=>booleanIntersects(area,{type:'Point',coordinates:point})
  if(includes(nearest))return nearest

  let best:Coordinate|undefined
  let bestDistance=Infinity
  const offer=([x,y]:number[])=>{
    const point:Coordinate=[x,y]
    const meters=distance(center,point)
    if(meters<bestDistance){best=point;bestDistance=meters}
  }
  function visitPositions(value:unknown){
    if(!Array.isArray(value))return
    if(typeof value[0]==='number'&&typeof value[1]==='number'){
      const position:Coordinate=[value[0],value[1]]
      if(includes(position))offer(position)
    }else value.forEach(visitPositions)
  }
  function visitShape(geometry:GeoJSONGeometry){
    if(geometry.type==='GeometryCollection'){geometry.geometries.forEach(visitShape);return}
    visitPositions(geometry.coordinates)
    if(geometry.type!=='Point'&&geometry.type!=='MultiPoint'){
      lineIntersect(area,geometry).features.forEach(point=>offer(point.geometry.coordinates))
    }
  }
  outline.forEach(point=>{if(geometry.intersectsCoordinate(point))offer(point)})
  visitShape(shape)
  return best
}
