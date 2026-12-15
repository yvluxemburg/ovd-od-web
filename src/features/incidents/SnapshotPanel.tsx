import {useState} from 'react'
import {ActionRow,Empty,Field,Notice} from '../../components/common'
import type {Config} from '../../config'
import type {Weather} from '../../services/sources'
import type {Incident} from '../../storage'
import type {Analysis} from '../environment'
import {EnvironmentPopulationOverview} from '../EnvironmentOverview'
import {TerrainAnalysisPanel} from '../TerrainAnalysisPanel'
import {PlanningPanel} from '../planning/PlanningPanel'
import {coordinateLabel,displayDistance} from '../geometry'
import {asJson,dateTime} from '../reports'
import type {IncidentChange} from './incidentWork'
import {createSnapshot,recordSnapshot,snapshotAnalysisSummary,snapshotGeo,snapshotLimit,snapshotRange,snapshotWind,type IncidentSnapshot,type MapSnapshotView} from './incidentSnapshots'

export function SnapshotPanel({incident,change,config,view,weather,analysis,writable}:{
  incident:Incident;change:(update:IncidentChange)=>void;config:Config;view:()=>MapSnapshotView|undefined;
  weather:Weather|null;analysis:Analysis|null;writable:boolean;
}){
  const [label,setLabel]=useState('')
  const [selected,setSelected]=useState('')
  const snapshots=incident.snapshots??[]
  const current=snapshots.find(snapshot=>snapshot.id===selected)??snapshots.at(-1)
  const full=snapshots.length>=snapshotLimit
  return <section className="card form-stack" aria-label="Bronmomentopnamen">
    <h3>Bronmomentopnamen</h3>
    <p className="help">Leg vast welke broninformatie bij de incidentlocatie beschikbaar is. De app bewaart de kaartinstellingen, modelgegevens en analyse lokaal.</p>
    <form className="form-stack" onSubmit={event=>{
      event.preventDefault()
      if(!writable||full)return
      const snapshot=createSnapshot(incident,{id:crypto.randomUUID(),at:new Date().toISOString(),label,config,view:view(),weather,analysis})
      const logId=crypto.randomUUID()
      change(current=>recordSnapshot(current,snapshot,logId))
      setSelected(snapshot.id)
      setLabel('')
    }}>
      <Field label="Naam momentopname (optioneel)"><input maxLength={120} value={label} onChange={event=>setLabel(event.target.value)} disabled={!writable||full}/></Field>
      <p className="help">{weather?'Modelweer beschikbaar.':'Geen modelweer bij deze locatie.'} {analysis?'Omgevingsanalyse beschikbaar.':'Geen analyse bij deze locatie.'}</p>
      <button className="primary" disabled={!writable||full}>Momentopname vastleggen</button>
      {full&&<Notice>Dit incident bevat het maximum van {snapshotLimit} momentopnamen. Download een opname via de exportknoppen.</Notice>}
    </form>
    {current?<>
      <Field label="Opgeslagen momentopname"><select aria-label="Opgeslagen momentopname" value={current.id} onChange={event=>setSelected(event.target.value)}>
        {[...snapshots].reverse().map(snapshot=><option key={snapshot.id} value={snapshot.id}>
          {[snapshot.label,dateTime(snapshot.at)].filter(Boolean).join(' · ')}
        </option>)}
      </select></Field>
      <SnapshotDetails key={current.id} snapshot={current} units={config.units}/>
      <ActionRow>
        <button onClick={()=>asJson(incident.number+'-momentopname-'+current.id.slice(0,8)+'.json',current)}>Momentopname JSON</button>
        <button onClick={()=>asJson(incident.number+'-momentopname-'+current.id.slice(0,8)+'.geojson',snapshotGeo(current))}>Momentopname GeoJSON</button>
      </ActionRow>
    </>:<Empty>Voor dit incident zijn nog geen momentopnamen vastgelegd.</Empty>}
  </section>
}

function SnapshotDetails({snapshot,units}:{snapshot:IncidentSnapshot;units:Config['units']}){
  const {weather,analysis}=snapshot
  return <article className="log-row form-stack" aria-label="Historische momentopname">
    <strong>{snapshot.label||'Historische momentopname'}</strong>
    <small>Vastgelegd {dateTime(snapshot.at)} · {snapshot.address||coordinateLabel(snapshot.location)}</small>
    {weather?<div>
      <strong>Modelweer op het vastgelegde tijdstip</strong>
      <p>{snapshotWind(weather)} · Windstoten {weather.current.gust} km/u · {weather.current.temperature} °C</p>
      <small>{weather.source} · Modeltijd {dateTime(weather.current.at)} · opgehaald {dateTime(weather.received)}</small>
      {weather.staleAtCapture&&<small>Al verouderd bij vastleggen</small>}
    </div>:<small>Geen modelweer vastgelegd.</small>}
    <details>
      <summary>Kaartinstellingen ({snapshot.layers.length} lagen)</summary>
      {snapshot.view&&<small>Kaartmiddelpunt {coordinateLabel(snapshot.view.position)} · zoom {snapshot.view.zoom.toFixed(1)} · rotatie {Math.round(snapshot.view.rotation*180/Math.PI)}°</small>}
      <ul>{snapshot.layers.map(layer=><li key={layer.id}>{layer.name} · {Math.round(layer.opacity*100)}% · {layer.source||'bronhouder onbekend'}</li>)}</ul>
    </details>
    {snapshot.planning?.map((reading,index)=><PlanningPanel key={reading.at+'-'+index} reading={reading} position={reading.position}/>)}
    {analysis?<div className="form-stack">
      <strong>Omgevingsanalyse · {snapshotRange(analysis)}</strong>
      <small>Uitgevoerd {dateTime(analysis.at)} · {snapshotAnalysisSummary(analysis)}</small>
      {analysis.population&&<EnvironmentPopulationOverview population={analysis.population}/>}
      {analysis.terrain&&<TerrainAnalysisPanel result={analysis.terrain}/>}
      {analysis.sector&&<small>Modeltijd zoeksector {dateTime(analysis.sector.weatherAt)} · eerste beeldvorming</small>}
      <details>
        <summary>Brondekking bij vastleggen</summary>
        {analysis.coverage.length===0?<small>Geen bronstatus vastgelegd.</small>:<ul>{analysis.coverage.map((source,index)=><li key={source.layerId+'-'+index}>
          {source.source} · {source.status}{source.updated?' · '+(Number.isFinite(Date.parse(source.updated))?dateTime(source.updated):source.updated):''}
        </li>)}</ul>}
      </details>
      {analysis.categories.map(category=><details key={category.id}>
        <summary>{category.label} · {category.total} gevonden</summary>
        {!!category.breakdown?.length&&<ul className="environment-breakdown">{category.breakdown.map(row=><li key={row.label}><span>{row.label}</span><strong>{row.count}</strong></li>)}</ul>}
        <ul>{category.points.map((point,index)=><li key={index}>
          {point.name||point.type} · {displayDistance(point.meters,units)} · {point.source}
          <small>{coordinateLabel(point.position)} · actualiteit {point.updated}</small>
        </li>)}</ul>
      </details>)}
    </div>:<small>Geen omgevingsanalyse vastgelegd.</small>}
  </article>
}
