import {Download,Upload} from 'lucide-react'
import {useRef,useState} from 'react'
import {ActionRow,Field,Notice} from '../../components/common'
import {validateConfig,type Config,type ProfileAnalysis} from '../../config'
import type {MapApi} from '../map/MapPanel'
import {asJson} from '../reports'
import {analysisModeLabels,defaultAnalysisRadius} from '../incidents/profileAnalysis'
export function SettingsPanel({config,save,map,erase,offlineReady,writable}:{config:Config;save:(c:Config,replaced?:boolean)=>void;map:MapApi|null;erase:()=>Promise<void>;offlineReady:boolean;writable:boolean}){
  const [draft,setDraft]=useState(config)
  const [distances,setDistances]=useState(config.distances.join(', '))
  const [notice,setNotice]=useState('')
  const [confirm,setConfirm]=useState(false)
  const importRef=useRef<HTMLInputElement>(null)
  const update=(patch:Partial<Config>)=>setDraft({...draft,...patch})
  const setAnalysis=(id:string,analysis:ProfileAnalysis|undefined)=>{
    setDraft(current=>({...current,incidentTypes:current.incidentTypes.map(profile=>profile.id===id?{...profile,analysis}:profile)}))
  }
  const commit=(next:unknown,replaced=false)=>{
    const valid=validateConfig(next)
    save(valid,replaced);setDraft(valid);setDistances(valid.distances.join(', '));setNotice('Configuratie opgeslagen.')
  }
  return <div className="form-stack">
    <Notice>Openbare demonstratie. Gebruik uitsluitend testgegevens. Instellingen, testregistraties en logboeken worden lokaal in deze browser opgeslagen.</Notice>
    <form className="form-stack" onSubmit={e=>{e.preventDefault();if(!writable)return;try{commit({...draft,distances:distances.split(',').map(d=>Number(d.trim()))})}catch(e){setNotice(String((e as Error).message))}}}>
      <section className="card form-stack"><h3>Organisatie en weergave</h3>
        <Field label="Applicatienaam"><input required value={draft.name} maxLength={200} onChange={e=>update({name:e.target.value})}/></Field>
        <Field label="Organisatienaam"><input value={draft.organization} maxLength={200} onChange={e=>update({organization:e.target.value})}/></Field>
        <Field label="Organisatielogo (PNG, JPEG of WebP)"><input type="file" accept="image/png,image/jpeg,image/webp" onChange={e=>{
          const file=e.target.files?.[0]
          if(!file)return
          if(file.size>1_000_000||!['image/png','image/jpeg','image/webp'].includes(file.type)){setNotice('Kies een ondersteund afbeeldingsbestand kleiner dan 1 MB.');return}
          const reader=new FileReader()
          reader.onload=()=>setDraft(current=>({...current,logo:String(reader.result)}))
          reader.onerror=()=>setNotice('Logo kon niet worden gelezen.')
          reader.readAsDataURL(file)
        }}/></Field>
        {draft.logo&&<ActionRow><img className="logo-preview" src={draft.logo} alt="Organisatielogo"/><button type="button" onClick={()=>update({logo:''})}>Logo verwijderen</button></ActionRow>}
        <div className="two"><Field label="Primaire kleur"><input type="color" value={draft.primary} onChange={e=>update({primary:e.target.value})}/></Field>
          <Field label="Secundaire kleur"><input type="color" value={draft.secondary} onChange={e=>update({secondary:e.target.value})}/></Field></div>
        <div className="two"><Field label="Thema"><select value={draft.theme} onChange={e=>update({theme:e.target.value as Config['theme']})}><option value="system">Systeem</option><option value="light">Licht</option><option value="dark">Donker</option></select></Field>
          <Field label="Eenheden"><select value={draft.units} onChange={e=>update({units:e.target.value as Config['units']})}><option value="metric">Metrisch</option><option value="imperial">Imperiaal</option></select></Field></div>
      </section>
      <section className="card form-stack"><h3>Kaart en analyse</h3>
        <div className="two"><Field label="Lengtegraad"><input type="number" step="any" min="-180" max="180" required value={draft.center[0]} onChange={e=>update({center:[Number(e.target.value),draft.center[1]]})}/></Field>
          <Field label="Breedtegraad"><input type="number" step="any" min="-85" max="85" required value={draft.center[1]} onChange={e=>update({center:[draft.center[0],Number(e.target.value)]})}/></Field></div>
        <Field label="Standaardzoom"><input type="number" step="any" min="2" max="21" required value={draft.zoom} onChange={e=>update({zoom:Number(e.target.value)})}/></Field>
        <button type="button" onClick={()=>{const view=map?.center();if(view)update({center:view.position,zoom:view.zoom})}}>Gebruik huidige kaartpositie</button>
        <Field label="Standaardachtergrond"><select value={draft.baseline} onChange={e=>update({baseline:e.target.value})}>{draft.layers.filter(l=>l.base).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}</select></Field>
        <Field label="Onderzoeksafstanden in meters, gescheiden door komma’s"><input value={distances} onChange={e=>setDistances(e.target.value)}/></Field>
        <label className="check-line"><input type="checkbox" checked={draft.weather} onChange={e=>update({weather:e.target.checked})}/>Open-Meteo beschikbaar voor demonstratiegebruik</label>
      </section>
      {(['incidentTypes','complaintTypes'] as const).map(key=><section className="card form-stack" key={key}>
        <h3>{key==='incidentTypes'?'Incidenttypen':'Milieuklachtthema’s'}</h3>
        {draft[key].map(p=><details key={p.id}><summary>{p.name||'Naamloos profiel'}</summary>
          <Field label="Naam"><input required value={p.name} onChange={e=>update({[key]:draft[key].map(x=>x.id===p.id?{...x,name:e.target.value}:x)})}/></Field>
          <Field label="Checklist (één regel per stap)"><textarea rows={3} value={p.steps.join('\n')} onChange={e=>update({[key]:draft[key].map(x=>x.id===p.id?{...x,steps:e.target.value.split('\n')}:x)})}/></Field>
          <Field label="Gekoppelde informatielagen"><select multiple value={p.layers} onChange={e=>update({[key]:draft[key].map(x=>x.id===p.id?{...x,layers:Array.from(e.target.selectedOptions).map(o=>o.value)}:x)})}>
            {draft.layers.filter(l=>!l.base).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
          </select></Field>
          {key==='incidentTypes'&&<>
            <label className="check-line"><input type="checkbox" checked={!!p.analysis} onChange={e=>setAnalysis(p.id,e.target.checked?
              {radius:Math.round(defaultAnalysisRadius(draft.distances)),mode:'circle',angle:60}:undefined)}/>Eigen analysevoorstel gebruiken</label>
            {p.analysis&&<div className="form-stack">
              <Field label="Voorgestelde afstand in meter"><input required type="number" min="10" max="20000" step="1" value={p.analysis.radius}
                onChange={e=>setAnalysis(p.id,{...p.analysis!,radius:Number(e.target.value)})}/></Field>
              <Field label="Voorgestelde analysevorm"><select value={p.analysis.mode}
                onChange={e=>setAnalysis(p.id,{...p.analysis!,mode:e.target.value as ProfileAnalysis['mode']})}>
                {Object.entries(analysisModeLabels).map(([id,label])=><option key={id} value={id}>{label}</option>)}
              </select></Field>
              {p.analysis.mode!=='circle'&&<Field label="Voorgestelde openingshoek"><input required type="number" min="1" max="180" step="1" value={p.analysis.angle}
                onChange={e=>setAnalysis(p.id,{...p.analysis!,angle:Number(e.target.value)})}/></Field>}
              <p className="help">Dit voorstel dient voor eerste beeldvorming. De gebruiker kan afstand en vorm per analyse wijzigen.</p>
            </div>}
          </>}
          <button type="button" className="danger-text" disabled={draft[key].length<=1} onClick={()=>update({[key]:draft[key].filter(x=>x.id!==p.id)})}>Profiel verwijderen</button>
        </details>)}
        <button type="button" onClick={()=>update({[key]:[...draft[key],{id:crypto.randomUUID(),name:'Nieuw profiel',steps:[],layers:[]}]})}>Profiel toevoegen</button>
      </section>)}
      <section className="card form-stack"><h3>Rapportage</h3>
        <Field label="Rapporttitel"><input value={draft.reportTitle} maxLength={200} required onChange={e=>update({reportTitle:e.target.value})}/></Field>
        <label className="check-line"><input type="checkbox" checked={draft.reportMap} onChange={e=>update({reportMap:e.target.checked})}/>Kaartuitsnede opnemen indien beschikbaar</label>
      </section>
      <button className="primary" disabled={!writable}>Instellingen opslaan</button>
    </form>
    {notice&&<Notice>{notice}</Notice>}
    <section className="card form-stack"><h3>Configuratiebestand</h3>
      <p className="help">Import kan externe kaartdiensten activeren. Gebruik bestanden van een vertrouwde beheerder.</p>
      <ActionRow><button onClick={()=>asJson('ovd-od-configuratie.json',config)}><Download size={16}/> Exporteren</button>
        <button disabled={!writable} onClick={()=>importRef.current?.click()}><Upload size={16}/> Importeren</button></ActionRow>
      <input hidden disabled={!writable} ref={importRef} type="file" aria-label="Configuratiebestand kiezen" accept=".json,application/json" onChange={async e=>{
        const file=e.target.files?.[0];e.target.value=''
        if(!file)return
        try{if(file.size>2_000_000)throw Error('Configuratie is groter dan 2 MB.');commit(JSON.parse(await file.text()),true)}
        catch(error){setNotice('Import geweigerd. '+(error as Error).message)}
      }}/>
    </section>
    <section className="card form-stack"><h3>Offline en lokale opslag</h3>
      <p>{offlineReady?'Applicatieschil gereed voor offline gebruik.':'Offline-installatie is nog niet bevestigd.'}</p>
      <p className="help">Lokaal opgeslagen testincidenten, klachten, checklists en instellingen blijven beschikbaar. Externe kaarttegels, zoekresultaten en weerservices vereisen een verbinding.</p>
      {confirm?<><Notice>Verwijder instellingen, testincidenten en klachten uit deze browser?</Notice><ActionRow>
        <button className="danger-text" onClick={()=>void erase().then(()=>{setConfirm(false);setNotice('Lokale gegevens verwijderd.')}).catch(e=>setNotice(String(e.message??e)))}>Gegevens definitief verwijderen</button>
        <button onClick={()=>setConfirm(false)}>Annuleren</button>
      </ActionRow></>:<button className="danger-text" onClick={()=>setConfirm(true)}>Lokale gegevens wissen</button>}
    </section>
  </div>
}
