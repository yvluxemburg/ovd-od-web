import {useEffect,useRef,useState} from 'react'
import {ActionRow,Field,Notice} from '../components/common'
import type {Coordinate} from '../config'
import {fetchWater,waterFreshness,waterKinds,type WaterKind,type WaterResult} from '../services/water'
import {message} from '../services/network'
import {recordSource} from '../services/sourceStatus'
import {coordinateLabel,displayDistance} from './geometry'
import {asCsv,dateTime} from './reports'

export function WaterPanel({center,offline,clock,showOnMap}:{center:Coordinate|null;offline:boolean;clock:number;showOnMap:(position:Coordinate,label:string)=>void}){
  const [radius,setRadius]=useState(25000)
  const [kind,setKind]=useState<WaterKind>('WATHTE')
  const [recentOnly,setRecentOnly]=useState(true)
  const [result,setResult]=useState<WaterResult|null>(null)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const job=useRef<AbortController|null>(null)
  useEffect(()=>()=>job.current?.abort(),[])
  const rows=result?.readings.filter(r=>!recentOnly||(r.value!==null&&waterFreshness(r.at,clock)==='recent'))??[]
  async function load(){
    if(!center||offline)return
    job.current?.abort()
    const control=new AbortController()
    const startedAt=Date.now()
    job.current=control
    setBusy(true);setError('');setResult(null)
    try{
      const data=await fetchWater(center,radius,kind,control.signal)
      if(!control.signal.aborted){recordSource('water',data.limited?'partial':'success',{startedAt});setResult(data)}
    }catch(error){
      if(!control.signal.aborted){recordSource('water','failure',{startedAt});setError('Rijkswaterstaat kon niet worden bevraagd. '+message(error))}
    }
    finally{if(!control.signal.aborted)setBusy(false)}
  }
  return <>
    <Notice>Afstanden zijn hemelsbreed. Nabije meetpunten kunnen op een andere watergang liggen. De metingen zeggen op zichzelf niets over stroomrichting of verspreiding van een lozing.</Notice>
    <a target="_blank" rel="noreferrer" href="https://waterinfo.rws.nl/">Rijkswaterstaat Waterinfo</a>
    {offline&&<Notice>Offline. Nieuwe watermetingen vereisen verbinding.</Notice>}
    <form className="card form-stack" onSubmit={e=>{e.preventDefault();void load()}}>
      <p className="help">{center?'Onderzoekslocatie '+coordinateLabel(center):'Selecteer eerst een locatie op de kaart of zoek een adres.'}</p>
      <Field label="Grootheid"><select aria-label="Grootheid" value={kind} onChange={e=>setKind(e.target.value as WaterKind)}>
        {Object.entries(waterKinds).map(([id,label])=><option key={id} value={id}>{label}</option>)}
      </select></Field>
      <Field label="Zoekafstand"><select aria-label="Zoekafstand" value={radius} onChange={e=>setRadius(Number(e.target.value))}>
        {[5000,10000,25000,50000].map(m=><option key={m} value={m}>{m/1000} km</option>)}
      </select></Field>
      <button className="primary" disabled={!center||offline||busy}>{busy?'Watermetingen ophalen…':'Watermetingen rond locatie ophalen'}</button>
      {busy&&<button type="button" onClick={()=>{job.current?.abort();setBusy(false)}}>Annuleren</button>}
    </form>
    {error&&<Notice>{error}</Notice>}
    {result&&<>
      <h3>{waterKinds[result.kind]} · {rows.length} meetreeksen</h3>
      <p className="help">{coordinateLabel(result.center)} · {result.radius/1000} km · opgehaald {dateTime(result.fetchedAt)}</p>
      {result.limited&&<Notice>De bronselectie is begrensd. Er kunnen aanvullende meetreeksen zijn.</Notice>}
      <label className="check-line"><input type="checkbox" checked={recentOnly} onChange={e=>setRecentOnly(e.target.checked)}/>Alleen bruikbare waarden van maximaal twee uur oud</label>
      {rows.length===0&&<Notice>{recentOnly?'Geen recente bruikbare waarden in het bronantwoord. Je kunt ook oudere reeksen bekijken.':'Geen meetreeksen binnen de zoekafstand in dit bronantwoord.'}</Notice>}
      {!!rows.length&&<ActionRow><button onClick={()=>asCsv('ovd-od-watermetingen.csv',[
        ['Meetpunt','Code','Grootheid','Waarde','Eenheid','Referentie','Tijdstip','Actualiteit','Kwaliteitscode','Bronstatus','Afstand (m)','Lengtegraad','Breedtegraad','Bron','Opgehaald'],
        ...rows.map(r=>[r.name,r.code,waterKinds[result.kind],r.value!==null&&waterFreshness(r.at,clock)!=='invalid'?r.value:'',r.unit,r.datum,r.at,waterFreshness(r.at,clock),r.quality,r.status,Math.round(r.meters),...r.position,'Rijkswaterstaat WaterWebservices',result.fetchedAt]),
      ])}>Exporteer getoonde reeksen als CSV</button></ActionRow>}
      {rows.map(r=>{
        const freshness=waterFreshness(r.at,clock)
        const value=r.value!==null&&freshness!=='invalid'?r.value.toLocaleString('nl-NL')+' '+(r.unit==='m3/s'?'m³/s':r.unit):'Geen bruikbare waarde'
        return <section className="card form-stack" key={r.key}>
          <h3>{r.name}</h3>
          <strong>{value}{result.kind==='WATHTE'&&r.datum&&r.datum!=='NVT'?' t.o.v. '+r.datum:''}</strong>
          {freshness==='stale'&&<Notice>Verouderde meting</Notice>}
          {freshness==='invalid'&&<Notice>Meetklok ontbreekt of wijkt af.</Notice>}
          <p className="help">{r.at?dateTime(r.at):'Meettijd onbekend'} · {displayDistance(r.meters,'metric')} hemelsbreed</p>
          <p className="help">{r.code} · Kwaliteitscode {r.quality||'onbekend'} · {r.status||'Bronstatus onbekend'}</p>
          {r.description&&<p className="help">{r.description}</p>}
          <button onClick={()=>showOnMap(r.position,r.name)}>Toon meetpunt op kaart</button>
        </section>
      })}
    </>}
  </>
}

