import {useState} from 'react'
import type {Config} from '../../config'
import type {Incident} from '../../storage'
import {ActionRow,Field,Notice} from '../../components/common'
import {dateTime,download,printTextReport} from '../reports'
import {handoverLimit,handoverText} from './incidentHandover'
import type {IncidentChange} from './incidentWork'

export function HandoverPanel({incident,config,change,writable}:{
  incident:Incident;config:Config;change:(update:IncidentChange)=>void;writable:boolean;
}){
  const [confirm,setConfirm]=useState(false)
  const [error,setError]=useState('')
  const draft=incident.handover
  const generate=()=>{
    const now=new Date().toISOString()
    const context={seenAt:dateTime(now),organization:config.organization,formatTime:dateTime,
      type:config.incidentTypes.find(type=>type.id===incident.type)?.name??incident.type}
    const text=handoverText(incident,context)
    if(text.length>handoverLimit){setError('De dossierinhoud is te groot voor een overdrachtsconcept. Exporteer de onderdelen afzonderlijk.');return}
    const id=crypto.randomUUID()
    change(current=>({...current,handover:{text,generatedAt:now,updatedAt:now},log:[...current.log,
      {id,at:now,category:'Overdracht',text:'Overdrachtsconcept opgesteld'}]}))
    setConfirm(false);setError('')
  }
  return <section className="card form-stack" aria-label="Overdrachtsrapportage">
    <h3>Overdracht</h3>
    <p className="help">Neem de stand van zaken, openstaande acties en geregistreerde monsters over in een bewerkbaar concept. Controleer het concept voor je het deelt. De app verstuurt het nergens naartoe.</p>
    {confirm?<><Notice>Een nieuw concept vervangt de bestaande tekst en handmatige aanpassingen.</Notice>
      <ActionRow><button onClick={generate}>Overdrachtsconcept vervangen</button><button onClick={()=>setConfirm(false)}>Annuleren</button></ActionRow>
    </>:<button className="primary" disabled={!writable} onClick={()=>draft?setConfirm(true):generate()}>
      {draft?'Overdrachtsconcept opnieuw opbouwen':'Overdrachtsconcept opstellen'}
    </button>}
    {draft&&<>
      <p className="help">Opgesteld {dateTime(draft.generatedAt)} · Laatst gewijzigd {dateTime(draft.updatedAt)}</p>
      <Field label="Overdrachtsconcept"><textarea rows={14} maxLength={handoverLimit} disabled={!writable} value={draft.text} onChange={event=>{
        const text=event.target.value,updatedAt=new Date().toISOString()
        change(current=>current.handover?{...current,handover:{...current.handover,text,updatedAt}}:current)
      }}/></Field>
      <ActionRow><button disabled={!draft.text.trim()} onClick={()=>download(incident.number+'-overdracht.txt',draft.text,'text/plain;charset=utf-8')}>Overdracht TXT</button>
        <button disabled={!draft.text.trim()} onClick={()=>{try{printTextReport('Overdracht · '+incident.number,draft.text);setError('')}
          catch(error){setError(error instanceof Error?error.message:'Afdrukvenster onbereikbaar.')}}}>Overdracht afdrukken / PDF</button>
      </ActionRow>
    </>}
    {error&&<Notice><span role="alert">{error}</span></Notice>}
  </section>
}
