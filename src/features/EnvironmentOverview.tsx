import {useEffect,useRef,useState} from 'react'
import {AlertTriangle,ArrowUpRight,MapPin} from 'lucide-react'
import type {Config,Coordinate} from '../config'
import type {Analysis, Result} from './environment'
import {summarizeEnvironment,type EnvironmentSection} from './summarizeEnvironment'
import {coordinateLabel,displayDistance} from './geometry'

const coverageLabels={returned:'Bron bevraagd',partial:'Deelresultaat',unavailable:'Geen dekking','outside-scope':'Buiten zoekopdracht'}

export function EnvironmentOverview({analysis,units,focus}:{analysis:Analysis;units:Config['units'];focus:(position:Coordinate)=>void}){
  const [expanded,setExpanded]=useState('')
  const [showAll,setShowAll]=useState(false)
  const summary=useRef<HTMLElement>(null)
  useEffect(()=>{summary.current?.scrollIntoView({block:'nearest'})},[])
  const {attention,context,hasAttention,hasCoverage,limited}=summarizeEnvironment(analysis)
  const headline=hasAttention?'Aandachtspunten gevonden':hasCoverage?'Geen aandachtspunten gevonden in de bronselectie':'Onvoldoende broninformatie voor een overzicht'
  const section=(group:EnvironmentSection)=>{
    const distance=group.objects[0]?.meters
    const reveal=expanded===group.id
    return <article className={'environment-item'+(group.priority&&group.objects.length?' environment-found':'')} key={group.id}>
      <div className="environment-item-title"><strong>{group.label}</strong><small>{coverageLabels[group.coverage]}</small></div>
      {group.objects.length>0?<p className="environment-count">
        {group.objects.length} {group.coverage==='partial'?'in deelresultaat':'gevonden'}
        {distance!==undefined&&<> · {distance===0?'Raakt onderzoekslocatie':'Dichtstbij '+displayDistance(distance,units)}</>}
      </p>:<p className="help">{group.coverage==='returned'?'Geen treffers in deze bronselectie.':group.status}</p>}
      {group.priority&&group.objects[0]?.name&&<p className="help">{group.objects[0].name}</p>}
      {group.source&&<p className="help">{group.source}{group.updated&&' · bronstand '+new Date(group.updated).toLocaleString('nl-NL')}</p>}
      {group.objects.length>0&&group.coverage!=='returned'&&<p className="help">{group.status}</p>}
      {group.objects.length>0&&<button className="plain link" aria-expanded={reveal} onClick={()=>{
        setExpanded(reveal?'':group.id);setShowAll(false)
      }}>{reveal?'Objectdetails sluiten':'Objectdetails bekijken'}</button>}
      {reveal&&<div className="environment-details">
        {(showAll?group.objects:group.objects.slice(0,12)).map((r,i)=><ResultRow key={i} item={r} units={units} focus={focus}/>)}
        {!showAll&&group.objects.length>12&&<button onClick={()=>setShowAll(true)}>Toon alle {group.objects.length} objecten in deze categorie</button>}
      </div>}
    </article>
  }

  return <>
    <section ref={summary} className={'card environment-summary'+(hasAttention?' environment-found':'')}>
      <div className="card-heading"><AlertTriangle size={18}/><h3>{headline}</h3></div>
      <p>{limited?'Het bronbeeld is beperkt. Controleer onvolledige of ontbrekende bronnen hieronder.':'De getoonde bronnen zijn binnen de zoekopdracht bevraagd.'}</p>
      <p className="help">Dit overzicht geeft aan wat er rond de locatie is gevonden. Risico hangt ook af van het incident, de stof en de verspreiding.</p>
    </section>
    <div className="environment-groups">{attention.map(section)}</div>
    {context.length>0&&<details className="card">
      <summary>Gebouwen, wegen en overige kaartdetails ({context.reduce((total,g)=>total+g.objects.length,0)})</summary>
      <p className="help">Een wegdeel is een kaartobject. Een BAG-pand kan meerdere woningen omvatten.</p>
      <div className="environment-groups">{context.map(section)}</div>
    </details>}
  </>
}
function ResultRow({item,units,focus}:{item:Result;units:Config['units'];focus:(p:Coordinate)=>void}){
  return <button className="result-row" onClick={()=>focus(item.position)}>
    <MapPin size={16}/><span><strong>{item.name||item.type}</strong>
      <small>{item.meters===0?'Raakt onderzoekslocatie':displayDistance(item.meters,units)} · {coordinateLabel(item.position)}</small>
      <small>{item.source} · actualiteit {item.updated.toLowerCase()}</small>
    </span><ArrowUpRight size={14}/>
  </button>
}

