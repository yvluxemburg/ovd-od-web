import {MapPin} from 'lucide-react'
import {useState} from 'react'
import {ActionRow,Checklist,Empty,Field,Notice} from '../../components/common'
import type {Config,Coordinate,Profile} from '../../config'
import type {Complaint} from '../../storage'
import {compass,coordinateLabel,downwind} from '../geometry'
import {dateTime} from '../reports'
import {isStale,type Weather} from '../../services/sources'
export function ComplaintPanel({config,location,address,items,save,focus,profile,weather,environment,weatherData,weatherStatus,analysisCount}:{config:Config;location:Coordinate|null;address:string;
  items:Complaint[];save:(c:Complaint)=>void;focus:(c:Complaint)=>void;profile:(p:Profile)=>void;weather:()=>void;environment:()=>void;
  weatherData:Weather|null;weatherStatus:string;analysisCount?:number}){
  const [theme,setTheme]=useState('')
  const [checked,setChecked]=useState<string[]>([])
  const [notes,setNotes]=useState('')
  const p=config.complaintTypes.find(v=>v.id===theme)
  return <>
    <div className="theme-grid">{config.complaintTypes.map(t=><button key={t.id} aria-pressed={theme===t.id} onClick={()=>{setTheme(t.id);setChecked([]);profile(t)}}>{t.name}</button>)}</div>
    {p?<form className="form-stack" onSubmit={e=>{e.preventDefault();if(!location)return
      save({id:crypto.randomUUID(),type:p.id,location,address,at:new Date().toISOString(),observations:notes.trim(),checklist:checked});setNotes('');setChecked([])}}>
      <Notice>Kies een klachtlocatie op de kaart, met de zoekbalk of met GPS. Gebruik testgegevens.</Notice>
      <div className="location-mini"><MapPin size={16}/>{location?(address||coordinateLabel(location)):'Geen locatie geselecteerd'}</div>
      <p className="help">Gekoppelde lagen: {p.layers.map(id=>config.layers.find(l=>l.id===id)?.name).filter(Boolean).join(', ')||'geen'}.</p>
      {analysisCount!==undefined&&<p className="help">Omgevingsanalyse: {analysisCount} ontvangen objecten in de onderzochte selectie. Bekijk de brondekking bij Omgeving.</p>}
      {weatherData?<section className="card">
        <h3>Weer bij de klachtlocatie</h3>
        <p>{weatherData.current.speed} km/u uit {compass(weatherData.current.direction)} naar {compass(downwind(weatherData.current.direction))}</p>
        <p className="help">{dateTime(weatherData.current.at)} · Open-Meteo · {isStale(weatherData.current)?'verouderd':'huidig modeltijdvak'}</p>
      </section>:weatherStatus&&<p className="help">{weatherStatus}</p>}
      <ActionRow><button type="button" onClick={environment} disabled={!location}>Omgeving</button><button type="button" onClick={weather}>Weer opvragen</button></ActionRow>
      <Checklist steps={p.steps} checked={checked} onChange={setChecked}/>
      <Field label="Waarnemingen"><textarea rows={3} value={notes} onChange={e=>setNotes(e.target.value)} maxLength={4000}/></Field>
      <button className="primary" disabled={!location}>Klachtlocatie en waarnemingen opslaan</button>
    </form>:<Empty>Kies een milieuthema.</Empty>}
    {items.length>0&&<section><h3>Opgeslagen klachten</h3>{items.map(c=><details className="card" key={c.id}>
      <summary>{config.complaintTypes.find(t=>t.id===c.type)?.name??c.type} · {dateTime(c.at)}</summary>
      <p>{c.address||coordinateLabel(c.location)}</p><p className="preserve">{c.observations}</p>
      {c.checklist.length>0&&<ul>{c.checklist.map((step,i)=><li key={i}>{step}</li>)}</ul>}
      <button onClick={()=>focus(c)}>Toon op kaart</button>
    </details>)}</section>}
  </>
}
