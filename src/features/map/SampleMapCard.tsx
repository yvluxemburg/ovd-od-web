import {FlaskConical,X} from 'lucide-react'
import {samplePosition,type IncidentSample} from '../incidents/incidentSamples'
import {dateTime} from '../reports'

export function SampleMapCard({sample,nearby,select,close}:{
  sample:IncidentSample;nearby:IncidentSample[];select:(id:string)=>void;close:()=>void;
}){
  return <section className="vehicle-card environment-object-card" aria-label="Monsterinformatie op kaart" aria-live="polite">
    <header><FlaskConical size={18}/><strong>{sample.number} · {sample.kind}</strong>
      <button className="plain" aria-label="Monsterinformatie sluiten" onClick={close}><X size={17}/></button>
    </header>
    {nearby.length>1&&<label className="environment-nearby">Monsters op deze plek ({nearby.length})
      <select value={sample.id} onChange={event=>select(event.target.value)}>{nearby.map(item=><option key={item.id} value={item.id}>
        {item.number} · {item.kind}
      </option>)}</select>
    </label>}
    <dl className="environment-object-data">
      <div><dt>Genomen op</dt><dd>{dateTime(sample.takenAt)}</dd></div>
      <div><dt>Monsterlocatie</dt><dd>{samplePosition(sample.position)}</dd></div>
      {([
        ['Omschrijving',sample.description],['Omstandigheden',sample.conditions],['Bevindingen',sample.observations],['Overdrachtsnotitie',sample.transfer],
      ] as const).map(([label,value])=>value&&<div key={label}><dt>{label}</dt><dd className="preserve">{value}</dd></div>)}
      <div><dt>Bron</dt><dd>Lokale testregistratie</dd></div>
    </dl>
  </section>
}
