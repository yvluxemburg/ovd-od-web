import {useEffect,useRef,useState} from 'react'
import {AlertTriangle,ArrowUpRight} from 'lucide-react'
import type {Config} from '../config'
import type {Analysis} from './environment'
import {classificationCounts,environmentMapCount,environmentObjectType,summarizeEnvironment,type EnvironmentGroupId,type EnvironmentMarker,type EnvironmentSection} from './summarizeEnvironment'
import {displayDistance} from './geometry'
import {populationMetric,type EnvironmentPopulation} from './environmentPopulation'
import {cbsSource} from './population/catalog'
import {formattedCount,formattedCoverage} from './population/report'

const coverageLabels={returned:'Bron geraadpleegd',partial:'Deelresultaat',unavailable:'Bron niet beschikbaar',skipped:'Bron overgeslagen','map-only':'Alleen kaartweergave','outside-scope':'Buiten zoekopdracht'}

export function EnvironmentPopulationOverview({population}:{population:EnvironmentPopulation}){
  if(population.status==='unavailable')return <section className="card"><h3>Bevolking</h3><p>Inwoneraantal onbekend</p><p className="help">{population.message}</p></section>
  const total=population.fields.find(field=>field.key==='aantalInwoners')
  const primary=population.fields.filter(field=>['aantalInwoners0Tot15Jaar','aantalInwoners65JaarEnOuder','aantalPartHuishoudens','aantalWoningen'].includes(field.key))
  return <section className="card form-stack environment-population">
    <h3>Bevolking</h3>
    <div className="population-lead">
      <strong>{formattedCount(total?.estimate??null)}</strong>
      <span>Geregistreerde inwoners · {population.partial||!total||total.coverage<.999999?'Gepubliceerde deelgegevens':'Schatting'}</span>
      <small>{formattedCoverage(total?.coverage??0)} geografische dekking van inwonercijfers</small>
    </div>
    <dl className="population-metrics">{primary.map(field=>{
      const metric=populationMetric(field)
      return <div key={field.key}><dt>{metric.label}</dt><dd>{metric.value}</dd><small>{metric.coverage} dekking</small></div>
    })}</dl>
    <details><summary>Meer bevolkingscijfers en broninformatie</summary>
      <ul className="environment-breakdown">{population.fields.filter(field=>field!==total&&!primary.includes(field)).map(field=>{
        const metric=populationMetric(field)
        return <li key={field.key}><span>{metric.label}</span><strong>{metric.value}</strong><small>{metric.coverage} dekking</small></li>
      })}</ul>
      <p className="help">{cbsSource} · peildatum 1 januari {population.year} · {population.resolution} m · {population.bag} BAG-gewogen randcellen, {population.areaWeighted} oppervlaktegewogen{population.cached?' · hergebruikt uit deze sessie':''}.</p>
    </details>
    <p className="help">Geregistreerde woonbevolking op de peildatum. Het aantal aanwezige personen is onbekend.</p>
  </section>
}

export function EnvironmentOverview({analysis,units,focus,showArea,expandedMapGroups,toggleMapGroup}:{analysis:Analysis;units:Config['units'];
  focus:(item:EnvironmentMarker)=>void;showArea:()=>void;expandedMapGroups:EnvironmentGroupId[];toggleMapGroup:(id:EnvironmentGroupId)=>void}){
  const [expanded,setExpanded]=useState('')
  const [showAll,setShowAll]=useState(false)
  const summary=useRef<HTMLElement>(null)
  useEffect(()=>{summary.current?.scrollIntoView({block:'nearest'})},[])
  const {attention,context,hasAttention,hasCoverage,limited,skipped}=summarizeEnvironment(analysis)
  const headline=hasAttention?'Aandachtspunten gevonden':hasCoverage?'Geen aandachtspunten gevonden in de bronselectie':'Onvoldoende broninformatie voor een overzicht'
  const section=(group:EnvironmentSection)=>{
    const distance=group.objects[0]?.meters
    const reveal=expanded===group.id
    const allOnMap=expandedMapGroups.includes(group.id)
    const count=environmentMapCount(group,allOnMap)
    const canToggle=environmentMapCount(group,false)<group.objects.length
    const breakdown=classificationCounts(group.objects)
    return <article className={'environment-item'+(group.priority&&group.objects.length?' environment-found':'')} key={group.id}>
      <div className="environment-item-title"><strong><span className="environment-dot" aria-hidden="true" style={{backgroundColor:group.color}}/>{group.label}</strong><small>{coverageLabels[group.coverage]}</small></div>
      {group.objects.length>0?<p className="environment-count">
        {group.objects.length} {group.coverage==='partial'?'in deelresultaat':'gevonden'}
        {distance!==undefined&&<> · {distance===0?'Raakt onderzoekslocatie':'Dichtstbij '+displayDistance(distance,units)}</>}
      </p>:<p className="help">{group.coverage==='returned'?'Geen treffers in deze bronselectie.':group.status}</p>}
      {group.priority&&group.objects[0]?.name&&<p className="help">{group.objects[0].name}</p>}
      {group.source&&<p className="help">{group.source}{group.updated&&' · bronstand '+new Date(group.updated).toLocaleString('nl-NL')}</p>}
      {group.objects.length>0&&group.coverage!=='returned'&&<p className="help">{group.status}</p>}
      {!!breakdown.length&&(['bag','asbestos','groundwater','vulnerable','other'].includes(group.id)||breakdown.length>1)&&
        <ul className="environment-breakdown">{breakdown.map(row=><li key={row.label}><span>{row.label}</span><strong>{row.count}</strong></li>)}</ul>}
      {group.id==='asbestos'&&<p className="help">Aantal bevestigde asbestdaken onbekend.</p>}
      {['bag','asbestos','groundwater'].includes(group.id)&&<p className="help">{group.description}</p>}
      {group.objects.length>0&&<>
        <p className="help">{count} van {group.objects.length} op de kaart</p>
        <div className="environment-actions">
          <button className="plain link" aria-expanded={reveal} aria-label={group.label+' – '+(reveal?'locaties verbergen':'locaties bekijken')} onClick={()=>{
            setExpanded(reveal?'':group.id);setShowAll(false)
          }}>{reveal?'Locaties verbergen':'Locaties bekijken'}</button>
          {canToggle&&<button className="plain link" aria-pressed={allOnMap}
            aria-label={group.label+' – '+(allOnMap?'extra punten verbergen':'alle punten op de kaart')}
            onClick={()=>toggleMapGroup(group.id)}>{allOnMap?'Extra punten verbergen':'Alle punten op de kaart'}</button>}
        </div>
      </>}
      {reveal&&<div className="environment-details">
        {(showAll?group.objects:group.objects.slice(0,12)).map(r=><ResultRow key={r.markerId} item={r} units={units} focus={focus}/>)}
        {!showAll&&group.objects.length>12&&<button onClick={()=>setShowAll(true)}>Toon alle {group.objects.length} objecten in deze categorie</button>}
      </div>}
    </article>
  }

  return <>
    {analysis.population&&<EnvironmentPopulationOverview population={analysis.population}/>}
    <section ref={summary} className={'card environment-summary'+(hasAttention?' environment-found':'')}>
      <div className="card-heading"><AlertTriangle size={18}/><h3>{headline}</h3></div>
      <p>{limited?'Voor sommige categorieën ontbreken gegevens of zijn er maar gedeeltelijke resultaten.':'De getoonde bronnen zijn binnen de zoekopdracht bevraagd.'}</p>
      {skipped&&<p className="help">Een deel van de bronnen is bewust overgeslagen. Bekijk Brondekking en beperkingen voor de volledige selectie.</p>}
      <p className="help">Tik op een gekleurd kaartpunt of kies een locatie uit de lijst. {analysis.polygon?
        'Bij een gebied, weg of watergang markeert het punt een plek in het onderzochte vlak. De afstand loopt van het incident tot dat kaartpunt.':
        'Bij een gebied, weg of watergang geeft het punt de dichtstbijzijnde plek van het kaartobject weer.'}</p>
      <p className="help">Wat dit voor het incident betekent, hangt ook af van de stof en de verspreiding.</p>
      <button onClick={showArea}>Toon onderzoeksgebied op kaart</button>
    </section>
    <h3>Kwetsbare locaties, risico’s en leefomgeving</h3>
    <div className="environment-groups">{attention.map(section)}</div>
    {context.some(group=>['bag','asbestos'].includes(group.id))&&<><h3>Bebouwing en asbest</h3>
      <div className="environment-groups">{context.filter(group=>['bag','asbestos'].includes(group.id)).map(section)}</div></>}
    {context.some(group=>!['bag','asbestos'].includes(group.id))&&<details className="card">
      <summary>Gebouwen, wegen en overige kaartdetails ({context.filter(group=>!['bag','asbestos'].includes(group.id)).reduce((total,g)=>total+g.objects.length,0)})</summary>
      <p className="help">Een wegdeel is een kaartobject. Een BAG-pand kan meerdere woningen omvatten.</p>
      <div className="environment-groups">{context.filter(group=>!['bag','asbestos'].includes(group.id)).map(section)}</div>
    </details>}
  </>
}
function ResultRow({item,units,focus}:{item:EnvironmentMarker;units:Config['units'];focus:(item:EnvironmentMarker)=>void}){
  const type=environmentObjectType(item)
  const closest=item.meters===0?'Op de incidentlocatie':displayDistance(item.meters,units)
  return <button className="result-row" onClick={()=>focus(item)}>
    <span className="environment-dot" aria-hidden="true" style={{backgroundColor:item.group.color}}/>
    <span><strong>{item.name||type}</strong>
      <small>{item.name&&item.name!==type?type+' · ':''}{closest}</small>
      {!!item.details?.length&&<small>{item.details[0].label} · {item.details[0].value}</small>}
    </span><ArrowUpRight size={14}/>
  </button>
}

