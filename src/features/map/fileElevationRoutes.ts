import type {GeoJSONFeatureCollection,GeoJSONGeometry} from 'ol/format/GeoJSON'
import type {Coordinate} from '../../config'

export function fileElevationRoutes(data:GeoJSONFeatureCollection){
  return data.features.flatMap((feature,index)=>{
    const lines:number[][][]=[]
    function collect(geometry:GeoJSONGeometry){
      if(geometry.type==='LineString')lines.push(geometry.coordinates)
      if(geometry.type==='MultiLineString')lines.push(...geometry.coordinates)
      if(geometry.type==='GeometryCollection')geometry.geometries.forEach(collect)
    }
    collect(feature.geometry)
    const name=[feature.properties?.name,feature.properties?.naam,feature.properties?.label]
      .find((value):value is string=>typeof value==='string'&&!!value.trim())?.trim().slice(0,120)??'Route '+(index+1)
    return lines.map((path,part)=>({
      id:index+':'+part,
      label:name+' · object '+(index+1)+(lines.length>1?' · deel '+(part+1):''),
      line:path.map(([lon,lat]):Coordinate=>[lon,lat]),
    }))
  })
}
