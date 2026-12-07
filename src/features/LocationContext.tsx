import {useEffect,useRef,useState} from 'react'
import {fromLonLat} from 'ol/proj'
import {Notice} from '../components/common'
import type {Coordinate} from '../config'
import {fetchBounded,query} from '../services/network'

const boundaries='https://service.pdok.nl/kadaster/brk-bestuurlijke-gebieden/wms/v1_0'
const waterboards='https://service.pdok.nl/hwh/waterschappen-waterschapsgrenzen-imso/wms/v2_0'
const sources=[
  ['Gemeente',boundaries,'Gemeentegebied','Kadaster · PDOK'],
  ['Provincie',boundaries,'Provinciegebied','Kadaster · PDOK'],
  ['Waterschap',waterboards,'waterschap','Waterschappen · PDOK'],
] as const
type Row={label:string; value:string; source:string}
export function LocationContext({position}:{position:Coordinate}){
  const [results,setResults]=useState<Row[]|null>(null)
  const [busy,setBusy]=useState(false)
  const job=useRef<AbortController|null>(null)
  useEffect(()=>()=>job.current?.abort(),[])
  async function lookup(){
    job.current?.abort()
    const control=new AbortController()
    job.current=control
    setBusy(true);setResults(null)
    const [x,y]=fromLonLat(position)
    const replies=await Promise.all(sources.map(async ([label,url,layer,source])=>{
      try{
        const endpoint=query(url,{SERVICE:'WMS',VERSION:'1.3.0',REQUEST:'GetFeatureInfo',CRS:'EPSG:3857',
          BBOX:[x-50,y-50,x+50,y+50].join(','),WIDTH:101,HEIGHT:101,I:50,J:50,FORMAT:'image/png',
          INFO_FORMAT:'application/json',FEATURE_COUNT:5,LAYERS:layer,QUERY_LAYERS:layer,buffer:0})
        const data=JSON.parse(await fetchBounded(endpoint,control.signal,5_000_000,0))
        if(!Array.isArray(data.features))throw Error('Ongeldig bronantwoord')
        const names=data.features.flatMap((f:{properties?:{naam?:unknown}})=>typeof f.properties?.naam==='string'?[f.properties.naam]:[])
        return {label,value:[...new Set(names)].join(', ')||'Geen naam in de bronrespons',source}
      }catch{return {label,value:'Broninformatie onbeschikbaar',source}}
    }))
    if(!control.signal.aborted){setResults(replies);setBusy(false)}
  }
  return <section className="card form-stack">
    <h3>Bestuurlijke locatieanalyse</h3>
    <p className="help">Zoek in welke bestuurlijke gebieden de locatie ligt. De taakverdeling hangt ook af van de activiteit en het toepasselijke regime.</p>
    <button onClick={()=>void lookup()} disabled={busy}>{busy?'Grenzen opvragen…':'Gemeente, provincie en waterschap opzoeken'}</button>
    {results&&<dl>{results.map(r=><div key={r.label}><dt>{r.label}</dt><dd>{r.value} <small>· {r.source}</small></dd></div>)}</dl>}
    <Notice>Controleer voor waterincidenten ook wie het betreffende water of kunstwerk beheert.</Notice>
    <a target="_blank" rel="noreferrer" href="https://omgevingswet.overheid.nl/regels-op-de-kaart/">Omgevingsloket · Regels op de kaart</a>
    <a target="_blank" rel="noreferrer" href="https://zoek.officielebekendmakingen.nl/">Officiële bekendmakingen</a>
  </section>
}

