import {useState,type FormEvent} from 'react'
import {ActionRow,Empty,Field,Notice} from '../../components/common'
import type {Coordinate} from '../../config'
import type {Incident} from '../../storage'
import {parseCoordinate} from '../geometry'
import {asCsv,asJson,dateTime} from '../reports'
import {recordSample,sampleFeatures,sampleKinds,sampleLimit,sampleNotice,sampleNumberKey,samplePosition,sampleRows,
  type IncidentSample,type SampleInput} from './incidentSamples'
import type {IncidentChange} from './incidentWork'

type Props={incident:Incident;change:(update:IncidentChange)=>void;writable:boolean;
  selected:Coordinate|null;showSample?:(sample:IncidentSample)=>void}

export function SamplePanel({incident,change,writable,selected,showSample}:Props){
  const [form,setForm]=useState<IncidentSample|'new'|null>(null)
  const samples=incident.samples??[]
  const sorted=[...samples].sort((a,b)=>b.takenAt.localeCompare(a.takenAt))
  return <section className="card form-stack" aria-label="Monsterneming">
    <h3>Monsters</h3>
    <Notice>{sampleNotice} Gebruik uitsluitend testgegevens.</Notice>
    {form?<SampleForm key={form==='new'?'new':form.id} sample={form==='new'?undefined:form}
      samples={samples} selected={selected} writable={writable} cancel={()=>setForm(null)} save={(input,sample)=>{
        const event={id:sample?.id??crypto.randomUUID(),logId:crypto.randomUUID(),at:new Date().toISOString(),editing:!!sample}
        change(current=>recordSample(current,input,event))
        setForm(null)
      }}/>:<button className="primary" disabled={!writable||samples.length>=sampleLimit} onClick={()=>setForm('new')}>Nieuw monster</button>}
    {samples.length>=sampleLimit&&<p className="help">Dit incident bevat het maximum van {sampleLimit} monsters.</p>}
    {!samples.length&&<Empty>Nog geen monsters geregistreerd.</Empty>}
    {sorted.map(sample=><details className="log-row" key={sample.id}>
      <summary><strong>{sample.number} · {sample.kind}</strong><small>{dateTime(sample.takenAt)}</small></summary>
      <p className="help">{samplePosition(sample.position)}</p>
      {([
        ['Omschrijving',sample.description],['Omstandigheden',sample.conditions],['Bevindingen',sample.observations],['Overdrachtsnotitie',sample.transfer],
      ] as const).map(([label,value])=>value&&<p key={label} className="preserve"><strong>{label}</strong><br/>{value}</p>)}
      <ActionRow>{showSample&&<button onClick={()=>showSample(sample)}>Op kaart</button>}
        <button disabled={!writable||!!form} onClick={()=>setForm(sample)}>Monster wijzigen</button></ActionRow>
    </details>)}
    {!!samples.length&&<><p className="help">De downloads bevatten de ingevoerde testgegevens en monsterlocaties.</p>
      <ActionRow><button onClick={()=>asCsv(incident.number+'-monsters.csv',sampleRows(sorted))}>Monsters CSV</button>
        <button onClick={()=>asJson(incident.number+'-monsters.geojson',{type:'FeatureCollection',features:sampleFeatures(sorted)})}>Monsters GeoJSON</button>
      </ActionRow></>}
  </section>
}

const localInputTime=(at:string)=>{
  const date=new Date(at)
  return new Date(date.getTime()-date.getTimezoneOffset()*60_000).toISOString().slice(0,16)
}
const coordinateInput=([lon,lat]:Coordinate)=>`WGS84 ${lat.toFixed(7)}, ${lon.toFixed(7)}`

function SampleForm({sample,samples,selected,writable,save,cancel}:{
  sample?:IncidentSample;samples:IncidentSample[];selected:Coordinate|null;writable:boolean;
  save:(input:SampleInput,sample?:IncidentSample)=>void;cancel:()=>void;
}){
  const [position,setPosition]=useState(sample?coordinateInput(sample.position):'')
  const [sourcePosition,setSourcePosition]=useState<Coordinate|undefined>(sample?.position)
  const [error,setError]=useState('')
  function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(!writable)return
    const data=new FormData(e.currentTarget)
    const value=(key:string)=>String(data.get(key)??'').trim()
    const number=value('number')
    if(!number){setError('Voer een monsternummer in.');return}
    if(samples.some(item=>item.id!==sample?.id&&sampleNumberKey(item.number)===sampleNumberKey(number))){
      setError('Dit monsternummer is al in gebruik binnen dit incident.');return
    }
    const local=value('takenAt')
    const date=new Date(local)
    if(!Number.isFinite(date.getTime())||localInputTime(date.toISOString())!==local){
      setError('Voer een geldig lokaal tijdstip in.');return
    }
    const kind=sampleKinds.find(kind=>kind===value('kind'))
    if(!kind){setError('Kies een monstertype.');return}
    try{
      const location=sourcePosition??parseCoordinate(position)
      if(!location){setError('Kies de kaartselectie of voer WGS84- of RD-coördinaten in.');return}
      save({number,kind,position:location,takenAt:sample&&local===localInputTime(sample.takenAt)?sample.takenAt:date.toISOString(),
        description:value('description'),conditions:value('conditions'),observations:value('observations'),transfer:value('transfer')},sample)
    }catch(error){setError(error instanceof Error?error.message:'De monsterlocatie is ongeldig.')}
  }
  return <form className="form-stack" onSubmit={submit}>
    <h4>{sample?'Monster wijzigen':'Nieuw monster'}</h4>
    <Field label="Monsternummer"><input name="number" defaultValue={sample?.number} required maxLength={60}/></Field>
    <Field label="Monstertype"><select name="kind" defaultValue={sample?.kind??''} required>
      <option value="" disabled>Kies een type</option>{sampleKinds.map(kind=><option key={kind}>{kind}</option>)}
    </select></Field>
    <Field label="Monster genomen op (lokale tijd)"><input name="takenAt" type="datetime-local" required
      defaultValue={localInputTime(sample?.takenAt??new Date().toISOString())}/></Field>
    <Field label="Monsterlocatie (WGS84 of RD)"><input required value={position} maxLength={90} placeholder="52.09, 5.12 of RD 155000 463000"
      onChange={event=>{setPosition(event.target.value);setSourcePosition(undefined)}}/></Field>
    {selected&&<button type="button" onClick={()=>{setPosition(coordinateInput(selected));setSourcePosition(selected)}}>Gebruik geselecteerde kaartlocatie</button>}
    {([
      ['description','Omschrijving monster',500],['conditions','Omstandigheden',1000],
      ['observations','Bevindingen',1000],['transfer','Overdrachtsnotitie monster',1000],
    ] as const).map(([key,label,max])=><Field key={key} label={label}>
      <textarea name={key} defaultValue={sample?.[key]} rows={2} maxLength={max}/>
    </Field>)}
    {error&&<Notice><span role="alert">{error}</span></Notice>}
    <ActionRow><button className="primary" disabled={!writable}>Monster opslaan</button>
      <button type="button" onClick={cancel}>Annuleren</button></ActionRow>
  </form>
}
