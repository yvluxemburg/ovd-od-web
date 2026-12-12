import {useState} from 'react'
import type {Config,Profile,ProfileAnalysis} from '../../config'
import {Field,Notice} from '../../components/common'
import {isStale,type Weather} from '../../services/sources'
import type {Incident} from '../../storage'
import type {Analysis} from '../environment'
import {displayDistance,compass,downwind} from '../geometry'
import {describeAnalysisArea} from '../researchArea'
import {LocationContext} from '../LocationContext'
import {dateTime} from '../reports'
import {environmentObjectType,summarizeEnvironment,type EnvironmentMarker} from '../summarizeEnvironment'
import {windSpeed} from '../weather/WeatherPanel'
import {analysisModeLabels,defaultAnalysisRadius,incidentAnalysisMode,withAnalysisRadius} from './profileAnalysis'

export function IncidentOverview({incident,profile,config,weather,analysis,clock,busy,offline,weatherError,analysisError,refresh,focus,openAnalysis,openWater,openLog}:{
  incident:Incident;profile?:Profile;config:Config;weather:Weather|null;analysis:Analysis|null;clock:number;busy:boolean;offline:boolean;
  weatherError:string;analysisError:string;refresh:(settings:ProfileAnalysis)=>Promise<void>;focus:(item:EnvironmentMarker)=>void;openAnalysis:()=>void;openWater:()=>void;openLog:()=>void;
}){
  const suggestion=profile?.analysis
  const [radius,setRadius]=useState(suggestion?.radius??defaultAnalysisRadius(config.distances))
  const [mode,setMode]=useState<ProfileAnalysis['mode']>(suggestion?.mode??incidentAnalysisMode(incident.type))
  const [angle,setAngle]=useState(suggestion?.angle??60)
  const [revision,setRevision]=useState(0)
  const weatherPoint=weather?.current
  const old=weatherPoint&&isStale(weatherPoint,clock)
  const summary=analysis?summarizeEnvironment(analysis):null
  const pending=profile?.steps.filter(step=>!incident.checklist.includes(step))??[]
  return <div className="form-stack">
    <section className="card form-stack">
      <h3>Incidentbeeld</h3>
      <Field label="Onderzoeksafstand incident"><select value={radius} onChange={event=>setRadius(Number(event.target.value))}>
        {withAnalysisRadius(config.distances,suggestion?.radius).map((value,index)=><option key={index} value={value}>{displayDistance(value,config.units)}</option>)}
      </select></Field>
      <details>
        <summary>Analysevorm · {analysisModeLabels[mode]}{mode!=='circle'?' · '+angle+'°':''}</summary>
        <Field label="Analysevorm incident"><select value={mode} onChange={event=>setMode(event.target.value as ProfileAnalysis['mode'])}>
          {Object.entries(analysisModeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
        </select></Field>
        {mode!=='circle'&&<>
          <Field label="Openingshoek incident"><input type="number" min="1" max="180" step="1" value={angle}
            onChange={event=>setAngle(Number(event.target.value))}/></Field>
          <p className="help">Indicatief zoekgebied voor eerste beeldvorming. Bij onvoldoende recente modelwind wordt rondom gezocht.</p>
        </>}
      </details>
      <button className="primary" disabled={busy||offline||mode!=='circle'&&(!Number.isInteger(angle)||angle<1||angle>180)}
        onClick={()=>{setRevision(n=>n+1);void refresh({radius,mode,angle})}}>
        {busy?'Incidentbeeld wordt opgehaald…':'Incidentbeeld actualiseren'}
      </button>
      <button onClick={openWater}>Waterincidentanalyse openen</button>
      {offline&&<Notice>Offline. De kaartbronnen zijn bereikbaar zodra er weer verbinding is.</Notice>}
    </section>
    <section className="card">
      <h3>Wind bij het incident</h3>
      {weatherPoint?<><p><strong>{windSpeed(weatherPoint.speed,config.units)}</strong> · uit {compass(weatherPoint.direction)} naar {compass(downwind(weatherPoint.direction))}</p>
        <p className="help">Open-Meteo · modelwind op 10 m · {dateTime(weatherPoint.at)}{old?' · verouderd':''}</p>
        <p className="help">Opgehaald {dateTime(weather?.received??'')}</p></>:<p className="help">Modelwind nog niet opgehaald.</p>}
      {weatherError&&<Notice>{weatherError}</Notice>}
    </section>
    <section className="card form-stack">
      <h3>Omgeving</h3>
      {analysis&&summary?<>
        <p className="help">{analysis.polygon?describeAnalysisArea(analysis,config.units):
          (analysis.sector?'Indicatieve zoeksector '+compass(analysis.sector.direction)+' · '+analysis.sector.angle+'°':'Cirkel rond de incidentlocatie')
          +' · '+displayDistance(analysis.radius,config.units)} · {dateTime(analysis.at)}</p>
        {analysis.sector&&<p className="help">Gebaseerd op modelwind van {dateTime(analysis.sector.weatherAt)}. De sector dient voor eerste beeldvorming.</p>}
        {summary.skipped&&<p className="help">Een deel van de bronnen is bewust overgeslagen.</p>}
        <dl className="incident-partners">{summary.attention.map(group=>{
          const nearest=group.objects[0]
          return <div key={group.id}><dt>{group.label}</dt><dd>
            {nearest?<button className="plain link" onClick={()=>focus(nearest)}>{nearest.name||environmentObjectType(nearest)} · {displayDistance(nearest.meters,config.units)}</button>:<span>{group.coverage==='returned'?'Geen treffer in de bevraagde selectie':group.coverage==='partial'?'Geen treffer in het deelresultaat':'Bron onbeschikbaar of buiten bereik'}</span>}
            <small>{group.source??'Bron'} · {group.coverage==='returned'?'bevraagde selectie':group.status}</small>
            {nearest&&<small>Objectstand {nearest.updated==='Onbekend'?'onbekend':dateTime(nearest.updated)}</small>}
            {group.updated&&<small>Bronstand {dateTime(group.updated)}</small>}
          </dd></div>
        })}</dl>
        <button onClick={openAnalysis}>Volledige omgevingsanalyse</button>
      </>:<p className="help">Actualiseer het incidentbeeld om de omgeving te analyseren.</p>}
      {analysisError&&<Notice>{analysisError}</Notice>}
    </section>
    <LocationContext key={incident.location.join(',')} position={incident.location} revision={revision}/>
    <section className="card form-stack">
      <h3>Open checklistpunten ({pending.length})</h3>
      {pending.length>0&&<ul>{pending.map((step,index)=><li key={index}>{step}</li>)}</ul>}
      <button onClick={openLog}>Naar logboek ({incident.log.length})</button>
    </section>
  </div>
}
