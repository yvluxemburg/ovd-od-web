import {Circle,Download,MapPin,MoveUpRight,PenLine,Redo2,Ruler,ScanLine,SquareDashed,Trash2,Undo2} from 'lucide-react'
import {useState,type ReactNode} from 'react'
import {ActionRow,Field,Notice} from '../components/common'
import type {Config,Coordinate,ProfileAnalysis} from '../config'
import type {Area,MapApi,Tool} from './map/MapPanel'
import type {DrawingControls} from './map/drawings'
import {analysisLayerLimit,analysisLayers,type Analysis,type AnalysisSourceSelection,type WindSector} from './environment'
import {describeAnalysisArea,type ResearchArea,type SearchBoundary} from './researchArea'
import {coordinateLabel,displayDistance,downwind,toRD} from './geometry'
import {analysisFeatures,asCsv,asJson,clickDownload,dateTime,environmentPrintText,printTextReport,resultRows} from './reports'
import {TerrainAnalysisPanel} from './TerrainAnalysisPanel'
import {PlanningPanel} from './planning/PlanningPanel'
import {planningWarning} from './planning/catalog'
import {isStale,type Weather} from '../services/sources'
import {LocationContext} from './LocationContext'
import {EnvironmentOverview} from './EnvironmentOverview'
import type {EnvironmentGroupId,EnvironmentMarker} from './summarizeEnvironment'
import {analysisModeLabels,defaultAnalysisRadius,withAnalysisRadius} from './incidents/profileAnalysis'
export function ToolsPanel({location,address,tool,setTool,measurement,drawingControls,onDrawingChange,map,status,areas,openAreas,children}:{location:Coordinate|null;address:string;tool:Tool;
  setTool:(t:Tool)=>void;measurement:string;drawingControls:DrawingControls;onDrawingChange:(message:string)=>void;
  map:MapApi|null;status:(s:string)=>void;areas:Area[];openAreas:()=>void;children?:ReactNode}){
  const [info,setInfo]=useState<string[]>([])
  const [pending,setPending]=useState(false)
  const [infoAt,setInfoAt]=useState<Coordinate|null>(null)
  const selections=[['point','Markering',MapPin],['line','Lijn',PenLine],['polygon','Polygoon',SquareDashed],['circle','Cirkel',Circle],['distance','Afstand',Ruler],['area','Oppervlakte',ScanLine]] as const
  const coordinates=location?coordinateLabel(location):''
  const rdText=location?toRD(location).map(v=>Math.round(v)).join(', '):''
  const copy=(value:string)=>void navigator.clipboard.writeText(value).then(()=>status('Coördinaten gekopieerd')).catch(()=>status('Kopiëren geweigerd. Selecteer de tekst handmatig.'))
  return <>
    <section className="card">
      <div className="card-heading"><MapPin size={17}/><h3>Geselecteerde locatie</h3></div>
      {location?<><p>{address||'Kaartlocatie'}</p><dl className="coordinate-list"><div><dt>WGS84</dt><dd>{coordinates}</dd><button aria-label="WGS84 kopiëren" onClick={()=>copy(coordinates)}>Kopieer</button></div>
        <div><dt>RD</dt><dd>{rdText}</dd><button aria-label="RD kopiëren" onClick={()=>copy(rdText)}>Kopieer</button></div></dl>
        <ActionRow><a className="button" rel="noreferrer" target="_blank" href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(coordinates)}>Navigatie <MoveUpRight size={14}/></a>
          <button disabled={pending} onClick={async()=>{setInfoAt(location);setInfo([]);setPending(true);try{const results=await map?.inspect();setInfo(results?.length?results:['Geen bevraagbare objecten gevonden in de actieve lagen.'])}finally{setPending(false)}}}>{pending?'Bevragen…':'Objectinformatie'}</button>
          <button onClick={()=>navigator.onLine?map?.showPlanning(location):status('Planologische bronbevraging vereist internet.')}>Planologische informatie</button></ActionRow>
        {infoAt===location&&info.map((r,i)=><p key={i} className="info-response">{r}</p>)}
      </>:<p className="help">Klik op de kaart of zoek een adres, postcode of coördinaat.</p>}
    </section>
    {children}
    {location&&<LocationContext key={location.join(',')} position={location}/>}
    <div className="section-line"><h3>Tekenen en meten</h3></div>
    <div className="tool-grid">{selections.map(([id,label,Icon])=><button key={id} aria-pressed={tool===id} onClick={()=>setTool(tool===id?null:id)}><Icon size={20}/>{label}</button>)}</div>
    {tool&&tool!=='edit'&&<Notice>{['line','polygon','distance','area'].includes(tool)?'Tik op ieder punt en dubbeltik op het eindpunt.':'Tik op de kaart om te tekenen.'} <button onClick={()=>setTool(null)}>Stoppen</button></Notice>}
    {measurement&&<div className="measurement">{measurement}</div>}
    <ActionRow>
      <button disabled={!drawingControls.count} aria-pressed={tool==='edit'} onClick={()=>setTool(tool==='edit'?null:'edit')}><PenLine size={16}/> Tekening bewerken</button>
      <button disabled={!drawingControls.canUndo} onClick={()=>{map?.undoDrawing();onDrawingChange('Tekenwijziging ongedaan gemaakt')}}><Undo2 size={16}/> Ongedaan maken</button>
      <button disabled={!drawingControls.canRedo} onClick={()=>{map?.redoDrawing();onDrawingChange('Tekenwijziging opnieuw uitgevoerd')}}><Redo2 size={16}/> Opnieuw uitvoeren</button>
    </ActionRow>
    <ActionRow><button disabled={!drawingControls.count} onClick={()=>{map?.clear();onDrawingChange('Tekeningen van de kaart gewist')}}><Trash2 size={16}/> Wis tekeningen</button>
      <button onClick={()=>asJson('ovd-od-kaart.geojson',map?.exportFeatures()??{type:'FeatureCollection',features:[]})}><Download size={16}/> GeoJSON</button></ActionRow>
    <button className="outline-wide" onClick={()=>void map?.screenshot().then(url=>clickDownload('ovd-od-kaart.png',url)).catch(e=>status(e.message))}>Kaartbeeld downloaden</button>
    <button className="outline-wide" onClick={openAreas}>Indicatieve aandachtsgebieden ({areas.length})</button>
  </>
}
export function AnalysisPanel({location,address,config,analysis,busy,error,run,cancel,focus,showArea,expandedMapGroups,toggleMapGroup,weather,refreshWeather,weatherLoading,weatherError,researchArea,drawResearchArea,editResearchArea,incidentSnapshot,suggestion}:{location:Coordinate|null;address:string;config:Config;analysis:Analysis|null;
  busy:boolean;error:string;run:(m:number,sector?:WindSector,polygon?:SearchBoundary,selection?:AnalysisSourceSelection,log?:boolean)=>void;cancel:()=>void;focus:(item:EnvironmentMarker)=>void;
  showArea:()=>void;expandedMapGroups:EnvironmentGroupId[];toggleMapGroup:(id:EnvironmentGroupId)=>void;
  researchArea:ResearchArea|null;drawResearchArea:()=>void;editResearchArea:()=>void;
  suggestion?:ProfileAnalysis;
  incidentSnapshot?:{number:string;saved:boolean;full:boolean;writable:boolean;save:()=>void};
  weather:Weather|null;refreshWeather:()=>void;weatherLoading:boolean;weatherError:string}){
  const [preset,setPreset]=useState(String(suggestion?.radius??defaultAnalysisRadius(config.distances)))
  const [custom,setCustom]=useState('500')
  const [mode,setMode]=useState(researchArea?'polygon':suggestion?.mode??'circle')
  const [angle,setAngle]=useState(suggestion?.angle??60)
  const [selection,setSelection]=useState<AnalysisSourceSelection>()
  const [printError,setPrintError]=useState('')
  const available=analysisLayers(config.layers)
  const chosen=mode==='upwind'?undefined:selection
  const emptySelection=chosen&&!chosen.facilities&&!chosen.layerIds.some(id=>available.some(layer=>layer.id===id))
  const wind=weather&&!isStale(weather.current)?weather.current:null
  const usesWind=mode==='upwind'||mode==='downwind'
  const cannotRun=!!(busy||usesWind&&!wind||mode==='polygon'&&!researchArea||emptySelection)
  if(!location)return <Notice>Plaats eerst een incidentlocatie met de zwevende knop op de kaart.</Notice>
  const form=<form className="card form-stack" onSubmit={e=>{
      e.preventDefault()
      if(cannotRun)return
      const log=(e.nativeEvent as SubmitEvent).submitter?.getAttribute('value')==='log'
      const radius=Number(preset==='other'?custom:preset)
      if(mode==='circle')run(radius,undefined,undefined,chosen,log)
      else if(mode==='polygon'){if(researchArea)run(researchArea.radius,undefined,researchArea.outline,chosen,log)}
      else if(wind)run(radius,{mode:mode==='upwind'?'upwind':'downwind',direction:mode==='upwind'?wind.direction:downwind(wind.direction),angle,weatherAt:wind.at},undefined,chosen,log)
    }}>
      {mode!=='polygon'&&<Field label="Onderzoeksafstand"><select value={preset} onChange={e=>setPreset(e.target.value)}>
        {withAnalysisRadius(config.distances,suggestion?.radius).map((m,i)=><option key={i} value={m}>{displayDistance(m,config.units)}</option>)}<option value="other">Eigen afstand</option>
      </select></Field>}
      {mode!=='polygon'&&preset==='other'&&<Field label="Afstand in meter"><input type="number" min="10" max="20000" required value={custom} onChange={e=>setCustom(e.target.value)}/></Field>}
      <Field label="Analysevorm"><select value={mode} onChange={e=>setMode(e.target.value)}>
        {Object.entries(analysisModeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        <option value="polygon">{researchArea?.source==='overlap'?'Overlap als zoekgebied':researchArea?.label?'Geïmporteerd zoekgebied':'Zelfgetekend zoekgebied'}</option>
      </select></Field>
      {mode==='polygon'&&<>
        {researchArea?.label&&<p className="notice">{researchArea.source==='overlap'?researchArea.label:'Zoekgebied uit kaartbestand · '+researchArea.label}</p>}
        <p className="help">{researchArea?describeAnalysisArea({radius:researchArea.radius,polygon:researchArea.outline},config.units):
          'Teken een zoekgebied binnen 20 km van de incidentlocatie. Tik achtereenvolgens op de hoekpunten en dubbeltik om af te ronden.'}</p>
        <button type="button" disabled={busy} onClick={drawResearchArea}>{researchArea?'Teken een ander zoekgebied':'Teken zoekgebied op kaart'}</button>
        {researchArea&&<button type="button" disabled={busy} onClick={editResearchArea}>Zoekgebied bewerken</button>}
      </>}
      {usesWind&&<>
        <Notice>Indicatieve selectie voor eerste beeldvorming. Geen gevalideerde verspreidingsberekening of vaststelling van de emissiebron. De herkomstsector zoekt geregistreerde REV-activiteiten en bevat ook een bevolkingsschatting. De verspreidingssector zoekt objecten in de aangesloten vectorbronnen.</Notice>
        <Field label="Openingshoek in graden"><input required type="number" min="1" max="180" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></Field>
        <button type="button" disabled={weatherLoading} onClick={refreshWeather}>{weatherLoading?'Wind ophalen…':'Windmodel op locatie ophalen'}</button>
        {weatherError&&<Notice>{weatherError}</Notice>}
        {wind&&<p className="help">Open-Meteo · {dateTime(wind.at)} · uit {wind.direction}° · naar {downwind(wind.direction)}°</p>}
      </>}
      {mode!=='upwind'&&<details className="form-stack">
        <summary>{selection?'Eigen bronselectie':'Bronnen voor analyse kiezen'}</summary>
        <label className="check-line"><input type="checkbox" checked={!!selection} disabled={busy} onChange={event=>setSelection(event.target.checked?
          {layerIds:available.slice(0,analysisLayerLimit).map(layer=>layer.id),facilities:true}:undefined)}/>Zelf bronnen selecteren</label>
        <p className="help">Standaard worden alle aangesloten analysebronnen bevraagd. De bevolkingsschatting loopt altijd mee.</p>
        {selection&&<>
          <button type="button" disabled={busy} onClick={()=>setSelection({layerIds:[],facilities:false})}>Bronselectie wissen</button>
          {available.map(layer=>{
            const checked=selection.layerIds.includes(layer.id)
            return <label className="check-line" key={layer.id}><input type="checkbox" checked={checked}
              disabled={busy||!checked&&selection.layerIds.length>=analysisLayerLimit}
              onChange={()=>setSelection({...selection,layerIds:checked?selection.layerIds.filter(id=>id!==layer.id):[...selection.layerIds,layer.id]})}/>
              {layer.name}</label>
          })}
          <label className="check-line"><input type="checkbox" checked={selection.facilities} disabled={busy}
            onChange={event=>setSelection({...selection,facilities:event.target.checked})}/>Scholen, kinderopvang en zorglocaties (OpenStreetMap)</label>
          {emptySelection&&<p className="help">Kies minstens één bron om de analyse te starten.</p>}
        </>}
      </details>}
      <button className="primary" disabled={cannotRun}>{busy?'Bronnen en bevolking onderzoeken…':'Omgeving analyseren'}</button>
      {incidentSnapshot?.writable&&!incidentSnapshot.full&&<button value="log" disabled={cannotRun}>Analyseer en log bij incident {incidentSnapshot.number}</button>}
      {busy&&<button type="button" onClick={cancel}>Analyse annuleren</button>}
    </form>
  return <>
    <div className="location-mini"><MapPin size={16}/>Incidentlocatie · {address&&address!==coordinateLabel(location)?address+' · ':''}{coordinateLabel(location)}</div>
    {!analysis&&form}
    {error&&<Notice>{error}</Notice>}
    {analysis&&<>
      <p className="help">{coordinateLabel(analysis.center)} · {describeAnalysisArea(analysis,config.units)} · {dateTime(analysis.at)}</p>
      {analysis.sector&&<Notice>Indicatieve {analysis.sector.mode==='upwind'?'herkomstsector':'verspreidingssector'} naar {analysis.sector.direction}° · {analysis.sector.angle}° openingshoek · modeltijd {dateTime(analysis.sector.weatherAt)}.</Notice>}
      {incidentSnapshot&&<section className="card form-stack" aria-label="Analyse bewaren bij incident">
        <p className="help">Incident {incidentSnapshot.number}. De logregel bevat de bevindingen en verwijst naar de momentopname met bevolkingscijfers, uitsplitsingen, brondekking en maximaal twaalf kaartpunten per categorie.</p>
        {!incidentSnapshot.writable?<Notice>Lokale opslag is momenteel niet beschikbaar.</Notice>:
          incidentSnapshot.saved?<p className="notice" role="status">Analyse staat bij Werkruimte → Momentopnamen van dit incident.</p>:
          incidentSnapshot.full?<Notice>Dit incident bevat het maximum aantal momentopnamen.</Notice>:
          <button onClick={incidentSnapshot.save} disabled={busy}>Analyse bewaren bij incident</button>}
      </section>}
      <EnvironmentOverview key={analysis.at} analysis={analysis} units={config.units} focus={focus} showArea={showArea}
        expandedMapGroups={expandedMapGroups} toggleMapGroup={toggleMapGroup}/>
      {analysis.terrain&&<TerrainAnalysisPanel result={analysis.terrain}/>}
      {analysis.planning&&<PlanningPanel reading={analysis.planning} position={analysis.planning.position}/>}
      <ActionRow><button onClick={()=>asCsv('ovd-od-omgeving.csv',resultRows(analysis))}>CSV</button><button onClick={()=>asJson('ovd-od-omgeving.geojson',{type:'FeatureCollection',features:analysisFeatures(analysis),coverage:analysis.coverage,sector:analysis.sector,population:analysis.population,terrain:analysis.terrain,
        ...(analysis.planning?{planning:analysis.planning,planningWarning}:{})})}>GeoJSON</button>
        <button onClick={()=>{
          try{printTextReport('Omgevingsanalyse',environmentPrintText(analysis,config.units,incidentSnapshot?.number));setPrintError('')}
          catch(error){setPrintError(error instanceof Error?error.message:'Het afdrukvenster is niet beschikbaar.')}
        }}>Omgevingsanalyse afdrukken / PDF</button>
      </ActionRow>
      {printError&&<Notice>{printError}</Notice>}
      <details className="card"><summary>Brondekking en beperkingen</summary>
        {analysis.coverage.map((c,index)=><p key={c.layerId+'-'+index}>{c.source} <small>{c.status}</small></p>)}
        <p className="help">De status per bron laat zien waar de analyse een deelresultaat heeft, waar een bron uitviel en welke bronnen alleen een kaartbeeld bieden.</p>
      </details>
      <details className="card" open={busy||undefined}><summary>Nieuwe analyse instellen</summary>{form}</details>
    </>}
  </>
}
export function AreaPanel({location,weather,areas,save,map,draw,useForAnalysis,population}:{location:Coordinate|null;weather:Weather|null;areas:Area[];save:(v:Area[])=>void;map:MapApi|null;draw:()=>void;useForAnalysis?:(area:Area)=>void;population?:(area:Area)=>void}){
  const [mode,setMode]=useState('circle')
  const [radius,setRadius]=useState(500)
  const [direction,setDirection]=useState(0)
  const [angle,setAngle]=useState(60)
  const validWind=!!location&&!!weather&&weather.position[0]===location[0]&&weather.position[1]===location[1]&&!isStale(weather.current)
  return <>
    <Notice>Uitsluitend bedoeld voor eerste beeldvorming. Geen gevalideerde verspreidingsberekening, veiligheidsafstand of formele effectgebiedbepaling.</Notice>
    <form className="card form-stack" onSubmit={e=>{e.preventDefault();if(!location)return
      save([...areas,{id:crypto.randomUUID(),center:location,radius,direction:mode==='wind'&&validWind?downwind(weather.current.direction):direction,angle:mode==='circle'?360:angle}])}}>
      <div className="location-mini"><MapPin size={16}/>{location?coordinateLabel(location):'Selecteer het middelpunt op de kaart'}</div>
      <Field label="Vorm"><select value={mode} onChange={e=>setMode(e.target.value)}><option value="circle">Cirkel</option><option value="sector">Sector</option><option value="wind">Sector met windrichting</option></select></Field>
      <Field label="Straal in meter"><input required type="number" min="10" max="20000" value={radius} onChange={e=>setRadius(Number(e.target.value))}/></Field>
      {mode!=='circle'&&<Field label="Openingshoek in graden"><input required type="number" min="1" max="359" value={angle} onChange={e=>setAngle(Number(e.target.value))}/></Field>}
      {mode==='sector'&&<Field label="Richting naar in graden (0 = noord)"><input required type="number" min="0" max="359" value={direction} onChange={e=>setDirection(Number(e.target.value))}/></Field>}
      {mode==='wind'&&<p className="help">{validWind?'Wind beweegt naar '+downwind(weather.current.direction)+'°.':'Haal eerst het huidige weer op voor deze locatie.'}</p>}
      <button className="primary" disabled={!location||(mode==='wind'&&!validWind)||areas.length>=20}>Aandachtsgebied toevoegen</button>
    </form>
    <ActionRow><button onClick={draw}>Vrij gebied tekenen</button><button onClick={()=>asJson('ovd-od-gebieden.geojson',map?.exportFeatures(true)??{type:'FeatureCollection',features:[]})}>GeoJSON</button></ActionRow>
    {!!areas.length&&!useForAnalysis&&<p className="help">Zet een incidentlocatie vast om een gebied als zoekgebied te gebruiken.</p>}
    {areas.map((a,i)=><div className="area-row" key={a.id}><span>Gebied {i+1} · {a.radius} m · {a.angle}°</span>
      {useForAnalysis&&<button aria-label={'Gebied '+(i+1)+' als zoekgebied gebruiken'} onClick={()=>useForAnalysis(a)}>Gebruik als zoekgebied</button>}
      {population&&<button aria-label={'Bevolking in aandachtsgebied '+(i+1)} onClick={()=>population(a)}>Bevolking in dit gebied</button>}
      <button aria-label={'Gebied '+(i+1)+' verwijderen'} onClick={()=>save(areas.filter(v=>v.id!==a.id))}><Trash2 size={16}/></button></div>)}
  </>
}
