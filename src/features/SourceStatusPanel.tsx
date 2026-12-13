import {useSyncExternalStore} from 'react'
import {Notice} from '../components/common'
import type {Layer} from '../config'
import {boundarySources} from '../services/boundaries'
import {getSourceStatus,subscribeSourceStatus,type SourceObservation} from '../services/sourceStatus'
import {isWeatherTimeStale} from '../services/sources'
import {waterKinds} from '../services/water'
import {nationalWaterStatus,waterAuthoritySources} from '../services/waterAuthority'
import {waterIncidentMeasurements,waterObjectSources} from '../services/waterIncident'

const serviceNames={
  address:'PDOK Locatieserver',
  weather:'Open-Meteo · weer op locatie',
  'weather-history':'Open-Meteo · historische modeluren',
  wind:'Open-Meteo · windkaart',
  'ahn-profile':'PDOK · AHN-hoogteprofiel',
  'population:cbs-100':'CBS / PDOK · vierkantstatistieken 100 m',
  'population:cbs-500':'CBS / PDOK · vierkantstatistieken 500 m',
  'population:bag':'Kadaster / PDOK · BAG-woonobjecten',
  'population:rev':'REV · kwetsbare gebouwen en locaties',
  'population:municipality':'Kadaster / PDOK · gemeentegrens voor bevolkingsanalyse',
  air:'Luchtmeetnet · stations en metingen',
  water:'Rijkswaterstaat · watermetingen',
  p2000:'Zwaailicht.nl · openbare P2000-meldingen',
  'p2000-province':'Zwaailicht.nl · provinciale P2000-meldingen',
  'transit:bus':'Live OV · bussen',
  'transit:train':'Live OV · treinen',
}
const statusNames={success:'Antwoord ontvangen',empty:'Geen treffer in de bevraagde selectie',partial:'Beperkt antwoord',failure:'Opvraag mislukt'}
const localTime=new Intl.DateTimeFormat('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',second:'2-digit'})
type StatusRow=readonly [id:string,name:string]
const locationRows:StatusRow[]=[
  ...boundarySources.map(([id,label,,,credit])=>['boundary:'+id,label+' · '+credit] as const),
  ...waterAuthoritySources.map(([id,label])=>[id,label] as const),
  nationalWaterStatus,
]
const waterRows:StatusRow[]=[
  ['water-analysis:waterboard','Waterschap · Waterschappen / PDOK'],
  ...waterObjectSources.map(([id,label])=>['water-analysis:'+id,label+' · Waterschappen / PDOK'] as const),
  ...waterIncidentMeasurements.map(id=>['water-analysis:'+id,waterKinds[id]+' · Rijkswaterstaat'] as const),
]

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

function StatusGroup({title,rows,observations,clock,description}:{
  title:string;rows:StatusRow[];observations:ReturnType<typeof getSourceStatus>;clock:number;description?:string
}){
  const checked=rows.filter(([id])=>observations[id])
  if(!checked.length)return null
  return <details>
    <summary>{title} ({checked.length} bevraagd)</summary>
    {description&&<p className="help">{description}</p>}
    <ul className="source-status-list">{checked.map(([id,name])=><StatusItem key={id} name={name} value={observations[id]} clock={clock}/>)}</ul>
  </details>
}

export function SourceStatusPanel({offline,layers,clock}:{offline:boolean;layers:Layer[];clock:number}){
  const observations=useSyncExternalStore(subscribeSourceStatus,getSourceStatus)
  const layerRows=(prefix:string):StatusRow[]=>layers.map(layer=>[prefix+':'+layer.id,layer.name])
  return <section className="card form-stack" aria-labelledby="source-status-heading">
    <h3 id="source-status-heading">Bronstatus in deze sessie</h3>
    <p className="help">Het overzicht volgt opvragen die je tijdens het gebruik doet. Een ontvangen antwoord zegt op zichzelf niets over dekking of actualiteit.</p>
    {offline&&<Notice>Offline. Je ziet de laatste opvragen uit deze sessie.</Notice>}
    <StatusGroup title="Kaartlagen" rows={layerRows('map')} observations={observations} clock={clock}
      description="Status van de laatste tegel of objectselectie per kaartlaag."/>
    <StatusGroup title="Objectinformatie" rows={layerRows('inspect')} observations={observations} clock={clock}
      description="Status van opgevraagde objectgegevens. Gegevens die al op de kaart staan, kun je ook aanklikken."/>
    <StatusGroup title="Bestuurlijke locatieanalyse en watergezag" rows={locationRows} observations={observations} clock={clock}/>
    <StatusGroup title="Waterincidentanalyse" rows={waterRows} observations={observations} clock={clock}/>
    <StatusGroup title="Omgevingsanalyse" rows={[...layerRows('analysis'),['analysis:osm-facilities','OpenStreetMap · scholen, kinderopvang en zorg']]}
      observations={observations} clock={clock}/>
    <ul className="source-status-list">{Object.entries(serviceNames).map(([id,name])=><StatusItem key={id} name={name} value={observations[id]} clock={clock}/>)}</ul>
  </section>
}
