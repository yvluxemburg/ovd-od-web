import {Activity,BookOpen,ClipboardList,CloudSun,Compass,Database,FileText,Globe2,Layers3,MapPin,MapPinPlus,Pause,Play,Radio,ScanLine,Settings2,ShieldCheck,Users,Wind,X} from 'lucide-react'
import {lazy,Suspense,useEffect,useMemo,useRef,useState,type CSSProperties} from 'react'
import {boundingExtent} from 'ol/extent'
import {buildInfo} from './environment'
import {usePwaStatus} from './features/pwaStatus'
import {defaults,updateCatalog,validateConfig,type Config,type Coordinate,type Profile,type ProfileAnalysis} from './config'
import {Field,Empty,Notice,ActionRow} from './components/common'
import {MapPanel,type Area,type MapApi,type Tool} from './features/map/MapPanel'
import {initialDrawingControls} from './features/map/drawings'
import {activateMapProfile,finishMapProfile,informationLayerLimit,readMapProfileRestore} from './features/map/mapProfiles'
import {isTerrainLayer} from './services/terrainManagement'
import {LocalMapFilesPanel} from './features/map/LocalMapFilesPanel'
import {AerialComparisonPanel} from './features/map/AerialComparisonPanel'
import {ElevationProfilePanel,useElevationProfile} from './features/map/ElevationProfilePanel'
import type {AerialComparison} from './features/map/aerialComparison'
import type {LocalMapFile} from './features/map/localFiles'
import {fileSearchAreas} from './features/map/fileSearchAreas'
import {SpatialSelectionPanel,type SelectedObjects} from './features/map/SpatialSelectionPanel'
import type {AreaChoice} from './features/population/PopulationPanel'
import {populationForEnvironment} from './features/environmentPopulation'
import type {GeoJSONFeatureCollection} from 'ol/format/GeoJSON'
import type {PopulationRun} from './features/population/analysis'
import type {PopulationMapMode} from './features/population/mapDisplay'
import type {ScenarioChange} from './features/population/scenarios'
import {recordPopulation} from './features/population/report'
import {SearchBox} from './features/map/SearchBox'
import {LayerPanel} from './features/map/LayerPanel'
import {IncidentPanel} from './features/incidents/IncidentPanel'
import type {IncidentChange} from './features/incidents/incidentWork'
import {moveIncident,removeIncident} from './features/incidents/incidentArchive'
import {newIncidentDraft,type IncidentDraft} from './features/incidents/incidentDraft'
import type {IncidentSample} from './features/incidents/incidentSamples'
import {IncidentOverview} from './features/incidents/IncidentOverview'
import {profileWindSector} from './features/incidents/profileAnalysis'
import {ComplaintPanel} from './features/complaints/ComplaintPanel'
import {SettingsPanel} from './features/settings/SettingsPanel'
import {BackupPanel} from './features/settings/BackupPanel'
import {combineBackup,makeBackup,maximumBackupBytes} from './features/settings/backup'
import {photoMetadata} from './features/incidents/incidentPhotos'
import {documentMetadata} from './features/incidents/incidentDocuments'
import {WeatherPanel,WindScale,windSpeed} from './features/weather/WeatherPanel'
import {SourceStatusPanel} from './features/SourceStatusPanel'
import {fetchWindGrid,type WindGrid} from './features/weather/windField'
import {AirPanel} from './features/AirPanel'
import {WaterPanel} from './features/WaterPanel'
import {WaterIncidentPanel} from './features/WaterIncidentPanel'
import {P2000Links,P2000Panel,useP2000,useP2000Province} from './features/P2000Panel'
import {GripPushPanel} from './features/GripPushPanel'
import {fetchP2000Alert,fetchP2000Attachment,mergeP2000,p2000Notice,p2000ProvinceTarget,p2000Refresh,recentP2000,type P2000Alert,type P2000Province,type P2000Service} from './services/p2000'
import {forgetPushToken,unregisterPush} from './services/push'
import type {WaterOverlay} from './services/waterIncident'
import {useTransit} from './features/transit'
import {AnalysisPanel,AreaPanel,ToolsPanel} from './features/Operations'
import {analyze,type Analysis,type AnalysisSourceSelection,type WindSector} from './features/environment'
import {analysisBoundary,analysisOutline,areaVertices,boundaryGeometry,polygonGeometry,readSearchBoundary,type AreaGeometry,type ResearchArea,type SearchBoundary} from './features/researchArea'
import {createSnapshot,recordPlanningReading,recordSnapshot,snapshotLimit} from './features/incidents/incidentSnapshots'
import {mapObjectLimit,recordMapObject} from './features/incidents/incidentMapObjects'
import {environmentMapCount,summarizeEnvironment,type EnvironmentGroupId,type EnvironmentMarker} from './features/summarizeEnvironment'
import {coordinateLabel,downwind} from './features/geometry'
import {asCsv,asJson,printReport,reportGeo,reportRows,reserveReport} from './features/reports'
import {getWeather,isStale,isWeatherTimeStale,resources,type Weather} from './services/sources'
import {message} from './services/network'
import {forgetChangedLayers,recordSource} from './services/sourceStatus'
import {readLocal,storeLocal,type Complaint,type Incident,type LocalData} from './storage'
const nav=[
  ['layers','Kaartlagen',Layers3],['tools','Kaarttools',Compass],['weather','Meteorologie',CloudSun],
  ['incidents','Incidenten',ClipboardList],['complaints','Milieuklachten',Activity],['environment','Omgevingsanalyse',ScanLine],
  ['areas','Aandachtsgebieden',Radio],['air','Luchtkwaliteit',Wind],['water','Watermetingen',Activity],['p2000','P2000',Radio],
  ['reports','Rapportage',FileText],['sources','Informatiebronnen',Globe2],['settings','Beheer',Settings2],
] as const
type Tab=typeof nav[number][0]|'legal'|'aerial'|'elevation'|'population'
const initial:LocalData={config:defaults,incidents:[],complaints:[]}
const LegalKnowledgePanel=lazy(()=>import('./features/legal/LegalKnowledgePanel'))
const PopulationPanel=lazy(()=>import('./features/population/PopulationPanel').then(module=>({default:module.PopulationPanel})))
const AreaOverlapPanel=lazy(()=>import('./features/map/AreaOverlapPanel').then(module=>({default:module.AreaOverlapPanel})))
const equal=(a:Coordinate|null|undefined,b:Coordinate|null|undefined)=>!!a&&!!b&&a[0]===b[0]&&a[1]===b[1]
export default function App(){
  const [data,setData]=useState(initial)
  const [ready,setReady]=useState(false)
  const [storageFailed,setStorageFailed]=useState(false)
  const [storageReadFailed,setStorageReadFailed]=useState(false)
  const [settingsRevision,setSettingsRevision]=useState(0)
  const pwa=usePwaStatus()
  const [offline,setOffline]=useState(!navigator.onLine)
  const transit=useTransit(offline)
  const [p2000Enabled,setP2000Enabled]=useState(false)
  const [p2000Filter,setP2000Filter]=useState<P2000Service|''>('')
  const [p2000Province,setP2000Province]=useState<P2000Province|''>('')
  const [p2000Attaching,setP2000Attaching]=useState(false)
  const [linkedP2000,setLinkedP2000]=useState<P2000Alert|null>(null)
  const p2000Job=useRef<{request:AbortController;incidentId:string}|null>(null)
  const p2000=useP2000(p2000Enabled,offline)
  const p2000Regional=useP2000Province(p2000Enabled,offline)
  const [systemDark,setSystemDark]=useState(matchMedia('(prefers-color-scheme: dark)').matches)
  const [tab,setTab]=useState<Tab>('layers')
  const [open,setOpen]=useState(matchMedia('(min-width: 930px)').matches)
  const [health,setHealth]=useState<Record<string,string>>({})
  const [retry,setRetry]=useState(0)
  const [mapApi,setMapApi]=useState<MapApi|null>(null)
  const [selected,setSelected]=useState<Coordinate|null>(null)
  const [address,setAddress]=useState('')
  const [center,setCenter]=useState(defaults.center)
  const [focused,setFocused]=useState('')
  const [incidentDraft,setIncidentDraft]=useState<(IncidentDraft&{initialSelection:Coordinate|null})|null>(null)
  const [status,setStatus]=useState('')
  const [tool,setTool]=useState<Tool>(null)
  const [aerial,setAerial]=useState<AerialComparison|null>(null)
  const [aerialRevision,setAerialRevision]=useState(0)
  const elevation=useElevationProfile()
  const [populationResult,setPopulationResult]=useState<PopulationRun|null>(null)
  const [populationMode,setPopulationMode]=useState<PopulationMapMode>('off')
  const [populationChange,setPopulationChange]=useState<ScenarioChange|null>(null)
  const [populationOutline,setPopulationOutline]=useState<AreaGeometry|null>(null)
  const [populationAreas,setPopulationAreas]=useState<AreaChoice[]>([])
  const [populationDrawings,setPopulationDrawings]=useState<AreaChoice[]>([])
  const [spatialSelection,setSpatialSelection]=useState<SelectedObjects|null>(null)
  const [populationPreferred,setPopulationPreferred]=useState('')
  const [populationIncidentId,setPopulationIncidentId]=useState('')
  const [drawingControls,setDrawingControls]=useState(initialDrawingControls)
  const [localFiles,setLocalFiles]=useState<LocalMapFile[]>([])
  const [placingIncident,setPlacingIncident]=useState(false)
  const [measurement,setMeasurement]=useState('')
  const [areas,setAreas]=useState<Area[]>([])
  const [populationRevision,setPopulationRevision]=useState(0)
  const [weather,setWeather]=useState<Weather|null>(null)
  const [weatherTarget,setWeatherTarget]=useState<Coordinate|null>(null)
  const [stationMarker,setStationMarker]=useState<{position:Coordinate;label:string}|null>(null)
  const [waterMode,setWaterMode]=useState<'measurements'|'incident'>('measurements')
  const [waterOverlay,setWaterOverlay]=useState<WaterOverlay|null>(null)
  const [weatherError,setWeatherError]=useState('')
  const [weatherLoading,setWeatherLoading]=useState(false)
  const [weatherIndex,setWeatherIndex]=useState(0)
  const [windOn,setWindOn]=useState(false)
  const [windPaused,setWindPaused]=useState(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [windGrid,setWindGrid]=useState<WindGrid|null>(null)
  const [windIndex,setWindIndex]=useState(0)
  const [windStatus,setWindStatus]=useState('')
  const [windRevision,setWindRevision]=useState(0)
  const windLastRequest=useRef(0)
  const [clock,setClock]=useState(Date.now())
  const [analysis,setAnalysis]=useState<Analysis|null>(null)
  const [researchArea,setResearchArea]=useState<ResearchArea|null>(null)
  const [expandedMapGroups,setExpandedMapGroups]=useState<EnvironmentGroupId[]>([])
  const [analysisError,setAnalysisError]=useState('')
  const [analysisBusy,setAnalysisBusy]=useState(false)
  const weatherJob=useRef<AbortController|null>(null)
  const analysisJob=useRef<AbortController|null>(null)
  const persist=useRef(Promise.resolve())
  const skipSave=useRef<LocalData|null>(null)
  const cfg=data.config
  const windInterval=Math.floor(clock/600_000)
  useEffect(()=>{
    setWindGrid(null)
    if(!windOn||!mapApi||!cfg.weather||offline)return
    const request=new AbortController()
    setWindStatus('Windkaart laden…')
    const id=setTimeout(()=>{
      const points=mapApi.windPoints()
      if(!points.length){setWindStatus('De kaartweergave is nog niet beschikbaar.');return}
      const startedAt=Date.now()
      windLastRequest.current=startedAt
      void fetchWindGrid(points,request.signal).then(result=>{
        if(request.signal.aborted)return
        recordSource('wind','success',{startedAt,dataAt:result.times[0]})
        setWindGrid(result);setWindStatus('')
      }).catch(e=>{
        if(!request.signal.aborted){recordSource('wind','failure',{startedAt});setWindStatus('Windkaart onbeschikbaar. '+message(e))}
      })
    },Math.max(800,5000-(Date.now()-windLastRequest.current)))
    return ()=>{clearTimeout(id);request.abort()}
  },[windOn,mapApi,cfg.weather,offline,center,windRevision,windInterval])
  const showStation=(position:Coordinate,label:string)=>{
    setStationMarker({position,label});mapApi?.go(position,15);setStatus('Meetstation op kaart · '+label)
    if(matchMedia('(max-width: 929px)').matches)setOpen(false)
  }
  const dark=cfg.theme==='dark'||(cfg.theme==='system'&&systemDark)
  const active=data.incidents.find(i=>i.id===focused)??null
  const editableIncident=active&&!active.archivedAt?active:null
  const mapIncident=data.mapIncident
  const draft=mapIncident&&'location' in mapIncident?mapIncident:null
  const pinnedIncident=mapIncident&&'id' in mapIncident?data.incidents.find(i=>i.id===mapIncident.id&&!i.archivedAt):undefined
  const pinned=pinnedIncident??draft
  const incidentPosition=pinned?.location??null
  const draftingIncident=!!incidentDraft&&tab==='incidents'
  const displayedLocation=draftingIncident?incidentDraft?.location:pinned?.location
  const displayedSelection=draftingIncident&&incidentDraft?.template&&incidentDraft.initialSelection===selected?null:selected
  useEffect(()=>{
    let mounted=true
    void readLocal().then(saved=>{
      if(!mounted||!saved)return
      const validated=validateConfig(saved.config)
      if(!Array.isArray(saved.incidents)||!Array.isArray(saved.complaints))throw Error('Ongeldige opgeslagen registraties.')
      const config=updateCatalog(validated)
      const mapProfileRestore=readMapProfileRestore(saved.mapProfileRestore)
      const valid={...saved,config,mapProfileRestore}
      if(config===validated&&mapProfileRestore===saved.mapProfileRestore)skipSave.current=valid
      setData(valid);setCenter(config.center)
      const mark=saved.mapIncident
      if(mark&&'id' in mark&&saved.incidents.some(incident=>incident.id===mark.id&&!incident.archivedAt))setFocused(mark.id)
    }).catch(()=>{if(mounted){setStorageFailed(true);setStorageReadFailed(true)}}).finally(()=>{if(mounted)setReady(true)})
    const check=()=>setOffline(!navigator.onLine)
    const media=matchMedia('(prefers-color-scheme: dark)')
    const theme=()=>setSystemDark(media.matches)
    window.addEventListener('online',check);window.addEventListener('offline',check);media.addEventListener('change',theme)
    const timer=setInterval(()=>setClock(Date.now()),30_000)
    return ()=>{mounted=false;clearInterval(timer);window.removeEventListener('online',check);window.removeEventListener('offline',check);media.removeEventListener('change',theme);weatherJob.current?.abort();analysisJob.current?.abort();p2000Job.current?.request.abort()}
  },[])
  useEffect(()=>{
    if(!ready||storageReadFailed||data===initial||skipSave.current===data)return
    persist.current=persist.current.catch(()=>{}).then(()=>storeLocal(data)).then(()=>setStorageFailed(false)).catch(()=>setStorageFailed(true))
  },[ready,data,storageReadFailed])
  useEffect(()=>{
    if(!status)return
    const id=setTimeout(()=>setStatus(''),5500)
    return ()=>clearTimeout(id)
  },[status])
  const openTab=(next:Tab)=>{setTab(next);setOpen(true);setPlacingIncident(false);if(next!=='tools'||tool==='research-edit')setTool(null)}
  const select=(position:Coordinate,label='')=>{
    setSelected(position);setAddress(label)
    if(!equal(position,selected))setWaterOverlay(null)
    if(!equal(weatherTarget,incidentPosition))resetWeatherRequest()
  }
  const go=(position:Coordinate,label='',zoom=15)=>{select(position,label);mapApi?.go(position,zoom)}
  const update=(config:Config,replaced=false)=>{
    forgetChangedLayers(cfg.layers,config.layers)
    setData(prev=>({...prev,config,mapProfileRestore:replaced?undefined:prev.mapProfileRestore}))
  }
  const restoreBackup=async(backup:LocalData,replaceConfig:boolean)=>{
    if(!ready||storageReadFailed)throw Error('Bestaande opslag kon niet worden gecontroleerd. De import is gestopt.')
    await persist.current
    const restored=combineBackup((await readLocal())??data,backup,replaceConfig)
    await storeLocal(restored)
    skipSave.current=restored
    forgetChangedLayers(cfg.layers,restored.config.layers)
    setData(restored)
    if(replaceConfig)setSettingsRevision(revision=>revision+1)
  }
  const applyProfile=(profile:Profile)=>setData(prev=>activateMapProfile(prev,profile,'add'))
  const startIncidentDraft=(template?:Pick<Incident,'type'>)=>{
    if(!ready||storageReadFailed)return
    setPlacingIncident(false)
    setIncidentDraft({...newIncidentDraft(cfg.incidentTypes,new Date(),template,draft),initialSelection:selected})
  }
  const editIncidentDraft=(patch:Partial<IncidentDraft>)=>setIncidentDraft(current=>current?{...current,...patch}:null)
  const cancelIncidentDraft=()=>{setPlacingIncident(false);setIncidentDraft(null)}
  const createIncident=(incident:Incident)=>{
    if(!ready||storageReadFailed||!incidentDraft)return
    const profile=cfg.incidentTypes.find(type=>type.id===incident.type)
    if(!profile)return
    changeAnalysisOrigin(incident.location)
    cancelIncidentDraft()
    setFocused(incident.id)
    setData(prev=>activateMapProfile({...prev,mapIncident:{id:incident.id},incidents:[incident,...prev.incidents]},profile,'add'))
  }
  const changeIncident=(id:string,update:IncidentChange)=>{
    if(!ready||storageReadFailed)return
    setData(prev=>({...prev,incidents:prev.incidents.map(incident=>incident.id===id&&!incident.archivedAt?update(incident):incident)}))
  }
  const focusIncident=(i:Incident|null)=>{
    setFocused(i?.id??'');setPlacingIncident(false)
    if(i&&!i.archivedAt){
      changeAnalysisOrigin(i.location)
      setData(prev=>({...prev,mapIncident:{id:i.id}}));go(i.location,i.address)
    }
  }
  const deleteIncident=(id:string)=>{
    if(!ready||storageReadFailed||!data.incidents.some(incident=>incident.id===id))return
    if(p2000Job.current?.incidentId===id)p2000Job.current.request.abort()
    if(pinnedIncident?.id===id)changeAnalysisOrigin(null)
    if(populationIncidentId===id){
      setPopulationIncidentId('');setPopulationResult(null);setPopulationOutline(null);setPopulationMode('off');setPopulationChange(null)
    }
    setPlacingIncident(false)
    setFocused(current=>current===id?'':current)
    setData(previous=>removeIncident(previous,id))
    setStatus('Incident verwijderd')
  }
  const archiveIncident=(item:Incident,archive:boolean)=>{
    if(!ready||storageReadFailed||Boolean(item.archivedAt)===archive)return
    const event={id:crypto.randomUUID(),at:new Date().toISOString()}
    setData(prev=>{
      const incident=prev.incidents.find(incident=>incident.id===item.id)
      if(!incident)return prev
      const updated=moveIncident(incident,archive,event)
      if(updated===incident)return prev
      const mark=prev.mapIncident
      const mapIncident=archive?(mark&&'id' in mark&&mark.id===incident.id?undefined:mark):{id:incident.id}
      return {...prev,mapIncident,incidents:prev.incidents.map(candidate=>candidate===incident?updated:candidate)}
    })
    setPlacingIncident(false)
    if(archive){
      if(p2000Job.current?.incidentId===item.id)p2000Job.current.request.abort()
      if(pinnedIncident?.id===item.id)changeAnalysisOrigin(null)
      setFocused('')
      setStatus('Incident verplaatst naar archief')
    }else{
      changeAnalysisOrigin(item.location)
      setFocused(item.id)
      go(item.location,item.address)
      setStatus('Incident teruggezet naar werkvoorraad')
    }
  }
  const placeIncident=(location:Coordinate,label='')=>{
    setPlacingIncident(false)
    if(draftingIncident&&incidentDraft){
      const newAddress=label||(equal(location,incidentDraft.location)?incidentDraft.address:'')
      editIncidentDraft({location,address:newAddress})
      select(location,newAddress)
      setOpen(true)
      return
    }
    const newAddress=label||(equal(location,editableIncident?.location)?editableIncident?.address??'':'')
    changeAnalysisOrigin(location)
    setData(prev=>{
      const incident=prev.incidents.find(item=>item.id===editableIncident?.id&&!item.archivedAt)
      if(!incident)return {...prev,mapIncident:{location,address:newAddress}}
      return {...prev,mapIncident:{id:incident.id},incidents:prev.incidents.map(item=>item===incident?{...item,location,address:newAddress}:item)}
    })
    if(active?.archivedAt)setFocused('')
    select(location,newAddress)
    setStatus(editableIncident?'Incidentlocatie verplaatst':'Incidentlocatie vastgezet')
  }
  const startIncidentPlacement=()=>{
    setTool(null)
    if(matchMedia('(max-width: 929px)').matches)setOpen(false)
    setPlacingIncident(true)
  }
  const toggleIncidentPlacement=()=>placingIncident?setPlacingIncident(false):startIncidentPlacement()
  useEffect(()=>{
    if(!placingIncident)return
    const cancel=(event:KeyboardEvent)=>{if(event.key==='Escape')setPlacingIncident(false)}
    window.addEventListener('keydown',cancel)
    return ()=>window.removeEventListener('keydown',cancel)
  },[placingIncident])
  const saveComplaint=(complaint:Complaint)=>{setData(prev=>({...prev,complaints:[complaint,...prev.complaints]}));setStatus('Testklacht lokaal opgeslagen')}
  function resetWeatherRequest(){
    weatherJob.current?.abort();setWeatherLoading(false);setWeatherError('');setWeatherTarget(null)
  }
  function changeAnalysisOrigin(next:Coordinate|null){
    if(equal(incidentPosition,next))return
    analysisJob.current?.abort();setAnalysisBusy(false);setAnalysisError('');setAnalysis(null);setResearchArea(null)
    if(tool==='research-polygon'||tool==='research-edit')setTool(null)
    if(equal(weatherTarget,incidentPosition))resetWeatherRequest()
  }
  async function fetchWeather(position:Coordinate){
    resetWeatherRequest()
    setWeatherTarget(position)
    if(!cfg.weather||offline){setWeatherError(offline?'Open-Meteo is offline.':'Open-Meteo is uitgeschakeld in Beheer.');return null}
    const request=new AbortController();weatherJob.current=request;setWeatherLoading(true);setWeatherIndex(0)
    const startedAt=Date.now()
    try{
      const data=await getWeather(position,request.signal)
      if(request.signal.aborted)return
      recordSource('weather','success',{startedAt,dataAt:data.current.at})
      setWeather(data)
      return data
    }catch(error){
      if(!request.signal.aborted){recordSource('weather','failure',{startedAt});setWeatherError('Weerbron niet beschikbaar. '+message(error));return null}
    }
    finally{if(!request.signal.aborted)setWeatherLoading(false)}
  }
  function showWeather(position:Coordinate){
    openTab('weather');void fetchWeather(position)
  }
  async function runAnalysis(position:Coordinate|null,radius:number,sector?:WindSector,polygon?:SearchBoundary,selection?:AnalysisSourceSelection,logTarget?:Incident){
    if(!position||!Number.isFinite(radius)||radius<10||radius>20000)return
    analysisJob.current?.abort();setAnalysisError('')
    if(offline){setAnalysisBusy(false);setAnalysisError('Externe analysebronnen vereisen verbinding.');return}
    const request=new AbortController();analysisJob.current=request;setAnalysisBusy(true)
    try{
      const [objects,population]=await Promise.all([
        analyze(position,radius,cfg.layers,request.signal,sector,polygon,selection),
        populationForEnvironment({center:position,radius,sector,polygon},request.signal),
      ])
      if(!request.signal.aborted){
        const results={...objects,population}
        setExpandedMapGroups([]);setAnalysis(results)
        if(logTarget)saveAnalysisSnapshot(results,logTarget)
      }
    }
    catch(e){if(!request.signal.aborted)setAnalysisError(message(e))}
    finally{if(!request.signal.aborted)setAnalysisBusy(false)}
  }
  const setResearchOutline=(outline:SearchBoundary,label?:string,source?:ResearchArea['source'])=>{
    if(!incidentPosition)throw Error('Zet eerst de incidentlocatie vast op de kaart.')
    const area=readSearchBoundary(outline,incidentPosition)
    analysisJob.current?.abort()
    setAnalysisBusy(false);setAnalysisError('');setAnalysis(null);setResearchArea({...area,label,source})
    openTab('environment')
  }
  const chooseResearchArea=(outline:Coordinate[])=>{
    if(!incidentPosition)return
    try{setResearchOutline(outline)}catch(error){setAnalysisError(message(error));openTab('environment')}
  }
  const researchEdit=useMemo(()=>tool==='research-edit'&&researchArea?boundaryGeometry(researchArea.outline):null,[tool,researchArea])
  const editResearchArea=()=>{
    if(!researchArea||!mapApi)return
    setOpen(false);setPlacingIncident(false);setTool('research-edit')
    mapApi.fitLocalFile(boundingExtent(areaVertices(boundaryGeometry(researchArea.outline))))
  }
  const finishResearchEdit=()=>{
    const outline=mapApi?.readResearchEdit()
    if(!outline){openTab('environment');return}
    try{
      setResearchOutline(outline,researchArea?.label,researchArea?.source)
      setStatus('Zoekgebied aangepast. Voer de analyse opnieuw uit.')
    }catch(error){setStatus(message(error))}
  }
  async function refreshIncident(incident:Incident,settings:ProfileAnalysis){
    if(!equal(selected,incident.location))go(incident.location,incident.address)
    else mapApi?.go(incident.location)
    const breeze=await fetchWeather(incident.location)
    if(breeze===undefined)return
    await runAnalysis(incident.location,settings.radius,profileWindSector(settings,breeze?.current))
  }
  const currentWeather=cfg.weather&&weather&&equal(weather.position,selected??center)?weather:null
  const incidentWeather=cfg.weather&&weather&&equal(weather.position,incidentPosition)?weather:null
  const incidentWeatherRequested=equal(weatherTarget,incidentPosition)
  const locationWeatherRequested=equal(weatherTarget,selected??center)
  const sample=currentWeather?[currentWeather.current,...currentWeather.hours][weatherIndex]:null
  const windFrame=windGrid?Math.min(windIndex,windGrid.frames.length-1):0
  const windTime=windGrid?.times[windFrame]
  const gridFresh=!!windGrid&&Number.isFinite(Date.parse(windGrid.times[0]))&&!isWeatherTimeStale(windGrid.times[0],clock)
  const windValues=windOn&&cfg.weather&&!offline&&gridFresh?windGrid.frames[windFrame]:undefined
  const vectors=useMemo(()=>currentWeather&&sample&&!isStale(currentWeather.current,clock)?[{position:currentWeather.position,direction:downwind(sample.direction),speed:windSpeed(sample.speed,cfg.units)}]:[],[currentWeather,sample,clock,cfg.units])
  const incidentAnalysis=analysis&&equal(analysis.center,incidentPosition)?analysis:null
  const selectedWater=waterOverlay&&equal(waterOverlay.result.center,selected)?waterOverlay:null
  const analysisOverlay=useMemo(()=>{
    if(draftingIncident)return {outline:null,results:[]}
    if(!incidentAnalysis)return {outline:researchArea?boundaryGeometry(researchArea.outline):null,results:[]}
    const {attention,context}=summarizeEnvironment(incidentAnalysis)
    return {
      outline:analysisBoundary(incidentAnalysis.center,incidentAnalysis.radius,incidentAnalysis.sector,incidentAnalysis.polygon),
      results:[...attention,...context].flatMap(group=>group.objects.slice(0,environmentMapCount(group,expandedMapGroups.includes(group.id)))),
    }
  },[incidentAnalysis,expandedMapGroups,draftingIncident,researchArea])
  const revealEnvironmentMap=()=>{
    if(matchMedia('(max-width: 929px)').matches)setOpen(false)
  }
  const showEnvironmentObject=(item:EnvironmentMarker)=>{
    mapApi?.showEnvironmentObject(item)
    revealEnvironmentMap()
  }
  const showEnvironmentArea=()=>{
    mapApi?.showEnvironmentArea()
    revealEnvironmentMap()
  }
  const showSample=(sample:IncidentSample)=>{
    mapApi?.showSample(sample)
    revealEnvironmentMap()
  }
  const p2000CurrentProvince=p2000Province?p2000Regional.results[p2000Province]:undefined
  const p2000Alerts=useMemo(()=>{
    if(!p2000Enabled)return []
    const groups=p2000Province?
      [p2000CurrentProvince?.alerts??[],p2000.alerts.filter(alert=>alert.position&&p2000CurrentProvince?.boundary.intersectsCoordinate(alert.position))]:
      [linkedP2000?[linkedP2000]:[],...Object.values(p2000Regional.results).map(result=>result.alerts),p2000.alerts]
    return mergeP2000(groups,clock,p2000Province?p2000ProvinceTarget:undefined).filter(alert=>!p2000Filter||alert.service===p2000Filter)
  },[p2000Enabled,p2000Filter,p2000Province,p2000CurrentProvince,p2000Regional.results,p2000.alerts,clock,linkedP2000])
  const p2000Updated=p2000Province?p2000CurrentProvince?.updated??0:p2000.updated
  useEffect(()=>{
    if(!mapApi)return
    const url=new URL(location.href)
    const id=url.searchParams.get('p2000')
    if(!id)return
    const job=new AbortController()
    setP2000Enabled(true);setTab('p2000');setOpen(true)
    void fetchP2000Alert(id,job.signal).then(alert=>{
      if(job.signal.aborted)return
      if(!recentP2000(alert.at,Date.now())){
        setStatus('Deze P2000-melding valt buiten de kaartperiode van 48 uur.')
        return
      }
      setLinkedP2000(alert)
      if(alert.position){
        mapApi.showP2000(alert)
        if(matchMedia('(max-width: 929px)').matches)setOpen(false)
      }
    }).catch(error=>{if(!job.signal.aborted)setStatus(message(error))})
    // Keep retries available by revisiting the original push link.
    url.searchParams.delete('p2000')
    history.replaceState(null,'',url.href)
    return ()=>job.abort()
  },[mapApi])
  const openP2000=()=>{setP2000Enabled(true);openTab('p2000')}
  const showP2000=(alert:P2000Alert)=>{
    mapApi?.showP2000(alert)
    revealEnvironmentMap()
  }
  async function attachP2000(alert:P2000Alert){
    if(!editableIncident||offline||storageReadFailed||p2000Job.current)return
    const id=editableIncident.id
    const request=new AbortController()
    p2000Job.current={request,incidentId:id}
    setP2000Attaching(true)
    try{
      const attachment=await fetchP2000Attachment(alert,request.signal)
      if(request.signal.aborted)return
      const cluster=attachment.cluster
      const hadCluster=editableIncident.p2000?.some(item=>item.cluster&&(item.alert.id===alert.id||
        item.cluster.alerts.some(link=>link.id===alert.id)))
      if(hadCluster&&attachment.contextStatus==='unavailable'){
        setStatus('Broncluster tijdelijk onbeschikbaar. De eerder gekoppelde gegevens blijven staan.')
        return
      }
      changeIncident(id,incident=>({
        ...incident,p2000:[attachment,...(incident.p2000??[]).filter(item=>item.alert.id!==alert.id&&
          (!cluster||(item.cluster?.id!==cluster.id&&!cluster.alerts.some(link=>link.id===item.alert.id))))],
      }))
      setStatus(attachment.contextStatus==='unavailable'?'P2000-melding gekoppeld. Het broncluster was niet beschikbaar.':'P2000 gekoppeld aan '+editableIncident.number)
    }catch(error){
      if(!request.signal.aborted)setStatus('P2000 koppelen is mislukt. '+message(error))
    }finally{
      if(p2000Job.current?.request===request){p2000Job.current=null;setP2000Attaching(false)}
    }
  }
  const p2000Links=active&&<P2000Links items={active.p2000??[]} open={openP2000}
    writable={!!editableIncident&&!storageReadFailed} attaching={p2000Attaching} offline={offline} refresh={alert=>void attachP2000(alert)}
    remove={id=>changeIncident(active.id,incident=>({...incident,p2000:(incident.p2000??[]).filter(item=>item.alert.id!==id)}))}/>
  const activeLayers=cfg.layers.filter(l=>l.active&&!l.base)
  const baseLayer=cfg.layers.find(l=>l.id===cfg.baseline)
  const baseStatus=health[cfg.baseline]
  const [,panelTitle,PanelIcon]=tab==='legal'?['legal','Juridische kennisbank',BookOpen] as const:
    tab==='aerial'?['aerial','Luchtfoto’s vergelijken',Layers3] as const:
    tab==='population'?['population','Bevolkingsanalyse',Users] as const:
    tab==='elevation'?['elevation','Hoogteprofiel',Activity] as const:nav.find(([id])=>id===tab)!
  const clearLocal=async()=>{
    p2000Job.current?.request.abort()
    try{await unregisterPush()}catch{forgetPushToken()}
    await persist.current
    await storeLocal(undefined)
    setLocalFiles([])
    setAerial(null)
    elevation.change(null)
    setPopulationResult(null);setPopulationOutline(null);setPopulationAreas([]);setPopulationPreferred('');setPopulationIncidentId('')
    setPopulationMode('off');setPopulationChange(null);setPopulationDrawings([])
    setSpatialSelection(null);mapApi?.highlightObjects([])
    analysisJob.current?.abort();setAnalysisBusy(false);setAnalysisError('');resetWeatherRequest()
    forgetChangedLayers(cfg.layers,initial.config.layers)
    setData(initial);setFocused('');cancelIncidentDraft();setAreas([]);setAnalysis(null);setResearchArea(null);setTool(null);setMeasurement('');setSelected(null);setAddress('');setWeather(null);mapApi?.resetDrawings();mapApi?.go(defaults.center,defaults.zoom)
  }
  const snapshotWeather=editableIncident&&weather&&equal(weather.position,editableIncident.location)?weather:null
  const reportWeather=snapshotWeather&&!isStale(snapshotWeather.current,clock)?snapshotWeather:null
  const reportAnalysis=editableIncident&&analysis&&equal(analysis.center,editableIncident.location)?analysis:null
  const analysisIncident=editableIncident&&pinnedIncident?.id===editableIncident.id&&!incidentDraft?editableIncident:null
  const populationIncident=data.incidents.find(item=>item.id===populationIncidentId)
  const openPopulation=(incident?:Incident,preferred='')=>{
    if((incident?.id??'')!==populationIncidentId){setPopulationResult(null);setPopulationOutline(null);setPopulationMode('off');setPopulationChange(null)}
    const sketches=mapApi?.exportFeatures(true) as GeoJSONFeatureCollection|undefined
    setPopulationDrawings(sketches?fileSearchAreas(sketches).areas
      .filter(item=>sketches.features[item.index]?.properties?.kind==='aandachtsgebied'&&!sketches.features[item.index]?.properties?.radius)
      .map(item=>({id:'drawn-effect-'+item.index,name:'Getekend aandachtsgebied '+(item.index+1),geometry:item.shape})):[])
    setPopulationIncidentId(incident?.id??'');setPopulationPreferred(preferred);openTab('population')
  }
  const populationChoices=useMemo<AreaChoice[]>(()=>[
    ...populationAreas,
    ...populationDrawings,
    ...(researchArea?[{id:'research',name:researchArea.label??'Huidig onderzoeksgebied',geometry:boundaryGeometry(researchArea.outline)}]:[]),
    ...(analysis?.sector?[{id:'analysis-wind',name:'Windsector uit omgevingsanalyse',geometry:analysisBoundary(analysis.center,analysis.radius,analysis.sector,analysis.polygon)}]:[]),
    ...areas.map((area,i)=>({id:area.id,name:'Aandachtsgebied '+(i+1),geometry:analysisBoundary(area.center,area.radius,area)})),
    ...localFiles.flatMap(file=>fileSearchAreas(file.data).areas.slice(0,20).map(area=>({
      id:file.id+':'+area.index,name:(file.name+' · '+area.name).slice(0,150),
      geometry:area.shape.type==='Polygon'?{type:'Polygon' as const,coordinates:area.shape.coordinates.map(ring=>ring.map(([x,y])=>[x,y]))}:
        {type:'MultiPolygon' as const,coordinates:area.shape.coordinates.map(poly=>poly.map(ring=>ring.map(([x,y])=>[x,y])))},
    }))),
  ],[analysis,researchArea,areas,populationAreas,populationDrawings,localFiles])
  const toolAreas=[
    ...populationChoices.filter(area=>!area.id.startsWith('drawn-effect-')),
    ...(incidentAnalysis&&!incidentAnalysis.sector&&!researchArea?[{
      id:'analysis-circle',name:'Cirkel uit omgevingsanalyse',geometry:analysisBoundary(incidentAnalysis.center,incidentAnalysis.radius),
    }]:[]),
  ]
  const readToolDrawings=()=>{
    const sketches=mapApi?.exportFeatures() as GeoJSONFeatureCollection|undefined
    return sketches?fileSearchAreas(sketches).areas
      .filter(item=>!sketches.features[item.index]?.properties?.radius)
      .map(item=>({id:'kaarttekening-'+item.index,name:'Getekend vlak '+(item.index+1),geometry:item.shape})):[]
  }
  const analysisSaved=!!(incidentAnalysis&&analysisIncident?.snapshots?.some(snapshot=>snapshot.analysis?.at===incidentAnalysis.at))
  const analysisCapacity=(analysisIncident?.snapshots?.length??0)<snapshotLimit
  const saveAnalysisSnapshot=(result=incidentAnalysis,target=analysisIncident)=>{
    if(!target||!result||!ready||storageReadFailed||storageFailed||target.status==='Afgesloten')return
    const snapshot=createSnapshot(target,{id:crypto.randomUUID(),at:new Date().toISOString(),label:'Omgevingsanalyse',
      config:cfg,view:mapApi?.center(),weather:snapshotWeather,analysis:result})
    if(!snapshot.analysis)return
    const logId=crypto.randomUUID()
    changeIncident(target.id,incident=>incident.status==='Afgesloten'||incident.snapshots?.some(item=>item.analysis?.at===result.at)
      ?incident:recordSnapshot(incident,snapshot,logId,true))
  }
  const pdf=async(includePhotos=false)=>{
    if(!active)return
    let report:Window
    try{report=reserveReport()}catch(e){setStatus(message(e));return}
    let image:string|undefined
    if(!active.archivedAt&&cfg.reportMap&&mapApi){
      try{image=await mapApi.screenshot()}catch(e){setStatus(message(e))}
    }
    printReport(report,cfg,active,image,reportWeather,reportAnalysis,includePhotos)
  }
  const drawing=(t:Tool)=>{setTool(t);setPlacingIncident(false);setMeasurement('');if(t&&matchMedia('(max-width: 929px)').matches)setOpen(false)}
  return <div className={'app '+(dark?'dark ':'')+(pwa.waiting?'update-waiting':'')} style={{'--accent':cfg.primary,'--header':cfg.secondary} as CSSProperties}>
    <header className="topbar">
      <button className="brand" onClick={()=>{setOpen(false);setPlacingIncident(false);mapApi?.go(cfg.center,cfg.zoom)}} aria-label="Naar de overzichtskaart">
        {cfg.logo?<img src={cfg.logo} alt=""/>:<span className="brandmark"><Compass size={24}/></span>}
        <span><strong>{cfg.name==='OvD-OD'?buildInfo.name:cfg.name+(buildInfo.environment==='development'?' DEV':'')}</strong><small>Operationele omgevingskaart</small></span>
      </button>
      <div className="top-meta">
        {buildInfo.environment!=='production'&&<details className="build-meta">
          <summary>{buildInfo.environment==='development'?'DEVELOPMENT':'TEST'}</summary>
          <div className="build-details">
            <strong>Versie {buildInfo.version}</strong>
            <span>Build {buildInfo.buildId}</span>
            <span>Commit {buildInfo.commit.slice(0,12)}</span>
            <span>{new Date(buildInfo.builtAt).toLocaleString('nl-NL',{timeZone:'Europe/Amsterdam'})}</span>
            <span>Publieke demonstratie</span>
          </div>
        </details>}
        {buildInfo.environment==='production'&&<span className="demo"><ShieldCheck size={15}/> Demonstratie</span>}
        <span className={'connection '+(offline?'offline':'')}><i/>{offline?'Offline':'Online'}</span>
      </div>
    </header>
    {pwa.waiting&&<div className="pwa-update" role="status"><strong>Update staat klaar.</strong> Rond je werk af en sluit alle vensters van {buildInfo.name}. Open de app daarna opnieuw.</div>}
    <div className="workspace">
      <nav className="rail" aria-label="Hoofdnavigatie">
        {nav.map(([id,label,Icon])=><button key={id} title={label} aria-label={label} aria-pressed={open&&id===tab}
          className={open&&id===tab?'active':''} onClick={()=>openTab(id)}><Icon size={20}/><span>{id==='environment'?'Omgeving':id==='areas'?'Gebieden':id==='weather'?'Weer':id==='complaints'?'Klachten':id==='sources'?'Bronnen':label}</span></button>)}
      </nav>
      <main className="map-region" aria-label="Operationele kaart">
        {ready&&<MapPanel ref={setMapApi} config={cfg} selected={displayedSelection} onSelect={select} tool={tool}
          aerial={aerial} aerialRevision={aerialRevision} stopAerial={()=>setAerial(null)}
          setAerialSplit={split=>setAerial(current=>current?{...current,split}:null)}
          incidentLocation={displayedLocation??undefined} incidentPreview={draftingIncident} onPlaceIncident={placingIncident?placeIncident:undefined}
          samples={draftingIncident?undefined:pinnedIncident?.samples} onSamplePopup={revealEnvironmentMap}
          onDraw={v=>{setMeasurement(v);setTool(null);setStatus(v)}} onDrawingControls={setDrawingControls} localFiles={localFiles}
          elevationLine={elevation.line} onElevationLine={line=>{elevation.change(line);openTab('elevation')}}
          populationOutline={populationOutline} onPopulationOutline={outline=>{
            const id=crypto.randomUUID(),geometry=polygonGeometry(outline)
            setPopulationAreas(previous=>[...previous.slice(-5),{id,geometry,name:tool==='population-rectangle'?'Getekende rechthoek':'Getekend vlak'}])
            setPopulationPreferred(id);setPopulationRevision(value=>value+1);setPopulationOutline(geometry);openTab('population')
          }}
          populationGrid={populationResult?.grid} populationMode={populationMode} populationChange={populationChange}
          areas={areas} researchOutline={researchEdit?null:analysisOverlay.outline} researchEdit={researchEdit} onResearchOutline={chooseResearchArea}
          analysisAt={draftingIncident||researchEdit?undefined:incidentAnalysis?.at} results={researchEdit?[]:analysisOverlay.results} onEnvironmentPopup={revealEnvironmentMap}
          p2000Alerts={p2000Alerts} onP2000Popup={revealEnvironmentMap} attachP2000={alert=>void attachP2000(alert)}
          canAttachP2000={!!editableIncident&&!draftingIncident&&!storageReadFailed} p2000Attaching={p2000Attaching} p2000Stale={clock-p2000Updated>2*p2000Refresh}
          facilityAttribution={!draftingIncident&&(incidentAnalysis?.results.some(item=>['schools','childcare','care'].includes(item.layerId))??false)}
          objectTarget={analysisIncident&&ready&&!storageReadFailed&&!storageFailed?{
            number:analysisIncident.number,objects:analysisIncident.mapObjects??[],
            full:(analysisIncident.mapObjects?.length??0)>=mapObjectLimit,
            planningFull:(analysisIncident.snapshots?.length??0)>=snapshotLimit,
            snapshots:(analysisIncident.snapshots??[]).filter(item=>(item.planning?.length??0)<4)
              .map(item=>({id:item.id,label:item.label||item.at})),
            savePlanning:(reading,snapshotId)=>{
              const {id}=analysisIncident
              const snapshot=createSnapshot(analysisIncident,{id:crypto.randomUUID(),at:new Date().toISOString(),
                label:'Planologische informatie',config:cfg,view:mapApi?.center(),weather:null,analysis:null})
              const logId=crypto.randomUUID()
              changeIncident(id,incident=>recordPlanningReading(incident,snapshot,reading,logId,snapshotId))
              setStatus('Planologische bevraging verwerkt in het incidentlogboek en de bronmomentopname.')
            },
            save:selection=>{
              const {id}=analysisIncident
              const objectId=crypto.randomUUID(),logId=crypto.randomUUID(),savedAt=new Date().toISOString()
              changeIncident(id,incident=>recordMapObject(incident,selection,objectId,savedAt,logId))
            },
          }:undefined}
          weather={windOn?[]:vectors} windField={windValues} windPaused={windPaused} stationMarker={stationMarker} vehicles={transit.vehicles} status={setStatus}
          waterOverlay={tab==='water'&&waterMode==='incident'?selectedWater:null}
          onHealth={(id,value)=>setHealth(prev=>prev[id]===value?prev:{...prev,[id]:value})} panelOpen={open}
          onPanel={()=>{setOpen(true);setPlacingIncident(false)}} reload={retry}
          onView={setCenter}/>}
        <SearchBox onPlace={p=>{
          go(p.coordinate,p.label)
          if(!p.terrainManager||!p.bounds)return
          mapApi?.fitLocalFile(p.bounds)
          const terrain=cfg.layers.find(isTerrainLayer)
          if(!terrain){setStatus('Voeg de kaartlaag Terreinbeheerders toe om de beheergebieden te zien.');return}
          if(!terrain.active&&cfg.layers.filter(layer=>!layer.base&&layer.active).length>=informationLayerLimit){
            setStatus('Schakel een informatielaag uit om Terreinbeheerders te activeren.');return
          }
          const name=p.terrainManager
          update({...cfg,layers:cfg.layers.map(layer=>layer===terrain?{...layer,active:true,
            terrainFilters:{managers:[name],activeOnly:layer.terrainFilters?.activeOnly??false}}:layer)})
        }} offline={offline} onLocate={()=>{
          if(!mapApi){setStatus('De kaart wordt nog geladen. Probeer het zo opnieuw.');return}
          mapApi.gps(()=>{if(matchMedia('(max-width: 929px)').matches)setOpen(false)})
        }}/>
        {windOn&&<div className="wind-map-key"><Wind size={16}/><span><strong>Wind op 10 m · {cfg.units==='imperial'?'mph':'km/u'}</strong>
          <small>{windValues&&windTime?(windFrame===0?'Huidig modeltijdvak':'Verwachting')+' · '+new Date(windTime).toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'}):offline?'Offline':!cfg.weather?'Uitgeschakeld':windStatus||'Geen recent model beschikbaar'}</small>
          {windValues&&<WindScale units={cfg.units}/>}
          <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a></span>
          {windValues&&<button aria-label={windPaused?'Windanimatie afspelen':'Windanimatie pauzeren'} onClick={()=>setWindPaused(v=>!v)}>{windPaused?<><Play size={15}/> Afspelen</>:<Pause size={15}/>}</button>}
          <button aria-label="Windkaart sluiten" onClick={()=>setWindOn(false)}><X size={15}/></button>
        </div>}
        {offline&&<div className="map-notice">Offline · kaartdiensten niet beschikbaar</div>}
        {!offline&&baseStatus&&baseStatus!=='Laden…'&&baseStatus!=='Beschikbaar'&&<div className="map-notice">Achtergrondkaart onbereikbaar <button onClick={()=>{setHealth({});setRetry(v=>v+1)}}>Opnieuw laden</button>{cfg.layers.some(l=>l.id==='osm')&&cfg.baseline!=='osm'&&<button onClick={()=>update({...cfg,baseline:'osm'})}>OpenStreetMap</button>}</div>}
        <div className="map-breadcrumb"><MapPin size={14}/>{displayedSelection?(address||coordinateLabel(displayedSelection)):'Nederland · Utrecht'}</div>
        {ready&&<button className="incident-pin-control" aria-pressed={placingIncident}
          title={displayedLocation?(draftingIncident?'Conceptlocatie':'Incidentlocatie')+' · '+coordinateLabel(displayedLocation):'Plaats een incidentlocatie op de kaart'}
          aria-label={placingIncident?'Plaatsen incidentlocatie annuleren':displayedLocation?'Incidentlocatie verplaatsen':'Incidentlocatie plaatsen'}
          onClick={toggleIncidentPlacement}><MapPinPlus size={21}/><span>Incidentlocatie</span></button>}
        {placingIncident&&<div className="incident-placement">
          <strong>Tik op de kaart om de incidentlocatie vast te zetten.</strong>
          {displayedSelection&&<button onClick={()=>placeIncident(displayedSelection,address)}>Gebruik geselecteerde locatie</button>}
        </div>}
        {tool==='edit'?<div className="drawing-banner drawing-edit">
          <span>{drawingControls.selected?'Versleep een punt. Bij een cirkel versleep je het midden of de rand.':'Tik op een tekening om die te bewerken.'}</span>
          {drawingControls.selected&&<button onClick={()=>{mapApi?.removeDrawing();setStatus('Tekening verwijderd')}}>Verwijder tekening</button>}
          <button onClick={()=>setTool(null)}>Klaar</button>
        </div>:tool==='research-edit'?<div className="drawing-banner drawing-edit">
          <span>Versleep een hoekpunt of een punt op een grenslijn.</span>
          <button onClick={finishResearchEdit}>Zoekgebied opslaan</button>
          <button onClick={()=>openTab('environment')}>Bewerken annuleren</button>
        </div>:tool==='elevation-line'?<div className="drawing-banner drawing-edit">
          <span>Tik op de punten van de lijn.</span>
          <button onClick={()=>mapApi?.finishSketch()}>Lijn afronden</button>
          <button onClick={()=>openTab('elevation')}>Stoppen</button>
        </div>:tool==='population-polygon'||tool==='population-rectangle'?<div className="drawing-banner drawing-edit">
          <span>{tool==='population-rectangle'?'Tik op twee tegenoverliggende hoeken.':'Tik op de hoekpunten van het analysegebied.'}</span>
          {tool==='population-polygon'&&<button onClick={()=>mapApi?.finishSketch()}>Vlak afronden</button>}
          <button onClick={()=>openTab('population')}>Stoppen</button>
        </div>:tool&&<div className="drawing-banner"><span>{['line','polygon','distance','area','effect-polygon','research-polygon'].includes(tool)?'Tik op ieder punt en dubbeltik om af te ronden.':'Tik op de kaart om te tekenen.'}</span><button onClick={()=>setTool(null)}>Stoppen</button></div>}
        {displayedSelection&&!open&&!tool&&!placingIncident&&<button className="selection-quick" onClick={()=>openTab('tools')}><MapPin size={16}/> Locatiegegevens</button>}
      </main>
      {open&&<aside className="panel" aria-label={panelTitle}>
        <div className="panel-head"><span className="panel-icon"><PanelIcon size={22}/></span>
          <div><h1>{panelTitle}</h1><p>{tab==='layers'?'Achtergrond en informatie':tab==='incidents'?'Lokale incidentregistratie':tab==='settings'?'Organisatie en configuratie':tab==='weather'?'Modelgegevens en verwachting':tab==='legal'?'Officiële wetgeving en toelichting':'Operationele omgevingskaart'}</p></div>
          <button className="plain icon-btn close-panel" aria-label="Paneel sluiten" onClick={()=>setOpen(false)}><X size={21}/></button>
        </div>
        <div className="panel-body" key={tab}>
          {tab==='layers'&&<LayerPanel transit={transit} config={cfg} update={update} health={health} offline={offline} profileRestore={data.mapProfileRestore}
              activate={profile=>setData(prev=>activateMapProfile(prev,profile,'replace'))} finish={restore=>{
                setData(prev=>finishMapProfile(prev,restore))
                setStatus(restore?'Vorige kaartinstellingen hersteld':'Huidige kaartinstellingen behouden')
              }}/>}
          {tab==='tools'&&<ToolsPanel location={selected} address={address} tool={tool} setTool={drawing} measurement={measurement}
            drawingControls={drawingControls} onDrawingChange={message=>{setMeasurement('');setStatus(message)}}
            map={mapApi} status={setStatus} areas={areas} openAreas={()=>openTab('areas')}>
            <button className="outline-wide" onClick={()=>openTab('aerial')}>Luchtfoto’s vergelijken</button>
            <button className="outline-wide" onClick={()=>openTab('elevation')}>Hoogteprofiel</button>
            <button className="outline-wide" onClick={()=>openPopulation()}>Bevolkingsanalyse</button>
            <Suspense fallback={null}><AreaOverlapPanel choices={toolAreas} readDrawings={readToolDrawings}
              location={incidentPosition} useArea={(area,label)=>setResearchOutline(area,label,'overlap')}/></Suspense>
            <SpatialSelectionPanel choices={toolAreas} readDrawings={readToolDrawings} result={spatialSelection}
              run={({geometry,name})=>{
                if(!mapApi)throw Error('Kaart niet beschikbaar.')
                const selection=mapApi.selectObjects(geometry)
                setSpatialSelection({area:geometry,name,selection})
                mapApi.highlightObjects(selection.objects)
              }} clear={()=>{setSpatialSelection(null);mapApi?.highlightObjects([])}}
              focus={item=>{mapApi?.fitLocalFile(item.extent);setOpen(false)}}/>
            <LocalMapFilesPanel files={localFiles} add={file=>{
              setLocalFiles(previous=>[...previous,file]);setTool(null);setPlacingIncident(false);mapApi?.fitLocalFile(file.extent)
            }} toggle={id=>setLocalFiles(previous=>previous.map(file=>file.id===id?{...file,visible:!file.visible}:file))}
              remove={id=>setLocalFiles(previous=>previous.filter(file=>file.id!==id))} zoom={file=>mapApi?.fitLocalFile(file.extent)}
              useRoute={(line,label)=>{
                elevation.change(line,label)
                mapApi?.fitLocalFile(boundingExtent(line))
                openTab('elevation')
              }}
              useArea={incidentPosition?(outline,label)=>{
                setResearchOutline(outline,label)
                mapApi?.fitLocalFile(boundingExtent([...areaVertices(boundaryGeometry(outline)),incidentPosition]))
              }:undefined}/>
          </ToolsPanel>}
          {tab==='aerial'&&<AerialComparisonPanel active={aerial} offline={offline} start={pair=>{
            setAerial(current=>({...pair,split:current?.split??50}))
            setAerialRevision(revision=>revision+1)
            setOpen(false)
          }} stop={()=>setAerial(null)}/>}
          {tab==='elevation'&&<ElevationProfilePanel profile={elevation} offline={offline} draw={()=>{
            elevation.stop();drawing('elevation-line');setOpen(false)
          }} locate={point=>{mapApi?.go(point);setOpen(false)}}/>}
          {tab==='population'&&<Suspense fallback={<p role="status">Bevolkingsanalyse laden…</p>}><PopulationPanel key={populationIncidentId+':'+populationRevision} offline={offline}
            origin={populationIncident?.location??selected??incidentPosition} choices={populationChoices} preferred={populationPreferred}
            result={populationResult} setResult={setPopulationResult} selectGeometry={setPopulationOutline}
            mapMode={populationMode} setMapMode={setPopulationMode} showChanges={setPopulationChange}
            draw={rectangle=>{drawing(rectangle?'population-rectangle':'population-polygon');setOpen(false)}}
            capture={async()=>mapApi?.screenshot()}
            showOnMap={geometry=>{setPopulationOutline(geometry);mapApi?.fitLocalFile(boundingExtent(areaVertices(geometry)));setOpen(false)}}
            snapshots={populationIncident?.population??[]} incident={populationIncident?{
              number:populationIncident.number,save:ready&&!storageReadFailed&&!storageFailed&&!populationIncident.archivedAt?(result,notes)=>{
                changeIncident(populationIncident.id,value=>recordPopulation(value,result,notes,
                  weather&&equal(weather.position,value.location)?weather:null))
                setStatus('Bevolkingsanalyse lokaal vastgelegd')
              }:undefined,
            }:undefined} status={setStatus}/></Suspense>}
          {tab==='weather'&&<WeatherPanel weather={currentWeather} index={weatherIndex} setIndex={setWeatherIndex} refresh={()=>void fetchWeather(selected??center)} loading={locationWeatherRequested&&weatherLoading} error={locationWeatherRequested?weatherError:''} units={cfg.units} position={selected??center}
            wind={{enabled:windOn,available:cfg.weather&&!offline,active:windFrame,times:windGrid?.times??[],status:windStatus,
              toggle:()=>{setWindOn(v=>!v);setWindIndex(0);if(!windOn&&matchMedia('(max-width: 929px)').matches)setOpen(false)},
              setFrame:setWindIndex,refresh:()=>setWindRevision(v=>v+1)}}/>}
          {tab==='air'&&<AirPanel offline={offline} clock={clock} locate={showStation}/>}
          {tab==='water'&&<>
            <div className="water-modes">
              <button aria-pressed={waterMode==='measurements'} onClick={()=>setWaterMode('measurements')}>Metingen</button>
              <button aria-pressed={waterMode==='incident'} onClick={()=>setWaterMode('incident')}>Waterincidentanalyse</button>
            </div>
            {waterMode==='measurements'?<WaterPanel key={selected?.join(',')??'none'} center={selected} offline={offline} clock={clock} showOnMap={showStation}/>:
              <WaterIncidentPanel key={selected?.join(',')??'none'} center={selected} offline={offline} clock={clock} overlay={selectedWater} setOverlay={setWaterOverlay}
                focus={item=>{
                  if(selectedWater)setWaterOverlay({...selectedWater,focus:item})
                  mapApi?.go(item.position,17);setStatus('Locatie op kaart · '+item.name)
                  if(matchMedia('(max-width: 929px)').matches)setOpen(false)
                }} useOrigin={(position,label)=>go(position,label,17)}/>}
          </>}
          {tab==='p2000'&&<><GripPushPanel offline={offline}/><P2000Panel enabled={p2000Enabled} toggle={()=>setP2000Enabled(value=>!value)}
            offline={offline} alerts={p2000Alerts} status={p2000.status} updated={p2000.updated} clock={clock}
            province={p2000Province} setProvince={setP2000Province} regional={p2000Regional}
            zoomProvince={()=>{if(p2000CurrentProvince){mapApi?.fitLocalFile(p2000CurrentProvince.boundary.getExtent());revealEnvironmentMap()}}}
            filter={p2000Filter} setFilter={setP2000Filter} origin={incidentPosition} show={showP2000}
            active={storageReadFailed?null:editableIncident} attaching={p2000Attaching} attach={alert=>void attachP2000(alert)}/></>}
          {tab==='incidents'&&<IncidentPanel config={cfg} incidents={data.incidents} active={active} draft={incidentDraft} onCreate={createIncident}
            onStart={startIncidentDraft} onDraftChange={editIncidentDraft} onChooseLocation={startIncidentPlacement} onCancel={cancelIncidentDraft}
            change={changeIncident} weather={reportWeather} snapshotWeather={snapshotWeather} analysis={reportAnalysis} view={()=>mapApi?.center()} writable={ready&&!storageReadFailed}
            selected={selected} showSample={showSample}
            onFocus={incident=>{
              focusIncident(incident)
              if(incident&&!incident.archivedAt){
                const profile=cfg.incidentTypes.find(type=>type.id===incident.type)
                if(profile)applyProfile(profile)
              }
            }} onArchive={archiveIncident} onRemove={deleteIncident} onProfile={applyProfile}
            onWeather={()=>{if(editableIncident){go(editableIncident.location,editableIncident.address);showWeather(editableIncident.location)}}} onReport={()=>openTab('reports')}
            overview={openLog=><>{editableIncident?<IncidentOverview key={editableIncident.id+':'+editableIncident.location.join(',')} incident={editableIncident} config={cfg} clock={clock}
              profile={cfg.incidentTypes.find(type=>type.id===editableIncident.type)} weather={incidentWeather}
              analysis={reportAnalysis} busy={(incidentWeatherRequested&&weatherLoading)||analysisBusy} offline={offline} weatherError={incidentWeatherRequested?weatherError:''} analysisError={analysisError}
              refresh={settings=>refreshIncident(editableIncident,settings)} focus={showEnvironmentObject}
              openAnalysis={()=>{mapApi?.go(editableIncident.location,15);openTab('environment')}}
              openWater={()=>{if(!equal(selected,editableIncident.location))go(editableIncident.location,editableIncident.address);setWaterMode('incident');openTab('water')}} openLog={openLog}/>
              :<section className="card form-stack"><h3>Dossier raadplegen</h3>
                <p className="help">Bekijk de opgeslagen gegevens, het logboek en de werkruimte of exporteer het archiefrapport.</p>
                <button onClick={openLog}>Naar logboek</button>
              </section>}
              {active&&<button className="outline-wide" onClick={()=>openPopulation(active)}>Bevolkingsanalyse bij incident</button>}
              {(editableIncident||active?.p2000?.length)?p2000Links:null}</>}/>}
          {tab==='complaints'&&<ComplaintPanel config={cfg} location={selected} address={address} items={data.complaints} save={saveComplaint} focus={c=>go(c.location,c.address)}
            profile={profile=>{applyProfile(profile);if(selected&&cfg.weather&&!offline&&(!currentWeather||isStale(currentWeather.current,clock)))void fetchWeather(selected)}}
            weather={()=>showWeather(selected??center)} environment={()=>openTab('environment')} weatherData={selected?currentWeather:null}
            weatherStatus={locationWeatherRequested?(weatherLoading?'Weerbron wordt opgehaald…':weatherError):''} analysisCount={incidentAnalysis&&equal(incidentPosition,selected)?incidentAnalysis.results.length:undefined}/>}
          {tab==='environment'&&<><button className="outline-wide" onClick={()=>openPopulation(analysisIncident??undefined,
            researchArea?'research':incidentAnalysis?.sector?'analysis-wind':'')}>Bevolkingsanalyse voor dit gebied</button><AnalysisPanel key={pinnedIncident?.id??'kaartlocatie'} location={incidentPosition} address={pinned?.address??''}
            config={cfg} analysis={incidentAnalysis} busy={analysisBusy} error={analysisError}
            suggestion={cfg.incidentTypes.find(type=>type.id===pinnedIncident?.type)?.analysis}
            incidentSnapshot={analysisIncident&&analysisIncident.status!=='Afgesloten'?{
              number:analysisIncident.number,saved:analysisSaved,full:!analysisCapacity,writable:ready&&!storageReadFailed&&!storageFailed,
              save:()=>saveAnalysisSnapshot(),
            }:undefined}
            run={(radius,sector,polygon,selection,log)=>void runAnalysis(incidentPosition,radius,sector,polygon,selection,log?analysisIncident??undefined:undefined)}
            researchArea={researchArea} drawResearchArea={()=>drawing('research-polygon')} editResearchArea={editResearchArea}
            weather={incidentWeather} refreshWeather={()=>{if(incidentPosition)void fetchWeather(incidentPosition)}}
            weatherLoading={incidentWeatherRequested&&weatherLoading} weatherError={incidentWeatherRequested?weatherError:''}
            cancel={()=>{analysisJob.current?.abort();setAnalysisBusy(false);setAnalysisError('Analyse geannuleerd.')}} focus={showEnvironmentObject}
            showArea={showEnvironmentArea} expandedMapGroups={expandedMapGroups} toggleMapGroup={id=>setExpandedMapGroups(groups=>
              groups.includes(id)?groups.filter(group=>group!==id):[...groups,id])}/></>}
          {tab==='areas'&&<AreaPanel location={selected} weather={currentWeather} areas={areas} save={setAreas} map={mapApi} draw={()=>drawing('effect-polygon')}
            useForAnalysis={incidentPosition?area=>chooseResearchArea(analysisOutline(area.center,area.radius,area)):undefined}
            population={area=>openPopulation(analysisIncident??undefined,area.id)}/>}
          {tab==='reports'&&<>
            <Field label="Incident"><select value={focused} onChange={e=>focusIncident(data.incidents.find(i=>i.id===e.target.value)??null)}><option value="">Selecteer een incident</option>{data.incidents.map(i=><option key={i.id} value={i.id}>{i.number} · {cfg.incidentTypes.find(t=>t.id===i.type)?.name??i.type}{i.archivedAt?' · Archief':''}</option>)}</select></Field>
            {!active?<Empty>Registreer of selecteer een testincident om te exporteren.</Empty>:<section className="card form-stack"><h3>{cfg.reportTitle}</h3>
              <p>{active.number} · {active.status}</p><p className="help">{active.archivedAt?
                'Archiefrapport met de opgeslagen incidentgegevens, tijdlijn en beschikbare bronmomentopnamen.'
                :'Rapport met incidentgegevens en tijdlijn. Bijpassende actuele weergegevens en een uitgevoerde analyse worden toegevoegd wanneer beschikbaar.'}</p>
              <button className="primary" onClick={()=>void pdf()}>Afdrukrapport / PDF</button>
              {!!(active.photos?.length||active.documents?.length)&&<>
                <p className="help">Standaardrapporten vermelden bijlagen zonder bestandsinhoud. De incidentback-up bevat alle opgeslagen testbestanden.</p>
                <ActionRow>
                  {!!active.photos?.length&&<button onClick={()=>void pdf(true)}>Afdrukrapport met testfoto’s / PDF</button>}
                  <button onClick={()=>{
                    const backup=makeBackup({config:cfg,incidents:[active],complaints:[]})
                    if(new Blob([JSON.stringify(backup,null,2)]).size>maximumBackupBytes){setStatus('De incidentback-up is groter dan 12 MB.');return}
                    asJson(active.number+'-back-up.json',backup)
                  }}>{active.documents?.length?'Incidentback-up met bijlagen':'Incidentback-up met testfoto’s'}</button>
                </ActionRow>
              </>}
              <ActionRow><button onClick={()=>asCsv(active.number+'.csv',reportRows(cfg,active,reportWeather,reportAnalysis))}>CSV</button>
                <button onClick={()=>asJson(active.number+'.json',{organization:cfg.organization,generatedAt:new Date().toISOString(),incident:{
                  ...active,photos:photoMetadata(active.photos),documents:documentMetadata(active.documents),
                },weather:reportWeather,analysis:reportAnalysis,
                  ...(active.p2000?.length?{p2000Context:p2000Notice}:{})})}>JSON</button>
                <button onClick={()=>asJson(active.number+'.geojson',reportGeo(active,reportAnalysis))}>GeoJSON</button></ActionRow>
            </section>}
            {(editableIncident||active?.p2000?.length)?p2000Links:null}
          </>}
          {tab==='sources'&&<><button className="outline-wide" onClick={()=>openTab('legal')}><BookOpen size={17}/> Juridische kennisbank</button>
            <SourceStatusPanel offline={offline} layers={cfg.layers} clock={clock}/>
            <Notice>Externe informatievoorzieningen openen in een nieuw tabblad. Bronhouders bepalen dekking en actualiteit.</Notice>
            {resources.map(([label,url])=><a className="source-row" key={url} href={url} target="_blank" rel="noreferrer"><BookOpen size={16}/>{label}</a>)}
            <button onClick={openP2000}>Open openbare P2000-meldingen</button>
            <p className="help">AIS en ADS-B zijn beschikbaar als externe informatievoorziening voor zover gekoppeld.</p></>}
          {tab==='legal'&&<Suspense fallback={<p role="status">Kennisbank laden…</p>}>
            <LegalKnowledgePanel offline={offline} now={clock} back={()=>openTab('sources')}/>
          </Suspense>}
          {tab==='settings'&&<>
            {storageReadFailed&&<Notice>De bestaande browseropslag kon niet worden gelezen. Wijzigingen worden niet opgeslagen.</Notice>}
            {pwa.failed&&<Notice>Offline-installatie is mislukt. Open de app opnieuw zodra er verbinding is.</Notice>}
            <SettingsPanel key={settingsRevision} config={cfg} map={mapApi} offlineReady={pwa.ready} writable={!storageReadFailed} save={(config,replaced)=>{
            if(!equal(config.center,cfg.center)||config.zoom!==cfg.zoom)mapApi?.go(config.center,config.zoom)
            update(updateCatalog(config),replaced)
          }} erase={clearLocal}/>
            <BackupPanel data={data} restore={restoreBackup}/>
          </>}
        </div>
        {tab==='layers'&&<div className="panel-foot"><Database size={15}/><span>Openbare databronnen</span><button className="plain link" onClick={()=>openTab('sources')}>Bekijk bronnen</button></div>}
      </aside>}
    </div>
    <footer className="statusbar"><span><i className={offline?'off':''}/>{offline?'Offline':baseStatus==='Beschikbaar'?'Kaartbron beschikbaar':baseStatus==='Laden…'||!baseStatus?'Kaartbron laden':'Kaartbron beperkt'}</span>
      <span className="status-source">{baseLayer?.name}</span><span>{activeLayers.length} {activeLayers.length===1?'informatielaag':'informatielagen'}</span>
      <span className="status-coordinates">{coordinateLabel(selected??center)}</span><span><Wind size={13}/>{vectors.length?'Windvector actief':'WGS84'}</span></footer>
    {(status||storageFailed)&&<div className="toast" role="status">{storageFailed?'Lokale opslag kon niet worden bevestigd. ':''}{status}<button className="plain" aria-label="Melding sluiten" onClick={()=>setStatus('')}><X size={16}/></button></div>}
  </div>
}
