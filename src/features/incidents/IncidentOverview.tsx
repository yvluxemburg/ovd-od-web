import {useState} from 'react'
import type {Config,Profile} from '../../config'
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

export function IncidentOverview({incident,profile,config,weather,analysis,clock,busy,offline,weatherError,analysisError,refresh,focus,openAnalysis,openWater,openLog}:{
  incident:Incident;profile?:Profile;config:Config;weather:Weather|null;analysis:Analysis|null;clock:number;busy:boolean;offline:boolean;
  weatherError:string;analysisError:string;refresh:(radius:number)=>Promise<void>;focus:(item:EnvironmentMarker)=>void;openAnalysis:()=>void;openWater:()=>void;openLog:()=>void;
}){
  const [radius,setRadius]=useState(config.distances.includes(500)?500:config.distances[0])
  const [revision,setRevision]=useState(0)
  const weatherPoint=weather?.current
  const old=weatherPoint&&isStale(weatherPoint,clock)
  const summary=analysis?summarizeEnvironment(analysis):null
  const pending=profile?.steps.filter(step=>!incident.checklist.includes(step))??[]
  return <div className="form-stack">
    <section className="card form-stack">
      <h3>Incidentbeeld</h3>
      <Field label="Onderzoeksafstand incident"><select value={radius} onChange={event=>setRadius(Number(event.target.value))}>
        {config.distances.map(value=><option key={value} value={value}>{displayDistance(value,config.units)}</option>)}
      </select></Field>
      <button className="primary" disabled={busy||offline} onClick={()=>{setRevision(n=>n+1);void refresh(radius)}}>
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
