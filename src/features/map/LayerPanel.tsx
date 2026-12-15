import {ArrowDown,ArrowUp,Layers3,Search,Star,Trash2,Undo2} from 'lucide-react'
import {useState} from 'react'
import {operationalProfiles,protocols,safeUrl,type Config,type Layer,type Profile} from '../../config'
import {query} from '../../services/network'
import {asbestosLayerId,asbestosService,roofCategories} from '../../services/asbestos'
import {ActionRow,Empty,Field,Notice} from '../../components/common'
import {informationLayerLimit,type MapProfileRestore} from './mapProfiles'
import {hasTransitLayers,TransitLayers,type useTransit} from '../transit'
import {populationLegend} from '../population/catalog'
import {isTerrainLayer} from '../../services/terrainManagement'
import {TerrainLayerControls} from './TerrainLayerControls'
import {planningEntry,planningLegend,planningSources,planningWarning} from '../planning/catalog'
type Props={config:Config;update:(config:Config)=>void;health:Record<string,string>;offline:boolean;transit:ReturnType<typeof useTransit>;
  profileRestore?:MapProfileRestore;activate:(profile:Profile)=>void;finish:(restore:boolean)=>void}
export function LayerPanel({config,update,health,offline,transit,profileRestore,activate,finish}:Props){
  const [filter,setFilter]=useState('')
  const [favorites,setFavorites]=useState(false)
  const [selected,setSelected]=useState('')
  const [add,setAdd]=useState(false)
  const [error,setError]=useState('')
  const [profileId,setProfileId]=useState('')
  const [profileName,setProfileName]=useState('')
  const layers=config.layers
  const alter=(id:string,patch:Partial<Layer>)=>update({...config,layers:layers.map(l=>l.id===id?{...l,...patch}:l)})
  const remove=(id:string)=>{
    const prune=(p:Config['incidentTypes'])=>p.map(profile=>({...profile,layers:profile.layers.filter(l=>l!==id)}))
    update({...config,layers:layers.filter(l=>l.id!==id),incidentTypes:prune(config.incidentTypes),complaintTypes:prune(config.complaintTypes),mapProfiles:prune(config.mapProfiles??[])})
    setSelected('')
  }
  const move=(id:string,offset:number)=>{
    const list=[...layers]
    const i=list.findIndex(l=>l.id===id),j=i+offset
    if(j<0||j>=list.length)return
    ;[list[i],list[j]]=[list[j],list[i]]
    update({...config,layers:list})
  }
  const search=filter.trim().toLowerCase()
  const showTransit=!favorites&&hasTransitLayers(search)
  const visible=layers.filter(l=>{
    const planning=planningEntry(l)
    return !l.base&&(!favorites||l.favorite)&&[l.name,l.category,l.credit,planning?planningSources[planning.source].name:''].join(' ').toLowerCase().includes(search)
  })
  const categories=new Set(visible.map(l=>l.category))
  if(showTransit)categories.add('Mobiliteit')
  const active=layers.filter(l=>!l.base&&l.active).length
  const base=layers.find(l=>l.id===config.baseline)
  const saved=config.mapProfiles??[]
  const profile=[...operationalProfiles,...saved].find(item=>item.id===profileId)
  const layerRow=(l:Layer)=><div key={l.id} className={'layer-row'+(l.active?' enabled':'')}>
        <div className="layer-line">
          <button role="switch" aria-checked={l.active} aria-label={l.name} className="switch" disabled={!l.active&&active>=informationLayerLimit} onClick={()=>alter(l.id,{active:!l.active})}><i/></button>
          <button className="plain grow" aria-expanded={selected===l.id} onClick={()=>setSelected(selected===l.id?'':l.id)}>{l.name}{l.active&&<small>{offline?'Offline':health[l.id]??'Laden…'}</small>}</button>
          <button className="plain icon-btn" aria-label={l.favorite?'Favoriet verwijderen':'Favoriet maken'} aria-pressed={l.favorite} onClick={()=>alter(l.id,{favorite:!l.favorite})}><Star size={16} fill={l.favorite?'currentColor':'none'}/></button>
        </div>
        {selected===l.id&&<div className="layer-details">
          <p className="help">{l.protocol} · {l.credit||'Onbekende bron'} · {l.license||(planningEntry(l)?'Zie bronmetadata':'Licentie onbekend')}</p>
          <p className="help">{planningEntry(l)?'Tik op de kaart voor planologische informatie.':l.protocol==='WMTS'||l.protocol==='XYZ'?'Kaartbeeld zonder objectkenmerken.':
            l.protocol==='WMS'?'Tik op de kaart voor objectinformatie als de dienst deze in JSON aanbiedt.':
              'Tik op een geladen object om de beschikbare bronkenmerken te bekijken.'}</p>
          {l.sourceNote&&<p className="help">{l.sourceNote}</p>}
          {l.sourcePage&&<a href={l.sourcePage} rel="noreferrer" target="_blank">Bronmetadata bekijken</a>}
          <Field label={'Dekking '+Math.round(l.opacity*100)+'%'}><input type="range" min="0" max="1" step=".05" value={l.opacity} onChange={e=>alter(l.id,{opacity:Number(e.target.value)})}/></Field>
          <Field label="Categorie"><input value={l.category} maxLength={150} onChange={e=>alter(l.id,{category:e.target.value})}/></Field>
          <ActionRow>
            <button aria-label="Laag omlaag" onClick={()=>move(l.id,-1)}><ArrowDown size={16}/></button>
            <button aria-label="Laag omhoog" onClick={()=>move(l.id,1)}><ArrowUp size={16}/></button>
            {l.protocol==='WMS'&&l.layer.split(',').map((name,index,items)=><a key={name} className="button" rel="noreferrer" target="_blank" href={planningLegend(l)??populationLegend(l)??query(l.url,{SERVICE:'WMS',REQUEST:'GetLegendGraphic',VERSION:'1.3.0',FORMAT:'image/png',LAYER:name,...(l.wmsStyle?{STYLE:l.wmsStyle}:{})})}>Legenda{items.length>1?' '+(index+1):''}</a>)}
            <button aria-label="Kaartlaag verwijderen" className="danger-text" onClick={()=>remove(l.id)}><Trash2 size={16}/></button>
          </ActionRow>
          {l.id===asbestosLayerId&&l.url===asbestosService
            ? <ul className="roof-legend" aria-label="Legenda dakcategorieën">{roofCategories.map(category=><li key={category.label}><span aria-hidden="true" style={{backgroundColor:category.color}}/>{category.label}</li>)}</ul>
            : isTerrainLayer(l)?<TerrainLayerControls value={l.terrainFilters} change={terrainFilters=>alter(l.id,{terrainFilters})} offline={offline}/>
              : l.protocol!=='WMS'&&<p className="help">Legenda via de bron indien beschikbaar.</p>}
        </div>}
      </div>
  return <>
    <section className="card"><div className="card-heading"><Layers3 size={17}/><h3>Achtergrondkaart</h3></div>
      <select aria-label="Achtergrondkaart" value={config.baseline} onChange={e=>update({...config,baseline:e.target.value})}>
        {layers.filter(l=>l.base).map(l=><option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
      <p className="help">{base?.credit} · {offline?'offline':health[config.baseline]??'Wordt geladen'}</p>
    </section>
    <div className="section-line"><h3>Informatielagen</h3><span>{active+Number(transit.active.bus)+Number(transit.active.train)} actief</span></div>
    <div className="layer-filters">
      <label className="inline-input"><Search size={16}/><input aria-label="Zoek kaartlaag" placeholder="Zoek kaartlaag" value={filter} onChange={e=>setFilter(e.target.value)}/></label>
      <button aria-pressed={favorites} aria-label="Alleen favorieten" className={favorites?'is-active':''} onClick={()=>setFavorites(!favorites)}><Star size={16}/></button>
    </div>
    {!categories.size&&<Empty>Geen kaartlagen gevonden.</Empty>}
    {Array.from(categories).map(category=><section className="layer-group" key={category}>
      <h4>{category||'Algemeen'}</h4>
      {category==='Mobiliteit'&&showTransit&&<TransitLayers transit={transit} offline={offline} filter={search}/>}
      {visible.filter(l=>l.category===category&&!planningEntry(l)).map(layerRow)}
      {Object.entries(planningSources).map(([source,metadata])=>{
        const planRows=visible.filter(l=>l.category===category&&planningEntry(l)?.source===source)
        if(!planRows.length)return null
        const groups=[...new Set(planRows.map(l=>planningEntry(l)!.group))]
        return <details key={source} open={search||favorites?true:undefined}>
          <summary>{metadata.name}</summary>
          <p className="help">{metadata.note} {planningWarning}</p>
          {groups.map(group=><div key={group}>{group&&<h5>{group}</h5>}
            {planRows.filter(l=>planningEntry(l)!.group===group).map(layerRow)}</div>)}
        </details>
      })}
    </section>)}
    {active>=informationLayerLimit&&<Notice>Maximaal acht informatielagen tegelijk.</Notice>}
    <button className="outline-wide" onClick={()=>setAdd(!add)}>{add?'Formulier sluiten':'Eigen kaartlaag toevoegen'}</button>
    {add&&<form className="card form-stack" onSubmit={e=>{
      e.preventDefault()
      const f=new FormData(e.currentTarget)
      const get=(key:string)=>String(f.get(key)??'').trim()
      if(!safeUrl(get('url'))){setError('Gebruik een openbaar HTTPS-adres zonder inloggegevens.');return}
      if(layers.length>=100){setError('De bibliotheek bevat al 100 lagen.');return}
      const protocol=get('protocol') as Layer['protocol']
      if(['WMS','WFS','WMTS'].includes(protocol)&&!get('layer')){setError('Vul de laagnaam uit GetCapabilities in.');return}
      update({...config,layers:[...layers,{id:crypto.randomUUID(),name:get('name'),category:get('category'),protocol,url:get('url'),layer:get('layer'),
        credit:get('credit'),license:get('license'),analysisType:get('analysisType')||undefined,active:false,favorite:false,opacity:1}]})
      setAdd(false);setError('')
    }}>
      <Field label="Naam"><input required name="name" maxLength={150}/></Field><Field label="Categorie"><input required name="category" maxLength={150}/></Field>
      <Field label="Protocol"><select name="protocol">{protocols.map(p=><option key={p}>{p}</option>)}</select></Field>
      <Field label="Service-URL of tegeltemplate"><input required name="url" type="url" placeholder="https://" maxLength={2500}/></Field>
      <Field label="Laag-ID / WFS-type"><input name="layer" maxLength={150}/></Field>
      <Field label="Bronvermelding"><input required name="credit" maxLength={150}/></Field>
      <Field label="Licentie"><input name="license" maxLength={150}/></Field>
      <Field label="Analysetype (optioneel voor GeoJSON, WFS en OGC API)"><input name="analysisType" maxLength={150}/></Field>
      {error&&<Notice>{error}</Notice>}<button className="primary">Kaartlaag toevoegen</button>
    </form>}
    <section className="card form-stack">
      <h3>Operationele kaartprofielen</h3>
      <Field label="Kaartprofiel"><select aria-label="Kaartprofiel" value={profileId} onChange={e=>setProfileId(e.target.value)}>
        <option value="">Kies een profiel</option>
        {[...operationalProfiles,...saved].map(p=><option key={p.id} value={p.id}>{p.name}</option>)}
      </select></Field>
      {profile&&<p className="help">{profile.layers.map(id=>layers.find(layer=>layer.id===id)?.name).filter(Boolean).join(' · ')||'Geen beschikbare lagen in dit profiel.'}</p>}
      <ActionRow><button disabled={!profile} onClick={()=>{if(profile)activate(profile)}}>Activeer profiel</button>
      {saved.some(p=>p.id===profileId)&&<button onClick={()=>{update({...config,mapProfiles:saved.filter(p=>p.id!==profileId)});setProfileId('')}}>Eigen profiel verwijderen</button>}</ActionRow>
      {profileRestore&&<div className="form-stack">
        <p className="help">Laatst toegepast profiel · {profileRestore.name}. Herstel de achtergrondkaart, laagvolgorde, zichtbaarheid en dekking van vóór het eerste profiel.</p>
        <ActionRow>
          <button onClick={()=>finish(true)}><Undo2 size={16}/> Vorige kaartinstellingen herstellen</button>
          <button onClick={()=>finish(false)}>Huidige kaartinstellingen behouden</button>
        </ActionRow>
      </div>}
      <form className="form-stack" onSubmit={e=>{
        e.preventDefault()
        const name=profileName.trim()
        if(!name||!active||saved.length>=50)return
        const id=crypto.randomUUID()
        update({...config,mapProfiles:[...saved,{id,name,steps:[],layers:layers.filter(l=>!l.base&&l.active).slice(0,informationLayerLimit).map(l=>l.id)}]})
        setProfileName('');setProfileId(id)
      }}>
        <Field label="Naam eigen kaartprofiel"><input maxLength={100} value={profileName} onChange={e=>setProfileName(e.target.value)}/></Field>
        <button disabled={!profileName.trim()||!active||saved.length>=50}>Bewaar actieve lagen als profiel</button>
      </form>
    </section>
  </>
}
