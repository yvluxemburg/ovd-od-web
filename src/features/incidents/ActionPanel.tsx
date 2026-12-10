import {useState} from 'react'
import {ActionRow,Empty,Field,Notice} from '../../components/common'
import type {Incident} from '../../storage'
import {asCsv,dateTime} from '../reports'
import {actionLimit,actionPriorities,actionRows,actionStatuses,openActions,recordAction,validActionDeadline,type ActionInput,type IncidentChange} from './incidentWork'

const blank:ActionInput={title:'',owner:'',deadline:'',notes:'',priority:'Normaal',status:'Open'}
export function ActionPanel({incident,change,writable}:{incident:Incident;change:(update:IncidentChange)=>void;writable:boolean}){
  const [form,setForm]=useState<{id?:string;input:ActionInput}>()
  const [includeDone,setIncludeDone]=useState(false)
  const [feedback,setFeedback]=useState('')
  const items=incident.actionItems??[]
  const pending=openActions(incident)
  const rows=includeDone?items:pending
  const patch=(value:Partial<ActionInput>)=>setForm(current=>current&&({...current,input:{...current.input,...value}}))
  const begin=()=>{setFeedback('');setForm({input:blank})}
  return <section className="card form-stack" aria-label="Actiebeheer">
    <h3>Acties</h3>
    <p>{pending.length} open · {items.length-pending.length} afgerond</p>
    <ActionRow>
      <button disabled={!writable||items.length>=actionLimit} onClick={begin}>Nieuwe actie</button>
      <button disabled={!items.length} onClick={()=>asCsv(incident.number+'-acties.csv',actionRows(incident))}>Actielijst CSV</button>
    </ActionRow>
    {form&&<form className="form-stack" onSubmit={event=>{
      event.preventDefault()
      if(!writable||!form.input.title.trim()||!validActionDeadline(form.input.deadline))return
      const eventInfo={id:form.id??crypto.randomUUID(),logId:crypto.randomUUID(),at:new Date().toISOString(),editing:!!form.id}
      change(current=>recordAction(current,form.input,eventInfo))
      setForm(undefined)
      setFeedback(form.id?'Actie bijgewerkt.':'Actie toegevoegd.')
    }}>
      <Field label="Actieomschrijving"><input autoFocus required maxLength={180} value={form.input.title} onChange={event=>patch({title:event.target.value})}/></Field>
      <Field label="Verantwoordelijke organisatie of functie"><input maxLength={120} value={form.input.owner} onChange={event=>patch({owner:event.target.value})}/></Field>
      <div className="two">
        <Field label="Prioriteit"><select aria-label="Prioriteit" value={form.input.priority} onChange={event=>patch({priority:event.target.value as ActionInput['priority']})}>
          {actionPriorities.map(value=><option key={value}>{value}</option>)}
        </select></Field>
        <Field label="Actiestatus"><select aria-label="Actiestatus" value={form.input.status} onChange={event=>patch({status:event.target.value as ActionInput['status']})}>
          {actionStatuses.map(value=><option key={value}>{value}</option>)}
        </select></Field>
      </div>
      <Field label="Deadline"><input type="date" value={form.input.deadline} onChange={event=>patch({deadline:event.target.value})}/></Field>
      <Field label="Toelichting bij actie"><textarea rows={2} maxLength={1000} value={form.input.notes} onChange={event=>patch({notes:event.target.value})}/></Field>
      <ActionRow><button className="primary" disabled={!writable||!form.input.title.trim()||!validActionDeadline(form.input.deadline)}>Actie opslaan</button>
        <button type="button" onClick={()=>setForm(undefined)}>Annuleren</button></ActionRow>
    </form>}
    {feedback&&<Notice>{feedback}</Notice>}
    <label className="check-line"><input type="checkbox" checked={includeDone} onChange={event=>setIncludeDone(event.target.checked)}/>Ook afgeronde acties tonen</label>
    {!rows.length&&<Empty>{includeDone?'Geen acties vastgelegd.':'Geen open acties.'}</Empty>}
    {rows.map(item=><article className="log-row" key={item.id}>
      <strong>{item.title}</strong>
      <small>{item.status} · Prioriteit {item.priority.toLowerCase()}{item.owner?' · '+item.owner:''}</small>
      {item.deadline&&<small>Deadline {item.deadline.split('-').reverse().join('-')}</small>}
      {item.completedAt&&<small>Afgerond {dateTime(item.completedAt)}</small>}
      {item.notes&&<p>{item.notes}</p>}
      <button className="plain link" disabled={!writable} aria-label={'Actie wijzigen · '+item.title}
        onClick={()=>{setFeedback('');const {title,owner,deadline,notes,priority,status}=item;setForm({id:item.id,input:{title,owner,deadline,notes,priority,status}})}}>
        Actie wijzigen
      </button>
    </article>)}
  </section>
}
