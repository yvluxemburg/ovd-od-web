import {booleanIntersects} from '@turf/boolean-intersects'
import type Feature from 'ol/Feature'
import type {Extent} from 'ol/extent'
import {transformExtent} from 'ol/proj'
import type {GeoJSONGeometry} from 'ol/format/GeoJSON'
import type {AreaGeometry} from '../researchArea'
import {geojson} from './layers'
import {describeMapObject,type ObjectSource} from './objectInfo'

export type SpatialObject={id:number;title:string;layer:string;credit:string;geometry:GeoJSONGeometry;extent:Extent}
export type SpatialSelection={objects:SpatialObject[];layers:number;truncated:boolean;ignored:number}
export const spatialSelectionLimit=250
const candidateLimit=4000
const projection={featureProjection:'EPSG:3857',dataProjection:'EPSG:4326'}

export function selectSpatialObjects(area:AreaGeometry,sources:{spec:ObjectSource;features:Feature[]}[]):SpatialSelection{
  const result:SpatialSelection={objects:[],layers:sources.length,truncated:false,ignored:0}
  let tested=0
  for(const {spec,features} of sources){
    for(const feature of features){
      if(tested++>=candidateLimit)return {...result,truncated:true}
      const shape=feature.getGeometry()
      if(!shape)continue
      try{
        const geometry=geojson.writeGeometryObject(shape,projection)
        if(!booleanIntersects(area,geometry))continue
        if(result.objects.length===spatialSelectionLimit)return {...result,truncated:true}
        const details=describeMapObject(spec,feature.getProperties())
        result.objects.push({id:result.objects.length,title:details?.title||spec.name,layer:spec.name,credit:spec.credit,
          geometry,extent:transformExtent(shape.getExtent(),'EPSG:3857','EPSG:4326')})
      }catch{result.ignored++}
    }
  }
  return result
}

export function spatialSelectionGeo(area:AreaGeometry,selection:SpatialSelection){
  return {type:'FeatureCollection',selection:{limited:selection.truncated,ignored:selection.ignored},
    features:[{type:'Feature',geometry:area,properties:{soort:'Selectiegebied'}},
      ...selection.objects.map(({geometry,title,layer,credit})=>({type:'Feature',geometry,properties:{naam:title,kaartlaag:layer,bron:credit}}))]}
}
