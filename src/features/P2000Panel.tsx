import {Radio,X} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import {Notice} from '../components/common'
import type {Coordinate} from '../config'
import {message} from '../services/network'
import {recordSource} from '../services/sourceStatus'
import {fetchP2000,fetchProvinceP2000,p2000ContextLabel,p2000Notice,p2000Provinces,p2000ProvinceTarget,p2000Refresh,p2000Services,p2000Source,p2000Title,mergeP2000,
  type P2000Alert,type P2000Attachment,type P2000Province,type P2000ProvinceResult,type P2000Service} from '../services/p2000'
import type {Incident} from '../storage'
import {coordinateLabel,displayDistance,distance} from './geometry'
import {dateTime} from './reports'

export function useP2000(enabled:boolean,offline:boolean){
  const [alerts,setAlerts]=useState<P2000Alert[]>([])
  const [status,setStatus]=useState('')
  const [updated,setUpdated]=useState(0)
  const lastRefresh=useRef(0)
  useEffect(()=>{
    if(!enabled||offline)return
    let request:AbortController|undefined
    const refresh=()=>{
      if(document.hidden||Date.now()-lastRefresh.current<p2000Refresh)return
      const startedAt=Date.now()
      lastRefresh.current=startedAt
      request?.abort()
      const current=new AbortController()
      request=current
      setStatus('P2000-meldingen ophalen…')
      void fetchP2000(current.signal).then(result=>{
        if(!current.signal.aborted){recordSource('p2000','success',{startedAt});setAlerts(previous=>mergeP2000([previous,result],Date.now(),300));setUpdated(Date.now());setStatus('')}
      }).catch(error=>{
        if(!current.signal.aborted){recordSource('p2000','failure',{startedAt});setStatus('Zwaailicht.nl tijdelijk onbeschikbaar. '+message(error))}
      })
    }
    refresh()
    const timer=setInterval(refresh,p2000Refresh)
    document.addEventListener('visibilitychange',refresh)
    return ()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refresh);request?.abort()}
  },[enabled,offline])
  return {alerts,status,updated}
}

export function useP2000Province(enabled:boolean,offline:boolean){
  const [results,setResults]=useState<Partial<Record<P2000Province,P2000ProvinceResult>>>({})
  const [pending,setPending]=useState<P2000Province|''>('')
  const [error,setError]=useState('')
  const [attempted,setAttempted]=useState<Partial<Record<P2000Province,number>>>({})
  const request=useRef<AbortController|null>(null)
  useEffect(()=>{
    if(!enabled||offline)request.current?.abort()
    return ()=>request.current?.abort()
  },[enabled,offline])
  const cancel=()=>{
    request.current?.abort()
    request.current=null
    setPending('')
    setError('')
  }
  const load=(code:P2000Province)=>{
    if(!enabled||offline||Date.now()-(attempted[code]??0)<p2000Refresh)return
    cancel()
    const control=new AbortController()
    request.current=control
    setPending(code)
    const startedAt=Date.now()
    setAttempted(previous=>({...previous,[code]:startedAt}))
    void fetchProvinceP2000(code,control.signal).then(result=>{
      if(control.signal.aborted)return
      recordSource('p2000-province',result.coverage==='limit'||result.coverage==='partial'?'partial':result.alerts.length?'success':'empty',{startedAt})
      setResults(previous=>({...previous,[code]:{...result,alerts:mergeP2000([previous[code]?.alerts??[],result.alerts],Date.now(),p2000ProvinceTarget)}}))
    }).catch(error=>{
      if(control.signal.aborted)return
      recordSource('p2000-province','failure',{startedAt})
      setError(message(error))
    }).finally(()=>{
      if(request.current!==control)return
      request.current=null
      setPending('')
    })
  }
  return {results,pending,error,attempted,load,cancel}
}

export function P2000Panel({enabled,toggle,offline,alerts,status,updated,clock,filter,setFilter,origin,show,attach,active,attaching,province,setProvince,regional,zoomProvince}:{
  enabled:boolean;toggle:()=>void;offline:boolean;alerts:P2000Alert[];status:string;updated:number;clock:number;
  filter:P2000Service|'';setFilter:(filter:P2000Service|'')=>void;origin:Coordinate|null;show:(item:P2000Alert)=>void;
  attach:(item:P2000Alert)=>void;active:Incident|null;attaching:boolean;
  province:P2000Province|'';setProvince:(province:P2000Province|'')=>void;regional:ReturnType<typeof useP2000Province>;
  zoomProvince:()=>void;
}){
  const [visibleRows,setVisibleRows]=useState(25)
  const current=province?regional.results[province]:undefined
  const regionalBusy=!!province&&regional.pending===province
  const rows=alerts.map(alert=>({alert,meters:origin&&alert.position?distance(origin,alert.position):Infinity}))
    .sort((a,b)=>a.meters-b.meters || Date.parse(b.alert.at)-Date.parse(a.alert.at))
  return <div className="form-stack">
    <Notice>{p2000Notice}</Notice>
    <button className="primary" aria-pressed={enabled} onClick={toggle}>{enabled?'P2000-kaartlaag uitzetten':'Toon P2000 op de kaart'}</button>
    <a target="_blank" rel="noreferrer" href={p2000Source}>Zwaailicht.nl · openbare meldingen</a>
    {enabled&&<>
      <label className="field"><span>Provincie</span><select value={province} onChange={event=>{
        setVisibleRows(25)
        const code=event.target.value as P2000Province|''
        regional.cancel()
        setProvince(code)
        if(code&&!regional.results[code])regional.load(code)
      }}>
        <option value="">Heel Nederland</option>
        {Object.entries(p2000Provinces).map(([code,name])=><option key={code} value={code}>{name}</option>)}
      </select></label>
      {province&&<>
        <button disabled={offline||regionalBusy||clock-(regional.attempted[province]??0)<p2000Refresh} onClick={()=>regional.load(province)}>
          {regionalBusy?'Provinciale meldingen ophalen…':'Provinciale meldingen bijwerken'}
        </button>
        {regional.error&&<Notice>Provinciale meldingen konden niet worden bijgewerkt. {regional.error}</Notice>}
        {current&&<p className="help">Provincie opgehaald {dateTime(new Date(current.updated).toISOString())}{clock-current.updated>2*p2000Refresh?' · verouderd':''}.
          {current.coverage==='target'?' De selectie is begrensd op 120 meldingen.':
            current.coverage==='limit'||current.coverage==='partial'?' De bronselectie is onvolledig.':
              ' De bron gaf geen verdere resultaten voor deze regionale zoekopdracht.'}</p>}
        {current&&<button onClick={zoomProvince}>Zoom naar {p2000Provinces[province]}</button>}
        <p className="help">Provinciegrenzen · Kadaster / PDOK</p>
      </>}
      <label className="field"><span>Hulpdienst</span><select value={filter} onChange={event=>{
        setVisibleRows(25)
        setFilter(event.target.value as P2000Service|'')
      }}>
        <option value="">Alle hulpdiensten</option>
        {Object.entries(p2000Services).map(([id,item])=><option key={id} value={id}>{item.name}</option>)}
      </select></label>
      <p className="help">{rows.length} meldingen in de afgelopen 48 uur · {rows.filter(({alert})=>alert.position).length} op de kaart · {origin?'gesorteerd op afstand tot het incident':'nieuwste eerst'}</p>
      {!province&&updated>0&&<p className="help">Landelijk opgehaald {dateTime(new Date(updated).toISOString())}{clock-updated>2*p2000Refresh?' · verouderd':''}</p>}
      {offline?<Notice>Offline. De kaartlaag wordt bijgewerkt zodra er weer verbinding is.</Notice>:status&&<p className="help" aria-live="polite">{status}</p>}
      <p className="help">{active?'Koppelen aan incident '+active.number:'Open een incident om een melding aan het rapport te koppelen.'}</p>
      {rows.slice(0,visibleRows).map(({alert,meters})=><article className="card form-stack" key={alert.id}>
        <strong className="p2000-heading"><P2000Dot alert={alert}/>{p2000Title(alert)}</strong>
        <small>{dateTime(alert.at)}{alert.priority?' · '+alert.priority:''}{Number.isFinite(meters)?' · circa '+displayDistance(meters,'metric'):''}</small>
        <a href={alert.url} target="_blank" rel="noreferrer">Melding op Zwaailicht.nl</a>
        <div className="action-row">
          {alert.position?<button onClick={()=>show(alert)}>Toon op kaart</button>:<span className="help">Kaartpositie onbekend</span>}
          {active&&<button disabled={attaching||offline} onClick={()=>attach(alert)}>Koppel aan incident</button>}
        </div>
      </article>)}
      {rows.length>visibleRows&&<button onClick={()=>setVisibleRows(count=>count+25)}>Meer meldingen tonen</button>}
    </>}
  </div>
}

function P2000Dot({alert}:{alert:P2000Alert}){
  return <span aria-hidden="true" className="p2000-dot" style={{backgroundColor:p2000Services[alert.service].color}}/>
}
export function P2000AlertCard({alert,nearby,select,close,attach,active,attaching,offline,stale}:{
  alert:P2000Alert;nearby:P2000Alert[];select:(alert:P2000Alert)=>void;close:()=>void;
  attach:(alert:P2000Alert)=>void;active:boolean;attaching:boolean;offline:boolean;stale:boolean;
}){
  return <section className="vehicle-card environment-object-card" aria-label="P2000-melding" aria-live="polite">
    <header><P2000Dot alert={alert}/><strong>{p2000Title(alert)}</strong><button className="plain" aria-label="P2000-melding sluiten" onClick={close}><X size={17}/></button></header>
    {nearby.length>1&&<label className="environment-nearby">Meldingen op deze plek<select value={alert.id} onChange={event=>{
      const item=nearby.find(row=>row.id===event.target.value)
      if(item)select(item)
    }}>{nearby.map(row=><option key={row.id} value={row.id}>{dateTime(row.at)} · {p2000Title(row)}</option>)}</select></label>}
    <p>{dateTime(alert.at)}{alert.priority?' · Prioriteit '+alert.priority:''}</p>
    {(offline||stale)&&<p className="help">Laatste bronoverzicht kan verouderd zijn.</p>}
    {alert.position&&<p>Locatie bij benadering · {coordinateLabel(alert.position)}</p>}
    <p><strong>In deze melding genoemd</strong> {alert.units.length?alert.units.join(', '):'Geen eenheden vermeld'}</p>
    <p className="help">{p2000Notice}</p>
    <a href={alert.url} target="_blank" rel="noreferrer">Melding op Zwaailicht.nl</a>
    {active?<p><button disabled={offline||attaching} onClick={()=>attach(alert)}>{attaching?'Brongegevens ophalen…':'Koppel aan incident'}</button></p>:
      <p className="help">Open een incident om deze melding te koppelen.</p>}
  </section>
}

export function P2000Links({items,open,remove,refresh,attaching,offline,writable}:{
  items:P2000Attachment[];open:()=>void;remove:(id:string)=>void;refresh:(alert:P2000Alert)=>void;attaching:boolean;offline:boolean;writable:boolean;
}){
  return <section className="card form-stack">
    <div className="card-heading"><Radio size={17}/><h3>Gekoppelde P2000-alarmeringen</h3></div>
    <p className="help">{p2000Notice}</p>
    <button onClick={open}>P2000-meldingen bekijken</button>
    {items.map(item=><div className="form-stack p2000-attachment" key={item.alert.id}>
      <strong>{p2000Title(item.alert)} · {dateTime(item.alert.at)}</strong>
      <a href={item.alert.url} target="_blank" rel="noreferrer">Gekozen melding op Zwaailicht.nl</a>
      <small>{p2000ContextLabel(item)} · opgeslagen {dateTime(item.at)}</small>
      {item.cluster&&<>
        <a href={item.cluster.url} target="_blank" rel="noreferrer">Broncluster op Zwaailicht.nl</a>
        <details><summary>{item.cluster.alerts.length} van {item.cluster.count} meldingen ontvangen</summary>
          <ul>{item.cluster.alerts.map(alert=><li key={alert.id}><a href={alert.url} target="_blank" rel="noreferrer">Zwaailicht.nl · {dateTime(alert.at)} · {p2000Title(alert)}</a>
            {alert.units.length>0&&<small> · {alert.units.join(', ')}</small>}</li>)}</ul>
        </details>
      </>}
      <details open><summary>{item.units.length} genoemde eenheden, posten of ontvangers</summary>
        {item.units.length?<ul>{item.units.map(unit=><li key={unit.name}>{unit.url?<a href={unit.url} target="_blank" rel="noreferrer">Zwaailicht.nl · {unit.name}</a>:unit.name}
          {unit.services.length>0&&<small> · {unit.services.map(id=>p2000Services[id].name).join(', ')}</small>}</li>)}</ul>:<p className="help">De bron vermeldt geen namen.</p>}
      </details>
      {writable&&<div className="action-row"><button disabled={attaching||offline} onClick={()=>refresh(item.alert)}>Werk brongegevens bij</button>
        <button onClick={()=>remove(item.alert.id)}>Ontkoppelen</button></div>}
    </div>)}
  </section>
}
