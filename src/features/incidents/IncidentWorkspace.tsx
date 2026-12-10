import {useState} from 'react'
import {ActionRow,Field,Notice} from '../../components/common'
import type {Incident} from '../../storage'
import type {Weather} from '../../services/sources'
import type {Analysis} from '../environment'
import {compass,coordinateLabel,downwind} from '../geometry'
import {dateTime,download,printSitrep} from '../reports'
import {ActionPanel} from './ActionPanel'
import {bobFields,sitrepLimit,sitrepText,type IncidentChange} from './incidentWork'

export default function IncidentWorkspace({incident,change,weather,analysis,writable}:{
  incident:Incident;change:(update:IncidentChange)=>void;weather:Weather|null;analysis:Analysis|null;writable:boolean;
}){
  const [tab,setTab]=useState<'Acties'|'BOB'|'SITRAP'>('Acties')
  return <div className="form-stack">
    <div className="segmented" aria-label="Werkruimteonderdelen">
      {(['Acties','BOB','SITRAP'] as const).map(item=><button key={item} aria-pressed={tab===item} onClick={()=>setTab(item)}>{item}</button>)}
    </div>
    {tab==='Acties'?<ActionPanel incident={incident} change={change} writable={writable}/>
      :tab==='BOB'?<BobPanel incident={incident} change={change} writable={writable}/>
      :<SitrepPanel incident={incident} change={change} weather={weather} analysis={analysis} writable={writable}/>}
  </div>
}

function BobPanel({incident,change,writable}:{incident:Incident;change:(update:IncidentChange)=>void;writable:boolean}){
  const field=([key,label]:typeof bobFields[number])=><Field key={key} label={label}>
    <textarea rows={2} maxLength={4000} disabled={!writable} value={incident.bob?.[key]??''} onChange={event=>{
      const value=event.target.value
      change(current=>({...current,bob:{...current.bob,[key]:value}}))
    }}/>
  </Field>
  return <div className="form-stack">
    <section className="card form-stack"><h3>Beeldvorming</h3>
      <p className="help">Waarnemingen uit Gegevens worden automatisch meegenomen in het SITRAP.</p>
      {incident.observations&&<p className="preserve">{incident.observations}</p>}
      {bobFields.slice(0,3).map(field)}
    </section>
    <section className="card form-stack"><h3>Oordeelsvorming</h3>{bobFields.slice(3).map(field)}</section>
    <section className="card form-stack"><h3>Besluitvorming</h3>
      <Field label="Besluiten"><textarea rows={3} maxLength={4000} disabled={!writable} value={incident.decisions} onChange={event=>{
        const decisions=event.target.value
        change(current=>({...current,decisions}))
      }}/></Field>
    </section>
  </div>
}

function SitrepPanel({incident,change,weather,analysis,writable}:{
  incident:Incident;change:(update:IncidentChange)=>void;weather:Weather|null;analysis:Analysis|null;writable:boolean;
}){
  const [confirm,setConfirm]=useState(false)
  const [error,setError]=useState('')
  const draft=incident.sitrep
  const generate=()=>{
    const now=new Date().toISOString()
    const weatherText=weather?[
      'Open-Meteo · modeltijd '+dateTime(weather.current.at),
      weather.current.speed+' km/u uit '+compass(weather.current.direction)+' naar '+compass(downwind(weather.current.direction)),
    ].join(' · '):''
    const analysisText=analysis?[
      'Omgevingsanalyse van '+dateTime(analysis.at),analysis.radius+' m',
      ...(analysis.sector?['Indicatieve zoeksector '+compass(analysis.sector.direction)+' · '+analysis.sector.angle+'°']:[]),
      ...(analysis.coverage.some(source=>source.coverage!=='returned')?['Bronnen deels beschikbaar of onbereikbaar.']:[]),
      'Zie de volledige analyse voor bronstatus, resultaten en beperkingen.',
    ].join(' · '):''
    change(current=>({...current,sitrep:{
      text:sitrepText(current,{seenAt:dateTime(now),position:coordinateLabel(current.location),weather:weatherText,analysis:analysisText}),
      generatedAt:now,updatedAt:now,
    }}))
    setConfirm(false)
  }
  return <section className="card form-stack" aria-label="Situatierapportage">
    <h3>Situatierapportage (SITRAP)</h3>
    <p className="help">Controleer het concept voor overdracht. Een opgeslagen concept blijft gelijk tot je het bewerkt of bewust opnieuw opbouwt.</p>
    {confirm?<><Notice>Een nieuw concept vervangt de bestaande tekst en handmatige aanpassingen.</Notice>
      <ActionRow><button onClick={generate}>Concept vervangen</button><button onClick={()=>setConfirm(false)}>Annuleren</button></ActionRow>
    </>:<button className="primary" disabled={!writable} onClick={()=>draft?setConfirm(true):generate()}>{draft?'Concept opnieuw opbouwen':'SITRAP opstellen'}</button>}
    {draft&&<>
      <p className="help">Opgesteld {dateTime(draft.generatedAt)} · Laatst gewijzigd {dateTime(draft.updatedAt)}</p>
      <Field label="SITRAP-concept"><textarea rows={12} maxLength={sitrepLimit} disabled={!writable} value={draft.text} onChange={event=>{
        const text=event.target.value,updatedAt=new Date().toISOString()
        change(current=>current.sitrep?{...current,sitrep:{...current.sitrep,text,updatedAt}}:current)
      }}/></Field>
      <ActionRow>
        <button disabled={!draft.text.trim()} onClick={()=>download(incident.number+'-SITRAP.txt',draft.text,'text/plain;charset=utf-8')}>SITRAP TXT</button>
        <button disabled={!draft.text.trim()} onClick={()=>{try{printSitrep(incident);setError('')}catch(error){setError(error instanceof Error?error.message:'Afdrukvenster onbereikbaar.')}}}>SITRAP afdrukken / PDF</button>
      </ActionRow>
    </>}
    {error&&<Notice>{error}</Notice>}
  </section>
}
