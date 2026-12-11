import {useSyncExternalStore} from 'react'
import {Notice} from '../components/common'
import type {Layer} from '../config'
import {getSourceStatus,subscribeSourceStatus,type SourceObservation} from '../services/sourceStatus'
import {isWeatherTimeStale} from '../services/sources'

const serviceNames={
  address:'PDOK Locatieserver',
  weather:'Open-Meteo · weer op locatie',
  wind:'Open-Meteo · windkaart',
  air:'Luchtmeetnet · stations en metingen',
  water:'Rijkswaterstaat · watermetingen',
  p2000:'Zwaailicht.nl · openbare P2000-meldingen',
  'transit:bus':'Live OV · bussen',
  'transit:train':'Live OV · treinen',
}
const statusNames={success:'Antwoord ontvangen',partial:'Beperkt antwoord',failure:'Opvraag mislukt'}
const localTime=new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'})

function Time({value}:{value:number}){
  return <time dateTime={new Date(value).toISOString()}>{localTime.format(value)}</time>
}

function StatusItem({name,value,clock}:{name:string;value:SourceObservation|undefined;clock:number}){
  const dataTime=value?.dataAt?Date.parse(value.dataAt):NaN
  const lastSuccess=value?.lastSuccessAt
  return <li>
    <strong>{name}</strong>
    <span className="source-result" data-outcome={value?.outcome}>{value?statusNames[value.outcome]:'Nog niet bevraagd'}</span>
    {value&&<small>Laatste opvraag <Time value={value.checkedAt}/>{value.duration!==undefined&&' · '+value.duration+' ms'}</small>}
    {value?.outcome==='failure'&&<small>Laatst gelukt {lastSuccess===undefined?'–':<Time value={lastSuccess}/>}</small>}
    {value?.dataAt&&Number.isFinite(dataTime)&&<small>Modeltijd <Time value={dataTime}/>{isWeatherTimeStale(value.dataAt,clock)&&' · buiten het actuele modeltijdvak'}</small>}
  </li>
}

export function SourceStatusPanel({offline,layers,clock}:{offline:boolean;layers:Layer[];clock:number}){
  const observations=useSyncExternalStore(subscribeSourceStatus,getSourceStatus)
  const mapRows=layers.filter(layer=>observations['map:'+layer.id])
  const analysisRows=layers.filter(layer=>observations['analysis:'+layer.id])
  const facilities=observations['analysis:osm-facilities']
  return <section className="card form-stack" aria-labelledby="source-status-heading">
    <h3 id="source-status-heading">Bronstatus in deze sessie</h3>
    <p className="help">Het overzicht volgt opvragen die je tijdens het gebruik doet. Een ontvangen antwoord zegt op zichzelf niets over dekking of actualiteit.</p>
    {offline&&<Notice>Offline. Je ziet de laatste opvragen uit deze sessie.</Notice>}
    {mapRows.length>0&&<details>
      <summary>Kaartlagen ({mapRows.length} bevraagd)</summary>
      <p className="help">Status van de laatste tegel of objectselectie per kaartlaag.</p>
      <ul className="source-status-list">{mapRows.map(layer=><StatusItem key={layer.id} name={layer.name} value={observations['map:'+layer.id]} clock={clock}/>)}</ul>
    </details>}
    {(analysisRows.length>0||facilities)&&<details>
      <summary>Omgevingsanalyse ({analysisRows.length+(facilities?1:0)} bevraagd)</summary>
      <ul className="source-status-list">
        {analysisRows.map(layer=><StatusItem key={layer.id} name={layer.name} value={observations['analysis:'+layer.id]} clock={clock}/>)}
        {facilities&&<StatusItem name="OpenStreetMap · scholen, kinderopvang en zorg" value={facilities} clock={clock}/>}
      </ul>
    </details>}
    <ul className="source-status-list">{Object.entries(serviceNames).map(([id,name])=><StatusItem key={id} name={name} value={observations[id]} clock={clock}/>)}</ul>
  </section>
}
