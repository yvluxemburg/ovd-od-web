import {booleanIntersects} from '@turf/boolean-intersects'
import {lineIntersect} from '@turf/line-intersect'
import type {GeoJSONGeometry,GeoJSONPolygon,GeoJSONMultiPolygon} from 'ol/format/GeoJSON'
import type Geometry from 'ol/geom/Geometry'
import Polygon from 'ol/geom/Polygon'
import MultiPolygon from 'ol/geom/MultiPolygon'
import {getArea} from 'ol/sphere'
import type {Coordinate} from '../config'
import {displayDistance,distance,ring} from './geometry'

export type AreaGeometry=GeoJSONPolygon|GeoJSONMultiPolygon
export type SearchBoundary=Coordinate[]|AreaGeometry
export type ResearchArea={radius:number;outline:SearchBoundary;label?:string;source?:'overlap'}
export const polygonSize=(outline:Coordinate[])=>getArea(new Polygon([outline]),{projection:'EPSG:4326'})
export const polygonGeometry=(outline:number[][])=>({type:'Polygon' as const,coordinates:[outline]})
export const boundaryGeometry=(boundary:SearchBoundary):AreaGeometry=>Array.isArray(boundary)?polygonGeometry(boundary):boundary
const polygonParts=(area:AreaGeometry)=>area.type==='Polygon'?[area.coordinates]:area.coordinates
export const areaVertices=(area:AreaGeometry)=>polygonParts(area).flat(2)
export const boundarySize=(boundary:SearchBoundary)=>{
  const area=boundaryGeometry(boundary)
  return getArea(area.type==='Polygon'?new Polygon(area.coordinates):new MultiPolygon(area.coordinates),{projection:'EPSG:4326'})
}
const same=(a:Coordinate,b:Coordinate)=>a[0]===b[0]&&a[1]===b[1]
const validPoint=(value:unknown):value is Coordinate=>Array.isArray(value)&&value.length===2&&
  value.every(v=>Number.isFinite(v))&&Math.abs(value[0])<=180&&Math.abs(value[1])<=85

export function hasCrossingOutline(outline:number[][]){
  const edges=outline.slice(0,-1).map((point,index)=>({type:'LineString' as const,coordinates:[point,outline[index+1]]}))
  return edges.some((edge,i)=>edges.slice(i+2,i===0?-1:undefined).some(other=>booleanIntersects(edge,other)))
}

export function readResearchArea(input:unknown,center:Coordinate):{radius:number;outline:Coordinate[]}{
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

export function readSearchBoundary(input:unknown,center:Coordinate):ResearchArea{
  if(Array.isArray(input))return readResearchArea(input,center)
  if(!input||typeof input!=='object'||!('type' in input)||!('coordinates' in input)||!Array.isArray(input.coordinates)
    ||!['Polygon','MultiPolygon'].includes(String(input.type)))throw Error('Kies een vlak of een verzameling vlakken.')
  const raw=input.type==='Polygon'?[input.coordinates]:input.coordinates
  let total=0,radius=10
  if(!raw.length||raw.length>26)throw Error('Het zoekgebied moet 3 tot 80 hoekpunten bevatten.')
  const parts:Coordinate[][][]=raw.map(part=>{
    if(!Array.isArray(part)||!part.length||part.length>26)throw Error('Kies een geldig gesloten vlak.')
    return part.map(ring=>{
      if(!Array.isArray(ring)||ring.length<4||ring.length>81||(total+=ring.length-1)>80)throw Error('Gebruik samen maximaal 80 hoekpunten.')
      const validated=readResearchArea(ring,center)
      radius=Math.max(radius,validated.radius)
      return validated.outline
    })
  })
  const polygons:AreaGeometry[]=[]
  for(const [outer,...holes] of parts){
    const shell=polygonGeometry(outer)
    const border={type:'LineString' as const,coordinates:outer}
    for(const [index,hole] of holes.entries()){
      if(!booleanIntersects(shell,{type:'Point',coordinates:hole[0]})
        ||lineIntersect(border,{type:'LineString',coordinates:hole}).features.length
        ||holes.slice(0,index).some(other=>booleanIntersects(polygonGeometry(other),polygonGeometry(hole)))){
        throw Error('Gaten moeten volledig binnen hun vlak liggen en van elkaar gescheiden zijn.')
      }
    }
    const polygon:AreaGeometry={type:'Polygon',coordinates:[outer,...holes]}
    if(polygons.some(other=>booleanIntersects(other,polygon)))throw Error('De deelvlakken moeten van elkaar gescheiden zijn.')
    polygons.push(polygon)
  }
  const outline:SearchBoundary=parts.length===1
    ?parts[0].length===1?parts[0][0]:{type:'Polygon',coordinates:parts[0]}
    :{type:'MultiPolygon',coordinates:parts}
  const longitudes=areaVertices(boundaryGeometry(outline)).map(point=>point[0])
  if(Math.max(...longitudes)-Math.min(...longitudes)>180)throw Error('Kies een zoekgebied aan één kant van de datumgrens.')
  if(boundarySize(outline)<1)throw Error('Het zoekgebied heeft geen bruikbare oppervlakte.')
  return {radius,outline}
}

export function analysisOutline(center:Coordinate,radius:number,sector?:{direction:number;angle:number}):Coordinate[]{
  return ring(center,radius,sector?.direction,sector?.angle).map(([x,y])=>[x,y])
}

export function analysisBoundary(center:Coordinate,radius:number,sector?:{direction:number;angle:number},polygon?:SearchBoundary){
  return boundaryGeometry(polygon??analysisOutline(center,radius,sector))
}

export function describeAnalysisArea(analysis:{radius:number;polygon?:SearchBoundary},units:'metric'|'imperial'='metric'){
  if(!analysis.polygon)return displayDistance(analysis.radius,units)
  const m2=boundarySize(analysis.polygon)
  const size=units==='imperial'?Math.round(m2/0.092903)+' ft²':m2>=1e6
    ?(m2/1e6).toLocaleString('nl-NL',{maximumFractionDigits:2})+' km²':Math.round(m2).toLocaleString('nl-NL')+' m²'
  return 'Zoekgebied op de kaart · '+size
}

export function pointInResearchArea(outline:SearchBoundary,center:Coordinate,geometry:Geometry,shape:GeoJSONGeometry,nearest:Coordinate){
  const area=boundaryGeometry(outline)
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
  areaVertices(area).forEach(([x,y])=>{if(geometry.intersectsCoordinate([x,y]))offer([x,y])})
  visitShape(shape)
  return best
}
