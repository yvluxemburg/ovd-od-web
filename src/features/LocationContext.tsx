import {useEffect,useRef,useState} from 'react'
import {fromLonLat} from 'ol/proj'
import {Notice} from '../components/common'
import type {Coordinate} from '../config'
import {fetchBounded,query} from '../services/network'

const boundaries='https://service.pdok.nl/kadaster/brk-bestuurlijke-gebieden/wms/v1_0'
const waterboards='https://service.pdok.nl/hwh/waterschappen-waterschapsgrenzen-imso/wms/v2_0'
const atlas='https://data.rivm.nl/geo/alo/wms'
const safety='https://service.pdok.nl/cbs/gebiedsindelingen/2025/wms/v1_0'
const sources=[
  ['Gemeente',boundaries,'Gemeentegebied','Kadaster · PDOK','naam','https://organisaties.overheid.nl/Gemeenten/'],
  ['Provincie',boundaries,'Provinciegebied','Kadaster · PDOK','naam','https://organisaties.overheid.nl/Provincies/'],
  ['Omgevingsdienst',atlas,'rivm_omgevingsdiensten_actueel','RIVM · Atlas Leefomgeving','od_naam','https://www.omgevingsdienst.nl/omgevingsdiensten/'],
  ['Veiligheidsregio',safety,'veiligheidsregio_gegeneraliseerd','CBS · PDOK (2025)','statnaam','https://www.rijksoverheid.nl/themas/recht-veiligheid-en-defensie/veiligheidsregios-en-crisisbeheersing/veiligheidsregios'],
  ['Waterschap',waterboards,'waterschap','Waterschappen · PDOK','naam','https://waterschappen.nl/mijn-waterschap/'],
] as const
type Row={label:string; value:string; source:string; contact:string; status:'Bevraagd'|'Geen treffer'|'Onbeschikbaar'}
const localContacts:Record<string,string>={
  'Omgevingsdienst:Omgevingsdienst Utrecht':'https://www.odu.nl/',
  'Veiligheidsregio:Utrecht':'https://vru.nl/contact/',
}
export function LocationContext({position,revision=0}:{position:Coordinate;revision?:number}){
  const [results,setResults]=useState<{rows:Row[];at:number}|null>(null)
  const [busy,setBusy]=useState(false)
  const job=useRef<AbortController|null>(null)
  const [attempt,setAttempt]=useState(0)
  const [lon,lat]=position
  useEffect(()=>{
    if(!revision&&!attempt)return
    job.current?.abort()
    const control=new AbortController()
    job.current=control
    setBusy(true)
    const [x,y]=fromLonLat([lon,lat])
    void Promise.all(sources.map(async ([label,url,layer,source,key,directory]):Promise<Row>=>{
      try{
        const endpoint=query(url,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',CRS:'EPSG:3857',
          BBOX:[x-50,y-50,x+50,y+50].join(','),WIDTH:101,HEIGHT:101,I:50,J:50,FORMAT:'image/png',
          INFO_FORMAT:'application/json',FEATURE_COUNT:5,LAYERS:layer,QUERY_LAYERS:layer,buffer:0})
        const data=JSON.parse(await fetchBounded(endpoint,control.signal,5_000_000,0))
        if(!Array.isArray(data.features))throw Error('Ongeldig bronantwoord')
        const names=[...new Set<string>(data.features.flatMap((f:{properties?:Record<string,unknown>})=>{
          const value=f.properties?.[key]
          return typeof value==='string'&&value.trim()?[value.trim()]:[]
        }))]
        const value=names.join(', ')
        return {label,value,source,contact:localContacts[label+':'+value]??directory,status:value?'Bevraagd':'Geen treffer'}
      }catch{return {label,value:'',source,contact:directory,status:'Onbeschikbaar'}}
    })).then(rows=>{
      if(!control.signal.aborted){setResults({rows,at:Date.now()});setBusy(false)}
    })
    return ()=>control.abort()
  },[lon,lat,attempt,revision])
  return <section className="card form-stack">
    <h3>Ketenpartners op locatie</h3>
    <button onClick={()=>setAttempt(n=>n+1)} disabled={busy}>{busy?'Grenzen opvragen…':'Bestuurlijke locatieanalyse uitvoeren'}</button>
    {results&&<><p className="help">Bronnen bevraagd om {new Date(results.at).toLocaleTimeString('nl-NL')}</p>
      <dl className="incident-partners">{results.rows.map(r=><div key={r.label}><dt>{r.label}</dt>
        <dd><strong>{r.value||r.status}</strong><small>{r.source} · {r.status}</small>
          <a target="_blank" rel="noreferrer" href={r.contact}>Contact of werkgebied</a></dd>
      </div>)}</dl></>}
    <Notice>Controleer wie bevoegd gezag is voor de activiteit. Controleer bij waterincidenten ook de beheerder van het specifieke water of kunstwerk.</Notice>
    <a target="_blank" rel="noreferrer" href="https://omgevingswet.overheid.nl/regels-op-de-kaart/">Omgevingsloket · Regels op de kaart</a>
    <a target="_blank" rel="noreferrer" href="https://zoek.officielebekendmakingen.nl/">Officiële bekendmakingen</a>
  </section>
}

