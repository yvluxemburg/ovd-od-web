import {expect,test} from '@playwright/test'
import {defaults} from '../../src/config'

const env=globalThis as typeof globalThis & {process?:{env:Record<string,string|undefined>}}
const both=Boolean(env.process?.env.OVD_TEST_OTHER_DIST)
async function writeLegacy(page:import('@playwright/test').Page,data:unknown){
  await page.evaluate(value=>new Promise<void>((resolve,reject)=>{
    const request=indexedDB.open('ovd-od-demo-/ovd-od-web',1)
    request.onerror=()=>reject(request.error)
    request.onupgradeneeded=()=>request.result.createObjectStore('state')
    request.onsuccess=()=>{
      const db=request.result
      const tx=db.transaction('state','readwrite')
      tx.objectStore('state').put(value,'local')
      tx.oncomplete=()=>{db.close();resolve()}
      tx.onabort=()=>{db.close();reject(tx.error)}
    }
  }),data)
}
test('2.0-data wordt in DEV geopend, back-up is expliciet en de productie-PWA blijft apart',async({page,context},testInfo)=>{
  test.skip(!both||testInfo.project.name!=='desktop','Gebruik de twee gebouwde sites voor de isolatieproef.')
  await context.route('https://**',route=>route.abort())
  await page.goto('./')
  const legacy={config:{...defaults,name:'Synthetische 2.0-branding',catalogRevision:2,mapProfiles:[{id:'eigen-test',name:'Testprofiel',steps:[],layers:['bag']}]},
    incidents:[{id:'test-incident',number:'TEST-01',date:'2026-01-01',start:'10:00',type:'incident-0',status:'Open',
      location:[5.2,52.09],address:'Testlocatie',description:'Synthetisch',escalation:'',organizations:'',actions:'',observations:'',decisions:'',concerns:'',
      closed:'',checklist:[],log:[{id:'test-log',at:'2026-01-01T10:00:00Z',category:'Melding',text:'Fictieve nulmeting'}]}],
    mapIncident:{id:'test-incident'},complaints:[{
    id:'test-klacht',type:'Geur',location:[5.2,52.09],address:'Testlocatie',at:'2026-01-01T10:00:00Z',observations:'Synthetisch',checklist:[],
  }]}
  await writeLegacy(page,legacy)
  await page.reload()
  await expect(page.getByText('Synthetische 2.0-branding DEV',{exact:true})).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/ovd-od-web\/sw.js$/)
  const dev=page.url()
  const prod=new URL('/ovd-od-production/',dev).href
  await page.goto(prod)
  await expect(page.getByText('Synthetische 2.0-branding',{exact:true})).toHaveCount(0)
  await expect.poll(()=>page.evaluate(()=>navigator.serviceWorker.controller?.scriptURL)).toMatch(/\/ovd-od-production\/sw.js$/)
  await expect.poll(()=>page.evaluate(()=>caches.keys())).toEqual(expect.arrayContaining([expect.stringMatching(/^ovd3-dev-/),expect.stringMatching(/^ovd3-production-/)]))
  const devManifest=await (await page.request.get(dev+'manifest.webmanifest')).json()
  const prodManifest=await (await page.request.get(prod+'manifest.webmanifest')).json()
  expect(new URL(devManifest.id,dev).href).not.toBe(new URL(prodManifest.id,prod).href)
  await page.getByRole('button',{name:'Beheer',exact:true}).click()
  await page.getByLabel('Back-upbestand kiezen').evaluate((element,content)=>{
    const transfer=new DataTransfer()
    transfer.items.add(new File([content],'synthetisch.json',{type:'application/json'}))
    Object.assign(element,{files:transfer.files})
    element.dispatchEvent(new Event('change',{bubbles:true}))
  },JSON.stringify({format:'ovd-od-local-backup',version:1,data:legacy}))
  await expect(page.getByText('1 incident en 1 klacht in dit bestand.')).toBeVisible()
  await page.getByRole('button',{name:'Back-up toepassen'}).click()
  await expect(page.getByText('Back-up lokaal verwerkt.')).toBeVisible()
  const records=async()=>page.evaluate(async()=>{
    const dbs=await indexedDB.databases()
    return Promise.all(['ovd-od-demo-/ovd-od-web','ovd3-production-local'].map(name=>new Promise<string[]|undefined>((resolve,reject)=>{
      if(!dbs.some(db=>db.name===name)){resolve(undefined);return}
      const open=indexedDB.open(name)
      open.onsuccess=()=>{
        const request=open.result.transaction('state').objectStore('state').get('local')
        request.onsuccess=()=>{
          open.result.close()
          const entry=request.result
          resolve(entry?[entry.config.name,entry.incidents[0]?.log[0]?.text,entry.config.mapProfiles?.[0]?.name]:undefined)
        }
        request.onerror=()=>reject(request.error)
      }
      open.onerror=()=>reject(open.error)
    })))
  })
  expect(await records()).toEqual([
    ['Synthetische 2.0-branding','Fictieve nulmeting','Testprofiel'],
    ['OvD-OD','Fictieve nulmeting',undefined],
  ])
  await context.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await expect(page.getByLabel('Interactieve kaart')).toBeVisible()
  await page.goto(dev,{waitUntil:'domcontentloaded'})
  await expect(page.getByText('Synthetische 2.0-branding DEV',{exact:true})).toBeVisible()
})
test('een beschadigd 2.0-configuratierecord blijft beschermd terwijl de kaart opent',async({page,context},testInfo)=>{
  test.skip(!both||testInfo.project.name!=='desktop','Gebruik de twee gebouwde sites voor de isolatieproef.')
  await context.route('https://**',route=>route.abort())
  await page.goto('./')
  await writeLegacy(page,{config:{version:-1},incidents:[],complaints:[]})
  await page.reload()
  await expect(page.getByLabel('Interactieve kaart')).toBeVisible()
  await page.getByRole('button',{name:'Beheer',exact:true}).click()
  await expect(page.getByText('De bestaande browseropslag kon niet worden gelezen.',{exact:false})).toBeVisible()
  await expect(page.getByRole('button',{name:'Instellingen opslaan'})).toBeDisabled()
  await page.reload()
  await expect(page.getByText('Lokale opslag kon niet worden bevestigd.',{exact:false})).toBeVisible()
})
