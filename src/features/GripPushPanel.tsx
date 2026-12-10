import {Bell} from 'lucide-react'
import {useEffect,useState} from 'react'
import {Field,Notice} from '../components/common'
import {message} from '../services/network'
import {createPushToken,decodePushKey,pushApi,pushRequest,pushToken,setPushToken,unregisterPush} from '../services/push'

const provinces=[
  ['20','Groningen'],['21','Fryslân'],['22','Drenthe'],['23','Overijssel'],['24','Flevoland'],['25','Gelderland'],
  ['26','Utrecht'],['27','Noord-Holland'],['28','Zuid-Holland'],['29','Zeeland'],['30','Noord-Brabant'],['31','Limburg'],
] as const

export function GripPushPanel({offline}:{offline:boolean}){
  const [province,setProvince]=useState('26')
  const [level,setLevel]=useState(1)
  const [ready,setReady]=useState<{registration:ServiceWorkerRegistration;key:Uint8Array<ArrayBuffer>;subscription:PushSubscription|null}|null>(null)
  const [active,setActive]=useState(false)
  const [busy,setBusy]=useState(false)
  const [status,setStatus]=useState('')
  const installed=matchMedia('(display-mode: standalone)').matches||(navigator as Navigator&{standalone?:boolean}).standalone
  const appleMobile=/iPad|iPhone|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)
  const supported='PushManager' in window&&'Notification' in window&&'serviceWorker' in navigator
  useEffect(()=>{
    if(!pushApi||offline||!supported)return
    const job=new AbortController()
    void (async()=>{
      const registration=await navigator.serviceWorker.getRegistration()
      if(!registration)throw Error('Open de gepubliceerde PWA en herlaad de pagina om pushmeldingen voor te bereiden.')
      const {publicKey}=await pushRequest<{publicKey:string}>('/configuration',undefined,job.signal)
      const key=decodePushKey(publicKey)
      const subscription=await registration.pushManager.getSubscription()
      const token=pushToken()
      const state=token?await pushRequest<{active:boolean;province?:string;level?:number}>('/status',{token},job.signal):null
      if(!job.signal.aborted){
        if(state?.province)setProvince(state.province)
        if(state?.level)setLevel(state.level)
        setActive(Boolean(state?.active&&subscription))
        setReady({registration,key,subscription})
      }
    })().catch(error=>{if(!job.signal.aborted)setStatus(message(error))})
    return ()=>job.abort()
  },[offline,supported])

  async function activate(){
    if(!ready||busy)return
    setBusy(true);setStatus('')
    try{
      // Start the subscription in the button gesture, before any network request.
      const subscription=ready.subscription??await ready.registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:ready.key})
      setReady({...ready,subscription})
      const token=pushToken()??createPushToken()
      setPushToken(token)
      await pushRequest('/register',{token,province,level,subscription:subscription.toJSON()})
      setActive(true);setStatus('GRIP-meldingen zijn ingesteld voor dit apparaat.')
    }catch(error){setStatus(Notification.permission==='denied'?'Meldingen zijn geblokkeerd in de browser- of apparaatinstellingen.':message(error))}
    finally{setBusy(false)}
  }
  async function stop(){
    setBusy(true)
    try{
      await unregisterPush()
      setActive(false);setStatus('Pushmeldingen zijn uitgezet.')
      if(ready)setReady({...ready,subscription:null})
    }catch(error){setStatus('Volledig afmelden is nog niet gelukt. '+message(error))}
    finally{setBusy(false)}
  }
  async function test(){
    setBusy(true);setStatus('')
    try{await pushRequest('/test',{token:pushToken()});setStatus('Testmelding aangeboden bij de pushservice.')}
    catch(error){setStatus(message(error))}
    finally{setBusy(false)}
  }
  return <section className="card form-stack" aria-label="GRIP-pushmeldingen">
    <div className="card-heading"><Bell size={18}/><h3>GRIP-pushmeldingen</h3></div>
    {!pushApi?<Notice>De achtergrondservice voor pushmeldingen is nog niet aangesloten.</Notice>:
      appleMobile&&!installed?<Notice>Voeg OvD-OD toe aan je beginscherm en open de app vanaf het pictogram om meldingen aan te zetten.</Notice>:
      !supported?<Notice>Deze browser ondersteunt Web Push niet.</Notice>:<>
        <p className="help">Ontvang openbare GRIP-alarmeringen voor een provincie, ook als OvD-OD gesloten is.</p>
        <Field label="Provincie voor pushmeldingen"><select value={province} onChange={event=>setProvince(event.target.value)} disabled={busy}>
          {provinces.map(([id,name])=><option key={id} value={id}>{name}</option>)}
        </select></Field>
        <Field label="Melden vanaf"><select value={level} onChange={event=>setLevel(Number(event.target.value))} disabled={busy}>
          {[1,2,3,4,5].map(value=><option key={value} value={value}>GRIP {value} of hoger</option>)}
        </select></Field>
        <button className="primary" onClick={()=>void activate()} disabled={!ready||busy||offline}>{active?'Meldingsfilter opslaan':'Pushmeldingen aanzetten'}</button>
        {active&&<div className="action-row"><button onClick={()=>void test()} disabled={busy||offline}>Stuur een testmelding</button>
          <button onClick={()=>void stop()} disabled={busy}>Pushmeldingen uitzetten</button></div>}
        {offline&&<Notice>Offline. De instellingen wijzigen vereist een internetverbinding.</Notice>}
        {status&&<p className="help" aria-live="polite">{status}</p>}
      </>}
    <p className="help">De locatie en opschaling komen uit publieke P2000-gegevens. Volledigheid en aflevering zijn afhankelijk van de bron en het apparaat.</p>
    <p className="help">De pushdienst bewaart de provincie, het minimum­niveau en het pushabonnement van dit apparaat.</p>
    <a target="_blank" rel="noreferrer" href="https://zwaailicht.nl/api">Bron Zwaailicht.nl</a>
  </section>
}
