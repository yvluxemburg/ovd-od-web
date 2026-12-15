import {useState} from 'react'
import type {Coordinate} from '../../config'
import {coordinateLabel} from '../geometry'
import {planningScope,planningSources,planningWarning,rulesMap} from './catalog'
import {planGroupLayer,planState,planningDocumentUrl,type PlanningReading} from './location'

export function PlanningPanel({reading,position,busy=false,save,full,attach}:{reading?:PlanningReading;position:Coordinate;busy?:boolean;
  save?:(reading:PlanningReading,snapshotId?:string)=>void;full?:boolean;attach?:{id:string;label:string}[]}){
  const [message,setMessage]=useState('')
  const [chosen,setChosen]=useState('')
  return <section className="map-object-group" aria-label="Planologische informatie">
    <h3>Planologische informatie</h3>
    <p className="help">{planningWarning}</p>
    <p className="help">{planningScope}</p>
    <div className="actions">
      <a className="button" href={rulesMap} rel="noreferrer" target="_blank">Raadpleeg actuele regels in het Omgevingsloket</a>
      <button onClick={()=>void navigator.clipboard.writeText(coordinateLabel(position))
        .then(()=>setMessage('Coördinaten gekopieerd.')).catch(()=>setMessage('Kopiëren geweigerd. Selecteer de coördinaten handmatig.'))}>Kopieer coördinaten</button>
    </div>
    <small>WGS84 {coordinateLabel(position)} {reading&&' · '+(reading.cached?'Uit sessiecache · ':'Bevraagd ')+new Date(reading.at).toLocaleString('nl-NL')}</small>
    {message&&<p role="status">{message}</p>}
    {busy&&<p role="status">Planologische bronnen bevragen…</p>}
    {reading&&Object.entries(planningSources).map(([source,metadata])=>{
      const groups=reading.groups.filter(group=>planGroupLayer(group)?.source===source)
      const count=groups.reduce((sum,group)=>sum+group.objects.length,0)
      if(!groups.length)return null
      return <details key={source} open={count>0||undefined}>
        <summary>{metadata.name} · {count} objecten</summary>
        <p className="help">{metadata.note} Actualisatiedatum van de dataset is onbekend in deze opvraag.</p>
        {groups.map(group=>{
          const entry=planGroupLayer(group)!
          return <details key={group.id} open={group.objects.length>0||undefined}>
            <summary>{entry.layer.name} · {planState[group.state]}</summary>
            <p><a href={entry.layer.sourcePage} rel="noreferrer" target="_blank">Bronmetadata bij PDOK</a></p>
            {group.message&&<p className="help">{group.message}</p>}
            {group.objects.map((object,index)=><article key={index}>
              <h4>{object.name}</h4>
              <dl>{object.attributes.map(field=><div key={field.label}><dt>{field.label}</dt><dd>{field.value}</dd></div>)}</dl>
              {object.documentUrl&&planningDocumentUrl(object.documentUrl)&&<a href={planningDocumentUrl(object.documentUrl)} rel="noreferrer" target="_blank">Open brondocument</a>}
            </article>)}
          </details>
        })}
      </details>
    })}
    {reading&&save&&<div className="form-stack">
      {!!attach?.length&&<label>Bestemming voor de planologische informatie
        <select value={chosen} onChange={event=>setChosen(event.target.value)}><option value="">Nieuwe bronmomentopname</option>
          {attach.map(snapshot=><option key={snapshot.id} value={snapshot.id}>{snapshot.label}</option>)}</select></label>}
      <button disabled={full&&!chosen} onClick={()=>save(reading,chosen||undefined)}>Leg planologie vast bij incident</button>
      {full&&!chosen&&<small>De maximale hoeveelheid momentopnamen is bereikt.</small>}
    </div>}
  </section>
}
