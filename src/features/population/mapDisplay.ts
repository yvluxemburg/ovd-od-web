import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import Polygon from 'ol/geom/Polygon'
import type Geometry from 'ol/geom/Geometry'
import {fromLonLat} from 'ol/proj'
import {Fill,Stroke,Style} from 'ol/style'
import type {Coordinate} from '../../config'
import {fromRD} from '../geometry'
import type {GridCell} from './profile.worker'

export type PopulationMapMode='off'|'quality'|'heat'
const styles={
  zero:new Style({fill:new Fill({color:'#3c9f9e66'}),stroke:new Stroke({color:'#287d78',width:1})}),
  positive:new Style({fill:new Fill({color:'#7a54ad50'}),stroke:new Stroke({color:'#6b4898',width:1})}),
  withheld:new Style({stroke:new Stroke({color:'#9b6414',width:2,lineDash:[4,3]})}),
  unavailable:new Style({stroke:new Stroke({color:'#5d697a',width:2,lineDash:[2,4]})}),
}
const project=(coordinate:Coordinate)=>fromLonLat(fromRD(coordinate))
const heatStyle=new Style({renderer:(coordinate,state)=>{
  const [x,y]=coordinate as number[]
  const density=Number(state.feature.get('density'))
  const strength=Math.min(1,density/12000)
  const radius=14+13*strength
  const ctx=state.context
  const gradient=ctx.createRadialGradient(x,y,0,x,y,radius)
  gradient.addColorStop(0,strength>.55?'rgba(181,42,71,.75)':'rgba(104,72,158,.68)')
  gradient.addColorStop(.55,'rgba(125,77,165,.28)')
  gradient.addColorStop(1,'rgba(125,77,165,0)')
  ctx.save()
  ctx.fillStyle=gradient
  ctx.fillRect(x-radius,y-radius,radius*2,radius*2)
  ctx.restore()
}})
export function populationDisplay(cells:GridCell[],mode:PopulationMapMode){
  if(mode==='off')return []
  return cells.flatMap((cell):Feature<Geometry>[]=>{
    const [x,y,r,t]=cell.bounds
    const value=cell.residents
    if(mode==='heat'){
      if(typeof value!=='number'||value<=0)return []
      const feature=new Feature<Geometry>(new Point(project([(x+r)/2,(y+t)/2])))
      feature.set('density',value*1e6/((r-x)*(t-y)));feature.setStyle(heatStyle)
      return [feature]
    }
    const corners:Coordinate[]=[[x,y],[r,y],[r,t],[x,t],[x,y]]
    const feature=new Feature<Geometry>(new Polygon([corners.map(project)]))
    feature.setStyle(styles[typeof value==='number'?value===0?'zero':'positive':value])
    return [feature]
  })
}
