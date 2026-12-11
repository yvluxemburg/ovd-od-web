import type Feature from 'ol/Feature'
import Circle from 'ol/geom/Circle'
import type Geometry from 'ol/geom/Geometry'
import LineString from 'ol/geom/LineString'
import MultiPoint from 'ol/geom/MultiPoint'
import Point from 'ol/geom/Point'
import Polygon from 'ol/geom/Polygon'
import {fromLonLat,toLonLat} from 'ol/proj'
import {getArea,getLength} from 'ol/sphere'
import type {Coordinate} from '../../config'
import {displayDistance,distance,ring} from '../geometry'
import {hasCrossingOutline} from '../researchArea'

export type DrawTool='point'|'line'|'polygon'|'circle'|'distance'|'area'|'effect-polygon'|'research-polygon'
export type DrawingControls={count:number;selected:boolean;canUndo:boolean;canRedo:boolean}
export const initialDrawingControls:DrawingControls={count:0,selected:false,canUndo:false,canRedo:false}
type Change={undo:()=>void;redo:()=>void}

export class DrawingHistory {
  private past:Change[]=[]
  private future:Change[]=[]
  get canUndo(){return this.past.length>0}
  get canRedo(){return this.future.length>0}
  record(change:Change){
    this.past.push(change)
    if(this.past.length>30)this.past.shift()
    this.future=[]
  }
  undo(){
    const change=this.past.pop()
    if(!change)return
    change.undo()
    this.future.push(change)
  }
  redo(){
    const change=this.future.pop()
    if(!change)return
    change.redo()
    this.past.push(change)
  }
  clear(){this.past=[];this.future=[]}
}

const circleRings=new WeakMap<Circle,{revision:number;polygon:Polygon}>()
export function drawingPolygon(circle:Circle){
  const revision=circle.getRevision()
  const cached=circleRings.get(circle)
  if(cached?.revision===revision)return cached.polygon
  const [x,y]=circle.getCenter()
  const center=toLonLat([x,y]) as Coordinate
  const edge=toLonLat([x+circle.getRadius(),y]) as Coordinate
  const polygon=new Polygon([ring(center,distance(center,edge)).map(point=>fromLonLat(point))])
  circleRings.set(circle,{revision,polygon})
  return polygon
}

export function exportDrawing(feature:Feature){
  const geometry=feature.getGeometry()
  if(!(geometry instanceof Circle))return feature
  const exported=feature.clone()
  exported.setGeometry(drawingPolygon(geometry))
  return exported
}

export function drawingVertices(geometry:Geometry|undefined){
  if(geometry instanceof Point)return geometry
  if(geometry instanceof LineString)return new MultiPoint(geometry.getCoordinates())
  if(geometry instanceof Polygon)return new MultiPoint(geometry.getCoordinates()[0].slice(0,-1))
  if(geometry instanceof Circle){
    const [x,y]=geometry.getCenter()
    return new MultiPoint([[x,y],[x+geometry.getRadius(),y]])
  }
}

export function validDrawing(geometry:Geometry|undefined){
  if(!geometry||!geometry.getExtent().every(Number.isFinite))return false
  if(geometry instanceof Point)return true
  if(geometry instanceof Circle)return geometry.getRadius()>0
  if(geometry instanceof LineString)return geometry.getLength()>0
  if(geometry instanceof Polygon){
    const outline=geometry.getCoordinates()[0]
    return outline.length>=4&&new Set(outline.slice(0,-1).map(point=>point.join(','))).size===outline.length-1
      &&geometry.getArea()>0&&!hasCrossingOutline(outline)
  }
  return false
}

export function drawingLabel(tool:DrawTool,geometry:Geometry,units:'metric'|'imperial'){
  if(tool==='effect-polygon')return 'Vrij aandachtsgebied getekend'
  if(tool==='distance'&&geometry instanceof LineString)return displayDistance(getLength(geometry),units)
  if(tool==='area'&&geometry instanceof Polygon){
    const m2=getArea(geometry)
    return units==='imperial'?Math.round(m2/0.092903)+' ft²':m2>=1e6?(m2/1e6).toFixed(2)+' km²':Math.round(m2)+' m²'
  }
  return 'Tekening opgeslagen'
}
