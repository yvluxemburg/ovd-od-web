import {useEffect,useRef,useState} from 'react'
import {Field,Notice} from '../components/common'
import type {Coordinate} from '../config'
import {airFreshness,airMeasurement,listStations,pollutants,stationDetails,type AirValue,type Pollutant,type Station,type StationDetails} from '../services/air'
import {message} from '../services/network'
import {recordSource} from '../services/sourceStatus'
import {coordinateLabel} from './geometry'
import {dateTime} from './reports'

const stationTypes:Record<string,string>={municipal:'Stedelijk',regional:'Regionaal',traffic:'Verkeer',street:'Straat',industrial:'Industrieel'}
export function AirPanel({offline,clock,locate}:{offline:boolean;clock:number;locate:(p:Coordinate,label:string)=>void}){
  const [stations,setStations]=useState<Station[]|null>(null)
  const [filter,setFilter]=useState('')
  const [station,setStation]=useState<Station|null>(null)
  const [details,setDetails]=useState<StationDetails|null>(null)
  const [formula,setFormula]=useState<Pollutant|' '>(' ')
  const [reading,setReading]=useState<AirValue|null|undefined>()
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const [fetchedAt,setFetchedAt]=useState('')
  const request=useRef<AbortController|null>(null)
  useEffect(()=>()=>request.current?.abort(),[])
  const search=filter.toLocaleLowerCase('nl').trim()
  const matching=stations?.filter(s=>(s.location+' '+s.number).toLocaleLowerCase('nl').includes(search))??[]
  async function load<T>(get:(signal:AbortSignal)=>Promise<T>,save:(data:T)=>void){
    request.current?.abort()
    const control=new AbortController()
    const startedAt=Date.now()
    request.current=control
    setBusy(true);setError('')
    try{
      const data=await get(control.signal)
      if(!control.signal.aborted){recordSource('air','success',{startedAt});save(data)}
    }catch(error){
      if(!control.signal.aborted){recordSource('air','failure',{startedAt});setError('Luchtmeetnet onbereikbaar. '+message(error))}
    }
    finally{if(!control.signal.aborted)setBusy(false)}
  }
  const measurementStatus=reading?airFreshness(reading.end,clock):null
  return <>
    <Notice>Een stationsmeting geldt voor die meetlocatie en meetperiode. Gebruik reguliere luchtkwaliteitsmetingen niet om een lokale gevaarlijke-stoffenwolk te bevestigen of uit te sluiten. Waarden kunnen achteraf wijzigen.</Notice>
    <a target="_blank" rel="noreferrer" href="https://www.luchtmeetnet.nl/">Kaart en meetgegevens bij Luchtmeetnet</a>
    {offline&&<Notice>Offline. Nieuwe stationsgegevens en metingen vereisen een verbinding.</Notice>}
    {error&&<Notice>{error}</Notice>}
    {!stations?<button disabled={offline||busy} onClick={()=>void load(listStations,setStations)}>{busy?'Stations ophalen…':'Stationsoverzicht ophalen'}</button>:
      <Field label="Zoek station op plaats, naam of nummer"><input value={filter} maxLength={100} onChange={e=>setFilter(e.target.value)}/></Field>}
    {stations&&<Field label="Meetstation"><select aria-label="Meetstation" disabled={offline} value={station?.number??''} onChange={e=>{
      const next=stations.find(s=>s.number===e.target.value)??null
      request.current?.abort()
      setStation(next);setDetails(null);setFormula(' ');setReading(undefined);setError('');setBusy(false)
      if(next)void load(signal=>stationDetails(next.number,signal),data=>{
        setDetails(data);setFormula(data.components[0]??' ')
      })
    }}>
      <option value="">{matching.length?'Kies een station':'Geen station gevonden'}</option>
      {station&&!matching.includes(station)&&<option value={station.number}>{station.location}</option>}
      {matching.map(s=><option key={s.number} value={s.number}>{s.location} · {s.number}</option>)}
    </select></Field>}
    {station&&details&&<section className="card form-stack">
      <h3>{station.location}</h3>
      <p className="help">{station.number} · {stationTypes[details.type.toLowerCase()]??details.type} · {details.organization}</p>
      {details.position&&<button onClick={()=>locate(details.position!,station.location)}>Toon meetstation op kaart · {coordinateLabel(details.position)}</button>}
      {details.components.length?<><Field label="Stof"><select aria-label="Stof" value={formula} onChange={e=>{request.current?.abort();setBusy(false);setFormula(e.target.value as Pollutant);setReading(undefined)}}>
        {details.components.map(f=><option key={f} value={f}>{pollutants[f]}</option>)}
      </select></Field>
      <button className="primary" disabled={offline||busy||formula===' '} onClick={()=>{
        if(formula===' ')return
        setReading(undefined)
        void load(signal=>airMeasurement(station.number,formula,signal),data=>{setReading(data);setFetchedAt(new Date().toISOString())})
      }}>{busy?'Meting ophalen…':'Laatste meting ophalen'}</button></>:<p>Voor dit station is geen ondersteunde stof vermeld.</p>}
      {reading===null&&<Notice>De bron leverde geen meetwaarde met een geldig meettijdstip voor deze stof.</Notice>}
      {reading&&formula!==' '&&<>
        {measurementStatus!=='recent'&&<Notice>{measurementStatus==='stale'?'Verouderde meetwaarde (ouder dan drie uur).':'Meetklok wijkt af. Gebruik deze waarde niet als actuele meting.'}</Notice>}
        <strong className="weather-speed">{pollutants[formula]} · {reading.value.toLocaleString('nl-NL')} µg/m³</strong>
        <p>Meetperiode {reading.start?dateTime(reading.start)+' – ':''}{dateTime(reading.end)}</p>
        <p className="help">Luchtmeetnet · opgehaald {dateTime(fetchedAt)}</p>
      </>}
    </section>}
    {busy&&!details&&!!stations&&<p role="status">Stationgegevens ophalen…</p>}
  </>
}

