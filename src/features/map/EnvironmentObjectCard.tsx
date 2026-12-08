import {X} from 'lucide-react'
import type {Config} from '../../config'
import {coordinateLabel,displayDistance} from '../geometry'
import {dateTime} from '../reports'
import {environmentObjectType,type EnvironmentMarker} from '../summarizeEnvironment'

export function EnvironmentObjectCard({item,nearby,units,select,close}:{
  item:EnvironmentMarker;nearby:EnvironmentMarker[];units:Config['units'];
  select:(item:EnvironmentMarker)=>void;close:()=>void;
}){
  const type=environmentObjectType(item)
  return <section className="vehicle-card environment-object-card" aria-label="Informatie over kaartpunt" aria-live="polite">
    <header>
      <span className="environment-dot" aria-hidden="true" style={{backgroundColor:item.group.color}}/>
      <strong>{item.name||type}</strong>
      <button className="plain" aria-label="Kaartpuntinformatie sluiten" onClick={close}><X size={17}/></button>
    </header>
    <p>{item.group.label}{item.name&&item.name!==type?' · '+type:''}</p>
    {nearby.length>1&&<label className="environment-nearby">Kaartpunten op deze plek ({nearby.length})
      <select value={item.markerId} onChange={event=>{
        const next=nearby.find(marker=>marker.markerId===Number(event.target.value))
        if(next)select(next)
      }}>{nearby.map(marker=><option key={marker.markerId} value={marker.markerId}>
        {environmentObjectType(marker)}{marker.name?' · '+marker.name:''}
      </option>)}</select>
    </label>}
    <dl className="environment-object-data">
      <div><dt>Afstand vanaf incident</dt><dd>{item.meters===0?'Op de incidentlocatie':displayDistance(item.meters,units)+' hemelsbreed'}</dd></div>
      <div><dt>Coördinaten kaartpunt</dt><dd>{coordinateLabel(item.position)}</dd></div>
      {item.details?.map(detail=><div key={detail.label}><dt>{detail.label}</dt><dd>{detail.value}</dd></div>)}
      <div><dt>Bron</dt><dd>{item.source}</dd></div>
      <div><dt>Laatste registratie</dt><dd>{item.updated==='Onbekend'?'Onbekend':dateTime(item.updated)}</dd></div>
      {item.reference&&<div><dt>Kenmerk in de bron</dt><dd>{item.reference}</dd></div>}
    </dl>
  </section>
}
