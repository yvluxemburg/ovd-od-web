import {forwardRef,useEffect,useImperativeHandle,useRef,useState} from 'react'
import {BusFront,LocateFixed,Minus,Plus,Navigation,PanelRightOpen,TrainFront,X} from 'lucide-react'
import Map from 'ol/Map'
import View from 'ol/View'
import Feature from 'ol/Feature'
import type {Extent} from 'ol/extent'
import type Geometry from 'ol/geom/Geometry'
import Collection from 'ol/Collection'
import Point from 'ol/geom/Point'
import LineString from 'ol/geom/LineString'
import Polygon from 'ol/geom/Polygon'
import MultiPolygon from 'ol/geom/MultiPolygon'
import MultiPoint from 'ol/geom/MultiPoint'
import Circle from 'ol/geom/Circle'
import Draw,{createBox} from 'ol/interaction/Draw'
import Modify from 'ol/interaction/Modify'
import BaseLayer from 'ol/layer/Base'
import TileLayer from 'ol/layer/Tile'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import TileWMS from 'ol/source/TileWMS'
import {defaults as controls,ScaleLine} from 'ol/control'
import {defaults as interactions} from 'ol/interaction'
import {Fill,Stroke,Style,Circle as Dot,RegularShape,Text} from 'ol/style'
import {fromLonLat,toLonLat,transformExtent} from 'ol/proj'
import type {Config,Coordinate,Layer} from '../../config'
import {createLayer,geojson} from './layers'
import {areaVertices,type AreaGeometry} from '../researchArea'
import {ring} from '../geometry'
import {recordSource} from '../../services/sourceStatus'
import {surfaceWaterSource,waterinfoSource,waterworksSource,type WaterOverlay} from '../../services/waterIncident'
import type {WindVector} from '../weather/windField'
import {createWindLayer} from '../weather/windLayer'
import type {Vehicle} from '../transit'
import {transitStyles,updateTransitMarkers,vehicleKey} from './transitLayer'
import {EnvironmentObjectCard} from './EnvironmentObjectCard'
import {environmentGroups,type EnvironmentMarker} from '../summarizeEnvironment'
import {P2000AlertCard} from '../P2000Panel'
import {p2000Services,p2000Source,type P2000Alert,type P2000Service} from '../../services/p2000'
import {asbestosLayerId,asbestosService} from '../../services/asbestos'
import {isTerrainLayer} from '../../services/terrainManagement'
import {inspectTerrain} from './terrainObjects'
import {planningEntry} from '../planning/catalog'
import {inspectPlanning,type PlanningReading} from '../planning/location'
import {AsbestosRoofCard,type RoofSelection} from './AsbestosRoofCard'
import type {IncidentSample} from '../incidents/incidentSamples'
import {SampleMapCard} from './SampleMapCard'
import {drawingLabel,drawingPolygon,drawingVertices,DrawingHistory,exportDrawing,validDrawing,type DrawingControls,type DrawTool} from './drawings'
import type {LocalMapFile} from './localFiles'
import {MapObjectCard} from './MapObjectCard'
import {describeMapObject,describeWaterObject,inspectWms,objectGroupText,wmsFeatureCount,type ObjectGroup,type WaterMapObject} from './objectInfo'
import type {MapObjectTarget} from './MapObjectCard'
import {addAerialLayer,aerialCredit,aerialPhotos,type AerialComparison,type AerialPair,type AerialTileStatus} from './aerialComparison'
import {populationDisplay,type PopulationMapMode} from '../population/mapDisplay'
import type {GridCell} from '../population/profile.worker'
import type {ScenarioChange} from '../population/scenarios'
import {cbsSource,reportYear} from '../population/catalog'
import {selectSpatialObjects,type SpatialObject,type SpatialSelection} from './spatialSelection'
export type Tool=DrawTool|'edit'|'research-edit'|'elevation-line'|'population-polygon'|'population-rectangle'|null
export type Area={id:string;center:Coordinate;radius:number;direction:number;angle:number}
export type MapApi={go:(position:Coordinate,zoom?:number)=>void; center:()=>{position:Coordinate;zoom:number;rotation:number}; gps:(onLocated?:()=>void)=>void;
  windPoints:()=>Coordinate[];
  showEnvironmentObject:(item:EnvironmentMarker)=>void; showEnvironmentArea:()=>void; showP2000:(alert:P2000Alert)=>void;
  showSample:(sample:IncidentSample)=>void;
  finishSketch:()=>void;
  readResearchEdit:()=>AreaGeometry|undefined;
  clear:()=>void; resetDrawings:()=>void; removeDrawing:()=>void; undoDrawing:()=>void; redoDrawing:()=>void;
  fitLocalFile:(extent:Extent)=>void;
  selectObjects:(area:AreaGeometry)=>SpatialSelection; highlightObjects:(objects:SpatialObject[])=>void;
  exportFeatures:(areasOnly?:boolean)=>unknown; screenshot:()=>Promise<string>; inspect:()=>Promise<string[]>; showPlanning:(position:Coordinate)=>void}
type Props={config:Config; selected:Coordinate|null; onSelect:(p:Coordinate)=>void; tool:Tool; onDraw:(value:string)=>void;
  onDrawingControls:(value:DrawingControls)=>void;
  elevationLine:Coordinate[]|null;onElevationLine:(line:Coordinate[])=>void;
  populationOutline:AreaGeometry|null;onPopulationOutline:(outline:Coordinate[])=>void;
  populationGrid?:GridCell[];populationMode:PopulationMapMode;populationChange:ScenarioChange|null;
  localFiles:LocalMapFile[];
  incidentLocation?:Coordinate; incidentPreview:boolean; onPlaceIncident?:(position:Coordinate)=>void;
  samples?:IncidentSample[]; onSamplePopup:()=>void;
  areas:Area[]; researchOutline:AreaGeometry|null; onResearchOutline:(outline:Coordinate[])=>void;
  researchEdit:AreaGeometry|null;
  analysisAt?:string; results:EnvironmentMarker[]; onEnvironmentPopup:()=>void; weather:{position:Coordinate;direction:number;speed:string}[];
  stationMarker?:{position:Coordinate;label:string}|null;
  waterOverlay?:WaterOverlay|null;
  vehicles:Vehicle[];
  p2000Alerts:P2000Alert[];onP2000Popup:()=>void;attachP2000:(item:P2000Alert)=>void;canAttachP2000:boolean;p2000Attaching:boolean;p2000Stale:boolean;
  facilityAttribution:boolean;
  objectTarget?:MapObjectTarget;
  windField?:WindVector[]; windPaused:boolean;
  status:(s:string)=>void; onHealth:(id:string,status:string)=>void; onPanel:()=>void; panelOpen:boolean; reload:number;
  onView:(p:Coordinate)=>void;
  aerial:AerialComparison|null;aerialRevision:number;setAerialSplit:(split:number)=>void;stopAerial:()=>void}
const style=(color:string,fill:string)=>new Style({stroke:new Stroke({color,width:2}),fill:new Fill({color:fill}),image:new Dot({radius:6,fill:new Fill({color}),stroke:new Stroke({color:'#fff',width:2})})})
const userStyle=style('#087f70','#087f7038')
const elevationLineStyle=[
  new Style({stroke:new Stroke({color:'#fff',width:7})}),
  new Style({stroke:new Stroke({color:'#8a4d10',width:4,lineDash:[9,5]})}),
]
function projectResearchGeometry(area:AreaGeometry){
  return (area.type==='Polygon'?new Polygon(area.coordinates):new MultiPolygon(area.coordinates)).transform('EPSG:4326','EPSG:3857')
}
const localFileStyle=style('#5941ad','#5941ad30')
const spatialSelectionStyle=style('#e86412','#e8641242')
const researchEditStyle=[
  style('#6d41b8','#6d41b824'),
  new Style({image:new Dot({radius:5,fill:new Fill({color:'#cf346f'}),stroke:new Stroke({color:'#fff',width:2})}),
    geometry:feature=>{
      const shape=feature.getGeometry()
      const rings=shape instanceof Polygon?shape.getCoordinates():shape instanceof MultiPolygon?shape.getCoordinates().flat():[]
      return new MultiPoint(rings.flatMap(ring=>ring.slice(0,-1)))
    }}),
]
const drawnAreaStyle=style('#ba3d57','#aa3d573e')
const circleStyle=new Style({stroke:userStyle.getStroke()!,fill:userStyle.getFill()!,geometry:feature=>{
  const geometry=feature.getGeometry()
  return geometry instanceof Circle?drawingPolygon(geometry):undefined
}})
const drawingHandles=new Style({
  image:new Dot({radius:5,fill:new Fill({color:'#fff'}),stroke:new Stroke({color:'#193143',width:2})}),
  geometry:feature=>feature instanceof Feature?drawingVertices(feature.getGeometry()):undefined,
})
const resultStyle=style('#6d41b8','#6d41b830')
const environmentMarkerStyles=new globalThis.Map(environmentGroups.map(group=>[group.id,[
  new Style({image:new Dot({radius:7,fill:new Fill({color:group.color}),stroke:new Stroke({color:'#fff',width:2})}),zIndex:4}),
  new Style({image:new Dot({radius:10,fill:new Fill({color:group.color}),stroke:new Stroke({color:'#142b3e',width:3})}),zIndex:9}),
]]))
const p2000Styles=Object.fromEntries(Object.entries(p2000Services).map(([id,item])=>[id,new Style({
  image:new RegularShape({points:3,radius:12,fill:new Fill({color:item.color}),stroke:new Stroke({color:'#fff',width:2})}),
})])) as Record<P2000Service,Style>
const selectedStyle=new Style({image:new Dot({radius:9,fill:new Fill({color:'#087f70'}),stroke:new Stroke({color:'#ffffff',width:3})})})
const incidentPinStyle=(label:string,color:string,textColor=color)=>new Style({
  image:new RegularShape({points:4,radius:14,fill:new Fill({color}),stroke:new Stroke({color:'#fff',width:3})}),
  text:new Text({text:label,offsetY:-24,font:'bold 13px system-ui',fill:new Fill({color:textColor}),stroke:new Stroke({color:'#fff',width:4})}),
  zIndex:10,
})
const incidentStyle=incidentPinStyle('Incidentlocatie','#ae2241','#7a1430')
const incidentPreviewStyle=incidentPinStyle('Conceptlocatie','#7e5100')
const gpsStyle=style('#1877d2','#1877d235')
const sampleStyle=new Style({
  image:new RegularShape({points:6,radius:10,fill:new Fill({color:'#244d9b'}),stroke:new Stroke({color:'#fff',width:2})}),
  text:new Text({text:'M',font:'bold 10px system-ui',fill:new Fill({color:'#fff'})}),
  zIndex:11,
})
const waterStyles={water:style('#0673b5','#0673b533'),works:style('#b65013','#b6501333'),measurement:resultStyle}
const waterRadiusStyle=new Style({stroke:new Stroke({color:'#0673b5',width:2,lineDash:[7,4]}),fill:new Fill({color:'#0673b514'})})
const areaColors=[['#cf6516','#f593573e'],['#9b37aa','#aa50bd3e'],['#ba3d57','#aa3d573e']]
function vector(){return new VectorSource()}
function exportImage(map:Map, credits:string,aerial:AerialComparison|null){
  return new Promise<string>((resolve,reject)=>{
    const stop=setTimeout(()=>reject(Error('De kaart kon binnen 5 seconden niet worden geëxporteerd.')),5000)
    map.once('postrender',()=>{
      clearTimeout(stop)
      try{
        const size=map.getSize()
        if(!size) throw Error('Kaart is nog niet beschikbaar.')
        const output=document.createElement('canvas')
        output.width=size[0];output.height=size[1]
        const ctx=output.getContext('2d')!
        ctx.fillStyle='#e7eee9';ctx.fillRect(0,0,...size as [number,number])
        for(const canvas of map.getViewport()?.querySelectorAll<HTMLCanvasElement>('.ol-layer canvas')??[]){
          if(!canvas.width||canvas.closest('.p2000-layer,.asbestos-roofs-layer,.terrain-managers-layer')) continue
          ctx.save()
          const value=canvas.style.transform
          if(value){const t=new DOMMatrix(value);ctx.setTransform(t.a,t.b,t.c,t.d,t.e,t.f)}
          ctx.globalAlpha=Number(canvas.parentElement?.style.opacity||canvas.style.opacity||1)
          if(canvas.closest('.map-dark')) ctx.filter='invert(1) hue-rotate(180deg) saturate(.72)'
          ctx.drawImage(canvas,0,0);ctx.restore()
        }
        if(aerial){
          const x=size[0]*aerial.split/100
          ctx.fillStyle='#fff';ctx.fillRect(x-1,0,2,size[1])
          ctx.fillStyle='#142b3e';ctx.fillRect(0,0,size[0],24)
          ctx.fillStyle='#fff';ctx.font='12px system-ui'
          ctx.fillText('Links '+aerialPhotos[aerial.left].label+' · rechts '+aerialPhotos[aerial.right].label,10,16,size[0]-20)
        }
        ctx.fillStyle='#142b3e';ctx.fillRect(0,size[1]-27,size[0],27)
        ctx.fillStyle='white';ctx.font='12px system-ui';ctx.fillText(credits,10,size[1]-9,size[0]-20)
        resolve(output.toDataURL())
      }catch{reject(Error('Kaartbeeld is niet beschikbaar voor export. Controleer bronrechten en CORS.'))}
    })
    map.render()
  })
}
export const MapPanel=forwardRef<MapApi,Props>(function MapPanel(props,ref){
  const finishableDraw=useRef<Draw|null>(null)
  const researchDraft=useRef<{shape:Polygon|MultiPolygon;modified:boolean}|null>(null)
  const node=useRef<HTMLDivElement>(null)
  const mapRef=useRef<Map|null>(null)
  const values=useRef(props)
  values.current=props
  const [aerialHealth,setAerialHealth]=useState<Record<keyof AerialPair,AerialTileStatus>>({left:'loading',right:'loading'})
  const aerialHealthRef=useRef(aerialHealth)
  const drawings=useRef(vector())
  const drawingHistory=useRef(new DrawingHistory())
  const drawingTypes=useRef(new WeakMap<Feature,DrawTool>())
  const drawingSelection=useRef(new Collection<Feature>())
  const overlays=useRef(vector())
  const gpsSource=useRef(vector())
  const transitSource=useRef(new VectorSource<Feature<Point>>())
  const p2000LayerSource=useRef(new VectorSource<Feature<Point>>())
  const layers=useRef(new globalThis.Map<string,{signature:string;control:AbortController;layer?:BaseLayer}>())
  const localLayers=useRef(new globalThis.Map<string,VectorLayer<VectorSource>>())
  const spatialHighlights=useRef(vector())
  const selectedRef=useRef<Coordinate|null>(null)
  const inspector=useRef<AbortController|null>(null)
  const tapInspector=useRef<AbortController|null>(null)
  const chooseDrawing=(feature?:Feature)=>{
    const previous=drawingSelection.current.item(0)
    if(previous===feature)return
    drawingSelection.current.clear()
    if(feature)drawingSelection.current.push(feature)
    previous?.changed()
    feature?.changed()
  }
  const reportDrawingControls=()=>{
    const selected=drawingSelection.current.item(0)
    const source=drawings.current
    if(selected&&!source.hasFeature(selected))chooseDrawing()
    values.current.onDrawingControls({
      count:source.getFeatures().length,selected:drawingSelection.current.getLength()>0,
      canUndo:drawingHistory.current.canUndo,canRedo:drawingHistory.current.canRedo,
    })
  }
  const [following,setFollowing]=useState(false)
  const [rotation,setRotation]=useState(0)
  const [accuracy,setAccuracy]=useState<number>()
  const [pickedVehicle,setPickedVehicle]=useState<string>()
  const [pickedEnvironment,setPickedEnvironment]=useState<{at:string;item:EnvironmentMarker;nearby:EnvironmentMarker[]}>()
  const [pickedP2000,setPickedP2000]=useState<{id:string;nearby:string[]}>()
  const [pickedRoof,setPickedRoof]=useState<RoofSelection>()
  const [pickedSample,setPickedSample]=useState<{id:string;nearby:string[]}>()
  const [pickedObjects,setPickedObjects]=useState<{groups:ObjectGroup[];busy:boolean;position:Coordinate;observedAt:string}>()
  const [pickedPlanning,setPickedPlanning]=useState<{position:Coordinate;reading?:PlanningReading}>()
  const planningJob=useRef<AbortController|null>(null)
  const clearPlanning=()=>{planningJob.current?.abort();setPickedPlanning(undefined)}
  const showPlanning=(position:Coordinate,specs:Layer[])=>{
    clearPlanning()
    if(!navigator.onLine||!specs.length)return
    const request=new AbortController()
    planningJob.current=request
    setPickedPlanning({position})
    values.current.onEnvironmentPopup()
    void inspectPlanning(position,specs,request.signal).then(reading=>{
      if(!request.signal.aborted)setPickedPlanning({position,reading})
    }).catch(()=>{if(!request.signal.aborted)setPickedPlanning(undefined)})
  }
  const vehicle=pickedVehicle?props.vehicles.find(item=>vehicleKey(item)===pickedVehicle):undefined
  const p2000Alert=pickedP2000?props.p2000Alerts.find(item=>item.id===pickedP2000.id):undefined
  const sample=props.samples?.find(item=>item.id===pickedSample?.id)
  const environmentObject=pickedEnvironment&&pickedEnvironment.at===props.analysisAt?pickedEnvironment:undefined
  const clearPickedObjects=()=>{
    tapInspector.current?.abort()
    setPickedObjects(undefined)
    clearPlanning()
  }
  const hitObjects=(map:Map,pixel:number[])=>{
    const groups=new globalThis.Map<BaseLayer,ObjectGroup>()
    map.forEachFeatureAtPixel(pixel,(feature,layer)=>{
      if(!layer||layer.getOpacity()===0)return
      const id=layer.get('sourceId')
      const localFileName=layer.get('localFileName') as string|undefined
      const waterObject=feature.get('waterObject') as WaterMapObject|undefined
      const source=values.current.config.layers.find(item=>item.id===id&&!item.base&&item.active)??
        (localFileName?{id:localFileName,name:localFileName,credit:'Lokaal kaartbestand'}:undefined)
      if(waterObject){
        if(groups.size>=9&&!groups.has(layer))return
        const waterGroup:ObjectGroup=groups.get(layer)??{source:{id:'water-results',name:'Waterincidentanalyse',credit:''},objects:[],state:'success'}
        if(waterGroup.objects.length>=wmsFeatureCount){waterGroup.state='partial';return}
        waterGroup.objects.push(describeWaterObject(waterObject))
        groups.set(layer,waterGroup)
        return
      }
      if(!source||isTerrainLayer(source)||groups.size>=9&&!groups.has(layer))return
      const group:ObjectGroup=groups.get(layer)??{source,objects:[],state:'success'}
      if(group.objects.length>=wmsFeatureCount){group.state='partial';return}
      const object=describeMapObject(source,feature.getProperties())
      if(object){group.objects.push(object);groups.set(layer,group)}
    },{hitTolerance:6})
    return [...groups.values()]
  }
  const queryObjects=(map:Map,coordinate:number[],control:AbortController)=>{
    const view=map.getView()
    const resolution=view.getResolution()
    if(!resolution)return []
    return [...layers.current.entries()].flatMap(([id,entry])=>{
      const spec=values.current.config.layers.find(layer=>layer.id===id&&layer.active&&!layer.base)
      const layer=entry.layer
      const source=layer instanceof TileLayer?layer.getSource():null
      if(!spec||planningEntry(spec)||!(layer instanceof TileLayer||layer instanceof VectorLayer)||!layer.isVisible(view)||layer.getOpacity()===0)return []
      const signal=AbortSignal.any([control.signal,entry.control.signal])
      if(isTerrainLayer(spec))return [()=>inspectTerrain(spec,toLonLat(coordinate) as Coordinate,signal)]
      if(!(source instanceof TileWMS)||!(layer instanceof TileLayer))return []
      const url=source.getFeatureInfoUrl(coordinate,resolution,view.getProjection(),{INFO_FORMAT:'application/json',FEATURE_COUNT:wmsFeatureCount})
      return url?[()=>inspectWms(spec,url,signal)]:[]
    }).reverse()
  }
  const showClickedObjects=(map:Map,pixel:number[],coordinate:number[])=>{
    const control=new AbortController()
    tapInspector.current=control
    const vectorGroups=hitObjects(map,pixel)
    const requests=queryObjects(map,coordinate,control)
    const waterSelected=vectorGroups.some(group=>group.source.id==='water-results')
    if(!waterSelected)values.current.onSelect(toLonLat(coordinate) as Coordinate)
    const point=toLonLat(coordinate).map(value=>Number(value.toFixed(7))) as Coordinate
    const planLayers=values.current.config.layers.filter(layer=>layer.active&&layer.opacity>0&&planningEntry(layer))
    if(planLayers.length)showPlanning(point,planLayers)
    if(!vectorGroups.length&&!requests.length)return
    const position=point
    const observedAt=new Date().toISOString()
    setPickedObjects({groups:vectorGroups,busy:requests.length>0,position,observedAt})
    if(vectorGroups.length)values.current.onEnvironmentPopup()
    if(!requests.length)return
    // Keep fast replies visible while other sources finish independently.
    const groups:(ObjectGroup|null)[]=requests.map(()=>null)
    let remaining=requests.length
    let revealed=vectorGroups.length>0
    requests.forEach((request,index)=>void request().then(group=>{
      if(control.signal.aborted)return
      groups[index]=group
      remaining--
      if(!revealed&&group&&(group.objects.length||group.message)){
        revealed=true
        values.current.onEnvironmentPopup()
      }
      const visible=[...vectorGroups,...groups.filter((item):item is ObjectGroup=>!!item&&item.state!=='empty')]
      setPickedObjects(visible.length||remaining?{groups:visible,busy:remaining>0,position,observedAt}:undefined)
    }))
  }
  const watch=useRef<number|undefined>(undefined)
  const gpsRequest=useRef(0)
  const go=(p:Coordinate,z?:number)=>{
    clearPlanning()
    const view=mapRef.current?.getView()
    if(!view)return
    view.cancelAnimations();view.setCenter(fromLonLat(p))
    if(z!==undefined)view.setZoom(z)
  }
  function stopGps(){
    gpsRequest.current++
    if(watch.current!==undefined){navigator.geolocation?.clearWatch(watch.current);watch.current=undefined}
    setFollowing(false)
  }
  function locate(follow=false,onLocated?:()=>void){
    const status=values.current.status
    if(!window.isSecureContext){status('Locatie vereist HTTPS. Open de openbare OvD-OD-app rechtstreeks.');return}
    const geo=navigator.geolocation
    if(!geo){status('Deze browser biedt geen apparaatlocatie. Open OvD-OD rechtstreeks in je browser.');return}
    stopGps()
    const request=gpsRequest.current
    status('Apparaatlocatie ophalen… Geef locatiegebruik toestemming als je browser daarom vraagt.')
    const success=(result:GeolocationPosition)=>{
      if(request!==gpsRequest.current)return
      const {longitude,latitude,accuracy}=result.coords
      const p:Coordinate=[longitude,latitude]
      setAccuracy(accuracy)
      const accuracyFeature=new Feature(new Polygon([ring(p,accuracy).map(c=>fromLonLat(c))]))
      gpsSource.current.clear()
      gpsSource.current.addFeatures([accuracyFeature,new Feature(new Point(fromLonLat(p)))])
      if(!follow){values.current.onSelect(p);go(p,Math.max(14,mapRef.current?.getView().getZoom()??14));onLocated?.()}
      else go(p)
      status('Apparaatlocatie bijgewerkt · ±'+Math.round(accuracy)+' m')
    }
    const fail=(error:GeolocationPositionError)=>{
      if(request!==gpsRequest.current)return
      if(follow)stopGps()
      status(error.code===1?'Locatietoegang is geblokkeerd. Open OvD-OD rechtstreeks, sta locatie toe in je browser en controleer de apparaatinstellingen.':
        'Geen apparaatlocatie ontvangen. Controleer of locatievoorzieningen aanstaan en probeer opnieuw.')
    }
    const precise={enableHighAccuracy:true,maximumAge:5000,timeout:20000}
    try{
      if(follow){watch.current=geo.watchPosition(success,fail,precise);setFollowing(true)}
      else geo.getCurrentPosition(success,error=>{
        if(request!==gpsRequest.current)return
        if(error.code===1){fail(error);return}
        status('Nog geen locatie ontvangen. De app probeert een nauwkeurige bepaling.')
        geo.getCurrentPosition(success,fail,precise)
      },{enableHighAccuracy:false,maximumAge:5000,timeout:8000})
    }catch{status('De browser kon de locatieopvraag niet starten. Open OvD-OD rechtstreeks en probeer opnieuw.')}
  }
  useImperativeHandle(ref,()=>({
    readResearchEdit:()=>{
      const draft=researchDraft.current
      if(!draft?.modified)return
      const shape=draft.shape.clone().transform('EPSG:3857','EPSG:4326')
      return shape instanceof Polygon?{type:'Polygon',coordinates:shape.getCoordinates()}:{type:'MultiPolygon',coordinates:shape.getCoordinates()}
    },
    finishSketch:()=>{
      const feature=finishableDraw.current?.finishDrawing()
      if(!feature)values.current.status('Tik eerst op de kaart om de vorm te tekenen.')
    },
    go,showPlanning:position=>{
      clearPickedObjects()
      showPlanning(position,values.current.config.layers.filter(planningEntry))
    },center:()=>{
      const view=mapRef.current?.getView()
      return {position:toLonLat(view?.getCenter()??fromLonLat(props.config.center)) as Coordinate,
        zoom:view?.getZoom()??props.config.zoom,rotation:(view?.getRotation()??0)%(2*Math.PI)}
    },
    gps:onLocated=>locate(false,onLocated),
    fitLocalFile:extent=>{
      const map=mapRef.current
      if(!map)return
      map.getView().cancelAnimations()
      map.getView().fit(transformExtent(extent,'EPSG:4326',map.getView().getProjection()),{maxZoom:17,padding:[65,25,30,25]})
    },
    clear:()=>{
      const source=drawings.current
      const removed=source.getFeatures()
      if(!removed.length)return
      source.clear()
      drawingHistory.current.record({undo:()=>source.addFeatures(removed),redo:()=>source.clear()})
      reportDrawingControls()
    },
    resetDrawings:()=>{
      drawings.current.clear()
      drawingHistory.current.clear()
      reportDrawingControls()
    },
    removeDrawing:()=>{
      const feature=drawingSelection.current.item(0)
      const source=drawings.current
      if(!feature||!source.hasFeature(feature))return
      source.removeFeature(feature)
      drawingHistory.current.record({undo:()=>source.addFeature(feature),redo:()=>source.removeFeature(feature)})
      reportDrawingControls()
    },
    undoDrawing:()=>{drawingHistory.current.undo();reportDrawingControls()},
    redoDrawing:()=>{drawingHistory.current.redo();reportDrawingControls()},
    windPoints:()=>{
      const map=mapRef.current,size=map?.getSize()
      if(!map||!size?.[0]||!size[1])return []
      const positions=new globalThis.Map<string,Coordinate>()
      const columns=size[0]<500?[.18,.5,.82]:[.16,.39,.62,.85]
      for(const row of [.22,.42,.62,.82])for(const column of columns){
        const [lon,lat]=toLonLat(map.getCoordinateFromPixel([size[0]*column,size[1]*row]))
        const p:Coordinate=[Number(lon.toFixed(3)),Number(lat.toFixed(3))]
        if(p.every(Number.isFinite)&&Math.abs(p[0])<=180&&Math.abs(p[1])<=85)positions.set(p.join(','),p)
      }
      return [...positions.values()]
    },
    showEnvironmentObject:(item)=>{
      const at=values.current.analysisAt
      if(!at)return
      clearPickedObjects()
      setPickedVehicle(undefined)
      setPickedP2000(undefined)
      setPickedRoof(undefined)
      setPickedSample(undefined)
      setPickedEnvironment({at,item,nearby:[item]})
      go(item.position,17)
    },
    showEnvironmentArea:()=>{
      const outline=values.current.researchOutline
      if(!outline)return
      clearPickedObjects()
      setPickedEnvironment(undefined)
      setPickedVehicle(undefined)
      setPickedP2000(undefined)
      setPickedRoof(undefined)
      setPickedSample(undefined)
      const view=mapRef.current?.getView()
      view?.cancelAnimations()
      view?.fit(projectResearchGeometry(outline),
        {padding:[65,54,94,34],maxZoom:17})
    },
    showP2000:(alert)=>{
      if(!alert.position)return
      clearPickedObjects()
      setPickedVehicle(undefined)
      setPickedEnvironment(undefined)
      setPickedRoof(undefined)
      setPickedSample(undefined)
      setPickedP2000({id:alert.id,nearby:[alert.id]})
      go(alert.position,15)
    },
    showSample:(sample)=>{
      clearPickedObjects()
      setPickedVehicle(undefined)
      setPickedEnvironment(undefined)
      setPickedRoof(undefined)
      setPickedP2000(undefined)
      setPickedSample({id:sample.id,nearby:[sample.id]})
      go(sample.position,17)
    },
    exportFeatures:(areasOnly=false)=>{
      const combined=[...drawings.current.getFeatures(),...overlays.current.getFeatures().filter(f=>f.get('kind')==='aandachtsgebied')]
      const selected=areasOnly?combined.filter(f=>f.get('kind')==='aandachtsgebied'):combined
      return geojson.writeFeaturesObject(selected.map(exportDrawing),{featureProjection:'EPSG:3857'})
    },
    selectObjects(area){
      const map=mapRef.current
      if(!map)throw Error('Kaart niet beschikbaar.')
      if(areaVertices(area).length>2000)throw Error('Gebruik voor objectselectie een vlak met maximaal 2.000 coördinaten.')
      const extent=projectResearchGeometry(area).getExtent()
      const view=map.getView()
      const remote=values.current.config.layers.filter(spec=>spec.active&&!spec.base&&!isTerrainLayer(spec))
        .map(spec=>({spec,layer:layers.current.get(spec.id)?.layer}))
      const local=values.current.localFiles.filter(file=>file.visible)
        .map(file=>({spec:{id:file.id,name:file.name,credit:'Lokaal kaartbestand'},layer:localLayers.current.get(file.id)}))
      const sources=[...remote,...local].flatMap(({spec,layer})=>{
        if(!(layer instanceof VectorLayer)||!layer.isVisible(view)||layer.getOpacity()===0)return []
        const source=layer.getSource()
        return source?[{spec,features:source.getFeaturesInExtent(extent)}]:[]
      })
      return selectSpatialObjects(area,sources)
    },
    highlightObjects(objects){
      spatialHighlights.current.clear(true)
      spatialHighlights.current.addFeatures(objects.flatMap(item=>{
        const geometry=geojson.readGeometry(item.geometry,{featureProjection:'EPSG:3857'})
        return geometry?[new Feature(geometry)]:[]
      }))
    },
    screenshot:()=>{
      if(!mapRef.current)return Promise.reject(Error('Kaart niet beschikbaar.'))
      const {baseline,layers}=values.current.config
      const displayed=layers.filter(l=>l.base?l.id===baseline:l.active)
      if(displayed.some(l=>l.url.startsWith('https://service.pdok.nl/hwh/waterschappen-hydrografie/'))) {
        return Promise.reject(Error('Zet de twee hydrografielagen uit voor kaartbeeldexport. De bron stelt beperkingen aan hergebruik.'))
      }
      const credits=displayed.filter(l=>!isTerrainLayer(l)&&(l.id!==asbestosLayerId||l.url!==asbestosService)).map(l=>[l.credit,l.license].filter(Boolean).join(' · '))
      if(displayed.some(isTerrainLayer))credits.unshift('SNL-beheerpolygonen weggelaten uit het kaartbeeld · hergebruiklicentie niet vermeld')
      const {aerial}=values.current
      if(values.current.populationOutline||values.current.populationMode!=='off'){
        const mode=values.current.populationMode
        credits.unshift(cbsSource+' · '+reportYear+(mode==='heat'?' · indicatieve heatmap':mode==='quality'?' · kwaliteit CBS-raster':' · analysegebied'))
      }
      if(aerial){
        if(!navigator.onLine||aerialHealthRef.current.left!=='ready'||aerialHealthRef.current.right!=='ready'){
          return Promise.reject(Error('Voor export van de vergelijking moeten beide luchtfoto’s beschikbaar zijn.'))
        }
        credits.unshift(aerialCredit)
      }
      if(values.current.windField?.length||values.current.weather.length)credits.unshift('Open-Meteo · CC BY 4.0')
      if(values.current.vehicles.length)credits.unshift('OV-posities · OVapi / NDOV / NS')
      if(values.current.facilityAttribution)credits.unshift('© OpenStreetMap-bijdragers · ODbL')
      if(values.current.waterOverlay?.result.groups.some(group=>group.objects.length&&group.kind!=='measurement')){
        credits.unshift('Waterschappen · PDOK · CC BY-SA 4.0')
      }
      if(values.current.waterOverlay?.result.groups.some(group=>group.objects.length&&group.kind==='measurement')){
        credits.unshift('Rijkswaterstaat WaterWebservices · CC0')
      }
      return exportImage(mapRef.current,credits.join(' | '),aerial)
    },
    async inspect(){
      inspector.current?.abort()
      const control=new AbortController()
      inspector.current=control
      const map=mapRef.current, point=selectedRef.current
      if(!map||!point) return []
      const pixel=map.getPixelFromCoordinate(fromLonLat(point))
      const results:string[]=[]
      map.forEachFeatureAtPixel(pixel,(feature,layer)=>{
        if(layer?.getOpacity()===0)return
        const vehicle=feature.get('vehicle') as Vehicle|undefined
        if(vehicle&&results.length<12)results.push(vehicle.label+' · '+(vehicle.mode==='bus'?vehicle.positionSource??'OVapi':'NDOV / NS')+' · '+new Date(vehicle.at).toLocaleTimeString('nl-NL'))
      },{hitTolerance:5})
      const local=hitObjects(map,pixel)
      const replies=await Promise.all(queryObjects(map,fromLonLat(point),control).map(request=>request()))
      if(control.signal.aborted)return []
      return [...results,...local.concat(replies.filter((group):group is ObjectGroup=>!!group))
        .map(group=>group.source.name+': '+objectGroupText(group))]
    },
  }),[])
  useEffect(()=>{
    const cfg=values.current.config
    const drawingLayer=new VectorLayer({source:drawings.current,zIndex:310,style:feature=>{
      const base=feature.getGeometry() instanceof Circle?circleStyle:feature.get('kind')==='aandachtsgebied'?drawnAreaStyle:userStyle
      return drawingSelection.current.item(0)===feature?[base,drawingHandles]:base
    }})
    const map=new Map({target:node.current!,view:new View({center:fromLonLat(cfg.center),zoom:cfg.zoom,minZoom:2,maxZoom:21,constrainResolution:false}),
      controls:controls({zoom:false,rotate:false,attributionOptions:{collapsible:false}}).extend([new ScaleLine()]),
      interactions:interactions({altShiftDragRotate:true,pinchRotate:true}),
      layers:[new VectorLayer({source:overlays.current,zIndex:300}),drawingLayer,new VectorLayer({source:gpsSource.current,style:gpsStyle,zIndex:320}),
        new VectorLayer({source:spatialHighlights.current,zIndex:299,style:spatialSelectionStyle,className:'ol-layer spatial-selection-layer'}),
        new VectorLayer({source:p2000LayerSource.current,zIndex:302,className:'ol-layer p2000-layer'}),
        new VectorLayer({source:transitSource.current,style:feature=>transitStyles[(feature.get('vehicle') as Vehicle).mode],zIndex:301,minZoom:6})]})
    mapRef.current=map
    let placementEvent:Event|undefined
    map.on('click',e=>{
      if(values.current.tool||!values.current.onPlaceIncident)return
      placementEvent=e.originalEvent
      clearPickedObjects()
      setPickedVehicle(undefined)
      setPickedEnvironment(undefined)
      setPickedP2000(undefined)
      setPickedRoof(undefined)
      setPickedSample(undefined)
      values.current.onPlaceIncident(toLonLat(e.coordinate) as Coordinate)
    })
    map.on('dblclick',e=>{if(e.originalEvent===placementEvent)return false})
    map.on('singleclick',e=>{
      if(values.current.tool==='edit'){
        const feature=map.forEachFeatureAtPixel(e.pixel,hit=>hit instanceof Feature?hit:undefined,{layerFilter:layer=>layer===drawingLayer,hitTolerance:9})
        chooseDrawing(feature)
        reportDrawingControls()
        return
      }
      if(values.current.tool||values.current.onPlaceIncident||e.originalEvent===placementEvent)return
      clearPickedObjects()
      const nearby:EnvironmentMarker[]=[]
      const paging:string[]=[]
      const sampleIds:string[]=[]
      let roof:RoofSelection|undefined
      const roofLayer=layers.current.get(asbestosLayerId)?.layer
      const vehicle=map.forEachFeatureAtPixel(e.pixel,(feature,layer)=>{
        const item=feature.get('environmentObject') as EnvironmentMarker|undefined
        if(item&&!nearby.some(marker=>marker.markerId===item.markerId))nearby.push(item)
        const alert=feature.get('p2000Id') as string|undefined
        if(alert&&!paging.includes(alert))paging.push(alert)
        const sample=feature.get('sampleId') as string|undefined
        if(sample&&!sampleIds.includes(sample))sampleIds.push(sample)
        if(!roof&&roofLayer&&layer===roofLayer&&layer.getClassName()==='ol-layer asbestos-roofs-layer'){
          const id=feature.get('objectid')
          if(Number.isSafeInteger(id))roof={id,category:feature.get('cat_dak')}
        }
        return feature.get('vehicle') as Vehicle|undefined
      },{hitTolerance:6})
      setPickedVehicle(vehicle?vehicleKey(vehicle):undefined)
      setPickedRoof(undefined)
      setPickedSample(undefined)
      if(!vehicle&&paging.length){
        setPickedEnvironment(undefined)
        setPickedP2000({id:paging[0],nearby:paging})
        values.current.onP2000Popup()
        return
      }
      setPickedP2000(undefined)
      if(!vehicle&&sampleIds.length){
        setPickedEnvironment(undefined)
        setPickedSample({id:sampleIds[0],nearby:sampleIds})
        values.current.onSamplePopup()
        return
      }
      const at=values.current.analysisAt
      if(!vehicle&&at&&nearby.length){
        setPickedEnvironment({at,item:nearby[0],nearby})
        values.current.onEnvironmentPopup()
        return
      }
      setPickedEnvironment(undefined)
      if(!vehicle&&roof){
        setPickedRoof(roof)
        values.current.onEnvironmentPopup()
        return
      }
      if(!vehicle)showClickedObjects(map,e.pixel,e.coordinate)
    })
    map.on('moveend',()=>{const v=map.getView();setRotation(v.getRotation());values.current.onView(toLonLat(v.getCenter()!) as Coordinate)})
    return ()=>{
      gpsRequest.current++
      if(watch.current!==undefined)navigator.geolocation?.clearWatch(watch.current)
      inspector.current?.abort()
      tapInspector.current?.abort()
      planningJob.current?.abort()
      for(const entry of layers.current.values())entry.control.abort()
      for(const layer of localLayers.current.values())layer.dispose()
      localLayers.current.clear()
      layers.current.clear();map.dispose();mapRef.current=null
    }
  },[])
  useEffect(()=>{
    const map=mapRef.current
    if(!map)return
    for(const [id,layer] of localLayers.current){
      if(props.localFiles.some(file=>file.id===id))continue
      map.removeLayer(layer)
      layer.dispose()
      localLayers.current.delete(id)
    }
    for(const file of props.localFiles){
      const existing=localLayers.current.get(file.id)
      if(existing){existing.setVisible(file.visible);continue}
      const features=geojson.readFeatures(file.data,{dataProjection:'EPSG:4326',featureProjection:map.getView().getProjection()})
      // File identifiers can repeat. The vector source needs independent display objects.
      for(const feature of features)feature.setId(undefined)
      const layer=new VectorLayer({source:new VectorSource({features,wrapX:false}),style:localFileStyle,
        className:'ol-layer local-file-layer',zIndex:290,visible:file.visible})
      layer.set('localFileName',file.name)
      localLayers.current.set(file.id,layer)
      map.addLayer(layer)
    }
  },[props.localFiles])
  const {baseline, layers:specs}=props.config
  const offline=!navigator.onLine
  const aerialLeft=props.aerial?.left,aerialRight=props.aerial?.right
  useEffect(()=>{
    const map=mapRef.current
    if(!map||offline||!aerialLeft||!aerialRight)return
    const update=(next:Record<keyof AerialPair,AerialTileStatus>)=>{
      aerialHealthRef.current=next;setAerialHealth(next)
    }
    update({left:'loading',right:'loading'})
    const split=()=>values.current.aerial?.split??50
    const removeLeft=addAerialLayer(map,aerialLeft,'left',split,status=>update({...aerialHealthRef.current,left:status}))
    const removeRight=addAerialLayer(map,aerialRight,'right',split,status=>update({...aerialHealthRef.current,right:status}))
    return ()=>{removeLeft();removeRight()}
  },[aerialLeft,aerialRight,offline,props.aerialRevision])
  useEffect(()=>{mapRef.current?.render()},[props.aerial?.split])
  useEffect(()=>{
    const map=mapRef.current
    if(!map)return
    const chosen=specs.filter(l=>l.base?l.id===baseline:l.active).slice(0,9)
    const signatures=new globalThis.Map(chosen.map(l=>[l.id,JSON.stringify([l.url,l.protocol,l.layer,l.credit,l.license,l.dark,l.maxZoom,l.minZoom,l.wmsStyle,l.wfsAxis,l.terrainFilters,props.reload])]))
    for(const [id,entry] of layers.current){
      if(offline||signatures.get(id)!==entry.signature){
        if(id===asbestosLayerId)setPickedRoof(undefined)
        entry.control.abort()
        if(entry.layer){map.removeLayer(entry.layer);entry.layer.dispose()}
        layers.current.delete(id)
      }
    }
    if(offline)return
    function apply(layer:BaseLayer,spec:Layer,i:number){layer.setOpacity(spec.opacity);layer.setZIndex(spec.base?0:i+1)}
    chosen.forEach((spec,i)=>{
      const existing=layers.current.get(spec.id)
      if(existing){if(existing.layer)apply(existing.layer,spec,i);return}
      const control=new AbortController()
      const entry:{signature:string;control:AbortController;layer?:BaseLayer}={signature:signatures.get(spec.id)!,control}
      layers.current.set(spec.id,entry)
      const health=(s:string)=>{if(!control.signal.aborted)values.current.onHealth(spec.id,s)}
      health('Laden…')
      void createLayer(spec,control.signal,health).then(layer=>{
        if(control.signal.aborted){layer.dispose();return}
        entry.layer=layer
        const cfg=values.current.config
        const current=cfg.layers.find(l=>l.id===spec.id)??spec
        layer.set('sourceId',spec.id)
        if(spec.dark && layer instanceof TileLayer){
          layer.on('postrender',event=>{const canvas=(event.context as CanvasRenderingContext2D|undefined)?.canvas;canvas?.parentElement?.classList.add('map-dark')})
        }
        apply(layer,current,cfg.layers.indexOf(current))
        map.addLayer(layer)
      }).catch(e=>{
        if(control.signal.aborted)return
        health(String(e.message??e))
        recordSource('map:'+spec.id,'failure')
      })
    })
  },[baseline,specs,offline,props.reload])
  useEffect(()=>{
    const map=mapRef.current
    if(!map||!props.tool)return
    const tool=props.tool
    if(tool==='research-edit'){
      if(!props.researchEdit)return
      const shape=projectResearchGeometry(props.researchEdit)
      const draft={shape,modified:false}
      researchDraft.current=draft
      const feature=new Feature(shape)
      const source=new VectorSource({features:[feature]})
      const layer=new VectorLayer({source,style:researchEditStyle,className:'ol-layer research-edit-layer',zIndex:315})
      const modify=new Modify({features:new Collection([feature]),pixelTolerance:13})
      modify.on('modifyend',()=>{draft.modified=true})
      map.addLayer(layer)
      map.addInteraction(modify)
      return ()=>{
        map.removeInteraction(modify)
        map.removeLayer(layer)
        modify.dispose()
        layer.dispose()
        source.dispose()
        researchDraft.current=null
      }
    }
    if(tool==='edit'){
      const modify=new Modify({features:drawingSelection.current,pixelTolerance:12})
      let before:{feature:Feature;geometry:Geometry;label:string}|undefined
      modify.on('modifystart',event=>{
        const feature=event.features.item(0)
        const geometry=feature?.getGeometry()
        if(geometry)before={feature,geometry:geometry.clone(),label:feature.get('label')}
      })
      modify.on('modifyend',()=>{
        if(!before)return
        const {feature,geometry:original,label:previousLabel}=before
        before=undefined
        const geometry=feature.getGeometry()
        if(!geometry||!validDrawing(geometry)){
          feature.setGeometry(original)
          values.current.status('Ongeldige vorm. De vorige tekening is teruggezet.')
          return
        }
        const updated=geometry.clone()
        const label=drawingLabel(drawingTypes.current.get(feature)??'point',geometry,values.current.config.units)
        const apply=(geometry:Geometry,label:string)=>{
          feature.setGeometry(geometry.clone())
          feature.set('label',label)
        }
        feature.set('label',label)
        drawingHistory.current.record({undo:()=>apply(original,previousLabel),redo:()=>apply(updated,label)})
        reportDrawingControls()
        values.current.status(label==='Tekening opgeslagen'||label==='Vrij aandachtsgebied getekend'?'Tekening aangepast':label)
      })
      map.addInteraction(modify)
      return ()=>{
        map.removeInteraction(modify)
        if(before)before.feature.setGeometry(before.geometry)
        chooseDrawing()
        reportDrawingControls()
      }
    }
    const type=({point:'Point',line:'LineString',polygon:'Polygon',circle:'Circle',distance:'LineString',area:'Polygon',
      'effect-polygon':'Polygon','research-polygon':'Polygon','elevation-line':'LineString',
      'population-polygon':'Polygon','population-rectangle':'Circle'} as const)[tool]
    const newSketch=tool==='elevation-line'||tool==='population-polygon'
    const draw=new Draw({type,stopClick:true,maxPoints:newSketch?80:undefined,geometryFunction:tool==='population-rectangle'?createBox():undefined})
    if(newSketch)finishableDraw.current=draw
    draw.on('drawend',e=>{
      const g=e.feature.getGeometry()
      if(tool==='research-polygon'&&g instanceof Polygon){
        values.current.onResearchOutline(g.getCoordinates()[0].map(point=>toLonLat(point) as Coordinate))
        return
      }
      if(!g||!validDrawing(g)){
        values.current.status('Ongeldige vorm. Teken opnieuw.')
        return
      }
      if(tool==='elevation-line'){
        if(g instanceof LineString)values.current.onElevationLine(g.getCoordinates().map(point=>toLonLat(point) as Coordinate))
        return
      }
      if(tool==='population-polygon'||tool==='population-rectangle'){
        if(g instanceof Polygon)values.current.onPopulationOutline(g.getCoordinates()[0].map(point=>toLonLat(point) as Coordinate))
        return
      }
      const feature=e.feature
      const source=drawings.current
      if(tool==='effect-polygon')feature.set('kind','aandachtsgebied')
      const label=drawingLabel(tool,g,values.current.config.units)
      feature.set('label',label)
      drawingTypes.current.set(feature,tool)
      source.addFeature(feature)
      drawingHistory.current.record({undo:()=>source.removeFeature(feature),redo:()=>source.addFeature(feature)})
      reportDrawingControls()
      values.current.onDraw(label)
    })
    map.addInteraction(draw)
    return ()=>{
      if(finishableDraw.current===draw)finishableDraw.current=null
      map.removeInteraction(draw)
    }
  },[props.tool,props.researchEdit])
  useEffect(()=>{
    const map=mapRef.current
    if(!map||!props.populationGrid||props.populationMode==='off')return
    const source=new VectorSource({features:populationDisplay(props.populationGrid,props.populationMode),attributions:'CBS Vierkantstatistieken · PDOK'})
    const layer=new VectorLayer({source,zIndex:225})
    map.addLayer(layer)
    return ()=>{map.removeLayer(layer);layer.dispose();source.dispose()}
  },[props.populationGrid,props.populationMode])
  useEffect(()=>{
    selectedRef.current=props.selected
    const source=overlays.current
    source.clear()
    if(props.selected){const f=new Feature(new Point(fromLonLat(props.selected)));f.setStyle(selectedStyle);source.addFeature(f)}
    if(props.incidentLocation){
      const marker=new Feature(new Point(fromLonLat(props.incidentLocation)))
      marker.setStyle(props.incidentPreview?incidentPreviewStyle:incidentStyle)
      source.addFeature(marker)
    }
    props.samples?.forEach(sample=>{
      const marker=new Feature(new Point(fromLonLat(sample.position)))
      marker.set('sampleId',sample.id)
      marker.setStyle(sampleStyle)
      source.addFeature(marker)
    })
    const shape=(c:Coordinate,r:number,d:number,a:number)=>new Feature(new Polygon([ring(c,r,d,a).map(p=>fromLonLat(p))]))
    props.areas.forEach((area,i)=>{
      const feature=shape(area.center,area.radius,area.direction,area.angle)
      feature.setProperties({kind:'aandachtsgebied',id:area.id,radius:area.radius,direction:area.direction,angle:area.angle})
      feature.setStyle(style(...areaColors[i%areaColors.length] as [string,string]))
      source.addFeature(feature)
    })
    if(props.researchOutline){
      const feature=new Feature(projectResearchGeometry(props.researchOutline))
      feature.setStyle(resultStyle);source.addFeature(feature)
    }
    if(props.elevationLine){
      const feature=new Feature(new LineString(props.elevationLine.map(position=>fromLonLat(position))))
      feature.setStyle(elevationLineStyle);source.addFeature(feature)
    }
    if(props.populationOutline){
      const feature=new Feature(projectResearchGeometry(props.populationOutline))
      feature.setStyle(style('#923761','#b93e7624'));source.addFeature(feature)
    }
    if(props.populationChange){
      for(const type of ['added','removed'] as const){
        const area=props.populationChange[type]
        if(!area.coordinates.length)continue
        const feature=new Feature(projectResearchGeometry(area))
        feature.setStyle(type==='added'?style('#087b68','#40b79742'):style('#a94325','#d8774654'))
        source.addFeature(feature)
      }
    }
    const activeMarker=environmentObject?.item
    const markers=activeMarker&&!props.results.some(item=>item.markerId===activeMarker.markerId)?[...props.results,activeMarker]:props.results
    markers.forEach(item=>{
      const marker=new Feature(new Point(fromLonLat(item.position)))
      marker.set('environmentObject',item)
      marker.setStyle(environmentMarkerStyles.get(item.group.id)?.[item.markerId===activeMarker?.markerId?1:0])
      source.addFeature(marker)
    })
    if(props.waterOverlay){
      const {result,focus}=props.waterOverlay
      const searchArea=shape(result.center,result.radius,0,360)
      searchArea.setStyle(waterRadiusStyle)
      source.addFeature(searchArea)
      result.groups.forEach(group=>{
        group.objects.slice(0,4).forEach(item=>{
          const point=new Feature(new Point(fromLonLat(item.position)))
          point.setStyle(waterStyles[group.kind])
          point.set('waterObject',{group,item})
          source.addFeature(point)
        })
      })
      if(focus){
        if(focus.geometry){
          const feature=new Feature(geojson.readGeometry(focus.geometry,{dataProjection:'EPSG:4326',featureProjection:'EPSG:3857'})??undefined)
          feature.setStyle(userStyle);source.addFeature(feature)
        }
        const marker=new Feature(new Point(fromLonLat(focus.position)))
        marker.setStyle(new Style({image:new Dot({radius:8,fill:new Fill({color:'#087f70'}),stroke:new Stroke({color:'#fff',width:3})}),
          text:new Text({text:focus.name,offsetY:-19,font:'bold 12px system-ui',fill:new Fill({color:'#213949'}),stroke:new Stroke({color:'#fff',width:3})})}))
        source.addFeature(marker)
      }
    }
    if(props.stationMarker){
      const marker=new Feature(new Point(fromLonLat(props.stationMarker.position)))
      marker.setStyle(new Style({image:new Dot({radius:8,fill:new Fill({color:'#6645a0'}),stroke:new Stroke({color:'#fff',width:3})}),
        text:new Text({text:props.stationMarker.label,offsetY:-19,font:'bold 12px system-ui',fill:new Fill({color:'#392565'}),stroke:new Stroke({color:'#fff',width:3})})}))
      source.addFeature(marker)
    }
    props.weather.forEach(({position,direction,speed})=>{
      const f=new Feature(new Point(fromLonLat(position)))
      f.setStyle([
        new Style({text:new Text({text:'↑',font:'bold 26px system-ui',rotation:direction*Math.PI/180,rotateWithView:true,fill:new Fill({color:'#06595f'}),stroke:new Stroke({color:'#fff',width:3})})}),
        new Style({text:new Text({text:speed,offsetY:21,font:'bold 11px system-ui',fill:new Fill({color:'#12364a'}),stroke:new Stroke({color:'#fff',width:3})})}),
      ])
      source.addFeature(f)
    })
  },[props.selected,props.incidentLocation,props.incidentPreview,props.samples,props.areas,props.researchOutline,props.elevationLine,props.populationOutline,props.populationChange,props.results,props.weather,props.stationMarker,props.waterOverlay,environmentObject])
  useEffect(()=>{
    if(mapRef.current)return updateTransitMarkers(mapRef.current,transitSource.current,props.vehicles)
  },[props.vehicles])
  useEffect(()=>{
    const source=p2000LayerSource.current
    source.clear()
    source.addFeatures(props.p2000Alerts.flatMap(alert=>{
      if(!alert.position)return []
      const marker=new Feature(new Point(fromLonLat(alert.position)))
      marker.set('p2000Id',alert.id)
      marker.setStyle(p2000Styles[alert.service])
      return [marker]
    }))
  },[props.p2000Alerts])
  useEffect(()=>{
    const map=mapRef.current
    if(!map||!props.windField?.length)return
    const {layer,stop}=createWindLayer(props.windField,props.windPaused)
    map.addLayer(layer)
    return ()=>{stop();map.removeLayer(layer)}
  },[props.windField,props.windPaused])
  const zoomBy=(step:number)=>{const v=mapRef.current?.getView();if(v)v.setZoom((v.getZoom()??10)+step)}
  const aerialStatus=offline?'Offline · luchtfoto’s vereisen internet':
    [aerialHealth.left,aerialHealth.right].some(status=>status==='failure'||status==='partial')?'Een of meer luchtfototegels zijn niet beschikbaar.':
      aerialHealth.left==='ready'&&aerialHealth.right==='ready'?'':'Luchtfoto’s worden geladen…'
  return <div className="map-shell">
    <div ref={node} className={'map'+(props.onPlaceIncident?' placing-incident':'')} aria-label="Interactieve kaart" tabIndex={0}/>
    {props.aerial&&<>
      {!offline&&<div className="aerial-divider" style={{left:props.aerial.split+'%'}} aria-hidden="true"/>}
      <section className="aerial-controls" aria-label="Luchtfotovergelijking">
        <div>
          <strong>Links {aerialPhotos[props.aerial.left].label} · rechts {aerialPhotos[props.aerial.right].label}</strong>
          <button className="plain" aria-label="Luchtfotovergelijking sluiten" onClick={props.stopAerial}><X size={16}/></button>
        </div>
        <input aria-label="Scheidslijn luchtfoto’s" type="range" min="5" max="95" step="1" value={props.aerial.split}
          disabled={offline} onChange={event=>props.setAerialSplit(Number(event.target.value))}/>
        {aerialStatus&&<small role="status">{aerialStatus}</small>}
      </section>
    </>}
    {(pickedObjects||pickedPlanning)&&!props.tool&&!props.onPlaceIncident&&<MapObjectCard
      {...(pickedObjects??{groups:[],busy:false,position:pickedPlanning!.position,observedAt:pickedPlanning?.reading?.at??''})}
      planning={pickedPlanning?.reading} planningBusy={!!pickedPlanning&&!pickedPlanning.reading} target={props.objectTarget} close={clearPickedObjects}/>}
    {environmentObject&&<EnvironmentObjectCard item={environmentObject.item} nearby={environmentObject.nearby} units={props.config.units}
      select={item=>setPickedEnvironment({...environmentObject,item})} close={()=>setPickedEnvironment(undefined)}/>}
    {pickedRoof&&!offline&&specs.some(layer=>layer.id===asbestosLayerId&&layer.url===asbestosService&&layer.active)&&
      <AsbestosRoofCard key={pickedRoof.id} roof={pickedRoof} close={()=>setPickedRoof(undefined)}/>}
    {sample&&pickedSample&&<SampleMapCard sample={sample} nearby={props.samples?.filter(item=>pickedSample.nearby.includes(item.id))??[]}
      select={id=>setPickedSample({...pickedSample,id})} close={()=>setPickedSample(undefined)}/>}
    {p2000Alert&&pickedP2000&&<P2000AlertCard alert={p2000Alert} nearby={props.p2000Alerts.filter(alert=>pickedP2000.nearby.includes(alert.id))}
      select={alert=>setPickedP2000({...pickedP2000,id:alert.id})} close={()=>setPickedP2000(undefined)}
      attach={props.attachP2000} active={props.canAttachP2000} attaching={props.p2000Attaching} offline={offline} stale={props.p2000Stale}/>}
    {vehicle&&<section className="vehicle-card" aria-label="Voertuiginformatie" aria-live="polite">
      <header>{vehicle.mode==='bus'?<BusFront size={19}/>:<TrainFront size={19}/>}<strong>{vehicle.label}</strong>
        <button className="plain" aria-label="Voertuiginformatie sluiten" onClick={()=>setPickedVehicle(undefined)}><X size={17}/></button>
      </header>
      {vehicle.mode==='bus'?<>
        <p>{vehicle.route||'Routeomschrijving niet beschikbaar'}</p>
        {vehicle.vehicleNumber&&<p>Voertuig {vehicle.vehicleNumber}</p>}
      </>:<p>{vehicle.origin&&vehicle.destination?'Geplande route · '+vehicle.origin+' → '+vehicle.destination:'Geplande route niet beschikbaar'}</p>}
      <small>{vehicle.mode==='bus'?vehicle.positionSource??'OVapi':'NDOV / NS'} · GPS {new Date(vehicle.at).toLocaleTimeString('nl-NL')}</small>
    </section>}
    <div className="map-controls">
      {!props.panelOpen&&<button title="Paneel openen" aria-label="Paneel openen" onClick={props.onPanel}><PanelRightOpen size={19}/></button>}
      <button title="Noord boven" aria-label="Noord boven" className="compass" onClick={()=>mapRef.current?.getView().setRotation(0)}><Navigation size={19} style={{transform:'rotate('+(rotation-Math.PI/4)+'rad)'}}/><small>N</small></button>
      <div className="zoom-group"><button aria-label="Inzoomen" onClick={()=>zoomBy(1)}><Plus size={20}/></button><button aria-label="Uitzoomen" onClick={()=>zoomBy(-1)}><Minus size={20}/></button></div>
      <button className={following?'is-active':''} aria-label="GPS volgen" aria-pressed={following} onClick={()=>following?stopGps():locate(true)}><LocateFixed size={19}/></button>
    </div>
    {accuracy!==undefined&&<span className="gps-indicator">GPS ±{Math.round(accuracy)} m</span>}
    {(props.facilityAttribution||props.waterOverlay||props.p2000Alerts.length>0)&&<div className="facility-attribution">
      {props.facilityAttribution&&<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap-bijdragers</a>}
      {props.waterOverlay?.result.groups.some(group=>group.objects.length&&group.kind==='water')&&<a href={surfaceWaterSource} target="_blank" rel="noreferrer">Oppervlaktewater · Waterschappen / PDOK</a>}
      {props.waterOverlay?.result.groups.some(group=>group.objects.length&&group.kind==='works')&&<a href={waterworksSource} target="_blank" rel="noreferrer">Kunstwerken · Waterschappen / PDOK</a>}
      {props.waterOverlay?.result.groups.some(group=>group.objects.length&&group.kind==='measurement')&&<a href={waterinfoSource} target="_blank" rel="noreferrer">Rijkswaterstaat Waterinfo</a>}
      {props.p2000Alerts.length>0&&<a href={p2000Source} target="_blank" rel="noreferrer">P2000 · Zwaailicht.nl</a>}
    </div>}
  </div>
})
