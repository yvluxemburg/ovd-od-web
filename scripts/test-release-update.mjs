import assert from 'node:assert/strict'
import {once} from 'node:events'
import {readFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {chromium,expect} from '@playwright/test'
import {createPreview} from './preview.mjs'
import {assertSite,assertTransition} from './validate-release.mjs'

const [candidateDirectory,previousDirectory,devDirectory]=process.argv.slice(2).map(path=>resolve(path))
if(!candidateDirectory||!previousDirectory||!devDirectory)throw Error('Provide candidate, previous fixture and DEV build directories.')
const metadata=async directory=>JSON.parse(await readFile(resolve(directory,'build-info.json'),'utf8'))
const [nextBuild,previousBuild,devBuild]=await Promise.all([candidateDirectory,previousDirectory,devDirectory].map(metadata))
const [candidate,previous]=await Promise.all([assertSite(candidateDirectory,nextBuild.version),assertSite(previousDirectory,previousBuild.version)])
assertTransition(candidate,previous,false,false)
assertTransition(previous,candidate,true,false)
assert.throws(()=>assertTransition({...previous,rollbackCompatibility:previous.rollbackCompatibility+1},candidate,true,false),/Rollback geblokkeerd/)
assert.equal(devBuild.environment,'development')
assert.notEqual(previous.serviceWorker,candidate.serviceWorker)

const prodPath=candidate.basePath, devPath=devBuild.basePath
const routes=new Map([[prodPath,previousDirectory],[devPath,devDirectory]])
let blockCandidate=false
let rejectedRequests=0
const server=createPreview(routes,path=>{
  if(!blockCandidate||path!==prodPath+'manifest.webmanifest')return false
  rejectedRequests++
  return true
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
const origin='http://127.0.0.1:'+server.address().port
const prodUrl=origin+prodPath,devUrl=origin+devPath
let browser

const incidentNote='Synthetische vrijgaveproef'
const logNote='Synthetische waarneming behouden na update en rollback'
async function openInstalled(page,url){
  await page.goto(url,{waitUntil:'domcontentloaded'})
  await expect(page.getByLabel('Interactieve kaart')).toBeVisible()
  await expect.poll(()=>page.evaluate(expected=>{
    return navigator.serviceWorker.getRegistration(expected).then(registration=>
      registration?.scope===expected&&!!navigator.serviceWorker.controller)
  },url),{timeout:20_000}).toBe(true)
}
async function createIncident(page){
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('52.09, 5.12')
  await search.press('Enter')
  await page.getByRole('button',{name:'Incidentlocatie plaatsen',exact:true}).click()
  await page.getByRole('button',{name:'Gebruik geselecteerde locatie'}).click()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('textbox',{name:'Omschrijving',exact:true}).fill(incidentNote)
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:/^Logboek \(/}).click()
  await page.getByLabel('Logboeknotitie').fill(logNote)
  await page.getByRole('button',{name:'Logboekregel toevoegen'}).click()
  await expect(page.getByText(logNote,{exact:true})).toBeVisible()
}
async function assertIncident(page){
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:/^Logboek \(/}).click()
  await expect(page.getByText(logNote,{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Gegevens',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Omschrijving',exact:true})).toHaveValue(incidentNote)
}
const browserBuild=(page,url)=>page.evaluate(async base=>(await fetch(new URL('build-info.json',base))).json(),url)
const workerCache=(page,host)=>page.evaluate(async base=>{
  const registration=await navigator.serviceWorker.getRegistration(base)
  const keys=(await caches.keys()).sort()
  return {keys,waiting:registration?.waiting?.state??null,installing:registration?.installing?.state??null}
},host)
const update=(page,url)=>page.evaluate(async base=>{
  const registration=await navigator.serviceWorker.getRegistration(base)
  await registration.update()
},url)

try{
  browser=await chromium.launch({channel:process.env.OVD_TEST_BROWSER||undefined})
  const context=await browser.newContext({viewport:{width:1366,height:768}})
  await context.route('https://**',route=>route.abort())
  const dev=await context.newPage()
  const first=await context.newPage()
  await openInstalled(dev,devUrl)
  await openInstalled(first,prodUrl)
  await createIncident(first)
  const second=await context.newPage()
  await openInstalled(second,prodUrl)
  await assertIncident(second)
  await expect.poll(()=>browserBuild(second,prodUrl)).toMatchObject({serviceWorker:previous.serviceWorker})

  routes.set(prodPath,candidateDirectory)
  blockCandidate=true
  await update(second,prodUrl)
  await expect.poll(()=>rejectedRequests,{timeout:20_000}).toBeGreaterThan(0)
  await expect.poll(()=>workerCache(second,prodUrl)).toMatchObject({waiting:null,installing:null})
  await expect.poll(()=>browserBuild(second,prodUrl)).toMatchObject({serviceWorker:previous.serviceWorker})
  console.log('Een onvolledige installatie houdt de vorige appversie actief.')

  blockCandidate=false
  await update(second,prodUrl)
  await expect.poll(()=>workerCache(second,prodUrl),{timeout:20_000}).toMatchObject({waiting:'installed'})
  for(const [width,height] of [[390,844],[844,390],[768,1024],[1366,768]]){
    await second.setViewportSize({width,height})
    await expect(second.getByText('Update staat klaar.',{exact:true})).toBeInViewport()
    await expect(second.getByRole('button',{name:'Incidenten',exact:true})).toBeInViewport()
    const map=await second.getByLabel('Interactieve kaart').boundingBox()
    assert.ok(map?.height>0&&map.y+map.height<=height,'Kaart valt buiten het venster bij '+width+' × '+height)
  }
  await first.close()
  await expect.poll(()=>workerCache(second,prodUrl)).toMatchObject({waiting:'installed'})
  await context.setOffline(true)
  await second.getByRole('button',{name:'Informatiebronnen',exact:true}).click()
  await second.getByRole('button',{name:'Juridische kennisbank',exact:true}).click()
  await expect(second.getByRole('searchbox',{name:'Zoek in de kennisbank'})).toBeVisible()
  await expect.poll(()=>browserBuild(second,prodUrl)).toMatchObject({serviceWorker:previous.serviceWorker})
  console.log('De oude versie en een uitgesteld paneel blijven offline bruikbaar zolang een venster open is.')

  await second.close()
  await expect.poll(()=>workerCache(dev,prodUrl),{timeout:20_000}).toMatchObject({
    waiting:null,keys:[devBuild.serviceWorker,candidate.serviceWorker].sort(),
  })
  const updated=await context.newPage()
  await openInstalled(updated,prodUrl)
  await expect.poll(()=>browserBuild(updated,prodUrl)).toMatchObject({serviceWorker:candidate.serviceWorker})
  await assertIncident(updated)
  await expect(updated.getByText('Update staat klaar.',{exact:true})).toHaveCount(0)
  await expect.poll(()=>browserBuild(dev,devUrl)).toMatchObject({serviceWorker:devBuild.serviceWorker})
  console.log('Na het sluiten van het laatste productievenster werkt het nieuwe artifact offline met het bestaande incident en logboek.')

  routes.set(prodPath,previousDirectory)
  await context.setOffline(false)
  await update(updated,prodUrl)
  await expect.poll(()=>workerCache(updated,prodUrl),{timeout:20_000}).toMatchObject({waiting:'installed'})
  await updated.close()
  await expect.poll(()=>workerCache(dev,prodUrl),{timeout:20_000}).toMatchObject({
    waiting:null,keys:[devBuild.serviceWorker,previous.serviceWorker].sort(),
  })
  await context.setOffline(true)
  const restored=await context.newPage()
  await openInstalled(restored,prodUrl)
  await expect.poll(()=>browserBuild(restored,prodUrl)).toMatchObject({serviceWorker:previous.serviceWorker})
  await assertIncident(restored)
  await dev.reload({waitUntil:'domcontentloaded'})
  await expect(dev.getByLabel('Interactieve kaart')).toBeVisible()
  await expect.poll(()=>browserBuild(dev,devUrl)).toMatchObject({serviceWorker:devBuild.serviceWorker})
  console.log('Een compatibele lokale rollback herstelt de vorige versie met behoud van dossier, logboek en DEV-cache.')
}finally{
  await browser?.close()
  await new Promise(resolve=>server.close(resolve))
}
