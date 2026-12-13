import {useEffect,useMemo,useState} from 'react'
import type {Coordinate} from '../config'
import {fetchBounded} from '../services/network'
import {forgetSource,recordSource} from '../services/sourceStatus'

export type Mode='bus'|'train'
export type Vehicle={id:string;position:Coordinate;label:string;at:number;mode:Mode;line?:string;route?:string;vehicleNumber?:string;origin?:string;destination?:string;positionSource?:'NDOV KV6'|'OVapi'}
type Snapshot={vehicles:Vehicle[];status:string}
const modes=['bus','train'] as const
const empty:Snapshot={vehicles:[],status:''}
const labels={bus:'Bussen',train:'Treinen'}
const maxAge={bus:120_000,train:90_000}

function endpoint(value:string){
  try{
    const url=new URL(value)
    if(url.protocol!=='https:'&&!(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))return ''
    if(url.username||url.password||url.search||url.hash)return ''
    return url.href.replace(/\/$/,'')
  }catch{return ''}
}

export function useTransit(offline:boolean){
  const local=new URLSearchParams(location.search).get('ov')==='local'
  const [base,setBase]=useState(local?'http://127.0.0.1:8787':import.meta.env.VITE_TRANSIT_URL??'')
  const [active,setActive]=useState({bus:local,train:local})
  const [bus,setBus]=useState(empty)
  const [train,setTrain]=useState(empty)
  const url=endpoint(base)
  useEffect(()=>poll(url,'bus',active.bus,offline,setBus),[url,active.bus,offline])
  useEffect(()=>poll(url,'train',active.train,offline,setTrain),[url,active.train,offline])
  const vehicles=useMemo(()=>offline?[]:[...(active.bus?bus.vehicles:[]),...(active.train?train.vehicles:[])],[active,bus,train,offline])
  return {base,setBase:(next:string)=>{
    if(endpoint(next)!==url)for(const mode of modes)forgetSource('transit:'+mode)
    setBase(next)
  },configured:!!url,active,bus,train,vehicles,
    toggle:(mode:Mode)=>setActive(previous=>({...previous,[mode]:!previous[mode]}))}
}

function poll(url:string,mode:Mode,active:boolean,offline:boolean,update:(value:Snapshot)=>void){
  update(empty)
  if(!url||!active||offline)return
  const controller=new AbortController()
  let timer:ReturnType<typeof setTimeout>
  let latest:Vehicle[]=[]
  async function load(){
    const startedAt=Date.now()
    try{
      const payload=JSON.parse(await fetchBounded(url+'/'+mode,controller.signal,2_000_000,0))
      controller.signal.throwIfAborted()
      if(!Array.isArray(payload.vehicles))throw Error()
      const now=Date.now()
      const entries:unknown[]=payload.vehicles
      const vehicles=entries.filter((entry):entry is Vehicle=>{
        if(!entry||typeof entry!=='object')return false
        const v=entry as Partial<Vehicle>
        return v.mode===mode&&typeof v.id==='string'&&typeof v.label==='string'&&
        Array.isArray(v.position)&&v.position.length===2&&Number.isFinite(v.position[0])&&Math.abs(v.position[0])<=180&&
        Number.isFinite(v.position[1])&&Math.abs(v.position[1])<=85&&typeof v.at==='number'&&v.at>now-maxAge[mode]&&v.at<now+60_000&&
        [v.line,v.route,v.vehicleNumber,v.origin,v.destination].every(value=>value===undefined||typeof value==='string')&&
        (v.positionSource===undefined||v.positionSource==='OVapi'||v.positionSource==='NDOV KV6')
      })
      latest=vehicles
      recordSource('transit:'+mode,'success',{startedAt})
      update({vehicles,status:vehicles.length===1?'1 recente positie':vehicles.length?vehicles.length+' recente posities':'Geen recente posities ontvangen'})
    }catch{
      if(!controller.signal.aborted){
        recordSource('transit:'+mode,'failure',{startedAt})
        update({vehicles:latest.filter(v=>v.at>Date.now()-maxAge[mode]),status:'Bron tijdelijk onbereikbaar. De app probeert het opnieuw.'})
      }
    }finally{
      if(!controller.signal.aborted)timer=setTimeout(load,5000)
    }
  }
  update({vehicles:[],status:'Posities laden…'})
  void load()
  return ()=>{controller.abort();clearTimeout(timer)}
}

export function TransitLayers({transit,offline,filter}:{transit:ReturnType<typeof useTransit>;offline:boolean;filter:string}){
  const [draft,setDraft]=useState(transit.base)
  const visible=modes.filter(mode=>transitLayerMatches(mode,filter))
  if(!visible.length)return null
  return <>
    {visible.map(mode=><div key={mode} className={'layer-row'+(transit.active[mode]?' enabled':'')}>
      <div className="layer-line">
        <button type="button" role="switch" aria-checked={transit.active[mode]} aria-label={labels[mode]} className="switch"
          disabled={!transit.configured} onClick={()=>transit.toggle(mode)}><i/></button>
        <div className="transit-layer-label">{labels[mode]}
          {transit.active[mode]&&<small role="status">{offline?'Offline':transit[mode].status}</small>}
        </div>
      </div>
    </div>)}
    <details className="transit-settings">
      <summary>OV-datadienst en bronnen</summary>
      <form className="form-stack" onSubmit={event=>{event.preventDefault();transit.setBase(draft.trim())}}>
        <label className="field"><span>Adres van de OV-datadienst</span><input type="url" value={draft} onChange={event=>setDraft(event.target.value)} placeholder="https://…" /></label>
        <button>Datadienst instellen</button>
      </form>
      {!transit.configured&&<p className="help">Stel een OV-datadienst in om de schuifjes te gebruiken.</p>}
      <p className="help">Bussen · NDOV/OVapi. Treinen · NDOV/NS. De kaart controleert elke 5 seconden op nieuwe posities. Tik op een voertuig voor ritinformatie.</p>
      <div className="form-stack">
        <a href="https://mapgear.nl/en/mapservices/tools/ov-live-kaart" target="_blank" rel="noreferrer">Open externe buskaart</a>
        <a href="https://mapgear.nl/mapservices/tools/live-treinen" target="_blank" rel="noreferrer">Open externe treinkaart</a>
      </div>
    </details>
  </>
}

function transitLayerMatches(mode:Mode,filter:string){
  return `${labels[mode]} Mobiliteit Live openbaar vervoer NDOV ${mode==='bus'?'OVapi':'NS'}`.toLowerCase().includes(filter)
}

export function hasTransitLayers(filter:string){
  return modes.some(mode=>transitLayerMatches(mode,filter))
}
