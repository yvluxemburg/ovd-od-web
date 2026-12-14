import polygonClipping,{type MultiPolygon} from 'polygon-clipping'
import type {Coordinate} from '../../config'
import {fromRD} from '../geometry'
import type {AreaGeometry} from '../researchArea'
import type {Projected} from './calculate'

export function areaOf(polygons:MultiPolygon){
  return polygons.reduce((sum,polygon)=>sum+polygon.reduce((part,ring,index)=>{
    const [x0,y0]=ring[0]
    return part+(index===0?1:-1)*Math.abs(ring.slice(1).reduce((area,[x,y],i)=>{
      const [px,py]=ring[i]
      return area+(px-x0)*(y-y0)-(x-x0)*(py-y0)
    },0))/2
  },0),0)
}
const geographic=(coordinates:MultiPolygon):AreaGeometry=>({
  type:'MultiPolygon',coordinates:coordinates.map(polygon=>polygon.map(ring=>ring.map(point=>fromRD(point as Coordinate)))),
})
export type ScenarioChange={overlap:number;added:AreaGeometry;removed:AreaGeometry}
export function intersectAreas(first:Projected,second:Projected){
  const overlap=polygonClipping.intersection(first.rings,second.rings)
  return {area:areaOf(overlap),geometry:geographic(overlap)}
}
export function compareAreas(before:Projected,after:Projected):ScenarioChange{
  return {overlap:areaOf(polygonClipping.intersection(before.rings,after.rings)),
    added:geographic(polygonClipping.difference(after.rings,before.rings)),removed:geographic(polygonClipping.difference(before.rings,after.rings))}
}
