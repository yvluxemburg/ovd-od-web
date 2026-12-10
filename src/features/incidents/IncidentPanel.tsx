import {Archive,ArrowLeft,ClipboardList,MapPin,Plus,Search} from 'lucide-react'
import {lazy,Suspense,useState,type ReactNode} from 'react'
import {ActionRow,Checklist,Empty,Field,Notice} from '../../components/common'
import type {Config,Coordinate,Profile} from '../../config'
import {type Incident,type Entry,logCategories} from '../../storage'
import {coordinateLabel} from '../geometry'
import {asCsv,dateTime,logRows} from '../reports'
import type {Weather} from '../../services/sources'
import type {Analysis} from '../environment'
import type {IncidentChange} from './incidentWork'
import type {MapSnapshotView} from './incidentSnapshots'
import type {IncidentSample} from './incidentSamples'
import {searchIncidents} from './incidentArchive'
const IncidentWorkspace=lazy(()=>import('./IncidentWorkspace'))
const localTime=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60_000).toISOString()
const fields=[
  ['escalation','Opschalingsniveau'],['organizations','Betrokken organisaties'],['description','Omschrijving'],
  ['actions','Uitgevoerde handelingen'],['observations','Waarnemingen'],['decisions','Besluiten'],['concerns','Aandachtspunten'],
] as const
const states=['Open','In behandeling','Overgedragen','Afgesloten']
export function IncidentPanel({config,incidents,active,location,address,onCreate,onFocus,onArchive,onProfile,onWeather,onReport,overview,change,weather,snapshotWeather,analysis,view,writable,selected,showSample}:{
  config:Config;incidents:Incident[];active:Incident|null;location:Coordinate|null;address:string;onCreate:(i:Incident)=>void;
  onFocus:(i:Incident|null)=>void;onProfile:(p:Profile)=>void;onWeather:()=>void;onReport:()=>void;overview:(openLog:()=>void)=>ReactNode;
  onArchive:(incident:Incident,archive:boolean)=>void;
  change:(id:string,update:IncidentChange)=>void;weather:Weather|null;snapshotWeather:Weather|null;analysis:Analysis|null;view:()=>MapSnapshotView|undefined;writable:boolean;
  selected:Coordinate|null;showSample:(sample:IncidentSample)=>void;
}){
  const [creating,setCreating]=useState(false)
  const [type,setType]=useState(config.incidentTypes[0].id)
  const [subtab,setSubtab]=useState('Overzicht')
  const [archive,setArchive]=useState(false)
  const [query,setQuery]=useState('')
  const typeName=(id:string)=>config.incidentTypes.find(type=>type.id===id)?.name??id
  function create(e:React.FormEvent<HTMLFormElement>){
    e.preventDefault()
    if(!writable||!location)return
    const f=new FormData(e.currentTarget), id=crypto.randomUUID()
    const date=String(f.get('date')),start=String(f.get('start'))
    onCreate({id,number:'OVD-'+date.replaceAll('-','')+'-'+id.slice(0,8).toUpperCase(),date,start,type,
      location,address:String(f.get('address')??''),description:String(f.get('description')??''),status:'Open',
      escalation:'',organizations:'',actions:'',observations:'',decisions:'',concerns:'',closed:'',log:[],checklist:[]})
    const profile=config.incidentTypes.find(t=>t.id===type)
    if(profile)onProfile(profile)
    setCreating(false);setSubtab('Overzicht')
  }
  if(creating)return <form className="form-stack" onSubmit={create}>
    <button type="button" className="plain back" onClick={()=>setCreating(false)}><ArrowLeft size={17}/> Incidenten</button>
    <Notice>Gebruik uitsluitend testgegevens. Zet de locatie vast met de zwevende knop Incidentlocatie op de kaart. Voor een adres of GPS-positie kies je daarna Gebruik geselecteerde locatie.</Notice>
    <div className="location-mini"><MapPin size={16}/> {location?coordinateLabel(location):'Selecteer een incidentlocatie'}</div>
    <Field label="Incidenttype"><select value={type} onChange={e=>{setType(e.target.value);const p=config.incidentTypes.find(t=>t.id===e.target.value);if(p)onProfile(p)}}>
      {config.incidentTypes.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
    </select></Field>
    <Field label="Adres"><input key={address} name="address" defaultValue={address} maxLength={300}/></Field>
    <div className="two"><Field label="Datum"><input type="date" name="date" required defaultValue={localTime().slice(0,10)}/></Field>
    <Field label="Aanvangstijd"><input type="time" name="start" required defaultValue={localTime().slice(11,16)}/></Field></div>
    <Field label="Omschrijving"><textarea name="description" rows={3} maxLength={4000}/></Field>
    <button className="primary" disabled={!writable||!location}>Incident registreren</button>
  </form>
  if(!active){
    const archivedCount=incidents.filter(incident=>incident.archivedAt).length
    const results=searchIncidents(incidents,archive,query,typeName)
    return <div className="form-stack">
      {!archive&&<button className="primary outline-wide" disabled={!writable} onClick={()=>{setType(config.incidentTypes[0].id);setCreating(true)}}><Plus size={17}/> Nieuw incident</button>}
      <div className="segmented incident-tabs" aria-label="Incidentlijsten">
        <button aria-pressed={!archive} onClick={()=>setArchive(false)}>Werkvoorraad ({incidents.length-archivedCount})</button>
        <button aria-pressed={archive} onClick={()=>setArchive(true)}>Archief ({archivedCount})</button>
      </div>
      {!!incidents.length&&<label className="inline-input"><Search size={16}/>
        <input type="search" aria-label="Doorzoek incidenten" placeholder="Zoek op nummer, locatie of omschrijving" value={query} maxLength={200} onChange={event=>setQuery(event.target.value)}/>
      </label>}
      {!results.length&&<Empty>{query.trim()?'Geen incidenten gevonden in deze lijst.':archive?'Nog geen gearchiveerde incidenten.':'Geen incidenten in de werkvoorraad.'}</Empty>}
      {results.map(incident=><button className="incident-row" key={incident.id} onClick={()=>{onFocus(incident);setSubtab('Overzicht')}}>
        {archive?<Archive size={19}/>:<ClipboardList size={19}/>}
        <span><strong>{typeName(incident.type)}</strong>
          <small>{incident.number} · {incident.status}{incident.archivedAt?' · Archief '+dateTime(incident.archivedAt):''}</small>
          {incident.address&&<small>{incident.address}</small>}
        </span>
      </button>)}
    </div>
  }
  const canEdit=writable&&!active.archivedAt
  const save=(patch:Partial<Incident>)=>change(active.id,current=>({...current,...patch}))
  const profile=config.incidentTypes.find(t=>t.id===active.type)
  const closed=Date.parse(active.closed)
  return <>
    <button className="plain back" onClick={()=>{setArchive(!!active.archivedAt);onFocus(null)}}><ArrowLeft size={17}/> Alle incidenten</button>
    <section className="card"><h3>{profile?.name??active.type}</h3><p className="help">{active.number} · {active.status}</p>
    <p>{active.address||coordinateLabel(active.location)}</p><ActionRow>
      {!active.archivedAt&&<button onClick={onWeather}>Weer op locatie</button>}<button onClick={onReport}>Rapportage</button>
    </ActionRow></section>
    {active.archivedAt?<section className="card form-stack" aria-label="Gearchiveerd incident">
      <p className="help">Gearchiveerd op {dateTime(active.archivedAt)}. Zet het incident terug naar de werkvoorraad om het te bewerken.</p>
      <button className="primary" disabled={!writable} onClick={()=>{setArchive(false);setSubtab('Overzicht');onArchive(active,false)}}>Terug naar werkvoorraad</button>
    </section>:<details key={active.id} className="card archive-controls"><summary>Dossierbeheer</summary>
      <p className="help">Verplaats dit incident met alle dossiergegevens naar het archief.</p>
      <button disabled={!writable} onClick={()=>{setQuery('');setArchive(true);onArchive(active,true)}}><Archive size={16}/> Incident archiveren</button>
    </details>}
    <div className="segmented incident-tabs" aria-label="Incidentonderdelen">{['Overzicht','Gegevens','Logboek','Werkruimte'].map(s=><button key={s} onClick={()=>setSubtab(s)} aria-pressed={subtab===s}>{s}{s==='Logboek'?' ('+active.log.length+')':''}</button>)}</div>
    {subtab==='Overzicht'?overview(()=>setSubtab('Logboek')):subtab==='Logboek'?<Logbook key={active.id} incident={active} writable={canEdit}
      onAdd={entry=>change(active.id,current=>({...current,log:[...current.log,entry]}))}/>
      :subtab==='Werkruimte'?<Suspense fallback={<p role="status">Werkruimte laden…</p>}>
        <IncidentWorkspace key={active.id} incident={active} change={update=>change(active.id,update)}
          config={config} view={view} weather={weather} snapshotWeather={snapshotWeather} analysis={analysis} writable={canEdit}
          selected={selected} showSample={active.archivedAt?undefined:showSample}/>
      </Suspense>:<fieldset disabled={!canEdit} className="form-stack incident-fields" aria-label="Incidentgegevens">
      <div className="two"><Field label="Datum"><input type="date" value={active.date} onChange={e=>{if(e.target.value)save({date:e.target.value})}}/></Field>
        <Field label="Aanvangstijd"><input type="time" value={active.start} onChange={e=>{if(e.target.value)save({start:e.target.value})}}/></Field></div>
      <Field label="Status"><select value={active.status} onChange={e=>save({status:e.target.value,closed:e.target.value==='Afgesloten'?active.closed||new Date().toISOString():''})}>{states.map(s=><option key={s}>{s}</option>)}</select></Field>
      {active.status==='Afgesloten'&&<Field label="Afgesloten op"><input type="datetime-local" value={Number.isFinite(closed)?new Date(closed-new Date(closed).getTimezoneOffset()*60_000).toISOString().slice(0,16):''}
        onChange={e=>{if(e.target.value)save({closed:new Date(e.target.value).toISOString()})}}/></Field>}
      <Field label="Incidenttype"><select value={active.type} onChange={e=>{const p=config.incidentTypes.find(t=>t.id===e.target.value);if(p){save({type:p.id,checklist:[]});onProfile(p)}}}>
        {!profile&&<option>{active.type}</option>}{config.incidentTypes.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select></Field>
      <Field label="Adres"><input value={active.address} maxLength={300} onChange={e=>save({address:e.target.value})}/></Field>
      {fields.map(([id,label])=><Field key={id} label={label}><textarea rows={2} maxLength={4000} value={active[id]} onChange={e=>save({[id]:e.target.value})}/></Field>)}
      <Checklist steps={profile?.steps??[]} checked={active.checklist} onChange={checklist=>save({checklist})}/>
    </fieldset>}
  </>
}
function Logbook({incident,onAdd,writable}:{incident:Incident;onAdd:(entry:Entry)=>void;writable:boolean}){
  const [filter,setFilter]=useState('')
  const [order,setOrder]=useState('desc')
  const [correction,setCorrection]=useState('')
  const [text,setText]=useState('')
  const [category,setCategory]=useState(logCategories[0])
  const entries=[...incident.log].filter(l=>[l.category,l.text,l.at].join(' ').toLowerCase().includes(filter.toLowerCase()))
    .sort((a,b)=>order==='desc'?b.at.localeCompare(a.at):a.at.localeCompare(b.at))
  return <>
    {writable&&<form className="card form-stack" onSubmit={e=>{e.preventDefault();if(!text.trim())return
      onAdd({id:crypto.randomUUID(),at:new Date().toISOString(),category:correction?'Correctie':category,text:text.trim(),correctionOf:correction||undefined});setText('');setCorrection('')}}>
      {correction?<Notice>Correctie bij {correction.slice(0,8)}. De oorspronkelijke regel blijft staan. <button type="button" onClick={()=>setCorrection('')}>Annuleren</button></Notice>:
        <Field label="Categorie"><select value={category} onChange={e=>setCategory(e.target.value)}>{logCategories.filter(c=>c!=='Correctie').map(c=><option key={c}>{c}</option>)}</select></Field>}
      <Field label="Logboeknotitie"><textarea required value={text} onChange={e=>setText(e.target.value)} rows={2} maxLength={4000}/></Field>
      <button className="primary">{correction?'Correctie toevoegen':'Logboekregel toevoegen'}</button>
    </form>}
    <div className="action-row"><label className="inline-input"><Search size={16}/><input aria-label="Doorzoek logboek" placeholder="Doorzoek logboek" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <button onClick={()=>asCsv(incident.number+'-logboek.csv',logRows(incident))}>CSV</button></div>
    <Field label="Sortering"><select value={order} onChange={e=>setOrder(e.target.value)}><option value="desc">Nieuwste eerst</option><option value="asc">Oudste eerst</option></select></Field>
    {entries.length===0&&<Empty>Geen logboekregels gevonden.</Empty>}
    {entries.map(entry=><article className="log-row" key={entry.id}>
      <strong>{entry.category}</strong><small>{dateTime(entry.at)} · {entry.id.slice(0,8)}</small><p>{entry.text}</p>
      {entry.correctionOf&&<small>Correctie op {entry.correctionOf.slice(0,8)}</small>}
      {entry.actionItemId&&<small>Gekoppelde actie {entry.actionItemId.slice(0,8)}</small>}
      {entry.snapshotId&&<small>Gekoppelde momentopname {entry.snapshotId.slice(0,8)}</small>}
      {entry.sampleId&&<small>Gekoppeld monster {entry.sampleId.slice(0,8)}</small>}
      {writable&&<button className="plain link" onClick={()=>setCorrection(entry.id)}>Correctie vastleggen</button>}
    </article>)}
    <p className="help">Lokaal demonstratielogboek. Tijdstempels volgen de apparaatklok en browsergegevens zijn wijzigbaar.</p>
  </>
}
