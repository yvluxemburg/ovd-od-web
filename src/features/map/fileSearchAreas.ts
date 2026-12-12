import type {GeoJSONFeatureCollection,GeoJSONGeometry} from 'ol/format/GeoJSON'

function containsPolygon(geometry:GeoJSONGeometry):boolean{
  return geometry.type==='Polygon'||geometry.type==='MultiPolygon'
    ||geometry.type==='GeometryCollection'&&geometry.geometries.some(containsPolygon)
}

export function fileSearchAreas(data:GeoJSONFeatureCollection){
  let hasComplexAreas=false
  const areas=data.features.flatMap((feature,index)=>{
    const shape=feature.geometry
    const rings=shape.type==='Polygon'?shape.coordinates:
      shape.type==='MultiPolygon'&&shape.coordinates.length===1?shape.coordinates[0]:undefined
    if(rings?.length!==1){
      hasComplexAreas ||= containsPolygon(shape)
      return []
    }
    const value=[feature.properties?.name,feature.properties?.naam,feature.properties?.label]
      .find((item):item is string=>typeof item==='string'&&!!item.trim())
    return [{index,name:value?.trim().slice(0,120)??'Vlak '+(index+1),ring:rings[0]}]
  })
  return {areas,hasComplexAreas}
}
