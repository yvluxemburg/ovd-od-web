import {useEffect,useRef,useState} from 'react'
import {ActionRow,Field,Notice} from '../components/common'
import type {Coordinate} from '../config'
import {fetchWaterIncident,type WaterOverlay} from '../services/waterIncident'
import {waterFreshness} from '../services/water'
import {coordinateLabel,displayDistance} from './geometry'
import {dateTime} from './reports'

export function WaterIncidentPanel({center,offline,clock,overlay,setOverlay,focus,useOrigin}:{
  center:Coordinate|null; offline:boolean; clock:number; overlay:WaterOverlay|null;
  setOverlay:(overlay:WaterOverlay|null)=>void;
  focus:(item:NonNullable<WaterOverlay['focus']>)=>void; useOrigin:(position:Coordinate,label:string)=>void;
}){
  const [radius,setRadius]=useState(500)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const job=useRef<AbortController|null>(null)
  useEffect(()=>()=>job.current?.abort(),[])
  const result=overlay?.result
  const groups=result?.groups??[]
  const nearestWater=groups.filter(group=>group.kind==='water').flatMap(group=>group.objects.slice(0,1))
    .sort((a,b)=>a.meters-b.meters)[0]
  const nearestWork=groups.filter(group=>group.kind==='works').flatMap(group=>group.objects.slice(0,1))
    .sort((a,b)=>a.meters-b.meters)[0]
  const incomplete=groups.some(group=>group.coverage!=='returned')||result?.waterboard===null

  async function load(){
    if(!center||offline)return
    job.current?.abort()
    const control=new AbortController()
    job.current=control
    setBusy(true);setError('');setOverlay(null)
    try{
      const data=await fetchWaterIncident(center,radius,control.signal)
      if(!control.signal.aborted)setOverlay({result:data,focus:null})
    }catch{
      if(!control.signal.aborted)setError('De waterincidentanalyse kon niet worden uitgevoerd. Probeer het opnieuw.')
    }finally{
      if(!control.signal.aborted)setBusy(false)
    }
  }
  return <>
    <Notice>Afstanden zijn hemelsbreed. Met deze bronnen blijft onbekend welke objecten stroomafwaarts of hydrologisch verbonden zijn.</Notice>
    <form className="card form-stack" onSubmit={event=>{event.preventDefault();void load()}}>
      <p className="help">{center?'Onderzoekslocatie '+coordinateLabel(center):'Tik op een watergang of lozingslocatie op de kaart, of zoek een adres.'}</p>
      <Field label="Zoekafstand waterobjecten"><select value={radius} disabled={busy} onChange={event=>setRadius(Number(event.target.value))}>
        {[250,500,1000,2000,5000].map(meters=><option key={meters} value={meters}>{displayDistance(meters,'metric')}</option>)}
      </select></Field>
      <button className="primary" disabled={!center||offline||busy}>{busy?'Waterbronnen ophalen…':'Waterincidentanalyse uitvoeren'}</button>
      {busy&&<button type="button" onClick={()=>{job.current?.abort();setBusy(false)}}>Annuleren</button>}
      {offline&&<p className="help">Offline. Nieuwe analyses vereisen een verbinding.</p>}
    </form>
    {error&&<Notice>{error}</Notice>}
    {result&&<>
      <section className="card form-stack">
        <h3>Waterbeeld rond de locatie</h3>
        <p className="help">{displayDistance(result.radius,'metric')} voor waterobjecten · {displayDistance(result.measurementRadius,'metric')} voor meetreeksen · opgehaald {dateTime(result.at)}</p>
        {incomplete&&<Notice>Een of meer bronselecties zijn onvolledig of onbereikbaar. Zie de status per bron.</Notice>}
        <dl className="incident-partners">
          <div><dt>Waterschap op locatie</dt><dd><strong>{result.waterboard===null?'Bron onbereikbaar':result.waterboard.join(', ')||'Geen waterschap in bronantwoord'}</strong>
            <small>Waterschapsgrenzen · Waterschappen / PDOK</small><a target="_blank" rel="noreferrer" href="https://waterschappen.nl/mijn-waterschap/">Zoek contactgegevens</a>
          </dd></div>
          {([['Dichtstbijzijnd waterobject',nearestWater],['Dichtstbijzijnd kunstwerk',nearestWork]] as const).map(([label,item])=>
            item&&<div key={label}><dt>{label}</dt><dd>
              <button className="plain link" onClick={()=>focus(item)}>{item.name} · {displayDistance(item.meters,'metric')}</button>
              <small>Geregistreerde waterbeheerder · {item.manager||'onbekend'}</small>
            </dd></div>)}
        </dl>
        <a target="_blank" rel="noreferrer" href="https://www.rijkswaterstaat.nl/water/waterbeheer/beheer-en-ontwikkeling-rijkswateren">Controleer rijkswateren en beheer bij Rijkswaterstaat</a>
      </section>
      <p className="help">Op de kaart: blauw voor waterobjecten, oranje voor kunstwerken, paars voor meetpunten. Per categorie staan maximaal vier nabije locaties op de kaart.</p>
      {groups.map(group=><details className="card water-results" key={group.id}>
        <summary><strong>{group.label}</strong><span>{group.coverage==='unavailable'?'Bron onbereikbaar':
          group.objects.length+' '+(group.kind==='measurement'?(group.objects.length===1?'meetreeks':'meetreeksen'):
            (group.objects.length===1?'object':'objecten'))+(group.coverage==='partial'?' · deelresultaat':'')}</span></summary>
        <p className="help"><a href={group.url} target="_blank" rel="noreferrer">{group.source}</a></p>
        {group.coverage!=='unavailable'&&!group.objects.length&&<p className="help">Geen treffers binnen de zoekafstand in dit bronantwoord.</p>}
        {group.objects.map(item=>{
          const reading=item.reading
          const age=reading?waterFreshness(reading.at,clock):null
          return <div className="water-result form-stack" key={item.key}>
            <strong>{item.name} · {displayDistance(item.meters,'metric')}</strong>
            {reading?<p className="help">{reading.value!==null&&age!=='invalid'?reading.value.toLocaleString('nl-NL')+' '+(reading.unit==='m3/s'?'m³/s':reading.unit)+(reading.datum&&reading.datum!=='NVT'?' t.o.v. '+reading.datum:''):'Geen bruikbare waarde'}
              {' · '}{age==='invalid'?'Meettijd ongeldig of onbekend':dateTime(reading.at??'')}{age==='stale'?' · verouderd':''}
              {' · Kwaliteitscode '}{reading.quality||'onbekend'}{reading.status?' · '+reading.status:''}</p>:
              <p className="help">Geregistreerde waterbeheerder · {item.manager||'onbekend'}{item.status?' · '+item.status:''}<br/>
                Registratiestand · {item.registered?dateTime(item.registered):'onbekend'}</p>}
            <ActionRow><button onClick={()=>focus(item)}>Toon op kaart</button>
              {group.kind==='water'&&item.meters>1&&<button onClick={()=>useOrigin(item.position,item.name)}>Gebruik als onderzoekspunt</button>}
            </ActionRow>
          </div>
        })}
      </details>)}
    </>}
  </>
}
