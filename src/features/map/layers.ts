import BaseLayer from 'ol/layer/Base'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import VectorTileLayer from 'ol/layer/VectorTile'
import XYZ from 'ol/source/XYZ'
import TileWMS from 'ol/source/TileWMS'
import WMTS,{optionsFromCapabilities} from 'ol/source/WMTS'
import VectorSource from 'ol/source/Vector'
import VectorTileSource from 'ol/source/VectorTile'
import TileState from 'ol/TileState'
import WMTSCapabilities from 'ol/format/WMTSCapabilities'
import GeoJSON from 'ol/format/GeoJSON'
import KML from 'ol/format/KML'
import MVT from 'ol/format/MVT'
import {Fill,Stroke,Style} from 'ol/style'
import type {Extent} from 'ol/extent'
import {transformExtent} from 'ol/proj'
import {bbox as bboxStrategy} from 'ol/loadingstrategy'
import type {Layer} from '../../config'
import {fetchBounded,query} from '../../services/network'
import {recordSource,type SourceOutcome} from '../../services/sourceStatus'
import {asbestosLayerId,asbestosService,roofCategories,roofCategory} from '../../services/asbestos'
import {fetchTerrain,includeTerrain,isTerrainLayer,loadTerrainLegend,terrainColor} from '../../services/terrainManagement'
export const geojson=new GeoJSON()
const roofStyles=new Map(roofCategories.map(category=>[category,new Style({
  fill:new Fill({color:category.color}),stroke:new Stroke({color:'#39434a',width:1.2}),
})]))
export function vectorRequest(spec:Layer,bounds:Extent,limit=400){
  if(spec.protocol==='WFS'){
    const latlon=spec.wfsAxis==='latlon'
    const crs=latlon?'urn:ogc:def:crs:EPSG::4326':'urn:ogc:def:crs:OGC::CRS84'
    const bbox=latlon?[bounds[1],bounds[0],bounds[3],bounds[2]]:bounds
    return query(spec.url,{service:'WFS',version:'2.0.0',request:'GetFeature',typeNames:spec.layer,
      srsName:crs,bbox:bbox.join(',')+','+crs,count:limit,outputFormat:'application/json'})
  }
  if(spec.protocol==='OGC API Features') return query(spec.url,{bbox:bounds.join(','),limit,f:'json'})
  if(spec.protocol==='ArcGIS FeatureServer'||spec.protocol==='ArcGIS MapServer')return query(spec.url.replace(/\/$/,'')+'/query',{
    f:'geojson',where:'1=1',geometry:bounds.join(','),geometryType:'esriGeometryEnvelope',inSR:4326,outSR:4326,
    spatialRel:'esriSpatialRelIntersects',outFields:spec.url===asbestosService?'objectid,cat_dak':'*',
    resultRecordCount:limit,returnGeometry:'true',
  })
  return spec.url
}
export function htmlFreeAttribution(spec:Layer){
  return [spec.credit,spec.license].filter(Boolean).join(' · ').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char] ?? char))
}
export async function createLayer(spec:Layer,signal:AbortSignal,health:(text:string)=>void):Promise<BaseLayer>{
  const report=(text:string,outcome:SourceOutcome,startedAt?:number,checkedAt?:number)=>{
    if(signal.aborted)return
    health(text)
    recordSource('map:'+spec.id,outcome,{startedAt,checkedAt})
  }
  const osm=spec.url==='https://tile.openstreetmap.org/{z}/{x}/{y}.png'
  const attributions=osm?'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap-bijdragers</a>':htmlFreeAttribution(spec)
  const options={crossOrigin:'anonymous',attributions}
  if(spec.protocol==='XYZ'||spec.protocol==='WMS'||spec.protocol==='WMTS'){
    let source
    if(spec.protocol==='XYZ') source=new XYZ({...options,url:spec.url,maxZoom:spec.maxZoom})
    else if(spec.protocol==='WMS') source=new TileWMS({...options,url:spec.url,params:{LAYERS:spec.layer,TILED:true,...(spec.wmsStyle?{STYLES:spec.wmsStyle}:{})}})
    else{
      const data=await fetchBounded(query(spec.url,{SERVICE:'WMTS',REQUEST:'GetCapabilities'}),signal,4_000_000)
      const capabilities=new WMTSCapabilities().read(data)
      const wmts=optionsFromCapabilities(capabilities,{layer:spec.layer,projection:'EPSG:3857'})
      if(!wmts?.urls?.length || wmts.urls.some(url=>!url.startsWith('https://'))) throw Error('WMTS-laag of Web Mercator-tegelmatrix ontbreekt.')
      source=new WMTS({...wmts,...options})
    }
    source.on('tileloaderror',()=>report('Kaarttegels onbereikbaar.','failure'))
    source.on('tileloadend',event=>{
      if(event.tile.getState()===TileState.LOADED)report('Beschikbaar','success')
      else if(!signal.aborted)health('Beschikbaar')
    })
    return new TileLayer({source,cacheSize:128,preload:0,minZoom:spec.minZoom})
  }
  if(spec.protocol==='Vector tiles'){
    const source=new VectorTileSource({...options,format:new MVT(),url:spec.url,maxZoom:spec.maxZoom})
    source.on('tileloaderror',()=>report('Vectortegels onbereikbaar.','failure'))
    source.on('tileloadend',event=>{
      if(event.tile.getState()===TileState.LOADED)report('Beschikbaar','success')
      else if(!signal.aborted)health('Beschikbaar')
    })
    return new VectorTileLayer({source,cacheSize:128})
  }
  const isAsbestos=spec.id===asbestosLayerId&&spec.url===asbestosService&&spec.protocol==='ArcGIS FeatureServer'
  const terrain=isTerrainLayer(spec)
  const bounded=spec.protocol==='WFS'||spec.protocol==='OGC API Features'||spec.protocol==='ArcGIS FeatureServer'||spec.protocol==='ArcGIS MapServer'
  const maxResolution=isAsbestos?9.6:terrain?(spec.terrainFilters?.managers.length===1?150:30):55
  const format=spec.protocol==='KML'?new KML({extractStyles:false,showPointNames:false}):geojson
  const source=new VectorSource({format,attributions:options.attributions,strategy:bounded?bboxStrategy:undefined})
  let request:AbortController|undefined
  let last:Extent|undefined
  let failed:Extent|undefined
  source.setLoader((extent,resolution,projection,success,failure)=>{
    if(signal.aborted) {failure?.();return}
    if(bounded&&resolution>maxResolution){
      request?.abort()
      if(last){source.clear(true);source.removeLoadedExtent(last);last=undefined}
      if(failed){source.removeLoadedExtent(failed);failed=undefined}
      // OpenLayers registers the extent after the loader returns, also when we skip a request.
      queueMicrotask(()=>source.removeLoadedExtent(extent))
      health(isAsbestos?'Zoom in voor dakcontouren.':'Zoom in voor objecten.');failure?.();return
    }
    request?.abort()
    if(failed){source.removeLoadedExtent(failed);failed=undefined}
    const own=new AbortController()
    request=own
    const combined=AbortSignal.any([signal,own.signal])
    health('Laden…')
    const startedAt=Date.now()
    const bounds=transformExtent(extent,projection,'EPSG:4326')
    const load=terrain?fetchTerrain(bounds,combined,undefined,spec.terrainFilters?.managers).then(batch=>({
      type:'FeatureCollection',features:batch.polygons.filter(item=>includeTerrain(item.record,spec.terrainFilters)).map(item=>({
        type:'Feature',id:item.id,geometry:item.geometry,properties:{manager:item.record.manager},
      })),terrainBatch:batch,
    })):fetchBounded(vectorRequest(spec,bounds),combined).then(data=>bounded?JSON.parse(data):data)
    void load
      .then(data=>{
        combined.throwIfAborted()
        const content=data
        if(bounded&&(content?.type!=='FeatureCollection'||!Array.isArray(content.features)))throw Error('Kaartgegevens niet beschikbaar bij de bron.')
        const features=format.readFeatures(content,{featureProjection:projection})
        if(features.length>2000) throw Error('Te veel objecten.')
        if(last&&last!==extent) source.removeLoadedExtent(last)
        source.clear(true)
        source.addFeatures(features)
        last=extent
        success?.(features)
        const partial=terrain?content.terrainBatch.partial:bounded&&(features.length>=400||Number(content.numberMatched??content.totalFeatures)>features.length)
        const status=partial?'Resultaten begrensd. Zoom verder in.':isAsbestos&&!features.length?'Geen dakcontouren in dit kaartbeeld.':
          terrain&&!features.length?'Geen beheerregistraties in dit kaartbeeld met deze filters.':'Beschikbaar'
        const cacheInfo=terrain&&content.terrainBatch.cached?' · Opgehaald '+new Date(content.terrainBatch.at).toLocaleString('nl-NL'):''
        const fromCache=terrain&&content.terrainBatch.cached
        report(status+cacheInfo,partial?'partial':'success',fromCache?undefined:startedAt,fromCache?Date.parse(content.terrainBatch.at):undefined)
      }).catch(e=>{
        if(combined.aborted)source.removeLoadedExtent(extent)
        else{
          // Keep the failed extent until the view changes. A redraw alone should not retry it.
          failed=extent
          report(String(e.message??e),'failure',startedAt)
        }
        failure?.()
      })
  })
  if(isAsbestos)return new VectorLayer({source,className:'ol-layer asbestos-roofs-layer',style:feature=>roofStyles.get(roofCategory(feature.get('cat_dak')))})
  if(terrain){
    const styles=new Map<string,Style>()
    const colors=new Map<string,string>()
    const layer=new VectorLayer({source,className:'ol-layer terrain-managers-layer',style:feature=>{
      const name=String(feature.get('manager'))
      if(!styles.has(name)){
        const color=colors.get(name)??terrainColor(name)
        styles.set(name,new Style({stroke:new Stroke({color,width:2}),fill:new Fill({color:color.replace(/^(hsl|rgb)\((.+)\)$/,(_,kind,value)=>kind==='rgb'?'rgba('+value+',.24)':'hsl('+value+' / .24)')})}))
      }
      return styles.get(name)
    }})
    void loadTerrainLegend(signal).then(entries=>{
      if(signal.aborted)return
      entries.forEach(entry=>{if(entry.color)colors.set(entry.name,entry.color)})
      styles.clear()
      layer.changed()
    }).catch(()=>{/* Stable fallback colors remain available. */})
    return layer
  }
  return new VectorLayer({source})
}
