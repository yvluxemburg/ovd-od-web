import {useState} from 'react'
import {ActionRow,Field,Notice} from '../../components/common'
import type {Incident} from '../../storage'
import type {Config,Coordinate} from '../../config'
import type {Weather} from '../../services/sources'
import type {Analysis} from '../environment'
import {compass,coordinateLabel,downwind} from '../geometry'
import {describeAnalysisArea} from '../researchArea'
import {dateTime,download,printTextReport} from '../reports'
import {ActionPanel} from './ActionPanel'
import {SnapshotPanel} from './SnapshotPanel'
import {SamplePanel} from './SamplePanel'
import {HandoverPanel} from './HandoverPanel'
import {IncidentPhotoPanel} from './IncidentPhotoPanel'
import {IncidentDocumentsPanel} from './IncidentDocumentsPanel'
import type {IncidentSample} from './incidentSamples'
import {snapshotAnalysisSummary,snapshotRange,snapshotWind,type MapSnapshotView} from './incidentSnapshots'
import {terrainIncidentSummary} from '../terrainAnalysis'
import {planningBrief} from '../planning/location'
import {bobFields,sitrepLimit,sitrepText,type IncidentChange} from './incidentWork'

const tabs=['Acties','BOB','SITRAP','Momentopnamen','Kaartobjecten','Monsters','Foto’s','Documenten','Overdracht'] as const
export default function IncidentWorkspace({incident,change,config,view,weather,snapshotWeather,analysis,writable,selected,showSample}:{
  incident:Incident;change:(update:IncidentChange)=>void;config:Config;view:()=>MapSnapshotView|undefined;
  weather:Weather|null;snapshotWeather:Weather|null;analysis:Analysis|null;writable:boolean;
  selected:Coordinate|null;showSample?:(sample:IncidentSample)=>void;
}){
  const [tab,setTab]=useState<typeof tabs[number]>('Acties')
  return <div className="form-stack">
    <div className="segmented incident-tabs" aria-label="Werkruimteonderdelen">
      {tabs.map(item=><button key={item} aria-pressed={tab===item} onClick={()=>setTab(item)}>{item}</button>)}
    </div>
    {tab==='Acties'&&<ActionPanel incident={incident} change={change} writable={writable}/>}
    {tab==='BOB'&&<BobPanel incident={incident} change={change} writable={writable}/>}
    {tab==='SITRAP'&&<SitrepPanel incident={incident} change={change} weather={weather} analysis={analysis} writable={writable}/>}
    {tab==='Momentopnamen'&&<SnapshotPanel incident={incident} change={change} config={config} view={view} weather={snapshotWeather} analysis={analysis} writable={writable}/>}
    {tab==='Kaartobjecten'&&<section className="card form-stack" aria-label="Vastgelegde kaartobjecten">
      <h3>Vastgelegde kaartobjecten</h3>
      <p className="help">Open een openbaar kaartobject op de kaart en kies Bewaar bij incident. Opgeslagen kenmerken blijven beschikbaar als de bron verandert of uitvalt.</p>
      {!(incident.mapObjects?.length)&&<p>Voor dit incident zijn nog geen kaartobjecten vastgelegd.</p>}
      {incident.mapObjects?.map(({id,source,object,position,observedAt,savedAt})=><details key={id} className="log-row">
        <summary>{object.title} · {source.name}</summary>
        <p>{source.credit} · Bevraagd {dateTime(observedAt)} · Vastgelegd {dateTime(savedAt)}</p>
        <small>Bevraagd kaartpunt · {coordinateLabel(position)}</small>
        <dl>{object.fields.map(({label,value},index)=><div key={index}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
      </details>)}
    </section>}
    {tab==='Monsters'&&<SamplePanel incident={incident} change={change} selected={selected} showSample={showSample} writable={writable}/>}
    {tab==='Foto’s'&&<IncidentPhotoPanel incident={incident} change={change} writable={writable}/>}
    {tab==='Documenten'&&<IncidentDocumentsPanel incident={incident} change={change} writable={writable}/>}
    {tab==='Overdracht'&&<HandoverPanel incident={incident} config={config} change={change} writable={writable}/>}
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
  const [snapshotId,setSnapshotId]=useState(draft?.snapshotId??'')
  const snapshot=incident.snapshots?.find(item=>item.id===snapshotId)
  const generate=()=>{
    const now=new Date().toISOString()
    const weatherText=weather?[
      'Open-Meteo · modeltijd '+dateTime(weather.current.at),
      weather.current.speed+' km/u uit '+compass(weather.current.direction)+' naar '+compass(downwind(weather.current.direction)),
    ].join(' · '):''
    const analysisText=analysis?[
      'Omgevingsanalyse van '+dateTime(analysis.at),describeAnalysisArea(analysis),
      ...(analysis.sector?['Indicatieve zoeksector '+compass(analysis.sector.direction)+' · '+analysis.sector.angle+'°']:[]),
      ...(analysis.coverage.some(source=>source.coverage==='partial'||source.coverage==='unavailable')?['Bronnen deels beschikbaar of onbereikbaar.']:[]),
      ...(analysis.coverage.some(source=>source.coverage==='skipped')?['Een deel van de bronnen is bewust overgeslagen.']:[]),
      ...(analysis.terrain?[terrainIncidentSummary(analysis.terrain)]:[]),
      ...(analysis.planning?[planningBrief(analysis.planning)]:[]),
      'Zie de volledige analyse voor bronstatus, resultaten en beperkingen.',
    ].join(' · '):''
    const historicalWeather=snapshot?.weather
    const historicalAnalysis=snapshot?.analysis
    const source=snapshot?['Bronmomentopname',snapshot.label,dateTime(snapshot.at),'incidentlocatie '+coordinateLabel(snapshot.location)].filter(Boolean).join(' · '):''
    change(current=>({...current,sitrep:{
      text:sitrepText(current,{seenAt:dateTime(now),position:coordinateLabel(current.location),source,
        weather:snapshot?(historicalWeather?historicalWeather.source+' · '+dateTime(historicalWeather.current.at)+' · '+snapshotWind(historicalWeather)+(historicalWeather.staleAtCapture?' · al verouderd bij vastleggen':''):'Geen modelweer vastgelegd in de bronmomentopname.'):weatherText,
        analysis:snapshot?[
          historicalAnalysis?[snapshotRange(historicalAnalysis),'analyse '+dateTime(historicalAnalysis.at),snapshotAnalysisSummary(historicalAnalysis)].join(' · '):
            'Geen omgevingsanalyse vastgelegd in de bronmomentopname.',
          ...(snapshot.planning??[]).map(planningBrief),
        ].join('\n'):analysisText,
      }),
      generatedAt:now,updatedAt:now,...(snapshot?{snapshotId:snapshot.id}:{}),
    }}))
    setConfirm(false)
  }
  return <section className="card form-stack" aria-label="Situatierapportage">
    <h3>Situatierapportage (SITRAP)</h3>
    <p className="help">Controleer het concept voor overdracht. Een opgeslagen concept blijft gelijk tot je het bewerkt of bewust opnieuw opbouwt.</p>
    {!!incident.snapshots?.length&&<Field label="Bron voor het volgende SITRAP"><select aria-label="Bron voor het volgende SITRAP"
      value={snapshotId} disabled={!writable||confirm} onChange={event=>setSnapshotId(event.target.value)}>
      <option value="">Beschikbare actuele incidentgegevens</option>
      {[...incident.snapshots].reverse().map(item=><option key={item.id} value={item.id}>{[item.label,dateTime(item.at)].filter(Boolean).join(' · ')}</option>)}
    </select></Field>}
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
        <button disabled={!draft.text.trim()} onClick={()=>{try{printTextReport('SITRAP · '+incident.number,draft.text);setError('')}catch(error){setError(error instanceof Error?error.message:'Afdrukvenster onbereikbaar.')}}}>SITRAP afdrukken / PDF</button>
      </ActionRow>
    </>}
    {error&&<Notice>{error}</Notice>}
  </section>
}
