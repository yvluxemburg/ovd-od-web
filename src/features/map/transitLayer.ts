import Feature from 'ol/Feature'
import type Map from 'ol/Map'
import {containsCoordinate} from 'ol/extent'
import Point from 'ol/geom/Point'
import {fromLonLat} from 'ol/proj'
import type VectorSource from 'ol/source/Vector'
import {Icon,Style} from 'ol/style'
import type {Vehicle} from '../transit'

function marker(color:string,body:string){
  const svg='<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" viewBox="0 0 30 30"><circle cx="15" cy="15" r="13.5" fill="'+color+'" stroke="white" stroke-width="2"/><g transform="translate(5 5) scale(.83)" fill="none" stroke="white" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">'+body+'</g></svg>'
  return new Style({image:new Icon({src:'data:image/svg+xml,'+encodeURIComponent(svg)})})
}
export const transitStyles={
  bus:marker('#08716e','<rect x="4" y="3" width="16" height="16" rx="3"/><path d="M4 11h16M7 19v3m10-3v3M8 15h.01M16 15h.01"/>'),
  train:marker('#593aa4','<rect x="5" y="2" width="14" height="17" rx="4"/><path d="M5 10h14m-9 9-4 3m8-3 4 3M9 15h.01m6 0h.01"/>'),
}
export const vehicleKey=(vehicle:Vehicle)=>vehicle.mode+':'+vehicle.id

export function updateTransitMarkers(map:Map,source:VectorSource<Feature<Point>>,vehicles:Vehicle[]){
  const visible=map.getView().calculateExtent(map.getSize())
  const animate=!matchMedia('(prefers-reduced-motion: reduce)').matches
  const ids=new Set<string>()
  const moves:{geometry:Point;from:number[];to:number[]}[]=[]
  const added:Feature<Point>[]=[]
  for(const vehicle of vehicles){
    const id=vehicleKey(vehicle)
    if(ids.has(id))continue
    ids.add(id)
    const target=fromLonLat(vehicle.position)
    const feature=source.getFeatureById(id)
    if(!feature||Array.isArray(feature)){
      const marker=new Feature({geometry:new Point(target),vehicle})
      marker.setId(id)
      added.push(marker)
      continue
    }
    const previous=feature.get('vehicle') as Vehicle
    if(vehicle.at<previous.at)continue
    feature.set('vehicle',vehicle,true)
    const geometry=feature.getGeometry()!
    const start=geometry.getCoordinates()
    const distance=Math.hypot(start[0]-target[0],start[1]-target[1])
    if(!distance)continue
    if(animate&&distance<8000&&containsCoordinate(visible,target)){
      moves.push({geometry,from:start,to:target})
    }else{
      geometry.setCoordinates(target)
    }
  }
  for(const feature of source.getFeatures()){
    if(!ids.has(String(feature.getId())))source.removeFeature(feature)
  }
  source.addFeatures(added)
  if(!moves.length)return
  const start=performance.now()
  let frame=0,last=0
  const tick=(now:number)=>{
    const progress=Math.min(1,(now-start)/4000)
    if(now-last>=75||progress===1){
      last=now
      for(const {geometry,from,to} of moves)geometry.setCoordinates([
        from[0]+(to[0]-from[0])*progress,from[1]+(to[1]-from[1])*progress,
      ])
    }
    if(progress<1)frame=requestAnimationFrame(tick)
  }
  frame=requestAnimationFrame(tick)
  return ()=>cancelAnimationFrame(frame)
}
