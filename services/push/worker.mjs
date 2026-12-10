import {DurableObject} from 'cloudflare:workers'
import {buildPushPayload} from '@block65/webcrypto-web-push'
import {getGrip,listGripCandidates,provinceNames} from './grip.mjs'

const maximumDevices=100
const tokenPattern=/^[A-Za-z0-9_-]{43}$/
const configured=env=>Boolean(env.VAPID_PUBLIC_KEY&&env.VAPID_PRIVATE_KEY)
const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store'}})

function validKey(value,length){
  if(typeof value!=='string'||value.length>100||!/^[A-Za-z0-9_-]+$/.test(value))return false
  try{return atob(value.replaceAll('-','+').replaceAll('_','/')).length===length}catch{return false}
}
function subscription(value){
  try{
    const url=new URL(value?.endpoint)
    const host=url.hostname
    const allowed=['fcm.googleapis.com','updates.push.services.mozilla.com','push.services.mozilla.com','web.push.apple.com',
      'notify.windows.com','push.microsoft.com'].includes(host)||
      ['.push.apple.com','.notify.windows.com','.push.microsoft.com'].some(domain=>host.endsWith(domain))
    if(!allowed||url.protocol!=='https:'||url.port||url.username||url.password||url.hash||url.pathname==='/'||url.href.length>2048||
      !validKey(value.keys?.p256dh,65)||!validKey(value.keys?.auth,16))return null
    return {endpoint:url.href,expirationTime:null,keys:{auth:value.keys.auth,p256dh:value.keys.p256dh}}
  }catch{return null}
}
async function send(env,sub,message){
  const payload=await buildPushPayload({data:JSON.stringify(message),options:{ttl:600,urgency:'normal'}},sub,{
    subject:env.VAPID_SUBJECT,publicKey:env.VAPID_PUBLIC_KEY,privateKey:env.VAPID_PRIVATE_KEY,
  })
  const response=await fetch(sub.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(6000)})
  await response.body?.cancel()
  return response.status
}

export default {
  async fetch(request,env){
    const path=new URL(request.url).pathname
    if(path==='/health')return json({configured:configured(env)})
    const origin=request.headers.get('Origin')
    if(origin!==env.APP_ORIGIN&&!(env.ALLOW_LOCAL_ORIGIN==='true'&&origin==='http://127.0.0.1:4173'))return json({error:'Origin niet toegestaan.'},403)
    const headers={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers':'Content-Type',Vary:'Origin','Cache-Control':'no-store'}
    const route=async()=>{
      if(request.method==='OPTIONS')return new Response(null,{status:204})
      if(path==='/configuration'&&request.method==='GET'){
        return configured(env)?json({publicKey:env.VAPID_PUBLIC_KEY}):json({error:'Pushdienst is nog niet geconfigureerd.'},503)
      }
      if(request.method!=='POST'||!['/register','/status','/unregister','/test'].includes(path))return json({error:'Onbekende route.'},404)
      if(!configured(env))return json({error:'Pushdienst is nog niet geconfigureerd.'},503)
      if(!request.headers.get('Content-Type')?.startsWith('application/json')||Number(request.headers.get('Content-Length'))>4000){
        return json({error:'Ongeldig aanvraagformaat.'},400)
      }
      const reader=request.body?.getReader()
      if(!reader)return json({error:'Ongeldige aanvraag.'},400)
      const decoder=new TextDecoder()
      let raw='',bytes=0
      try{
        for(;;){
          const {done,value}=await reader.read()
          if(done)break
          bytes+=value.length
          if(bytes>4000){await reader.cancel();return json({error:'Aanvraag te groot.'},413)}
          raw+=decoder.decode(value,{stream:true})
        }
      }finally{reader.releaseLock()}
      const stub=env.SUBSCRIPTIONS.getByName('ovd-grip')
      return stub.fetch('https://push.internal'+path,{method:'POST',body:raw+decoder.decode()})
    }
    let response
    try{response=await route()}catch{response=json({error:'Pushdienst tijdelijk niet bereikbaar.'},503)}
    return new Response(response.body,{status:response.status,headers:{...Object.fromEntries(response.headers),...headers}})
  },
  async scheduled(_event,env){
    if(!configured(env))return
    const response=await env.SUBSCRIPTIONS.getByName('ovd-grip').fetch('https://push.internal/run',{method:'POST'})
    if(!response.ok)throw Error('GRIP-controle tijdelijk mislukt')
  },
}

export class PushStore extends DurableObject {
  constructor(ctx,env){
    super(ctx,env)
    this.sql=ctx.storage.sql
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS devices (
        id TEXT PRIMARY KEY, endpoint TEXT UNIQUE NOT NULL, payload TEXT NOT NULL, province TEXT NOT NULL,
        level INTEGER NOT NULL, started INTEGER NOT NULL, tested INTEGER NOT NULL DEFAULT 0
      );
      CREATE TABLE IF NOT EXISTS scanned (id TEXT PRIMARY KEY, observed INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS alerts (
        id TEXT PRIMARY KEY, cluster TEXT NOT NULL, province TEXT NOT NULL, level INTEGER NOT NULL,
        observed INTEGER NOT NULL, payload TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS deliveries (device TEXT NOT NULL, alert TEXT NOT NULL, PRIMARY KEY(device,alert));
    `)
    this.running=false
  }
  async fetch(request){
    const path=new URL(request.url).pathname
    if(path==='/run'){
      if(this.running)return json({busy:true})
      this.running=true
      try{await this.run(Date.now());return json({ok:true})}
      catch{return json({error:'Bron tijdelijk onbereikbaar.'},503)}
      finally{this.running=false}
    }
    const body=await request.json().catch(()=>null)
    if(typeof body?.token!=='string'||!tokenPattern.test(body.token))return json({error:'Ongeldige toestelcode.'},400)
    const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(body.token))
    const id=Array.from(new Uint8Array(hash),byte=>byte.toString(16).padStart(2,'0')).join('')
    const saved=this.sql.exec('SELECT * FROM devices WHERE id = ?',id).toArray()[0]
    if(path==='/status')return json({active:!!saved,province:saved?.province,level:saved?.level})
    if(path==='/unregister'){
      this.remove(id)
      return json({ok:true})
    }
    if(path==='/register'){
      const sub=subscription(body.subscription)
      if(!sub||!provinceNames.has(body.province)||!Number.isInteger(body.level)||body.level<1||body.level>5){
        return json({error:'Controleer het gekozen gebied, GRIP-niveau en apparaatabonnement.'},400)
      }
      if(this.sql.exec('SELECT id FROM devices WHERE endpoint = ? AND id != ?',sub.endpoint,id).toArray().length){
        return json({error:'Dit apparaatabonnement is al gekoppeld.'},409)
      }
      if(!saved&&this.sql.exec('SELECT COUNT(*) AS count FROM devices').one().count>=maximumDevices){
        return json({error:'De demonstratiedienst heeft het maximale aantal apparaten bereikt.'},429)
      }
      const started=saved&&saved.province===body.province&&saved.level===body.level?saved.started:Date.now()
      this.sql.exec(`INSERT INTO devices(id,endpoint,payload,province,level,started) VALUES(?,?,?,?,?,?)
        ON CONFLICT(id) DO UPDATE SET endpoint=excluded.endpoint,payload=excluded.payload,province=excluded.province,
        level=excluded.level,started=excluded.started`,id,sub.endpoint,JSON.stringify(sub),body.province,body.level,started)
      return json({ok:true})
    }
    if(path==='/test'){
      if(!saved)return json({error:'Meld dit apparaat eerst aan.'},404)
      if(Date.now()-saved.tested<60_000)return json({error:'Wacht één minuut voor een nieuwe testmelding.'},429)
      this.sql.exec('UPDATE devices SET tested = ? WHERE id = ?',Date.now(),id)
      try{
        const code=await send(this.env,JSON.parse(saved.payload),{title:'Testmelding OvD-OD',body:'Pushmeldingen zijn ingeschakeld.',tag:'ovd-grip-test'})
        if(code===404||code===410)this.remove(id)
        if(code===404||code===410)return json({error:'Het pushabonnement is verlopen. Meld dit apparaat opnieuw aan.'},410)
        if(code<200||code>=300)throw Error('Pushservice tijdelijk onbereikbaar')
        return json({ok:true})
      }catch{return json({error:'De testmelding kon niet worden verzonden.'},502)}
    }
    return json({error:'Onbekende route.'},404)
  }
  remove(id){
    this.sql.exec('DELETE FROM deliveries WHERE device = ?',id)
    this.sql.exec('DELETE FROM devices WHERE id = ?',id)
  }
  async run(now){
    const cutoff=now-24*60*60_000
    this.sql.exec('DELETE FROM alerts WHERE observed < ?',cutoff)
    this.sql.exec('DELETE FROM scanned WHERE observed < ?',cutoff)
    this.sql.exec('DELETE FROM deliveries WHERE alert NOT IN (SELECT id FROM alerts)')
    if(!this.sql.exec('SELECT 1 FROM devices LIMIT 1').toArray().length)return
    let failed=false
    try{
      const candidates=(await listGripCandidates(now)).filter(id=>!this.sql.exec('SELECT 1 FROM scanned WHERE id = ?',id).toArray().length)
      for(const id of candidates.slice(0,4)){
        try{
          const item=await getGrip(id,now)
          if(item){
            const previous=this.sql.exec('SELECT MAX(level) AS level FROM alerts WHERE cluster = ? AND province = ?',item.group,item.province).one()
            if(item.level>(previous.level??0)){
              this.sql.exec('INSERT OR IGNORE INTO alerts VALUES(?,?,?,?,?,?)',item.id,item.group,item.province,item.level,item.at,JSON.stringify(item))
            }
          }
          this.sql.exec('INSERT OR IGNORE INTO scanned VALUES(?,?)',id,now)
        }catch{failed=true}
      }
    }catch{failed=true}
    const deliveries=this.sql.exec(`SELECT devices.id AS device,devices.payload AS subscription,alerts.id AS alert,
      alerts.payload AS payload FROM alerts JOIN devices ON devices.province=alerts.province AND devices.level<=alerts.level
      LEFT JOIN deliveries ON deliveries.device=devices.id AND deliveries.alert=alerts.id
      WHERE alerts.observed >= devices.started AND alerts.observed > ? AND deliveries.alert IS NULL
      ORDER BY alerts.observed,devices.id LIMIT 24`,now-30*60_000).toArray()
    // Send in small batches to stay within the worker and push-provider limits.
    for(let i=0;i<deliveries.length;i+=4)await Promise.all(deliveries.slice(i,i+4).map(async row=>{
      const alert=JSON.parse(row.payload)
      try{
        const code=await send(this.env,JSON.parse(row.subscription),{
          title:'P2000 · GRIP '+alert.level+' · '+provinceNames.get(alert.province),
          body:[alert.city,'Openbare alarmering via Zwaailicht.nl'].filter(Boolean).join(' · '),
          tag:'ovd-grip-'+alert.group+'-'+alert.level,alertId:alert.id,sourceUrl:alert.sourceUrl,
        })
        if(code===404||code===410)this.remove(row.device)
        else if(code>=200&&code<300)this.sql.exec('INSERT OR IGNORE INTO deliveries VALUES(?,?)',row.device,row.alert)
        else if(code===400||code===413)this.sql.exec('INSERT OR IGNORE INTO deliveries VALUES(?,?)',row.device,row.alert)
        else failed=true
      }catch{failed=true}
    }))
    if(failed)throw Error('Niet alle bron- of pushverzoeken zijn afgerond')
  }
}
