import {expect,test,type Download,type Page} from '@playwright/test'
import {defaults} from '../../src/config'
import type {Incident,LocalData} from '../../src/storage'
test.beforeEach(async({page})=>{
  // Deterministic browser checks. The public services are verified separately.
  await page.context().route('https://**',route=>route.abort())
  await page.route(/service\.pdok\.nl\/kadaster\/(ruimtelijke-plannen(?:-gepland-landgebruik)?|omgevingswet-planned-land-use)\/wms\/v1_0\?/,route=>route.abort())
  await page.goto('./')
  await expect(page.getByLabel('Interactieve kaart')).toBeVisible()
})
test('historische luchtfoto’s delen hetzelfde kaartbeeld en volgen de scheidslijn',async({page})=>{
  test.setTimeout(60_000)
  const fetched=new Set<string>()
  await page.route(/luchtfotorgb\/wmts\/v1_0\/.*\.jpeg$/,route=>{
    const url=new URL(route.request().url())
    const layer=url.pathname.split('/')[5]
    fetched.add(layer)
    const fill=layer==='2016_ortho25'?'red':'blue'
    return route.fulfill({contentType:'image/svg+xml',headers:{'access-control-allow-origin':'*'},
      body:`<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="${fill}"/></svg>`})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.20')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  await page.getByRole('button',{name:'Luchtfoto’s vergelijken',exact:true}).click()
  await expect(page.getByRole('combobox',{name:'Luchtfoto links'})).toHaveValue('2016')
  await page.getByRole('combobox',{name:'Luchtfoto rechts'}).selectOption('2024')
  expect(fetched.size).toBe(0)
  await page.getByRole('button',{name:'Vergelijken op de kaart',exact:true}).click()
  await expect(page.getByRole('region',{name:'Luchtfotovergelijking',exact:true})).toContainText('Links 2016 · rechts 2024')
  const slider=page.getByRole('slider',{name:'Scheidslijn luchtfoto’s'})
  const pixels=()=>page.getByLabel('Interactieve kaart').evaluate(map=>{
    const colors=(side:string)=>{
      const canvas=map.querySelector<HTMLCanvasElement>('.aerial-'+side+' canvas')
      if(!canvas)return null
      const ctx=canvas.getContext('2d')
      if(!ctx)return null
      const transform=new DOMMatrix(canvas.style.transform).inverse()
      return [.25,.75].map(fraction=>{
        const {x,y}=transform.transformPoint(new DOMPoint(map.clientWidth*fraction,map.clientHeight/2))
        return [...ctx.getImageData(Math.floor(x),Math.floor(y),1,1).data]
      })
    }
    return [colors('left'),colors('right')]
  })
  await expect.poll(pixels,{timeout:15000}).toEqual([[[255,0,0,255],[0,0,0,0]],[[0,0,0,0],[0,0,255,255]]])
  expect([...fetched].sort()).toEqual(['2016_ortho25','2024_ortho25'])
  await slider.press('End')
  await expect(slider).toHaveValue('95')
  await expect.poll(pixels).toEqual([[[255,0,0,255],[255,0,0,255]],[[0,0,0,0],[0,0,0,0]]])
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09000, 5\.20000/)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  const exportEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'Kaartbeeld downloaden',exact:true}).click()
  expect((await exportEvent).suggestedFilename()).toBe('ovd-od-kaart.png')
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await page.getByRole('button',{name:'Luchtfotovergelijking sluiten',exact:true}).click()
  await expect(page.locator('.aerial-left canvas,.aerial-right canvas')).toHaveCount(0)
})
test('hoogteprofiel tekent en bevraagt een afzonderlijke lijn en exporteert bronuitval',async({page},testInfo)=>{
  let requests=0
  await page.route(/actueel-hoogtebestand-nederland\/wms\/v1_0\?/,route=>{
    const url=new URL(route.request().url())
    expect(url.searchParams.get('QUERY_LAYERS')).toBe('dtm_05m')
    if(++requests===2)return route.fulfill({status:503})
    return route.fulfill({json:{type:'FeatureCollection',features:requests===3?[]:[{properties:{value_list:'-2.85'}}]}})
  })
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('52.092, 5.121')
  await search.press('Enter')
  await pinSelection(page)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  await page.getByRole('button',{name:'Hoogteprofiel',exact:true}).click()
  await page.getByRole('button',{name:'Lijn tekenen',exact:true}).click()
  const map=page.getByLabel('Interactieve kaart')
  const box=await map.boundingBox()
  if(!box)throw Error('Kaartvlak ontbreekt')
  const a={x:Math.round(box.width*.30),y:Math.round(box.height*.40)}
  const b={x:a.x+75,y:a.y+12}
  if(testInfo.project.use.hasTouch){
    await map.tap({position:a})
    await map.tap({position:b})
  }else{
    await map.click({position:a})
    await map.click({position:b})
  }
  await page.getByRole('button',{name:'Lijn afronden',exact:true}).click()
  const profile=page.getByRole('region',{name:'Maaiveld langs een lijn'})
  await expect(profile.getByRole('button',{name:'Hoogtes opvragen',exact:true})).toBeVisible()
  expect(requests).toBe(0)
  await profile.getByRole('button',{name:'Hoogtes opvragen',exact:true}).click()
  await expect(profile.getByRole('img',{name:/Grafiek van de maaiveldhoogte/})).toBeVisible()
  await expect(profile).toContainText('1 punt zonder rasterwaarde')
  await expect(profile).toContainText('1 hoogteopvraag mislukt')
  expect(requests).toBeGreaterThan(3)
  expect(requests).toBeLessThanOrEqual(21)
  const file=page.waitForEvent('download')
  await profile.getByRole('button',{name:'Hoogteprofiel downloaden (CSV)'}).click()
  const rows=await downloadedText(await file)
  expect(rows).toContain('"Geen rasterwaarde"')
  expect(rows).toContain('"Opvraag mislukt"')
  expect(rows).toContain('"-2.85"')
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09200, 5\.12100/)
  await profile.getByRole('button',{name:'Profiel wissen'}).click()
  await expect(profile.getByRole('img')).toHaveCount(0)
})
test('een geïmporteerd GPX-spoor levert een profiel voor het gekozen deeltraject',async({page})=>{
  let requests=0
  await page.route(/actueel-hoogtebestand-nederland\/wms\/v1_0\?/,route=>{
    requests++
    return route.fulfill({json:{type:'FeatureCollection',features:[{properties:{value_list:'12.75'}}]}})
  })
  await page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'}).fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  await page.getByText('Lokale kaartbestanden',{exact:true}).click()
  await page.getByLabel('Kies GeoJSON, KML of GPX').evaluate((element,content)=>{
    const transfer=new DataTransfer()
    transfer.items.add(new File([content],'route.gpx',{type:'application/gpx+xml'}))
    Object.assign(element,{files:transfer.files})
    element.dispatchEvent(new Event('change',{bubbles:true}))
  },
    '<gpx version="1.1" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>Testspoor</name>'+
    '<trkseg><trkpt lat="52.093" lon="5.10"/><trkpt lat="52.093" lon="5.10001"/></trkseg>'+
    '<trkseg><trkpt lat="52.092" lon="5.13"><ele>777</ele></trkpt><trkpt lat="52.092" lon="5.131"><ele>778</ele></trkpt></trkseg>'+
    '</trk></gpx>',
  )
  const file=page.getByRole('region',{name:'route.gpx',exact:true})
  const route=file.getByRole('combobox',{name:/Route voor hoogteprofiel/})
  const open=file.getByRole('button',{name:'Gebruik voor hoogteprofiel'})
  await expect(open).toBeDisabled()
  await route.selectOption('0:0')
  await open.click()
  await expect(file.getByRole('alert')).toContainText('10 meter tot 10 kilometer')
  await route.selectOption('0:1')
  await open.click()
  const profile=page.getByRole('region',{name:'Maaiveld langs een lijn'})
  await expect(profile).toContainText('Testspoor · object 1 · deel 2')
  expect(requests).toBe(0)
  await profile.getByRole('button',{name:'Hoogtes opvragen',exact:true}).click()
  await expect(profile).toContainText('Laagste gevonden hoogte 12,75 m NAP')
  const exportEvent=page.waitForEvent('download')
  await profile.getByRole('button',{name:'Hoogteprofiel downloaden (CSV)'}).click()
  const rows=await downloadedText(await exportEvent)
  expect(rows).toContain('"5.13";"52.092"')
  expect(rows).not.toContain('"5.1";"52.093"')
  expect(requests).toBeLessThanOrEqual(21)
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09200, 5\.12100/)
})
test('bevolkingsanalyse toont deelgegevens, zones en een offline incidentmomentopname',async({page,context})=>{
  test.setTimeout(75_000)
  let cbsQueries=0
  await page.route(/vierkantstatistieken100m\/2024\/wfs\/v1_0\?/,route=>{
    const url=new URL(route.request().url())
    cbsQueries++
    if(url.searchParams.get('resultType')==='hits')return route.fulfill({body:'<wfs:FeatureCollection numberMatched="3" numberReturned="0"/>',contentType:'text/xml'})
    const feature=(id:string,inwoners:number)=>({type:'Feature',properties:{crs28992res100m:id,aantalInwoners:inwoners,aantalWoningen:25,aantalPartHuishoudens:20,aantalInwoners0Tot15Jaar:10,aantalInwoners65JaarEnOuder:5}})
    // Two rows instead of three simulates a truncated result, alongside a withheld value.
    return route.fulfill({json:{type:'FeatureCollection',features:[feature('E1360N4550',80),feature('E1359N4549',-99997)]}})
  })
  await page.route(/bag\/ogc\/v2\/collections\/verblijfsobject\/items\?/,route=>route.fulfill({status:503}))
  await page.route('https://rev-portaal.nl/geoserver/wfs?*',route=>{
    const url=new URL(route.request().url())
    if(url.searchParams.get('srsName')==='EPSG:28992')return route.fulfill({json:{type:'FeatureCollection',numberMatched:1,
      features:[{id:'rev-test',properties:{categorie_kwetsbaarheid:'zeerKwetsbaar',meest_kwetsbare_gebruiksfunctie:'onderwijsfunctie'},
        geometry:{type:'Polygon',coordinates:[[[136005,455005],[136025,455005],[136025,455025],[136005,455025],[136005,455005]]]}}]}})
    return route.abort()
  })
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('RD 136000 455000')
  await search.press('Enter')
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Bevolkingsanalyse bij incident'}).click()
  await page.getByLabel('Afstanden in meters').fill('100, 250')
  await page.getByRole('button',{name:'Bevolking berekenen',exact:true}).click()
  const result=page.getByRole('region',{name:'Resultaat bevolkingsanalyse'})
  await expect(result).toContainText('Indicatie uit gepubliceerde deelgegevens')
  await result.getByText('Methode en gegevenskwaliteit',{exact:true}).click()
  await expect(result).toContainText('CBS Onvolledig · BAG Opvraag mislukt · REV Opvraag afgerond')
  await expect(result).toContainText('1 geraakte vierkanten met afgeschermd inwonercijfer')
  await result.getByText('Afzonderlijke afstandszones',{exact:true}).click()
  await expect(result.getByRole('rowheader',{name:'100–250 m'})).toBeVisible()
  await result.getByLabel('Kaartweergave analyse').selectOption('quality')
  await expect(result).toContainText('Groenblauw · gepubliceerde nul')
  const download=page.waitForEvent('download')
  await result.getByRole('button',{name:'CSV voor Excel'}).click()
  expect(await downloadedText(await download)).toContain('Afgeschermde velden')
  await result.getByLabel('Notitie bij momentopname').fill('Synthetische testnotitie')
  await result.getByRole('button',{name:'Vastleggen bij incident'}).click()
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.population?.length).toBe(1)
  expect(cbsQueries).toBe(2)
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:20_000}).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  if(!(await page.getByRole('button',{name:'Bevolkingsanalyse bij incident'}).isVisible())){
    await page.getByRole('button',{name:/OVD-/}).first().click()
  }
  await page.getByRole('button',{name:'Bevolkingsanalyse bij incident'}).click()
  await page.getByLabel('Historische incidentanalyse').selectOption({index:1})
  await expect(result).toContainText('Vastgelegde analyse')
  await expect(page.getByText('Synthetische testnotitie',{exact:true})).toBeVisible()
  expect(cbsQueries).toBe(2)
})
test('omgevingsanalyse vraagt alleen gekozen bronnen op en exporteert overgeslagen bronnen apart',async({page})=>{
  const received:string[]=[]
  const config={...defaults,layers:defaults.layers.map(layer=>({...layer,active:false}))}
  const fixture={type:'FeatureCollection',features:[{
    type:'Feature',properties:{naam:'Synthetische kwetsbare locatie'},geometry:{type:'Point',coordinates:[5.20,52.09]},
  }]}
  await page.route(/rev-portaal\.nl\/geoserver\/wfs\?/,route=>{
    const type=new URL(route.request().url()).searchParams.get('typeNames')??''
    received.push(new URL(route.request().url()).searchParams.get('srsName')==='EPSG:28992'?'REV voor CBS':type)
    return type==='rev_public:kgl_public'?route.fulfill({json:fixture}):route.fulfill({status:403})
  })
  await page.route(/api\.pdok\.nl\/.*\/items\?/,route=>{
    received.push(new URL(route.request().url()).pathname.includes('/verblijfsobject/')?'BAG voor CBS':'PDOK')
    return route.abort()
  })
  await page.route('https://ovp.dresel.systems/**',route=>{received.push('OSM');return route.abort()})
  await restoreLocalData(page,{config,incidents:[],complaints:[]},true)
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.20')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await page.getByText('Bronnen voor analyse kiezen',{exact:true}).click()
  await page.getByRole('checkbox',{name:'Zelf bronnen selecteren'}).check()
  await page.getByRole('button',{name:'Bronselectie wissen'}).click()
  const run=page.getByRole('button',{name:'Omgeving analyseren',exact:true})
  await expect(run).toBeDisabled()
  await page.getByRole('checkbox',{name:'Kwetsbare gebouwen en locaties (REV)',exact:true}).check()
  await page.getByRole('checkbox',{name:'Risicovolle activiteiten (REV)',exact:true}).check()
  await run.click()
  await expect(page.getByText('Synthetische kwetsbare locatie',{exact:true})).toBeVisible({timeout:15000})
  expect(received.sort()).toEqual(['BAG voor CBS','REV voor CBS','rev_public:ev_locatie_activiteiten','rev_public:kgl_public'].sort())
  await expect(page.getByText(/Een deel van de bronnen is bewust overgeslagen/)).toBeVisible()
  await expect(page.getByText('Bron niet beschikbaar',{exact:true})).toHaveCount(1)
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'GeoJSON',exact:true}).click()
  const result=JSON.parse(await downloadedText(await download))
  expect(result.coverage).toEqual(expect.arrayContaining([
    expect.objectContaining({layerId:'vulnerable',coverage:'returned'}),
    expect.objectContaining({layerId:'rev',coverage:'unavailable'}),
    expect.objectContaining({layerId:'buildings',coverage:'skipped'}),
    expect.objectContaining({layerId:'schools',coverage:'skipped'}),
  ]))
})
test('omgevingsbeeld verzamelt bevolking, BAG, grondwater en asbest en logt ze met één knop',async({page})=>{
  const collection=(features:unknown[],extra:Record<string,unknown>={})=>({type:'FeatureCollection',features,...extra})
  const feature=(properties:Record<string,unknown>,coordinates=[5.20,52.09])=>({type:'Feature',properties,geometry:{type:'Point',coordinates}})
  await page.route(/vierkantstatistieken100m\/2024\/wfs\/v1_0\?/,route=>{
    const url=new URL(route.request().url())
    if(url.searchParams.get('resultType')==='hits')return route.fulfill({body:'<wfs:FeatureCollection numberMatched="1"/>',contentType:'text/xml'})
    // RD grid cell containing the selected test point at 52.09, 5.20.
    return route.fulfill({json:collection([{type:'Feature',properties:{crs28992res100m:'E1421N4557',aantalInwoners:40,aantalWoningen:25}}])})
  })
  await page.route(/bag\/ogc\/v2\/collections\/verblijfsobject\/items\?/,route=>{
    const url=new URL(route.request().url())
    const home=feature({identificatie:'bag-1',gebruiksdoel:'woonfunctie,kantoorfunctie',status:'Verblijfsobject in gebruik'})
    const school=feature({identificatie:'bag-2',gebruiksdoel:'onderwijsfunctie',status:'Verblijfsobject in gebruik'})
    if(url.searchParams.has('cursor'))return route.fulfill({json:collection([home,school])})
    const outside=feature({identificatie:'bag-3',gebruiksdoel:'sportfunctie',status:'Verblijfsobject in gebruik'},[5.20,52.11])
    url.searchParams.set('cursor','fixture')
    return route.fulfill({json:collection([home,outside],{links:[{rel:'next',href:url.href}]})})
  })
  await page.route(/geodata-utrecht\.nl\/geoserver\/w01_2_grondwater\/wfs\?/,route=>route.fulfill({
    json:collection([feature({TYPE:'Boringsvrije zone',WINNING:'Synthetische winning'})]),
  }))
  await page.route(/geo\.odu\.nl\/arcgis\/rest\/services\/Hosted\/Asbest\/FeatureServer\/0\/query\?/,route=>route.fulfill({
    json:collection([feature({objectid:1,cat_dak:'1,000000000000000'}),feature({objectid:2,cat_dak:'0'})]),
  }))
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.20')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await page.getByRole('button',{name:/Analyseer en log bij incident/}).click()
  await expect(page.getByRole('heading',{name:'Bevolking',exact:true})).toBeVisible({timeout:20000})
  await expect(page.locator('.environment-population .population-lead strong')).toHaveText('40')
  const bag=page.locator('.environment-item').filter({hasText:'BAG-locaties in gebruik'})
  await expect(bag).toContainText('2 gevonden')
  await expect(bag).toContainText('Onderwijs')
  await expect(bag).toContainText('Kantoor')
  await expect(bag).not.toContainText('Sport')
  await expect(page.getByText('Boringsvrije zone',{exact:true})).toBeVisible()
  await expect(page.getByText('Asbestverdacht',{exact:true})).toBeVisible()
  await expect(page.getByText('Aantal bevestigde asbestdaken onbekend.')).toBeVisible()
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.snapshots?.length).toBe(1)
  const stored=(await localData(page))?.incidents[0]
  expect(stored?.log).toHaveLength(1)
  for(const finding of ['40 geregistreerde inwoners','BAG-locaties in gebruik · 2','Boringsvrije zone 1','Asbestverdacht 1']){
    expect(stored?.log[0].text).toContain(finding)
  }
  expect(stored?.snapshots?.[0].analysis?.population).toMatchObject({status:'available',year:2024})
  const popup=page.waitForEvent('popup')
  await page.getByRole('button',{name:'Omgevingsanalyse afdrukken / PDF'}).click()
  const report=await popup
  await expect(report.locator('pre')).toContainText('40 geregistreerde inwoners')
  await expect(report.locator('pre')).toContainText('Boringsvrije zone 1')
  await expect(report.locator('pre')).toContainText('Brondekking en beperkingen')
  await report.close()
})
test('configureert een analysevoorstel per incidenttype en wijzigt de keuze voor één analyse',async({page})=>{
  test.setTimeout(60_000)
  const at=new Date().toISOString().slice(0,16)
  await page.route(/api\.open-meteo\.com\//,route=>route.fulfill({json:{
    current:{time:at,wind_speed_10m:14,wind_gusts_10m:31,wind_direction_10m:270,temperature_2m:10,precipitation:0,relative_humidity_2m:75},
    hourly:{time:[]},
  }}))
  const empty={type:'FeatureCollection',features:[]}
  await page.route(/rev-portaal\.nl\/geoserver\/wfs\?/,route=>route.fulfill({json:empty}))
  await page.route(/api\.pdok\.nl\/.*\/items\?/,route=>route.fulfill({json:empty}))
  await page.route('https://ovp.dresel.systems/**',route=>route.fulfill({json:{elements:[]}}))
  await page.getByRole('button',{name:'Beheer',exact:true}).click()
  await page.getByText('Bedrijfsbrand',{exact:true}).click()
  await page.getByRole('checkbox',{name:'Eigen analysevoorstel gebruiken'}).check()
  await page.getByRole('spinbutton',{name:'Voorgestelde afstand in meter'}).fill('850')
  await page.getByRole('combobox',{name:'Voorgestelde analysevorm'}).selectOption('upwind')
  await page.getByRole('spinbutton',{name:'Voorgestelde openingshoek'}).fill('42')
  await page.getByRole('button',{name:'Instellingen opslaan'}).click()
  await expect(page.getByText('Configuratie opgeslagen.',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.20')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  const radius=page.getByRole('combobox',{name:'Onderzoeksafstand incident'})
  await expect(radius).toHaveValue('850')
  await expect(page.getByText('Analysevorm · Herkomstsector · bovenwinds · 42°',{exact:true})).toBeVisible()
  await radius.selectOption('250')
  await page.getByRole('button',{name:'Incidentbeeld actualiseren'}).click()
  await expect(page.getByText(/Indicatieve zoeksector.*42°.*250 m/)).toBeVisible({timeout:18000})
  await page.getByRole('button',{name:'Volledige omgevingsanalyse'}).click()
  await page.getByText('Nieuwe analyse instellen',{exact:true}).click()
  await expect(page.getByRole('combobox',{name:'Onderzoeksafstand',exact:true})).toHaveValue('850')
  await expect(page.getByRole('combobox',{name:'Analysevorm',exact:true})).toHaveValue('upwind')
  await expect(page.getByRole('spinbutton',{name:'Openingshoek in graden'})).toHaveValue('42')
})
test('juridische kennisbank blijft doorzoekbaar offline en toont de officiële bron',async({page,context})=>{
  const sources=page.getByRole('button',{name:'Informatiebronnen',exact:true})
  const openKnowledge=page.getByRole('button',{name:'Juridische kennisbank',exact:true})
  const input=page.getByRole('searchbox',{name:'Zoek in de kennisbank'})
  await sources.click()
  await openKnowledge.click()
  await page.getByLabel('Onderwerp').selectOption('Toezicht en handhaving')
  await input.fill('Awb 5:18')
  await expect(page.getByText('1 onderwerp',{exact:true})).toBeVisible()
  const article=page.getByRole('link',{name:'Algemene wet bestuursrecht · Artikel 5:18'})
  await expect(article).toHaveAttribute('href','https://wetten.overheid.nl/BWBR0005537#Hoofdstuk5_Titeldeel5.2_Artikel5:18')
  await expect(page.getByText('Versie bij controle geldig vanaf 10-11-2026')).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:20_000}).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await sources.click()
  await openKnowledge.click()
  await expect(page.getByText('De kennisbank is offline leesbaar.',{exact:false})).toBeVisible()
  await input.fill('ongewone term zonder resultaat')
  await expect(page.getByText('Geen onderwerpen gevonden.',{exact:false})).toBeVisible()
  await input.fill('ongewóon voorval')
  await expect(page.getByRole('link',{name:'Omgevingswet · Afdeling 19.1'})).toBeVisible()
})
test('bronnenoverzicht bewaart geslaagde opvragen en herkent bronuitval',async({page})=>{
  let queries=0
  let failing=false
  await page.route('https://api.pdok.nl/bzk/locatieserver/search/v3_1/**',route=>{
    queries++
    return failing?route.fulfill({status:404,body:''}):route.fulfill({json:{response:{docs:[]}}})
  })
  const sources=page.getByRole('button',{name:'Informatiebronnen',exact:true})
  const dashboard=page.getByRole('region',{name:'Bronstatus in deze sessie'})
  const pdok=dashboard.getByRole('listitem').filter({hasText:'PDOK Locatieserver'})
  await sources.click()
  await expect(pdok).toContainText('Nog niet bevraagd')
  expect(queries).toBe(0)
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('Voorbeeldstraat')
  await search.press('Enter')
  await expect(page.getByText('Geen locaties gevonden in de respons van PDOK.')).toBeVisible()
  const before=queries
  await sources.click()
  await expect(pdok).toContainText('Antwoord ontvangen')
  const received=await pdok.locator('time').getAttribute('datetime')
  expect(received).toBeTruthy()
  expect(queries).toBe(before)

  failing=true
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await search.fill('Teststraat')
  await search.press('Enter')
  await expect(page.getByText('PDOK: Bron gaf HTTP 404.')).toBeVisible()
  await sources.click()
  await expect(pdok).toContainText('Opvraag mislukt')
  await expect(pdok.getByText('Laatst gelukt')).toBeVisible()
  await expect(pdok.locator('time').last()).toHaveAttribute('datetime',received!)
  await expect(dashboard).not.toContainText(/Voorbeeldstraat|Teststraat/)
})
test('bronstatus voor WMS-objectinformatie staat los van de kaarttegels',async({page})=>{
  let failing=false
  await page.route(/kadaster\/bag\/wms\/v2_0\?/,route=>{
    const params=new URL(route.request().url()).searchParams
    if(params.get('REQUEST')!=='GetFeatureInfo')return route.abort()
    return failing?route.fulfill({status:403}):route.fulfill({json:{type:'FeatureCollection',features:[]}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  const layer=page.getByRole('switch',{name:'BAG-panden',exact:true})
  if((await layer.getAttribute('aria-checked'))==='false')await layer.click()
  const tools=page.getByRole('button',{name:'Kaarttools',exact:true})
  await tools.click()
  await page.getByRole('button',{name:'Objectinformatie',exact:true}).click()
  await expect(page.getByText('BAG-panden: geen object in de respons',{exact:true})).toBeVisible()
  const sources=page.getByRole('button',{name:'Informatiebronnen',exact:true})
  await sources.click()
  const group=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Objectinformatie \(/})})
  await group.locator('summary').click()
  const bag=group.getByRole('listitem').filter({hasText:'BAG-panden'})
  await expect(bag).toContainText('Geen treffer in de bevraagde selectie')
  const received=await bag.locator('time').getAttribute('datetime')
  expect(received).toBeTruthy()
  failing=true
  await tools.click()
  await page.getByRole('button',{name:'Objectinformatie',exact:true}).click()
  await expect(page.getByText(/^BAG-panden: objectinformatie onbereikbaar/)).toBeVisible()
  await sources.click()
  await group.locator('summary').click()
  await expect(bag).toContainText('Opvraag mislukt')
  await expect(bag.locator('time').last()).toHaveAttribute('datetime',received!)
})
test('een kaarttik toont bronvelden en bewaart een gekozen object bij het incident',async({page,context},testInfo)=>{
  test.setTimeout(65_000)
  const active=new Set(['bag','parcel','municipal','bgt'])
  const config={...defaults,layers:defaults.layers.map(layer=>({...layer,active:active.has(layer.id)}))}
  await page.route(/kadaster\/(bag|brk-kadastrale-kaart|brk-bestuurlijke-gebieden)\/wms\//,route=>{
    const params=new URL(route.request().url()).searchParams
    if(params.get('REQUEST')!=='GetFeatureInfo')return route.abort()
    const layer=params.get('QUERY_LAYERS')
    if(layer==='Gemeentegebied')return route.fulfill({status:403})
    const properties=layer==='pand'?{bouwjaar:'1982',status:'Pand in gebruik',gebruiksdoel:'woonfunctie',identificatie:'0344100000001111'}:
      {kadastraleGemeenteWaarde:'Utrecht',sectie:'C',perceelnummer:'12',kadastraleGrootteWaarde:'824.0',soortGrootteWaarde:'Vastgesteld'}
    return route.fulfill({json:{type:'FeatureCollection',features:[{type:'Feature',properties,geometry:null}]}})
  })
  await page.route(/\/collections\/wegdeel\/items\?/,route=>route.fulfill({json:{type:'FeatureCollection',features:[{
    type:'Feature',properties:{functie:'fietspad',fysiek_voorkomen:'open verharding'},geometry:{type:'Polygon',coordinates:[
      [[5.12,52.091],[5.122,52.091],[5.122,52.093],[5.12,52.093],[5.12,52.091]],
    ]},
  }]}}))
  await restoreLocalData(page,{config,incidents:[],complaints:[]},true)
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('52.092, 5.121')
  const bgtLoaded=page.waitForResponse(/\/collections\/wegdeel\/items\?/)
  await search.press('Enter')
  await pinSelection(page)
  const map=page.getByLabel('Interactieve kaart')
  const card=page.getByRole('region',{name:'Kaartobjecten',exact:true})
  const tap=async()=>{
    if(testInfo.project.use.hasTouch)await map.tap()
    else await map.click()
  }
  await bgtLoaded
  await expect(async()=>{
    if(await card.isVisible())await card.getByRole('button',{name:'Kaartobjecten sluiten'}).click()
    await tap()
    await expect(card).toContainText('fietspad',{timeout:1200})
  }).toPass({timeout:8000})
  const buildings=card.locator('section').filter({has:page.getByRole('heading',{name:'BAG-panden',exact:true})})
  await expect(buildings).toContainText('Oorspronkelijk bouwjaar')
  await expect(buildings).toContainText('1982')
  await expect(buildings).toContainText('woonfunctie')
  const parcels=card.locator('section').filter({has:page.getByRole('heading',{name:'Kadastrale percelen',exact:true})})
  await expect(parcels).toContainText('Utrecht C 12')
  await expect(parcels).toContainText('824 m²')
  await expect(card).toContainText('Objectinformatie van deze laag is niet beschikbaar.')
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09200, 5\.12100/)
  await expect(card.getByRole('button',{name:/Bewaar bij incident/})).toHaveCount(0)
  await card.getByRole('button',{name:'Kaartobjecten sluiten'}).click()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await tap()
  const save=parcels.getByRole('button',{name:/Bewaar bij incident/})
  await save.click()
  await expect(parcels).toContainText(/Vastgelegd bij incident/)
  await expect(save).toHaveCount(0)
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.mapObjects?.length).toBe(1)
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Logboek (1)',exact:true}).click()
  await expect(page.getByText('Kaartobject vastgelegd · Utrecht C 12 · Kadastrale percelen',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Werkruimte',exact:true}).click()
  await page.getByRole('button',{name:'Kaartobjecten',exact:true}).click()
  const saved=page.getByRole('region',{name:'Vastgelegde kaartobjecten'})
  await saved.getByText('Utrecht C 12 · Kadastrale percelen',{exact:true}).click()
  await expect(saved.getByText('824 m²',{exact:true})).toBeVisible()
})
async function pinSelection(page:Page){
  await page.getByRole('button',{name:'Incidentlocatie plaatsen',exact:true}).click()
  await page.getByRole('button',{name:'Gebruik geselecteerde locatie',exact:true}).click()
}
async function downloadedText(download:Download){
  const decoder=new TextDecoder()
  let text=''
  const stream:AsyncIterable<Uint8Array>=await download.createReadStream()
  for await(const part of stream)text+=decoder.decode(part,{stream:true})
  return text+decoder.decode()
}
async function localData(page:Page):Promise<LocalData|undefined>{
  return page.evaluate(async()=>{
    const name=(await indexedDB.databases()).find(db=>db.name?.startsWith('ovd-od-demo-')||db.name?.endsWith('-local'))?.name
    if(!name)return
    return new Promise<LocalData|undefined>((resolve,reject)=>{
      const request=indexedDB.open(name)
      request.onerror=()=>reject(request.error)
      request.onsuccess=()=>{
        const db=request.result
        if(!db.objectStoreNames.contains('state')){db.close();resolve(undefined);return}
        const get=db.transaction('state').objectStore('state').get('local')
        get.onsuccess=()=>{db.close();resolve(get.result)}
        get.onerror=()=>{db.close();reject(get.error)}
      }
    })
  })
}
test('herstelt kaartinstellingen van vóór het eerste profiel na offline herladen',async({page,context})=>{
  test.setTimeout(60_000)
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  const layers=page.getByRole('button',{name:'Kaartlagen',exact:true})
  await layers.click()
  const background=page.getByLabel('Achtergrondkaart',{exact:true})
  await background.selectOption('osm')
  const quiet=page.getByRole('switch',{name:'Stiltegebieden',exact:true})
  await quiet.click()
  const saved=async()=>await localData(page)
  await expect.poll(async()=> (await saved())?.config.layers.find(layer=>layer.id==='quiet')?.active).toBe(true)
  const before=(await saved())!.config
  await page.getByLabel('Kaartprofiel',{exact:true}).selectOption('kaart-water')
  await page.getByRole('button',{name:'Activeer profiel',exact:true}).click()
  await expect(quiet).not.toBeChecked()
  await expect(page.getByRole('switch',{name:'Waterschapsgrenzen',exact:true})).toBeChecked()
  await page.getByRole('button',{name:'Milieuklachten',exact:true}).click()
  await page.getByRole('button',{name:'Geur',exact:true}).click()
  await layers.click()
  await expect(page.getByRole('switch',{name:'BAG-panden',exact:true})).toBeChecked()
  await expect(page.getByRole('switch',{name:'Waterschapsgrenzen',exact:true})).toBeChecked()
  await background.selectOption('brt')
  const quietRow=page.locator('.layer-row').filter({has:quiet})
  await quietRow.getByRole('button',{name:'Stiltegebieden',exact:true}).click()
  const opacity=quietRow.getByRole('slider')
  await opacity.press('Home')
  await opacity.press('ArrowRight')
  await quietRow.getByRole('button',{name:'Favoriet maken',exact:true}).click()
  await quietRow.getByRole('button',{name:'Laag omhoog',exact:true}).click()
  await expect.poll(async()=> (await saved())?.config.layers.find(layer=>layer.id==='quiet')).toMatchObject({favorite:true,opacity:.05})
  await expect.poll(async()=> (await saved())?.mapProfileRestore?.name).toBe('Geur')

  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  await layers.click()
  const restore=page.getByRole('button',{name:'Vorige kaartinstellingen herstellen',exact:true})
  await restore.click()
  await expect(background).toHaveValue('osm')
  await expect(quiet).toBeChecked()
  await expect(page.getByRole('switch',{name:'BAG-panden',exact:true})).not.toBeChecked()
  await expect(restore).toHaveCount(0)
  const arrangement=(data:LocalData['config'])=>data.layers.map(({id,active,opacity})=>({id,active,opacity}))
  await expect.poll(async()=>{const value=await saved();return value&&arrangement(value.config)}).toEqual(arrangement(before))
  const result=await saved()
  expect(result?.config.layers.find(layer=>layer.id==='quiet')?.favorite).toBe(true)
  expect(result?.mapIncident).toMatchObject({location:[5.121,52.092]})
  expect(result?.mapProfileRestore).toBeUndefined()

  await page.getByLabel('Kaartprofiel',{exact:true}).selectOption('kaart-water')
  await page.getByRole('button',{name:'Activeer profiel',exact:true}).click()
  await page.getByRole('button',{name:'Huidige kaartinstellingen behouden',exact:true}).click()
  await expect(restore).toHaveCount(0)
  await expect(page.getByRole('switch',{name:'Waterschapsgrenzen',exact:true})).toBeChecked()
})
test('lokale kaartbestanden tonen en exporteren GeoJSON KML en GPX zonder upload',async({page,context})=>{
  test.setTimeout(60_000)
  let externalLinks=0
  await page.route('https://kaartbestand.example/**',route=>{
    externalLinks++
    return route.abort()
  })
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('52.092, 5.121')
  await search.press('Enter')
  await pinSelection(page)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  const details=page.locator('details.local-map-files')
  await details.locator('summary').click()
  const input=details.getByLabel('Kies GeoJSON, KML of GPX')
  const layer=page.locator('.local-file-layer')
  const load=(name:string,text:string)=>input.evaluate((element,{name,text})=>{
    const field=element as HTMLInputElement
    const transfer=new DataTransfer()
    transfer.items.add(new File([text],name,{type:'application/octet-stream'}))
    field.files=transfer.files
    field.dispatchEvent(new Event('change',{bubbles:true}))
  },{name,text})

  await load('Meetpunt.geojson','{"type":"Feature","properties":{"name":"Oefenmeetpunt"},"geometry":{"type":"Point","coordinates":[5.121,52.092]}}')
  const geo=details.getByRole('region',{name:'Meetpunt.geojson'})
  await expect(geo).toContainText('1 kaartobject')
  await expect(layer).toHaveCount(1)
  await page.getByRole('button',{name:'Objectinformatie',exact:true}).click()
  await expect(page.getByText('Meetpunt.geojson: Naam Oefenmeetpunt',{exact:true})).toBeVisible()
  await geo.getByRole('checkbox').uncheck()
  await expect(layer).toHaveCount(0)
  await geo.getByRole('checkbox').check()
  await expect(layer).toHaveCount(1)

  await load('Peilpunt.kml',`<kml xmlns="http://www.opengis.net/kml/2.2"><Document>
    <Style id="remote"><IconStyle><Icon><href>https://kaartbestand.example/mark.png</href></Icon></IconStyle></Style>
    <NetworkLink><Link><href>https://kaartbestand.example/nieuw.kml</href></Link></NetworkLink>
    <Placemark><name>Testpeilpunt</name><description><![CDATA[<!DOCTYPE html><b>Peilpunt</b>]]></description>
    <styleUrl>#remote</styleUrl><Point><coordinates>5.121,52.092</coordinates></Point></Placemark>
  </Document></kml>`)
  await expect(details.getByRole('region',{name:'Peilpunt.kml'})).toContainText('1 kaartobject')
  await page.getByRole('button',{name:'Objectinformatie',exact:true}).click()
  await expect(page.getByText(/^Peilpunt\.kml: .*Testpeilpunt/)).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await load('Route.gpx',`<gpx version="1.1" creator="OvD-OD test" xmlns="http://www.topografix.com/GPX/1/1">
    <trk><name>Oefentraject</name><trkseg><trkpt lat="52.092" lon="5.121"><time>2026-01-01T10:00:00Z</time></trkpt>
    <trkpt lat="52.094" lon="5.13"><time>2026-01-01T10:05:00Z</time></trkpt></trkseg></trk></gpx>`)
  const track=details.getByRole('region',{name:'Route.gpx'})
  await expect(track).toContainText('1 kaartobject')
  await expect(layer.first()).toBeVisible()
  const download=page.waitForEvent('download')
  await track.getByRole('button',{name:'Exporteer als GeoJSON'}).click()
  const exported=JSON.parse(await downloadedText(await download))
  expect(exported.features[0]).toMatchObject({properties:{name:'Oefentraject'},geometry:{type:'MultiLineString',coordinates:[[[5.121,52.092],[5.13,52.094]]]}})
  await track.getByRole('button',{name:'Verwijder bestand'}).click()
  await expect(track).toHaveCount(0)
  await expect(layer.first()).toBeVisible()
  await load('Onveilig.kml','<!DOCTYPE kml SYSTEM "https://kaartbestand.example/def"><kml/>')
  await expect(details.getByRole('alert')).toContainText('documenttypedefinitie')
  await expect(details.getByRole('region',{name:'Meetpunt.geojson'})).toBeVisible()
  await expect(details.getByRole('region',{name:'Peilpunt.kml'})).toBeVisible()
  await expect.poll(async()=> (await localData(page))?.mapIncident).toMatchObject({location:[5.121,52.092]})
  expect(externalLinks).toBe(0)
})
test('een kaarttekening is verplaatsbaar en herstelbaar met behoud van de incidentlocatie',async({page},testInfo)=>{
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('52.092, 5.121')
  await search.press('Enter')
  await pinSelection(page)
  const tools=page.getByRole('button',{name:'Kaarttools',exact:true})
  const map=page.getByLabel('Interactieve kaart')
  const touch=!!testInfo.project.use.hasTouch
  const position=(box:{width:number;height:number},offset=0)=>({x:box.width*.38+offset,y:box.height*.42})
  const tap=async(offset=0)=>{
    const box=await map.boundingBox()
    if(!box)throw Error('Kaartvlak ontbreekt.')
    if(touch)await map.tap({position:position(box,offset)})
    else await map.click({position:position(box,offset)})
  }
  const exportMap=async()=>{
    const download=page.waitForEvent('download')
    await page.getByRole('button',{name:'GeoJSON',exact:true}).click()
    return JSON.parse(await downloadedText(await download)).features
  }
  await tools.click()
  await page.getByRole('button',{name:'Markering',exact:true}).click()
  await tap()
  await tools.click()
  const original=await exportMap()
  expect(original).toHaveLength(1)
  expect(original[0].geometry.type).toBe('Point')
  const edit=page.getByRole('button',{name:'Tekening bewerken',exact:true})
  const remove=page.getByRole('button',{name:'Verwijder tekening',exact:true})
  await edit.click()
  await tap()
  await expect(remove).toBeVisible()
  const box=await map.boundingBox()
  if(!box)throw Error('Kaartvlak ontbreekt.')
  const origin=position(box)
  const move=48
  const x=box.x+origin.x,y=box.y+origin.y
  if(touch){
    const cdp=await page.context().newCDPSession(page)
    try{
      await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
      for(const delta of [12,24,36,move])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+delta,y}]})
      await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
    }finally{await cdp.detach()}
  }else{
    await page.mouse.move(x,y)
    await page.mouse.down()
    await page.mouse.move(x+move,y,{steps:4})
    await page.mouse.up()
  }
  await page.getByRole('button',{name:'Klaar',exact:true}).click()
  await tools.click()
  const shifted=await exportMap()
  expect(shifted).toHaveLength(1)
  expect(shifted[0].geometry.coordinates[0]).toBeGreaterThan(original[0].geometry.coordinates[0])
  const undo=page.getByRole('button',{name:'Ongedaan maken',exact:true})
  const redo=page.getByRole('button',{name:'Opnieuw uitvoeren',exact:true})
  await undo.click()
  expect(await exportMap()).toEqual(original)
  await redo.click()
  expect(await exportMap()).toEqual(shifted)
  await edit.click()
  await tap(move)
  await remove.click()
  await page.getByRole('button',{name:'Klaar',exact:true}).click()
  await tools.click()
  expect(await exportMap()).toEqual([])
  await undo.click()
  expect(await exportMap()).toEqual(shifted)
  await page.getByRole('button',{name:'Wis tekeningen',exact:true}).click()
  expect(await exportMap()).toEqual([])
  await undo.click()
  expect(await exportMap()).toEqual(shifted)
  await expect.poll(async()=> (await localData(page))?.mapIncident).toMatchObject({location:[5.121,52.092]})
})
test('geïmporteerd zoekgebied bepaalt de resultaten en exportgrens rond de vaste incidentlocatie',async({page},testInfo)=>{
  test.setTimeout(90_000)
  const config={...defaults,layers:defaults.layers.map(layer=>({...layer,active:false,
    analysisType:layer.id==='vulnerable'?layer.analysisType:undefined,
  }))}
  await restoreLocalData(page,{config,incidents:[],complaints:[]},true)
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await page.route('https://ovp.dresel.systems/**',route=>route.fulfill({status:404}))
  let queries=0
  await page.route('https://rev-portaal.nl/geoserver/wfs?**',route=>{
    ++queries
    const feature=(naam:string,coordinates:number[])=>({type:'Feature',properties:{naam},geometry:{type:'Point',coordinates}})
    return route.fulfill({json:{type:'FeatureCollection',features:[
      feature('Oefenpunt binnen begrenzing',[5.121,52.092]),feature('Oefenpunt buiten begrenzing',[5.129,52.098]),
      feature('Oefenpunt in gat',[5.1225,52.0925]),feature('Oefenpunt in tweede deel',[5.141,52.092]),
    ]}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  const details=page.locator('details.local-map-files')
  await details.locator('summary').click()
  const outline=[[5.12,52.09],[5.13,52.09],[5.12,52.10],[5.12,52.09]]
  const hole=[[5.122,52.092],[5.124,52.092],[5.122,52.094],[5.122,52.092]]
  const other=[[5.14,52.09],[5.15,52.09],[5.14,52.10],[5.14,52.09]]
  const geometry={type:'MultiPolygon',coordinates:[[outline,hole],[other]]}
  const polygon=(name:string,coordinates:number[][])=>({type:'Feature',properties:{name},geometry:{type:'Polygon',coordinates:[coordinates]}})
  const data={type:'FeatureCollection',features:[
    polygon('Te ver weg',[[6,53],[6.01,53],[6,53.01],[6,53]]),{type:'Feature',properties:{name:'Onderzoeksvak'},geometry},
  ]}
  await details.getByLabel('Kies GeoJSON, KML of GPX').evaluate((element,content)=>{
    const field=element as HTMLInputElement
    const transfer=new DataTransfer()
    transfer.items.add(new File([content],'Oefenvlakken.geojson',{type:'application/json'}))
    field.files=transfer.files
    field.dispatchEvent(new Event('change',{bubbles:true}))
  },JSON.stringify(data))
  const use=details.getByRole('button',{name:'Gebruik als zoekgebied'})
  await use.click()
  await expect(details.getByRole('alert')).toContainText('binnen 20 km van de incidentlocatie')
  await details.getByLabel('Vlak voor omgevingsanalyse').selectOption({label:'Onderzoeksvak · object 2'})
  await use.click()
  await expect(page.getByText('Zoekgebied uit kaartbestand · Oefenvlakken.geojson · Onderzoeksvak')).toBeVisible()
  expect(queries).toBe(0)
  await page.getByRole('button',{name:'Omgeving analyseren',exact:true}).click()
  await expect(page.getByText('Oefenpunt binnen begrenzing',{exact:true})).toBeVisible({timeout:20000})
  await expect(page.getByRole('button',{name:'Analyse bewaren bij incident'})).toHaveCount(0)
  const event=page.waitForEvent('download')
  await page.getByRole('button',{name:'GeoJSON',exact:true}).click()
  const result=JSON.parse(await downloadedText(await event))
  expect(result.features[0]).toMatchObject({geometry,properties:{distanceFrom:[5.121,52.092]}})
  const names=result.features.map((feature:{properties:{name?:string}})=>feature.properties.name)
  expect(names).not.toContain('Oefenpunt in gat')
  expect(names).not.toContain('Oefenpunt buiten begrenzing')
  expect(names).toContain('Oefenpunt in tweede deel')
  const startEditing=async()=>{
    await page.getByText('Nieuwe analyse instellen',{exact:true}).click()
    await page.getByRole('button',{name:'Zoekgebied bewerken',exact:true}).click()
    await expect(page.getByRole('button',{name:'Zoekgebied opslaan'})).toBeVisible()
  }
  const moveCorner=async()=>{
    const canvas=page.locator('.research-edit-layer canvas')
    await expect.poll(()=>canvas.evaluate(node=>{
      const screen=node as HTMLCanvasElement
      const pixels=screen.getContext('2d')?.getImageData(0,0,screen.width,screen.height).data
      return !!pixels?.some((value,i)=>i%4===0&&value===207&&pixels[i+1]===52&&pixels[i+2]===111&&pixels[i+3]===255)
    })).toBe(true)
    const corner=await canvas.evaluate(node=>{
      const screen=node as HTMLCanvasElement
      const ctx=screen.getContext('2d')!
      const {data}=ctx.getImageData(0,0,screen.width,screen.height)
      const index=data.findIndex((value,i)=>i%4===0&&value===207&&data[i+1]===52&&data[i+2]===111&&data[i+3]===255)/4
      if(index<0)throw Error('Hoekpunten ontbreken.')
      const point=new DOMMatrix(screen.style.transform).transformPoint(new DOMPoint(index%screen.width,Math.floor(index/screen.width)+3))
      const frame=screen.closest('.ol-viewport')!.getBoundingClientRect()
      return {x:point.x+frame.left,y:point.y+frame.top}
    })
    if(testInfo.project.use.hasTouch){
      const cdp=await page.context().newCDPSession(page)
      try{
        await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[corner]})
        for(const offset of [7,14,21])await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:corner.x+offset,y:corner.y+offset}]})
        await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
      }finally{await cdp.detach()}
    }else{
      await page.mouse.move(corner.x,corner.y)
      await page.mouse.down()
      await page.mouse.move(corner.x+21,corner.y+21,{steps:5})
      await page.mouse.up()
    }
  }
  const beforeEdit=queries
  await startEditing()
  await moveCorner()
  await page.getByRole('button',{name:'Bewerken annuleren'}).click()
  await expect(page.getByText('Oefenpunt binnen begrenzing',{exact:true})).toBeVisible()
  expect(queries).toBe(beforeEdit)
  await startEditing()
  await moveCorner()
  await page.getByRole('button',{name:'Zoekgebied opslaan'}).click()
  await expect(page.getByRole('status')).toContainText('Zoekgebied aangepast')
  await expect(page.getByRole('button',{name:'GeoJSON',exact:true})).toHaveCount(0)
  expect(queries).toBe(beforeEdit)
  await page.getByRole('button',{name:'Omgeving analyseren',exact:true}).click()
  const updatedEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'GeoJSON',exact:true}).click()
  const updated=JSON.parse(await downloadedText(await updatedEvent)).features[0].geometry
  const round=(value:number[][][][])=>value.map(poly=>poly.map(line=>line.map(point=>point.map(number=>Number(number.toFixed(7))))))
  expect(updated.type).toBe('MultiPolygon')
  expect(round(updated.coordinates)).not.toEqual(geometry.coordinates)
  expect(round(updated.coordinates)[0][1]).toEqual(hole)
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09200, 5\.12100/)
})
test('getekend zoekgebied selecteert binnen de grens en bewaart de grens in een bronmomentopname',async({page},testInfo)=>{
  test.setTimeout(65_000)
  const config={...defaults,
    layers:defaults.layers.map(layer=>({...layer,active:false,
      analysisType:['vulnerable','rev'].includes(layer.id)?layer.analysisType:undefined,
    })),
    incidentTypes:defaults.incidentTypes.map(profile=>({...profile,layers:[]})),
  }
  await restoreLocalData(page,{config,incidents:[],complaints:[]},true)
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  const empty={type:'FeatureCollection',features:[]}
  await page.route('https://ovp.dresel.systems/**',route=>route.fulfill({status:404,body:''}))
  let queriedBounds:number[]=[]
  await page.route('https://rev-portaal.nl/geoserver/wfs?**',route=>{
    const params=new URL(route.request().url()).searchParams
    if(params.get('typeNames')!=='rev_public:kgl_public'||params.get('count')!=='250')return route.fulfill({json:empty})
    queriedBounds=(params.get('bbox')??'').split(',').slice(0,4).map(Number)
    const [west,south,east,north]=queriedBounds
    const object=(name:string,fraction:number)=>({type:'Feature',properties:{naam:name},geometry:{type:'Point',
      coordinates:[west+fraction*(east-west),south+fraction*(north-south)]}})
    return route.fulfill({json:{type:'FeatureCollection',features:[object('Voorbeeld binnen het vlak',.25),object('Voorbeeld buiten het vlak',.8)]}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.12')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  const incidents=page.getByRole('button',{name:'Incidenten',exact:true})
  const environment=page.getByRole('button',{name:'Omgevingsanalyse',exact:true})
  await incidents.click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await environment.click()
  await page.getByRole('combobox',{name:'Analysevorm',exact:true}).selectOption('polygon')
  await page.getByRole('button',{name:'Teken zoekgebied op kaart'}).click()
  const close=page.getByRole('button',{name:'Paneel sluiten',exact:true})
  if(await close.isVisible())await close.click()
  const map=page.getByLabel('Interactieve kaart')
  const box=await map.boundingBox()
  if(!box)throw Error('Kaartvlak ontbreekt.')
  const add=async(x:number,y:number)=>{
    const position={x:box.width*x,y:box.height*y}
    if(testInfo.project.use.hasTouch)await map.tap({position})
    else await map.click({position})
  }
  await add(.31,.38)
  await add(.31,.63)
  await add(.67,.63)
  await add(.31,.38)
  await expect(page.getByRole('combobox',{name:'Analysevorm',exact:true})).toHaveValue('polygon')
  await expect(page.getByText(/^Zoekgebied op de kaart ·/)).toBeVisible()
  await page.getByRole('button',{name:'Omgeving analyseren',exact:true}).click()
  await expect(page.getByText('Voorbeeld binnen het vlak',{exact:true})).toBeVisible({timeout:20000})
  await expect(page.getByText('Voorbeeld buiten het vlak',{exact:true})).toHaveCount(0)
  await expect(page.getByText('Voor sommige categorieën ontbreken gegevens of zijn er maar gedeeltelijke resultaten.')).toBeVisible()
  await page.getByText('Brondekking en beperkingen',{exact:true}).click()
  await expect(page.getByText(/OpenStreetMap kon niet worden bevraagd/).first()).toBeVisible()
  const exportEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'GeoJSON',exact:true}).click()
  const exported=JSON.parse(await downloadedText(await exportEvent))
  const area=exported.features[0]
  expect(area).toMatchObject({geometry:{type:'Polygon'},properties:{kind:'Onderzoeksgebied',distanceFrom:[5.12,52.09]}})
  expect(area.geometry.coordinates[0]).toHaveLength(4)
  const outline=area.geometry.coordinates[0] as number[][]
  expect(queriedBounds).toEqual([Math.min(...outline.map(p=>p[0])),Math.min(...outline.map(p=>p[1])),
    Math.max(...outline.map(p=>p[0])),Math.max(...outline.map(p=>p[1]))])
  expect(exported.features.map((feature:{properties:{name?:string}})=>feature.properties.name)).not.toContain('Voorbeeld buiten het vlak')
  const saveAnalysis=page.getByRole('button',{name:'Analyse bewaren bij incident'})
  await saveAnalysis.click()
  await expect(page.getByText('Analyse staat bij Werkruimte → Momentopnamen van dit incident.')).toBeVisible()
  await expect(saveAnalysis).toHaveCount(0)
  await incidents.click()
  await page.getByRole('button',{name:'Logboek (1)',exact:true}).click()
  await expect(page.getByText(/Bronmomentopname vastgelegd · Omgevingsanalyse/)).toBeVisible()
  await page.getByRole('button',{name:'Werkruimte',exact:true}).click()
  await page.getByRole('button',{name:'Momentopnamen',exact:true}).click()
  await expect(page.getByLabel('Opgeslagen momentopname').locator('option')).toHaveCount(1)
  const snapshotEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'Momentopname GeoJSON'}).click()
  const snapshot=JSON.parse(await downloadedText(await snapshotEvent))
  expect(snapshot.features.find((feature:{properties:{kind:string}})=>feature.properties.kind==='Onderzoeksgebied').geometry).toEqual(area.geometry)
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09000, 5\.12000/)
})
test('geïmporteerde vlakken leveren een exporteerbare overlap en een nieuw zoekgebied',async({page})=>{
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  const files=page.locator('details.local-map-files')
  await files.locator('summary').click()
  const rect=(west:number,south:number,east:number,north:number)=>[[west,south],[east,south],[east,north],[west,north],[west,south]]
  const items={type:'FeatureCollection',features:[
    {type:'Feature',properties:{name:'Oefencontour A'},geometry:{type:'Polygon',coordinates:[
      rect(5.120,52.090,5.127,52.097),rect(5.123,52.092,5.124,52.093)]}},
    {type:'Feature',properties:{name:'Oefencontour B'},geometry:{type:'Polygon',coordinates:[rect(5.122,52.091,5.129,52.099)]}},
  ]}
  await files.getByLabel('Kies GeoJSON, KML of GPX').evaluate((element,content)=>{
    const input=element as HTMLInputElement
    const transfer=new DataTransfer()
    transfer.items.add(new File([content],'Oefening.geojson',{type:'application/json'}))
    input.files=transfer.files
    input.dispatchEvent(new Event('change',{bubbles:true}))
  },JSON.stringify(items))
  await page.getByText('Gebiedsoverlap',{exact:true}).click()
  await page.getByLabel('Eerste gebied').selectOption({label:'Oefening.geojson · Oefencontour A'})
  await page.getByLabel('Tweede gebied').selectOption({label:'Oefening.geojson · Oefencontour A'})
  await expect(page.getByRole('button',{name:'Overlap berekenen'})).toBeDisabled()
  await page.getByLabel('Tweede gebied').selectOption({label:'Oefening.geojson · Oefencontour B'})
  await page.getByRole('button',{name:'Overlap berekenen'}).click()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Overlap als GeoJSON'}).click()
  const exported=JSON.parse(await downloadedText(await download))
  expect(exported.features[0].geometry.coordinates[0]).toHaveLength(2)
  expect(exported.features[0].properties.oppervlakte_m2).toBeGreaterThan(1)
  await page.getByRole('button',{name:'Gebruik overlap als zoekgebied'}).click()
  await expect(page.getByRole('combobox',{name:'Analysevorm'})).toHaveValue('polygon')
  await expect(page.getByText(/^Overlap · Oefening.geojson · Oefencontour A en /)).toBeVisible()
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title',/52\.09200, 5\.12100/)
})
test('ruimtelijke objectselectie vindt raakvlakken en exporteert zonder bronverzoeken',async({page})=>{
  await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  const files=page.locator('details.local-map-files')
  await files.locator('summary').click()
  const items={type:'FeatureCollection',features:[
    {type:'Feature',properties:{name:'Selectievlak'},geometry:{type:'Polygon',coordinates:[
      [[5.120,52.090],[5.127,52.090],[5.127,52.097],[5.120,52.097],[5.120,52.090]]]}},
    {type:'Feature',properties:{name:'Oefenpunt binnen'},geometry:{type:'Point',coordinates:[5.123,52.095]}},
    {type:'Feature',properties:{name:'Oefenpunt buiten'},geometry:{type:'Point',coordinates:[5.135,52.098]}},
    {type:'Feature',properties:{name:'Oefenlijn raakt'},geometry:{type:'LineString',coordinates:[[5.119,52.095],[5.122,52.095]]}},
  ]}
  await files.getByLabel('Kies GeoJSON, KML of GPX').evaluate((element,content)=>{
    const input=element as HTMLInputElement
    const transfer=new DataTransfer()
    transfer.items.add(new File([content],'Selectie.geojson',{type:'application/json'}))
    input.files=transfer.files
    input.dispatchEvent(new Event('change',{bubbles:true}))
  },JSON.stringify(items))
  await page.getByText('Objecten selecteren in een gebied',{exact:true}).click()
  const tool=page.locator('details').filter({has:page.getByText('Objecten selecteren in een gebied',{exact:true})})
  await tool.getByLabel('Selectiegebied').selectOption({label:'Selectie.geojson · Selectievlak'})
  const spatialRequests:string[]=[]
  page.on('request',request=>{if(/(?:\/wfs|\/items|\/query)\b/.test(request.url()))spatialRequests.push(request.url())})
  await tool.getByRole('button',{name:'Selecteer kaartobjecten'}).click()
  await expect(tool.getByRole('status')).toContainText('3 objecten geselecteerd')
  await expect(page.locator('.spatial-selection-layer canvas')).toBeVisible()
  const download=page.waitForEvent('download')
  await tool.getByRole('button',{name:'Objectselectie als GeoJSON'}).click()
  const exported=JSON.parse(await downloadedText(await download))
  expect(exported.features.map((feature:{properties:{naam?:string}})=>feature.properties.naam).filter(Boolean).sort()).toEqual(
    ['Oefenlijn raakt','Oefenpunt binnen','Selectievlak'],
  )
  expect(spatialRequests).toEqual([])
  await tool.getByRole('button',{name:'Selectie wissen'}).click()
  await expect(tool.getByRole('status')).toHaveCount(0)
})
test('een bestaand cirkelgebied is vanuit Gebieden als zoekgebied beschikbaar',async({page})=>{
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.12')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Aandachtsgebieden',exact:true}).click()
  await page.getByRole('button',{name:'Aandachtsgebied toevoegen',exact:true}).click()
  await page.getByRole('button',{name:'Gebied 1 als zoekgebied gebruiken',exact:true}).click()
  await expect(page.getByRole('combobox',{name:'Analysevorm',exact:true})).toHaveValue('polygon')
  await expect(page.getByText(/^Zoekgebied op de kaart ·/)).toBeVisible()
  await expect(page.getByRole('button',{name:'Omgeving analyseren',exact:true})).toBeEnabled()
})
async function restoreLocalData(page:Page,data:LocalData,replaceConfig=false){
  await page.getByRole('button',{name:'Beheer',exact:true}).click()
  await page.getByLabel('Back-upbestand kiezen').evaluate((element,content)=>{
    const transfer=new DataTransfer()
    transfer.items.add(new File([content],'synthetisch.json',{type:'application/json'}))
    Object.assign(element,{files:transfer.files})
    element.dispatchEvent(new Event('change',{bubbles:true}))
  },JSON.stringify({format:'ovd-od-local-backup',version:1,data}))
  if(replaceConfig)await page.getByRole('checkbox',{name:'Ook instellingen vervangen',exact:true}).check()
  await page.getByRole('button',{name:'Back-up toepassen'}).click()
  await expect(page.getByText('Back-up lokaal verwerkt.')).toBeVisible()
}
test('incidentsjabloon gebruikt het huidige profiel en begint offline met een leeg dossier en een nieuwe kaartlocatie',async({page,context})=>{
  const at='2026-03-01T10:00:00.000Z'
  const source:Incident={id:'sjabloon-bron',number:'TEST-SJABLOON',date:'2026-03-01',start:'10:00',type:'incident-3',
    location:[5.07,52.1],address:'Oud oefenadres',description:'Oude dossierbeschrijving',status:'Afgesloten',closed:at,archivedAt:at,
    escalation:'Oude opschaling',organizations:'Oude organisatie',actions:'Oude handeling',observations:'Oude waarneming',
    decisions:'Oude beslissing',concerns:'Oud aandachtspunt',checklist:['Controlepunt voor oefeningen'],
    log:[{id:'oud-log',at,category:'Actie',text:'Oude logregel'}],handover:{text:'Oude overdracht',generatedAt:at,updatedAt:at}}
  const active:Incident={...source,id:'ander-incident',number:'TEST-ACTIEF',type:'incident-0',status:'Open',closed:'',archivedAt:undefined,
    location:[5.21,52.19],address:'Actief oefenadres',description:'Een apart actief dossier',checklist:[],log:[]}
  const config={...defaults,incidentTypes:defaults.incidentTypes.map(profile=>profile.id===source.type?
    {...profile,steps:['Controlepunt voor oefeningen'],layers:['quiet']}:profile),
    layers:defaults.layers.map(layer=>layer.id==='quiet'?{...layer,active:false}:layer)}
  await restoreLocalData(page,{config,incidents:[source,active],complaints:[]},true)
  const incidents=page.getByRole('button',{name:'Incidenten',exact:true})
  const description=page.getByRole('textbox',{name:'Omschrijving',exact:true})
  const openTemplate=async()=>{
    await page.getByText('Dossierbeheer',{exact:true}).click()
    await page.getByRole('button',{name:'Gebruik als sjabloon'}).click()
  }
  await incidents.click()
  await page.getByRole('button',{name:/TEST-ACTIEF/}).click()
  await openTemplate()
  await page.getByRole('button',{name:'Concept annuleren'}).click()
  const pin=page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})
  await expect(pin).toHaveAttribute('title',/Incidentlocatie · 52\.19000, 5\.21000/)
  await page.getByRole('button',{name:'Alle incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Archief (1)',exact:true}).click()
  await page.getByRole('button',{name:/TEST-SJABLOON/}).click()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await openTemplate()
  await expect(page.getByRole('heading',{name:'Nieuw incident vanuit sjabloon'})).toBeVisible()
  await expect(page.getByRole('combobox',{name:'Incidenttype',exact:true})).toHaveValue('incident-3')
  await expect(page.getByLabel('Adres',{exact:true})).toBeEmpty()
  await expect(description).toBeEmpty()
  await expect(page.getByLabel('Datum',{exact:true})).not.toHaveValue(source.date)
  const register=page.getByRole('button',{name:'Incident registreren'})
  await expect(register).toBeDisabled()
  await page.getByText('Checklist voor het nieuwe incident',{exact:true}).click()
  await expect(page.getByText('Controlepunt voor oefeningen',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Kies locatie op de kaart',exact:true}).click()
  const useLocation=page.getByRole('button',{name:'Gebruik geselecteerde locatie',exact:true})
  await expect(useLocation).toHaveCount(0)
  const search=page.getByLabel('Zoek adres, postcode of coördinaten')
  await search.fill('52.25, 5.31')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await useLocation.click()
  await expect(register).toBeEnabled()
  await expect(pin).toHaveAttribute('title',/Conceptlocatie · 52\.25000, 5\.31000/)
  await description.fill('Nieuwe oefenregistratie')
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await incidents.click()
  await expect(description).toHaveValue('Nieuwe oefenregistratie')
  await expect.poll(async()=>(await localData(page))?.mapIncident).toEqual({id:active.id})
  expect((await localData(page))?.config.layers.find(layer=>layer.id==='quiet')?.active).toBe(false)
  await register.click()
  await expect(pin).toHaveAttribute('title',/Incidentlocatie · 52\.25000, 5\.31000/)
  await page.getByRole('button',{name:'Gegevens',exact:true}).click()
  await expect(page.getByRole('combobox',{name:'Status',exact:true})).toHaveValue('Open')
  await expect(page.getByRole('checkbox',{name:'Controlepunt voor oefeningen'})).not.toBeChecked()
  await expect(page.getByRole('button',{name:'Logboek (0)',exact:true})).toBeVisible()
  const expected={type:source.type,status:'Open',location:[5.31,52.25],description:'Nieuwe oefenregistratie',checklist:[],log:[],
    organizations:'',actions:'',observations:'',decisions:'',concerns:''}
  await expect.poll(async()=>(await localData(page))?.incidents[0]).toMatchObject(expected)
  const stored=await localData(page)
  expect(stored?.incidents.find(incident=>incident.id===source.id)).toEqual(source)
  expect(stored?.incidents[0].handover).toBeUndefined()
  expect(stored?.incidents[0].archivedAt).toBeUndefined()
  expect(stored?.config.layers.find(layer=>layer.id==='quiet')?.active).toBe(true)
  await page.reload()
  expect(await page.evaluate(()=>fetch('build-info.json?template-offline='+Date.now(),{cache:'no-store'}).then(()=>true,()=>false))).toBe(false)
  await incidents.click()
  await page.getByRole('button',{name:'Gegevens',exact:true}).click()
  await expect(description).toHaveValue('Nieuwe oefenregistratie')
})
test('incident verwijderen bevestigt het dossier en bewaart de overige dossiers na offline herladen',async({page,context})=>{
  test.setTimeout(60_000)
  const active:Incident={id:'test-wis',number:'TEST-WIS',date:'2026-03-01',start:'10:00',type:'incident-0',
    location:[5.12,52.09],address:'Testkade',description:'Oefendossier',status:'Open',closed:'',
    escalation:'',organizations:'',actions:'',observations:'',decisions:'',concerns:'',checklist:[],
    log:[{id:'melding',at:'2026-03-01T10:00:00.000Z',category:'Melding',text:'Synthetische melding'}]}
  const archived={...active,id:'test-archief-wis',number:'TEST-ARCHIEFWIS',archivedAt:'2026-03-01T11:00:00.000Z'}
  const other={...active,id:'test-bewaar',number:'TEST-BEWAAR'}
  await restoreLocalData(page,{config:defaults,incidents:[active,archived,other],complaints:[],mapIncident:{id:active.id}})
  await expect.poll(async()=>(await localData(page))?.mapIncident).toEqual({id:active.id})
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload({waitUntil:'domcontentloaded'})
  const incidents=page.getByRole('button',{name:'Incidenten',exact:true})
  const remove=page.getByRole('button',{name:'Incident verwijderen',exact:true})
  const confirm=async(number:string,accept:boolean)=>{
    await page.getByText('Dossierbeheer',{exact:true}).click()
    const seen=page.waitForEvent('dialog')
    const clicking=remove.click()
    const dialog=await seen
    const prompt=dialog.message()
    if(accept)await dialog.accept()
    else await dialog.dismiss()
    await clicking
    expect(prompt).toContain('Incident '+number+' verwijderen?')
    expect(prompt).toContain('Testkade')
  }
  await incidents.click()
  await page.getByRole('button',{name:'Alle incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Archief (1)',exact:true}).click()
  await page.getByRole('button',{name:/TEST-ARCHIEFWIS/}).click()
  await confirm(archived.number,true)
  await expect(page.getByRole('button',{name:'Archief (0)',exact:true})).toBeVisible()
  await expect.poll(async()=>(await localData(page))?.mapIncident).toEqual({id:active.id})
  await page.getByRole('button',{name:'Werkvoorraad (2)',exact:true}).click()
  await page.getByRole('button',{name:/TEST-WIS/}).click()
  await confirm(active.number,false)
  await expect(remove).toBeVisible()
  page.once('dialog',dialog=>dialog.accept())
  await remove.click()
  await expect.poll(async()=>{
    const data=await localData(page)
    return [data?.incidents.map(item=>item.id),data?.mapIncident]
  }).toEqual([[other.id],undefined])
  await page.reload({waitUntil:'domcontentloaded'})
  await incidents.click()
  await expect(page.getByRole('button',{name:/TEST-BEWAAR/})).toBeVisible()
  await expect(page.getByRole('button',{name:/TEST-WIS|TEST-ARCHIEFWIS/})).toHaveCount(0)
  await expect(page.getByRole('button',{name:'Incidentlocatie plaatsen',exact:true})).toHaveCount(1)
})
test('incidentarchief houdt het volledige dossier offline leesbaar en herstelt de incidentlocatie',async({page,context})=>{
  const at='2026-03-01T10:00:00.000Z'
  const legacy:Incident={id:'test-archief',number:'TEST-ARCHIEF',date:'2026-03-01',start:'10:00',type:'incident-0',
    location:[5.12,52.09],address:'Testadres Oude Kade',description:'Synthese archiefoefening',status:'Afgesloten',closed:at,
    escalation:'',organizations:'',actions:'',observations:'',decisions:'',concerns:'',checklist:[],
    log:[{id:'oefenlog',at,category:'Waarneming',text:'Bestaande archiefnotitie'}]}
  const other:Incident={...legacy,id:'test-ander',number:'TEST-ANDER',location:[5.22,52.19],
    address:'Nieuwe Testweg',description:'Een andere testregistratie',status:'Open',closed:'',log:[]}
  const full:Incident={...legacy,
    actionItems:[{id:'actie',title:'Archiefactie',owner:'Oefendienst',status:'Open',priority:'Hoog',deadline:'',notes:'',
      createdAt:at,updatedAt:at}],
    samples:[{id:'monster',number:'TEST-M1',kind:'Bodem',position:[5.13,52.08],takenAt:at,createdAt:at,updatedAt:at,
      description:'Oefenmonster',conditions:'',observations:'',transfer:''}],
    snapshots:[{id:'opname',at,label:'Vastgelegd archiefbeeld',location:legacy.location,address:legacy.address,layers:[]}],
    sitrep:{text:'Opgeslagen SITRAP',generatedAt:at,updatedAt:at},handover:{text:'Opgeslagen overdracht',generatedAt:at,updatedAt:at},
    log:[...legacy.log,{id:'actie-log',at,category:'Actie',text:'Archiefactie toegevoegd',actionItemId:'actie'},
      {id:'monster-log',at,category:'Monsterneming',text:'Testmonster toegevoegd',sampleId:'monster'},
      {id:'opname-log',at,category:'Waarneming',text:'Bronmomentopname vastgelegd',snapshotId:'opname'}],
  }
  await restoreLocalData(page,{config:defaults,incidents:[full,other],complaints:[]})

  const incidents=page.getByRole('button',{name:'Incidenten',exact:true})
  const search=page.getByRole('searchbox',{name:'Doorzoek incidenten'})
  const target=page.getByRole('button',{name:/TEST-ARCHIEF/})
  await incidents.click()
  await search.fill('oude kade')
  await expect(page.getByRole('button',{name:/TEST-ANDER/})).toHaveCount(0)
  await target.click()
  await page.getByText('Dossierbeheer',{exact:true}).click()
  await page.getByRole('button',{name:'Incident archiveren'}).click()
  await expect(page.getByRole('button',{name:'Archief (1)',exact:true})).toHaveAttribute('aria-pressed','true')
  await expect(page.getByRole('button',{name:'Incidentlocatie plaatsen',exact:true})).toBeVisible()
  await expect.poll(async()=>(await localData(page))?.incidents[0].archivedAt).toBeTruthy()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  expect(await page.evaluate(()=>fetch('build-info.json?archive-offline='+Date.now(),{cache:'no-store'}).then(()=>true,()=>false))).toBe(false)
  await incidents.click()
  await page.getByRole('button',{name:/TEST-ANDER/}).click()
  await page.getByRole('button',{name:'Alle incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Archief (1)',exact:true}).click()
  await search.fill('TEST-ARCHIEF')
  await target.click()
  const pin=page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})
  await expect(pin).toHaveAttribute('title',/52\.19000, 5\.22000/)
  await page.getByRole('button',{name:'Logboek (5)',exact:true}).click()
  await expect(page.getByText('Bestaande archiefnotitie')).toBeVisible()
  await expect(page.getByText('Incident gearchiveerd',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Logboekregel toevoegen'})).toHaveCount(0)
  const workspace=page.getByRole('button',{name:'Werkruimte',exact:true})
  await workspace.click()
  await expect(page.getByText('Archiefactie',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Nieuwe actie'})).toBeDisabled()
  await page.getByRole('button',{name:'Monsters',exact:true}).click()
  await expect(page.getByText('TEST-M1 · Bodem',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Momentopnamen',exact:true}).click()
  await expect(page.getByRole('article',{name:'Historische momentopname'})).toContainText('Vastgelegd archiefbeeld')
  await page.getByRole('button',{name:'SITRAP',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'SITRAP-concept'})).toHaveValue('Opgeslagen SITRAP')
  await page.getByRole('button',{name:'Overdracht',exact:true}).click()
  await expect(page.getByRole('textbox',{name:'Overdrachtsconcept',exact:true})).toHaveValue('Opgeslagen overdracht')
  await page.getByRole('complementary',{name:'Incidenten',exact:true}).getByRole('button',{name:'Rapportage',exact:true}).click()
  const json=page.waitForEvent('download')
  await page.getByRole('button',{name:'JSON',exact:true}).click()
  expect(JSON.parse(await downloadedText(await json))).toMatchObject({incident:{...full,
    archivedAt:expect.any(String),log:expect.arrayContaining(full.log)},weather:null,analysis:null})
  const printed=context.waitForEvent('page')
  await page.getByRole('button',{name:'Afdrukrapport / PDF'}).click()
  const printView=await printed
  await expect(printView.getByText('Gearchiveerd op',{exact:true})).toBeVisible()
  await expect(printView.getByRole('heading',{name:'Kaartuitsnede',exact:true})).toHaveCount(0)
  await printView.close()
  await incidents.click()
  await page.getByRole('button',{name:'Terug naar werkvoorraad',exact:true}).click()
  await expect(pin).toHaveAttribute('title',/52\.09000, 5\.12000/)
  await page.getByRole('button',{name:'Gegevens',exact:true}).click()
  await expect(page.getByRole('combobox',{name:'Status',exact:true})).toHaveValue('Afgesloten')
  await page.getByRole('button',{name:'Logboek (6)',exact:true}).click()
  await expect(page.getByRole('complementary',{name:'Incidenten',exact:true}).getByText('Incident teruggezet naar werkvoorraad',{exact:true})).toBeVisible()
  await expect(page.getByRole('button',{name:'Logboekregel toevoegen'})).toBeEnabled()
  await expect.poll(async()=>await localData(page)).toMatchObject({
    mapIncident:{id:full.id},incidents:[{...full,log:expect.arrayContaining(full.log)},expect.objectContaining({id:other.id})],
  })
  expect((await localData(page))?.incidents[0].archivedAt).toBeUndefined()
})
test('monsters staan op de kaart en gaan mee in een bewerkbare offline overdracht',async({page,context})=>{
  const search=page.getByLabel('Zoek adres, postcode of coördinaten')
  await search.fill('52.09, 5.12')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByLabel('Omschrijving',{exact:true}).fill('Synthetisch waterincident')
  await page.getByRole('button',{name:'Incident registreren'}).click()
  const workspace=page.getByRole('button',{name:'Werkruimte',exact:true})
  const samples=page.getByRole('button',{name:'Monsters',exact:true})
  const handover=page.getByRole('button',{name:'Overdracht',exact:true})
  await workspace.click()
  await page.getByRole('button',{name:'Nieuwe actie'}).click()
  await page.getByLabel('Actieomschrijving').fill('Oefenactie waterbeheer')
  await page.getByRole('button',{name:'Actie opslaan'}).click()
  await samples.click()
  await page.getByRole('button',{name:'Nieuw monster'}).click()
  await page.getByLabel('Monsternummer',{exact:true}).fill('TEST-W1')
  await page.getByRole('combobox',{name:'Monstertype',exact:true}).selectOption('Oppervlaktewater')
  await page.getByLabel('Monster genomen op (lokale tijd)').fill('2026-03-01T10:00')
  await page.getByLabel('Monsterlocatie (WGS84 of RD)').fill('52.10, 5.14')
  await page.getByLabel('Bevindingen',{exact:true}).fill('Synthetische waarneming')
  await page.getByLabel('Overdrachtsnotitie monster').fill('Alleen een oefening.')
  await page.getByRole('button',{name:'Monster opslaan'}).click()
  const sample=page.getByText('TEST-W1 · Oppervlaktewater',{exact:true})
  await sample.click()
  const geoEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'Monsters GeoJSON'}).click()
  const geo=await geoEvent
  expect(geo.suggestedFilename()).toMatch(/-monsters\.geojson$/)
  expect(JSON.parse(await downloadedText(geo)).features[0]).toMatchObject({
    geometry:{type:'Point',coordinates:[5.14,52.10]},properties:{number:'TEST-W1',recordType:'monsterneming'},
  })
  await page.getByRole('button',{name:'Op kaart',exact:true}).click()
  const popup=page.getByRole('region',{name:'Monsterinformatie op kaart'})
  await expect(popup).toContainText('Synthetische waarneming')
  await expect(popup).toContainText(/WGS84 52\.10000, 5\.14000 · RD/)
  await page.getByRole('button',{name:'Monsterinformatie sluiten'}).click()
  const close=page.getByRole('button',{name:'Paneel sluiten',exact:true})
  if(await close.isVisible())await close.click()
  const map=page.getByLabel('Interactieve kaart')
  await expect(async()=>{
    await map.click()
    await expect(popup).toContainText('TEST-W1',{timeout:1200})
  }).toPass({timeout:6000})
  await page.getByRole('button',{name:'Monsterinformatie sluiten'}).click()
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen'})).toHaveAttribute('title',/52\.09000, 5\.12000/)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Logboek (2)',exact:true}).click()
  await expect(page.getByText('Monster geregistreerd · TEST-W1 · Oppervlaktewater',{exact:true})).toBeVisible()
  await workspace.click()
  await handover.click()
  await page.getByRole('button',{name:'Overdrachtsconcept opstellen'}).click()
  const draft=page.getByRole('textbox',{name:'Overdrachtsconcept',exact:true})
  await expect(draft).toHaveValue(/Openstaande acties\n– Oefenactie waterbeheer[\s\S]*TEST-W1 · Oppervlaktewater/)
  await draft.fill((await draft.inputValue())+'\nAfspraken gecontroleerd voor de oefening.')
  const printEvent=context.waitForEvent('page')
  await page.getByRole('button',{name:'Overdracht afdrukken / PDF'}).click()
  const printView=await printEvent
  await expect(printView.locator('pre')).toContainText('Afspraken gecontroleerd voor de oefening.')
  await printView.close()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await expect.poll(async()=>(await localData(page))?.incidents[0].handover?.text).toContain('Afspraken gecontroleerd')
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await workspace.click()
  await samples.click()
  await expect(sample).toBeVisible()
  await handover.click()
  await expect(draft).toHaveValue(/Afspraken gecontroleerd voor de oefening/)
  const textEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'Overdracht TXT'}).click()
  expect(await downloadedText(await textEvent)).toContain('Oefenactie waterbeheer')
})
test('bronmomentopname bewaart historische bronstatus en voedt offline het SITRAP',async({page,context})=>{
  const now=new Date().toISOString().slice(0,16)
  let speed=14
  const empty={type:'FeatureCollection',features:[]}
  await page.route(/api\.pdok\.nl\/.*\/items\?/,route=>route.fulfill({json:empty}))
  await page.route(/service\.pdok\.nl\/.*\/wfs\//,route=>route.fulfill({json:empty}))
  await page.route('https://rev-portaal.nl/geoserver/wfs?**',route=>route.fulfill({json:empty}))
  await page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{
    current:{time:now,wind_speed_10m:speed,wind_gusts_10m:31,wind_direction_10m:270,temperature_2m:10,precipitation:0,relative_humidity_2m:75},
    hourly:{time:[]},
  }}))
  await page.route('https://ovp.dresel.systems/**',route=>route.fulfill({json:{
    elements:[{lat:52.09,lon:5.203,tags:{name:'Voorbeeldschool bij opname',amenity:'school'}}],
  }}))
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.20')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Incidentbeeld actualiseren'}).click()
  await expect(page.getByRole('button',{name:/Voorbeeldschool bij opname/})).toBeVisible({timeout:18000})
  const workspace=page.getByRole('button',{name:'Werkruimte',exact:true})
  const history=page.getByRole('button',{name:'Momentopnamen',exact:true})
  await workspace.click()
  await history.click()
  await page.getByLabel('Naam momentopname (optioneel)').fill('Eerste verkenning')
  await page.getByRole('button',{name:'Momentopname vastleggen'}).click()
  const historical=page.getByRole('article',{name:'Historische momentopname'})
  await expect(historical).toContainText('14 km/u')
  await expect(historical).toContainText(/[1-9]\d* kaartpunt(?:en)? bewaard/)
  await historical.getByText('Scholen · 1 gevonden',{exact:true}).click()
  await expect(historical.getByText(/Voorbeeldschool bij opname/)).toBeVisible()
  const exportEvent=page.waitForEvent('download')
  await page.getByRole('button',{name:'Momentopname GeoJSON'}).click()
  expect((await exportEvent).suggestedFilename()).toMatch(/-momentopname-.*\.geojson$/)
  speed=29
  await page.getByRole('button',{name:'Overzicht',exact:true}).click()
  await page.getByRole('button',{name:'Incidentbeeld actualiseren'}).click()
  await expect(page.getByText(/^29\.0 km\/u$/)).toBeVisible()
  await page.evaluate(async()=>{await navigator.serviceWorker.ready})
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Logboek (1)',exact:true}).click()
  await expect(page.getByText('Bronmomentopname vastgelegd · Eerste verkenning',{exact:true})).toBeVisible()
  await workspace.click()
  await history.click()
  await expect(historical).toContainText('14 km/u')
  await expect(historical).not.toContainText(/29(?:\.0)? km\/u/)
  await historical.getByText('Brondekking bij vastleggen',{exact:true}).click()
  await expect(historical.getByText(/OpenStreetMap/).first()).toBeVisible()
  await page.getByRole('button',{name:'SITRAP',exact:true}).click()
  await page.getByLabel('Bron voor het volgende SITRAP').selectOption({index:1})
  await page.getByRole('button',{name:'SITRAP opstellen'}).click()
  await expect(page.getByLabel('SITRAP-concept')).toHaveValue(/Bronmomentopname · Eerste verkenning[\s\S]*14 km\/u/)
})
test('incidentwerkruimte bewaart acties, BOB en een bewerkbaar SITRAP offline',async({page,context})=>{
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByLabel('Omschrijving').fill('Synthetische oefenmelding')
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Werkruimte',exact:true}).click()
  await page.getByRole('button',{name:'Nieuwe actie'}).click()
  await page.getByLabel('Actieomschrijving').fill('Testactie waterbeheer')
  await page.getByLabel('Verantwoordelijke organisatie of functie').fill('Oefenorganisatie')
  await page.getByLabel('Prioriteit',{exact:true}).selectOption('Hoog')
  await page.getByLabel('Deadline',{exact:true}).fill('2026-12-31')
  await page.getByRole('button',{name:'Actie opslaan'}).click()
  await page.getByRole('button',{name:'Logboek (1)',exact:true}).click()
  await expect(page.getByText('Actie toegevoegd · Testactie waterbeheer')).toBeVisible()
  await page.getByRole('button',{name:'Werkruimte',exact:true}).click()
  await page.getByRole('button',{name:'BOB',exact:true}).click()
  await page.getByLabel('Vastgestelde feiten').fill('Synthetisch feit')
  await page.getByLabel('Onzekerheden',{exact:true}).fill('Bevestiging volgt')
  await page.getByLabel('Besluiten',{exact:true}).fill('Uitkomst opvang afwachten')
  await page.getByRole('button',{name:'SITRAP',exact:true}).click()
  await page.getByRole('button',{name:'SITRAP opstellen'}).click()
  const draft=page.getByLabel('SITRAP-concept')
  await expect(draft).toHaveValue(/Synthetisch feit/)
  await expect(draft).toHaveValue(/Openstaande acties\n– Testactie waterbeheer/)
  await draft.fill((await draft.inputValue())+'\nHandmatige overdrachtstekst')
  const output=page.waitForEvent('download')
  await page.getByRole('button',{name:'SITRAP TXT'}).click()
  expect((await output).suggestedFilename()).toMatch(/-SITRAP\.txt$/)
  await page.getByRole('button',{name:'Acties',exact:true}).click()
  await page.getByRole('button',{name:'Actie wijzigen · Testactie waterbeheer'}).click()
  await page.getByLabel('Actiestatus').selectOption('Afgerond')
  await page.getByRole('button',{name:'Actie opslaan'}).click()
  await expect(page.getByText('0 open · 1 afgerond')).toBeVisible()
  await page.getByRole('button',{name:'Logboek (2)',exact:true}).click()
  await expect(page.getByText(/Actiestatus gewijzigd van Open naar Afgerond/)).toBeVisible()
  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Werkruimte',exact:true}).click()
  await page.getByRole('button',{name:'SITRAP',exact:true}).click()
  await expect(draft).toHaveValue(/Handmatige overdrachtstekst/)
  await page.getByRole('button',{name:'Concept opnieuw opbouwen'}).click()
  await expect(draft).toHaveValue(/Handmatige overdrachtstekst/)
  await page.getByRole('button',{name:'Concept vervangen'}).click()
  await expect(draft).toHaveValue(/Geen open acties vastgelegd/)
  await expect(draft).toHaveValue(/Bevestiging volgt/)
})
test('landschapsweergave houdt zoom en incidentmarkering vrij',async({page},testInfo)=>{
  test.skip(testInfo.project.name!=='desktop','Landschapsmeting via afzonderlijk viewport.')
  await page.setViewportSize({width:844,height:390})
  const close=page.getByRole('button',{name:'Paneel sluiten',exact:true})
  if(await close.isVisible())await close.click()
  await page.getByRole('button',{name:'Inzoomen',exact:true}).click()
  await page.getByRole('button',{name:'Uitzoomen',exact:true}).click()
  const incident=page.getByRole('button',{name:'Incidentlocatie plaatsen',exact:true})
  const controls=page.locator('.map-controls')
  const [a,b]=await Promise.all([incident.boundingBox(),controls.boundingBox()])
  expect(a).not.toBeNull()
  expect(b).not.toBeNull()
  if(!a||!b)throw Error('Kaartknoppen zijn niet beschikbaar.')
  expect(b.y+b.height).toBeLessThan(a.y)
  await incident.click()
  await expect(page.getByText('Tik op de kaart om de incidentlocatie vast te zetten.')).toBeVisible()
})
test('ODU-asbestdaken tonen dakcategorie en adres bij een tik',async({page},testInfo)=>{
  let detailRequests=0
  await page.route('https://geo.odu.nl/arcgis/rest/services/Hosted/Asbest/FeatureServer/0/query?**',route=>{
    const params=new URL(route.request().url()).searchParams
    if(params.has('objectIds')){
      detailRequests++
      expect(params.get('objectIds')).toBe('41')
      return route.fulfill({json:{features:[{attributes:{
        straatnaam:'Voorbeeldstraat',huisnumm:12,huisletter:'A',toevoeging:'bis',postcode:'1234 AB',plaats:'Utrecht',gemeente:'Utrecht',
      }}]}})
    }
    expect(params.get('outFields')).toBe('objectid,cat_dak')
    expect(params.get('geometryType')).toBe('esriGeometryEnvelope')
    return route.fulfill({json:{type:'FeatureCollection',features:[{
      type:'Feature',properties:{objectid:41,cat_dak:'1,000000000000000'},
      geometry:{type:'Polygon',coordinates:[[[5.1198,52.0918],[5.1222,52.0918],[5.1222,52.0922],[5.1198,52.0922],[5.1198,52.0918]]]},
    }]}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await page.getByRole('textbox',{name:'Zoek kaartlaag'}).fill('asbest')
  const layer=page.getByRole('switch',{name:'Asbestverdachte daken · Utrecht (ODU)'})
  await layer.click()
  await expect(page.getByRole('button',{name:/Asbestverdachte daken.*Beschikbaar/})).toBeVisible()
  await page.getByRole('button',{name:/Asbestverdachte daken.*Beschikbaar/}).click()
  await expect(page.getByRole('list',{name:'Legenda dakcategorieën'})).toContainText('Asbestverdacht')
  expect(detailRequests).toBe(0)
  await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  const map=page.getByLabel('Interactieve kaart')
  const box=await map.boundingBox()
  if(!box)throw Error('Kaartvlak ontbreekt')
  const position={x:box.width/2,y:box.height/2}
  if(testInfo.project.use.hasTouch)await map.tap({position})
  else await map.click({position})
  const detail=page.getByRole('region',{name:'Dakgegevens ODU'})
  await expect(detail).toContainText('Asbestverdacht')
  await expect(detail).toContainText('Voorbeeldstraat 12A bis')
  await expect(detail).toContainText('1234 AB Utrecht')
  expect(detailRequests).toBe(1)
  await page.getByRole('button',{name:'Informatiebronnen',exact:true}).click()
  const detailStatus=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Objectinformatie \(/})})
  await detailStatus.locator('summary').click()
  await expect(detailStatus.getByRole('listitem').filter({hasText:'Asbestverdachte daken'})).toContainText('Antwoord ontvangen')
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await layer.click()
  await expect(detail).toHaveCount(0)
})
test('incidentoverzicht bundelt windsector, voorzieningen en ketenpartners',async({page})=>{
  const now=new Date().toISOString().slice(0,16)
  await page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{
    current:{time:now,wind_speed_10m:14,wind_gusts_10m:21,wind_direction_10m:270,temperature_2m:10,precipitation:0,relative_humidity_2m:75},
    hourly:{time:[]},
  }}))
  await page.route('https://ovp.dresel.systems/**',route=>route.fulfill({json:{
    osm3s:{timestamp_osm_base:new Date().toISOString()},
    elements:[
      {lat:52.09,lon:5.203,tags:{name:'Voorbeeldschool',amenity:'school'}},
      {lat:52.09,lon:5.204,tags:{name:'Voorbeeldopvang',amenity:'childcare'}},
      {lat:52.09,lon:5.205,tags:{name:'Voorbeeldkliniek',amenity:'clinic'}},
      {lat:52.09,lon:5.197,tags:{name:'School bovenwinds',amenity:'school'}},
    ],
  }}))
  await page.route(/https:\/\/data\.rivm\.nl\/geo\/alo\/wms/,route=>route.fulfill({json:{features:[{properties:{od_naam:'Omgevingsdienst Utrecht'}}]}}))
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.20')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Incidentbeeld actualiseren'}).click()
  await expect(page.getByText('Omgevingsdienst Utrecht',{exact:true})).toBeVisible()
  await expect(page.getByText(/Indicatieve zoeksector O/)).toBeVisible()
  for(const name of ['Voorbeeldschool','Voorbeeldopvang','Voorbeeldkliniek']){
    await expect(page.getByRole('button',{name:new RegExp(name)})).toBeVisible()
  }
  await expect(page.getByText('School bovenwinds')).toHaveCount(0)
  await expect(page.getByText(/Open-Meteo · modelwind/)).toBeVisible()
})
test('OV-lagen tonen alleen actuele posities en werken onafhankelijk',async({page})=>{
  await page.route('https://ov-test.example/*',route=>{
    const mode=route.request().url().endsWith('/bus')?'bus':'train'
    const vehicle={mode,id:'1',label:mode==='bus'?'Bus 8':'Trein 1234',at:Date.now(),position:[5.15,52.09]}
    return route.fulfill({json:{vehicles:[vehicle,{...vehicle,id:'old',at:Date.now()-300_000}]}})
  })
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  const menu=page.locator('.panel-body')
  await expect(menu.locator(':scope > :first-child').getByRole('heading',{name:'Achtergrondkaart'})).toBeVisible()
  await expect(menu.locator(':scope > :last-child').getByRole('heading',{name:'Operationele kaartprofielen'})).toBeVisible()
  await expect(menu.getByRole('button',{name:'Eigen kaartlaag toevoegen'})).toBeVisible()
  const mobility=menu.locator('.layer-group').filter({has:page.getByRole('heading',{name:'Mobiliteit',exact:true})})
  const bus=mobility.getByRole('switch',{name:'Bussen'})
  const train=mobility.getByRole('switch',{name:'Treinen'})
  await expect(bus).toBeVisible()
  await expect(train).toBeVisible()
  await expect(page.getByLabel('Adres van de OV-datadienst')).toBeHidden()
  await mobility.getByText('OV-datadienst en bronnen',{exact:true}).click()
  await page.getByLabel('Adres van de OV-datadienst').fill('https://ov-test.example')
  await page.getByRole('button',{name:'Datadienst instellen'}).click()
  const search=menu.getByRole('textbox',{name:'Zoek kaartlaag'})
  await search.fill('Bussen')
  await expect(bus).toBeVisible()
  await expect(train).toHaveCount(0)
  await search.clear()
  await bus.click()
  await train.click()
  await expect(bus).toBeChecked()
  await expect(train).toBeChecked()
  await expect(page.getByText('1 recente positie',{exact:true})).toHaveCount(2)
  await bus.click()
  await expect(bus).not.toBeChecked()
  await expect(train).toBeChecked()
  await expect(page.getByText('1 recente positie',{exact:true})).toHaveCount(1)
})
test('incidentmarkering blijft vast tot de zwevende knop een nieuwe plaatsing activeert',async({page},testInfo)=>{
  const search=async (coordinate:string)=>{
    await page.getByLabel('Zoek adres, postcode of coördinaten').fill(coordinate)
    await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  }
  const map=page.getByLabel('Interactieve kaart')
  const moving=page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})
  const breadcrumb=page.locator('.map-breadcrumb')
  const selectMap=(x:number,y:number)=>testInfo.project.use.hasTouch?map.tap({position:{x,y}}):map.click({position:{x,y}})
  await search('52.092, 5.121')
  await pinSelection(page)
  await expect(moving).toHaveAttribute('title','Incidentlocatie · 52.09200, 5.12100')
  const originalSelection=await breadcrumb.innerText()
  await expect(async()=>{
    await selectMap(165,260)
    await expect(breadcrumb).not.toHaveText(originalSelection,{timeout:1000})
  }).toPass({timeout:8000,intervals:[300,700]})
  await expect(moving).toHaveAttribute('title','Incidentlocatie · 52.09200, 5.12100')

  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await expect(page.locator('.location-mini')).toContainText('52.09200, 5.12100')
  await page.getByRole('button',{name:'Incident registreren'}).click()
  if((page.viewportSize()?.width??0)<930)await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()

  await moving.click()
  await page.keyboard.press('Escape')
  await expect(moving).toHaveAttribute('title','Incidentlocatie · 52.09200, 5.12100')
  await selectMap(165,260)
  await moving.click()
  await selectMap(205,300)
  await expect(moving).toHaveAttribute('aria-pressed','false')
  const position=(await moving.getAttribute('title'))?.replace('Incidentlocatie · ','')??''
  expect(position).not.toBe('52.09200, 5.12100')
  expect(position).toMatch(/^\d+\.\d+, \d+\.\d+$/)
  await expect(breadcrumb).toContainText(position)

  await search('52.095, 5.134')
  await expect(moving).toHaveAttribute('title','Incidentlocatie · '+position)
  await page.reload()
  await expect(moving).toHaveAttribute('title','Incidentlocatie · '+position)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await expect(page.getByText(position,{exact:true})).toBeVisible()
})
test('coordinaat, incident, logboek en offline herladen',async({page,context})=>{
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByLabel('Omschrijving').fill('Testmelding zonder persoonsgegevens')
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Logboek (0)',exact:true}).click()
  await page.getByLabel('Logboeknotitie').fill('Testwaarneming')
  await page.getByRole('button',{name:'Logboekregel toevoegen'}).click()
  await expect(page.getByText('Testwaarneming',{exact:true})).toBeVisible()
  await page.evaluate(async () => {await navigator.serviceWorker.ready})
  await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Logboek (1)',exact:true}).click()
  await expect(page.getByText('Testwaarneming',{exact:true})).toBeVisible()
  await page.getByLabel('Logboeknotitie').fill('Offline test')
  await page.getByRole('button',{name:'Logboekregel toevoegen'}).click()
  await expect(page.getByText('Offline test',{exact:true})).toBeVisible()
})
test('GPS, kaartlagen, configuratie-import en export',async({page,context})=>{
  await context.grantPermissions(['geolocation'])
  await context.setGeolocation({longitude:5.12,latitude:52.09,accuracy:13})
  await page.getByRole('button',{name:'Huidige GPS-locatie',exact:true}).click()
  await expect(page.getByText('GPS ±13 m')).toBeVisible()
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await page.getByRole('switch',{name:'BAG-panden',exact:true}).click()
  await expect(page.getByRole('switch',{name:'BAG-panden',exact:true})).toBeChecked()
  await page.getByRole('button',{name:'Beheer',exact:true}).click()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Exporteren',exact:true}).click()
  expect((await download).suggestedFilename()).toBe('ovd-od-configuratie.json')
  await page.getByLabel('Configuratiebestand kiezen',{exact:true}).setInputFiles('tests/fixtures/ongeldige-configuratie.json')
  await expect(page.getByText(/Import geweigerd/)).toBeVisible()
})
test('adresresultaat, klacht, meteorologie en incidentrapport',async({page})=>{
  await page.route(/api\.pdok\.nl\/bzk\/locatieserver/,route=>route.fulfill({json:{response:{docs:[
    {weergavenaam:'Testlocatie Utrecht',centroide_ll:'POINT(5.121 52.092)'},
  ]}}}))
  const now=new Date().toISOString().slice(0,16)
  const next=new Date(Date.now()+3600_000).toISOString().slice(0,16)
  const weather={wind_speed_10m:14,wind_gusts_10m:21,wind_direction_10m:270,temperature_2m:10,precipitation:0,relative_humidity_2m:75}
  await page.route('https://api.open-meteo.com/**',route=>route.fulfill({json:{current:{time:now,...weather},
    hourly:{time:[next],...Object.fromEntries(Object.entries(weather).map(([field,value])=>[field,[value]]))}}}))
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('Neude Utrecht')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await page.getByRole('option',{name:'Testlocatie Utrecht',exact:true}).click()
  await page.getByRole('button',{name:'Milieuklachten',exact:true}).click()
  await page.getByRole('button',{name:'Geur',exact:true}).click()
  await page.getByLabel('Waarnemingen').fill('Geuroefening')
  await page.getByRole('button',{name:'Klachtlocatie en waarnemingen opslaan'}).click()
  await expect(page.getByRole('heading',{name:'Opgeslagen klachten'})).toBeVisible()
  await page.getByRole('button',{name:'Weer opvragen',exact:true}).click()
  await expect(page.getByText('Uit W (270°) · naar O (90°)')).toBeVisible()
  if((page.viewportSize()?.width??0)<930)await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Rapportage',exact:true}).last().click()
  const popup=page.waitForEvent('popup')
  await page.getByRole('button',{name:'Afdrukrapport / PDF'}).click()
  const report=await popup
  await expect(report.getByRole('heading',{name:'Incidentrapport'})).toBeVisible()
  await expect(report.getByText('Testlocatie Utrecht',{exact:true})).toBeVisible()
  await expect(report.getByText('14 km/u uit 270°',{exact:true})).toBeVisible()
})
test('P2000 haalt meer dan 100 kaartmeldingen per gekozen provincie op binnen 48 uur',async({page})=>{
  const now=Date.now(),hour=3_600_000
  const make=(i:number,ageHours:number,longitude=5.12)=>({id:'demo-region-'+i,type:'alert',observed_at:new Date(now-ageHours*hour).toISOString(),
    service:{id:'brandweer'},location:{city:'Oefenlocatie '+i,latitude:52.09,longitude},incident_type:{name:'Brand'},
    _links:{html:'/utrecht/melding/demo-region-'+i}})
  await page.route(/brk-bestuurlijke-gebieden\/ogc\/v1\/collections\/provinciegebied\/items\?/,route=>{
    expect(new URL(route.request().url()).searchParams.get('identificatie')).toBe('PV26')
    return route.fulfill({json:{features:[{type:'Feature',properties:{identificatie:'PV26'},
      geometry:{type:'Polygon',coordinates:[[[5,52],[5.3,52],[5.3,52.2],[5,52.2],[5,52]]]}}]}})
  })
  let pages=0
  await page.route('https://zwaailicht.nl/api/v1/**',route=>{
    const url=new URL(route.request().url())
    if(url.pathname.endsWith('/alerts'))return route.fulfill({json:{results:[make(500,49)]}})
    expect(url.pathname).toBe('/api/v1/search')
    expect(Math.abs(Date.parse(url.searchParams.get('from')??'')-(now-48*hour))).toBeLessThan(30_000)
    pages++
    if(url.searchParams.has('cursor'))return route.fulfill({json:{results:[
      ...Array.from({length:24},(_,i)=>make(i+98,46)),make(2,2),make(500,49),make(501,2,5.6),
    ]}})
    url.searchParams.set('cursor','voorbeeld')
    return route.fulfill({json:{results:Array.from({length:98},(_,i)=>make(i,2)),pagination:{next:url.pathname+url.search}}})
  })
  await page.getByRole('button',{name:'P2000',exact:true}).click()
  await page.getByRole('button',{name:'Toon P2000 op de kaart'}).click()
  await page.getByRole('combobox',{name:'Provincie',exact:true}).selectOption('PV26')
  await expect(page.getByText('120 meldingen in de afgelopen 48 uur · 120 op de kaart',{exact:false})).toBeVisible({timeout:20000})
  expect(pages).toBe(2)
  await expect(page.getByRole('button',{name:'Meer meldingen tonen'})).toBeVisible()
  await page.getByRole('button',{name:'Toon op kaart',exact:true}).first().click()
  const popup=page.getByRole('region',{name:'P2000-melding',exact:true})
  await expect(popup.getByRole('link',{name:'Melding op Zwaailicht.nl'})).toHaveAttribute('href',/demo-region-/)
})
test('P2000 plot een melding en koppelt de bronmeldingen en eenheden aan het incidentrapport',async({page},testInfo)=>{
  const at=new Date().toISOString()
  const alert={id:'demo-a',observed_at:at,title:'Ruwe testtekst 42',service:{id:'brandweer'},priority:'P1',
    location:{city:'Utrecht',latitude:52.0924,longitude:5.1214},incident_type:{name:'Brand'},
    units:['Post Test'],_links:{html:'/utrecht/melding/demo-a'}}
  const other={...alert,id:'demo-b',service:{id:'ambulance'},units:['Eenheid Test B'],_links:{html:'/utrecht/melding/demo-b'}}
  const cluster={id:'cluster-demo',_links:{html:'/pieken/utrecht/demo'}}
  await page.route('https://zwaailicht.nl/api/v1/**',route=>{
    const path=new URL(route.request().url()).pathname
    const data=path.endsWith('/alerts')?{results:[alert]}:path.endsWith('/alerts/demo-a')?alert:
      path.endsWith('/alerts/demo-a/incident')?cluster:path.endsWith('/incidents/cluster-demo/context')?{
        id:cluster.id,alerts:[alert,other],alert_count:2,units:[
          {name:'Post Test',services:[{id:'brandweer'}],_links:{html:'/eenheid/post-test'}},
          {name:'Eenheid Test B',services:[{id:'ambulance'}],_links:{html:'/eenheid/eenheid-test-b'}},
        ],
      }:null
    return data?route.fulfill({json:data}):route.fulfill({status:404})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'P2000',exact:true}).click()
  await page.getByRole('button',{name:'Toon P2000 op de kaart'}).click()
  await page.getByRole('button',{name:'Toon op kaart',exact:true}).click()
  const popup=page.getByRole('region',{name:'P2000-melding',exact:true})
  await expect(popup).toContainText('Post Test')
  await expect(popup.getByRole('link',{name:'Melding op Zwaailicht.nl'})).toHaveAttribute('href','https://zwaailicht.nl/utrecht/melding/demo-a')
  await popup.getByRole('button',{name:'P2000-melding sluiten'}).click()
  const map=page.getByLabel('Interactieve kaart')
  await expect(async()=>{
    const box=await map.boundingBox()
    if(!box)throw Error('Kaartvlak ontbreekt')
    const position={x:box.width/2,y:box.height/2}
    if(testInfo.project.use.hasTouch)await map.tap({position})
    else await map.click({position})
    await expect(popup).toBeVisible({timeout:1500})
  }).toPass({timeout:8000,intervals:[300,700]})
  await popup.getByRole('button',{name:'Koppel aan incident'}).click()
  await expect(page.getByRole('status')).toContainText('P2000 gekoppeld aan OVD-')
  await page.getByRole('button',{name:'Rapportage',exact:true}).click()
  await expect(page.getByText('2 genoemde eenheden, posten of ontvangers')).toBeVisible()
  const reportPromise=page.waitForEvent('popup')
  await page.getByRole('button',{name:'Afdrukrapport / PDF'}).click()
  const report=await reportPromise
  await expect(report.getByRole('heading',{name:'Gekoppelde P2000-alarmeringen'})).toBeVisible()
  await expect(report.getByText('Eenheid Test B · Ambulance',{exact:false}).last()).toBeVisible()
  await expect(report.getByRole('link',{name:'Melding op Zwaailicht.nl'})).toHaveCount(2)
  await expect(report.getByText('Ruwe testtekst 42',{exact:false})).toHaveCount(0)
  await report.close()
  await page.reload()
  await page.getByRole('button',{name:'Rapportage',exact:true}).click()
  await expect(page.getByText('2 genoemde eenheden, posten of ontvangers')).toBeVisible()
  await page.getByRole('button',{name:'Ontkoppelen'}).click()
  await expect(page.getByText('2 genoemde eenheden, posten of ontvangers')).toHaveCount(0)
})
test('omgevingspunten tonen kleuren, gewone namen en details op de kaart',async({page},testInfo)=>{
  const coordinates=[5.123,52.093]
  await page.route(/api\.pdok\.nl\/.*\/items\?/,route=>route.fulfill({json:{type:'FeatureCollection',features:[]}}))
  await page.route(/service\.pdok\.nl\/.*\/wfs\//,route=>route.fulfill({json:{type:'FeatureCollection',features:[]}}))
  await page.route('https://ovp.dresel.systems/**',route=>route.fulfill({json:{elements:[
    {lon:coordinates[0],lat:coordinates[1],tags:{name:'Voorbeeldschool',amenity:'school'}},
    {lon:coordinates[0],lat:coordinates[1],tags:{name:'Voorbeeldzorg',amenity:'nursing_home'}},
  ]}}))
  await page.route('https://rev-portaal.nl/geoserver/wfs?**',route=>{
    const type=new URL(route.request().url()).searchParams.get('typeNames')
    return route.fulfill({json:{type:'FeatureCollection',features:type==='rev_public:kgl_public'?[{
      type:'Feature',id:'kgl-demo',geometry:{type:'Point',coordinates},
      properties:{categorie_kwetsbaarheid:'zeer kwetsbaar',meest_kwetsbare_gebruiksfunctie:'gezondheidszorgfunctie',
        tijdstip_registratie:'2026-02-01T10:00:00Z'},
    }]:[]}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await page.getByRole('button',{name:'Omgeving analyseren'}).click()
  await expect(page.getByRole('heading',{name:'Aandachtspunten gevonden'})).toBeVisible({timeout:20000})
  const detail=page.getByRole('region',{name:'Informatie over kaartpunt'})
  const schools=page.locator('.environment-item').filter({has:page.getByText('Scholen',{exact:true})})
  const care=page.locator('.environment-item').filter({has:page.getByText('Zorglocaties',{exact:true})})
  await expect(schools).toContainText('1 van 1 op de kaart')
  await expect(care).toContainText('1 van 1 op de kaart')
  const schoolColor=await schools.locator('.environment-dot').getAttribute('style')
  const careColor=await care.locator('.environment-dot').getAttribute('style')
  expect(schoolColor).not.toBe(careColor)
  await schools.getByRole('button',{name:'Scholen – locaties bekijken',exact:true}).click()
  await schools.getByRole('button',{name:/Voorbeeldschool/}).click()
  await expect(detail).toContainText('Voorbeeldschool')
  await expect(detail.locator('.environment-dot')).toHaveAttribute('style',schoolColor!)
  await detail.getByRole('button',{name:'Kaartpuntinformatie sluiten'}).click()
  const map=page.getByLabel('Interactieve kaart')
  await expect(async()=>{
    const box=await map.boundingBox()
    if(!box)throw Error('Kaartvlak ontbreekt')
    const position={x:box.width/2,y:box.height/2}
    if(testInfo.project.use.hasTouch)await map.tap({position})
    else await map.click({position})
    await expect(detail.getByLabel('Kaartpunten op deze plek (3)')).toBeVisible({timeout:1500})
  }).toPass({timeout:8000,intervals:[300,700]})
  await detail.getByLabel('Kaartpunten op deze plek (3)').selectOption({label:'Verpleeghuis · Voorbeeldzorg'})
  await expect(detail).toContainText('Afstand vanaf incident')
  await expect(detail).toContainText('OpenStreetMap')
  await expect(detail.locator('.environment-dot')).toHaveAttribute('style',careColor!)
  await detail.getByLabel('Kaartpunten op deze plek (3)').selectOption({label:'Geregistreerde kwetsbare plek'})
  await expect(detail).toContainText('zeer kwetsbaar')
  await expect(detail).toContainText('Gezondheidszorg')
  await expect(detail).toContainText('kgl-demo')
  await expect(page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true})).toHaveAttribute('title','Incidentlocatie · 52.09200, 5.12100')
})
test('bovenwindse REV-inschatting volgt het vaste incidentpunt en eigen kaartprofielen werken',async({page})=>{
  const now=new Date().toISOString().slice(0,16)
  // De REV-proef gebruikt een vaste bronselectie. Houd bevolkings- en terreingegevens
  // onafhankelijk van de snelheid en actuele inhoud van de publieke diensten.
  await page.route(/api\.pdok\.nl\/kadaster\/bag\/ogc\/v2\/collections\/verblijfsobject\/items\?/,route=>
    route.fulfill({json:{type:'FeatureCollection',features:[]}}))
  await page.route(/vierkantstatistieken(?:100m|500m)\/2024\/wfs\/v1_0\?/,route=>
    new URL(route.request().url()).searchParams.get('resultType')==='hits'
      ?route.fulfill({body:'<wfs:FeatureCollection numberMatched="0"/>',contentType:'text/xml'})
      :route.fulfill({json:{type:'FeatureCollection',features:[]}}))
  await page.route(/gis\.provincie-utrecht\.nl\/server\/rest\/services\/Natuur\/n01_2_2_natuur_beheer\/MapServer\/1\/query\?/,route=>
    route.fulfill({status:503}))
  const search=async (coordinates:string)=>{
    await page.getByLabel('Zoek adres, postcode of coördinaten').fill(coordinates)
    await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  }
  const mobile=(page.viewportSize()?.width??0)<930
  await page.route('https://api.open-meteo.com/**',route=>{
    const params=new URL(route.request().url()).searchParams
    expect([params.get('latitude'),params.get('longitude')]).toEqual(['52.092','5.121'])
    return route.fulfill({json:{
      current:{time:now,wind_speed_10m:14,wind_gusts_10m:21,wind_direction_10m:270,temperature_2m:10,precipitation:0,relative_humidity_2m:75},
      hourly:{time:[]},
    }})
  })
  await page.route('https://rev-portaal.nl/geoserver/wfs?**',route=>route.fulfill({json:{type:'FeatureCollection',features:[
    {type:'Feature',properties:{naam:'Testlocatie west'},geometry:{type:'Point',coordinates:[5.118,52.092]}},
    {type:'Feature',properties:{naam:'Testlocatie oost'},geometry:{type:'Point',coordinates:[5.124,52.092]}},
  ]}}))
  await search('52.092, 5.121')
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await expect(page.getByText('Plaats eerst een incidentlocatie met de zwevende knop op de kaart.')).toBeVisible()
  await expect(page.getByRole('button',{name:'Omgeving analyseren'})).toHaveCount(0)
  if(mobile)await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await pinSelection(page)
  await search('52.121, 5.201')
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await expect(page.locator('.location-mini')).toContainText('52.09200, 5.12100')
  await page.getByLabel('Analysevorm').selectOption('upwind')
  await page.getByRole('button',{name:'Windmodel op locatie ophalen'}).click()
  await page.getByRole('button',{name:'Omgeving analyseren'}).click()
  await expect(page.getByText('Testlocatie west',{exact:true})).toBeVisible()
  await expect(page.getByRole('heading',{name:'Aandachtspunten gevonden'})).toBeVisible()
  await expect(page.locator('.environment-count').filter({hasText:'Dichtstbij'})).toBeVisible()
  await expect(page.getByText('Testlocatie oost',{exact:true})).toHaveCount(0)
  await search('52.130, 5.190')
  await expect(page.getByText('Testlocatie west',{exact:true})).toBeVisible()
  if(mobile)await page.getByRole('button',{name:'Paneel sluiten',exact:true}).click()
  await page.getByRole('button',{name:'Incidentlocatie verplaatsen',exact:true}).click()
  await page.getByRole('button',{name:'Gebruik geselecteerde locatie',exact:true}).click()
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await expect(page.locator('.location-mini')).toContainText('52.13000, 5.19000')
  await expect(page.getByText('Testlocatie west',{exact:true})).toHaveCount(0)
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await page.getByLabel('Kaartprofiel',{exact:true}).selectOption('kaart-water')
  await page.getByRole('button',{name:'Activeer profiel',exact:true}).click()
  await expect(page.getByRole('switch',{name:'Waterschapsgrenzen',exact:true})).toBeChecked()
  await page.getByLabel('Naam eigen kaartprofiel').fill('Mijn waterprofiel')
  await page.getByRole('button',{name:'Bewaar actieve lagen als profiel'}).click()
  await expect(page.getByRole('option',{name:'Mijn waterprofiel'})).toHaveCount(1)
})
test('Luchtmeetnet toont een verouderde nulmeting met meetperiode',async({page})=>{
  await page.route(/api\.luchtmeetnet\.nl\/open_api\/stations(?:\?.*|\/NL10643(?:\/measurements.*)?)$/,route=>{
    const path=new URL(route.request().url()).pathname
    if(path.endsWith('/measurements'))return route.fulfill({json:{data:[{
      value:0,formula:'PM25',timestamp_measured_start:'2026-01-01T10:00:00+01:00',timestamp_measured_end:'2026-01-01T11:00:00+01:00',
    }]}})
    if(path.endsWith('/NL10643'))return route.fulfill({json:{data:{type:'Municipal',organisation:'RIVM',components:['PM25'],
      geometry:{type:'point',coordinates:[5.128183,52.101308]}}}})
    return route.fulfill({json:{data:[{number:'NL10643',location:'Utrecht-Griftpark'}],pagination:{last_page:1}}})
  })
  await page.getByRole('button',{name:'Luchtkwaliteit',exact:true}).click()
  await page.getByRole('button',{name:'Stationsoverzicht ophalen'}).click()
  await page.getByLabel('Meetstation',{exact:true}).selectOption('NL10643')
  await page.getByRole('button',{name:'Laatste meting ophalen'}).click()
  await expect(page.getByText('PM2,5 · 0 µg/m³')).toBeVisible()
  await expect(page.getByText(/Verouderde meetwaarde/)).toBeVisible()
  await expect(page.getByText(/Meetperiode/)).toBeVisible()
  await page.getByRole('button',{name:/Toon meetstation op kaart/}).click()
  await expect(page.getByRole('status')).toContainText('Meetstation op kaart · Utrecht-Griftpark')
})
test('watermetingen houden de incidentlocatie vast en verbergen oude reeksen',async({page})=>{
  const d=new Date().toISOString()
  await page.route(/geo\.rijkswaterstaat\.nl\/services\/ogc\/hws\/DDAPI20\/ows\?/,route=>route.fulfill({json:{
    type:'FeatureCollection',numberMatched:2,features:[
      {geometry:{type:'Point',coordinates:[5.125,52.092]},properties:{NAAM:'Testmeetpunt dichtbij',CODE:'testeen',GROOTHEIDCODE:'WATHTE',WAARDE_LAATSTE_METING:-42,HOEDANIGHEIDCODE:'NAP',EENHEIDCODE:'cm',KWALITEITSWAARDE_CODE:'00',TIJDSTIP_LAATSTE_METING:d}},
      {geometry:{type:'Point',coordinates:[5.126,52.092]},properties:{NAAM:'Historische testreeks',CODE:'testtwee',GROOTHEIDCODE:'WATHTE',WAARDE_LAATSTE_METING:0,HOEDANIGHEIDCODE:'NAP',EENHEIDCODE:'cm',KWALITEITSWAARDE_CODE:'00',TIJDSTIP_LAATSTE_METING:'2003-01-01T10:00:00Z'}},
    ],
  }}))
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await page.getByRole('button',{name:'Watermetingen',exact:true}).click()
  await page.getByRole('button',{name:'Watermetingen rond locatie ophalen'}).click()
  await expect(page.getByText('-42 cm t.o.v. NAP')).toBeVisible()
  await expect(page.getByText('Historische testreeks')).toHaveCount(0)
  await page.getByLabel(/Alleen bruikbare waarden/).uncheck()
  await expect(page.getByText('Historische testreeks')).toBeVisible()
  await expect(page.getByText('Verouderde meting')).toBeVisible()
  await page.getByRole('button',{name:'Toon meetpunt op kaart'}).first().click()
  await expect(page.getByRole('status')).toContainText('Testmeetpunt dichtbij')
  await expect(page.locator('.map-breadcrumb')).toContainText('52.092, 5.121')
})
test('ketenpartners tonen het watergezag alleen op het gekozen watervlak',async({page})=>{
  const at=[5.07619,52.10089]
  const geometry={type:'Polygon',coordinates:[[
    [5.076,52.100],[5.077,52.100],[5.077,52.102],[5.076,52.102],[5.076,52.100],
  ]]}
  const collection=(properties:Record<string,string>,area=geometry)=>({type:'FeatureCollection',features:[{type:'Feature',geometry:area,properties}]})
  let national=true
  await page.route(/brk-bestuurlijke-gebieden\/wms\/v1_0\?/,route=>{
    const request=new URL(route.request().url()).searchParams
    if(request.get('REQUEST')!=='GetFeatureInfo')return route.abort()
    return request.get('QUERY_LAYERS')==='Gemeentegebied'?route.fulfill({status:403}):route.fulfill({json:{features:[]}})
  })
  await page.route(/api\.pdok\.nl\/lv\/bgt\/ogc\/v1\/collections\/waterdeel\/items/,route=>route.fulfill({json:collection({type:'waterloop',status:'bestaand'})}))
  await page.route(/api\.pdok\.nl\/hwh\/waterschappen-oppervlaktewateren-imwa\/ogc\/v1\/collections\/(waterdeel|oppervlaktewaterlichaam)\/items/,route=>{
    const area=route.request().url().includes('/oppervlaktewaterlichaam/')?{type:'Polygon',coordinates:[[
      [5.076,52.100],[5.08,52.100],[5.08,52.102],[5.076,52.102],[5.076,52.100],
    ]]}:geometry
    return route.fulfill({json:collection({statusobject:'gerealiseerd',waterbeheerder:'Hoogheemraadschap De Stichtse Rijnlanden'},area)})
  })
  let requests=0
  await page.route(/geo\.rijkswaterstaat\.nl\/services\/ogc\/gdr\/omgevingswet\/ows/,route=>{
    ++requests
    const filter=new URL(route.request().url()).searchParams.get('FILTER')
    expect(filter).toContain(at.join(' '))
    return route.fulfill({contentType:'application/xml',body:
      '<wfs:FeatureCollection xmlns:wfs="http://www.opengis.net/wfs/2.0" numberMatched="'+(national?1:0)+'"/>'})
  })
  const find=async (coordinate:string)=>{
    await page.getByLabel('Zoek adres, postcode of coördinaten').fill(coordinate)
    await page.getByRole('button',{name:'Zoeken',exact:true}).click()
    await page.getByRole('button',{name:'Kaarttools',exact:true}).click()
  }
  const card=page.getByRole('region',{name:'Bevoegd gezag op het water'})
  await find('52.10089, 5.07619')
  await expect(card).toContainText('Rijkswaterstaat namens de minister')
  national=false
  await page.getByRole('button',{name:'Bestuurlijke locatieanalyse uitvoeren'}).click()
  await expect(card).toContainText('Hoogheemraadschap De Stichtse Rijnlanden')
  await expect(page.getByText('Bronnen bevraagd om', {exact:false})).toBeVisible()
  await find('52.10089, 5.0771')
  await expect(page.getByText('Waterligging en waterbeheer controleren…')).toHaveCount(0)
  await expect(card).toHaveCount(0)
  expect(requests).toBe(2)
  await page.getByRole('button',{name:'Informatiebronnen',exact:true}).click()
  const locationStatus=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Bestuurlijke locatieanalyse en watergezag \(/})})
  await locationStatus.locator('summary').click()
  await expect(locationStatus.getByRole('listitem').filter({hasText:'Waterkwaliteitsbeheer Rijk'})).toContainText('Geen treffer in de bevraagde selectie')
  await expect(locationStatus.getByRole('listitem').filter({hasText:'Gemeente · Kadaster'})).toContainText('Opvraag mislukt')
})
test('waterincidentanalyse onderscheidt objectbeheer, waterschap en beperkte dekking',async({page})=>{
  await page.route(/api\.pdok\.nl\/hwh\/waterschappen-(oppervlaktewateren|kunstwerken)-imwa\/.*\/items/,route=>{
    const url=new URL(route.request().url())
    const id=url.pathname.split('/').at(-2)
    if(id==='sluis')return route.fulfill({status:403})
    const channel={type:'Feature',id:'w1',geometry:{type:'LineString',coordinates:[[5.122,52.091],[5.122,52.093]]},
      properties:{naam:'Testwatergang',waterbeheerder:'Geregistreerde beheerder',tijdstipregistratie:'2026-02-01T10:00:00Z'}}
    const pump={type:'Feature',id:'g1',geometry:{type:'Point',coordinates:[5.125,52.092]},properties:{naam:'Testgemaal'}}
    return route.fulfill({json:{type:'FeatureCollection',features:id==='waterdeel'?[channel]:id==='gemaal'?[pump]:[],
      links:id==='waterdeel'?[{rel:'next'}]:[]}})
  })
  await page.route(/waterschappen-waterschapsgrenzen-imso\/wms/,route=>route.fulfill({json:{features:[{properties:{naam:'Territoriaal waterschap'}}]}}))
  await page.route(/geo\.rijkswaterstaat\.nl\/services\/ogc\/hws\/DDAPI20\/ows\?/,route=>{
    const waterHeight=route.request().url().includes('WATHTE')
    return route.fulfill({json:{type:'FeatureCollection',features:waterHeight?[{
      geometry:{type:'Point',coordinates:[5.151,52.092]},properties:{NAAM:'Meetpunt buiten objectcirkel',CODE:'m1',
        GROOTHEIDCODE:'WATHTE',WAARDE_LAATSTE_METING:12,HOEDANIGHEIDCODE:'NAP',EENHEIDCODE:'cm',KWALITEITSWAARDE_CODE:'00',
        TIJDSTIP_LAATSTE_METING:'2003-01-01T10:00:00Z'},
    }]:[]}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.092, 5.121')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await page.getByRole('button',{name:'Watermetingen',exact:true}).click()
  await page.getByRole('button',{name:'Waterincidentanalyse',exact:true}).click()
  await page.getByRole('button',{name:'Waterincidentanalyse uitvoeren'}).click()
  await expect(page.getByText('Territoriaal waterschap',{exact:true})).toBeVisible()
  await expect(page.getByText('Geregistreerde waterbeheerder · Geregistreerde beheerder',{exact:true})).toBeVisible()
  await expect(page.locator('summary').filter({hasText:'Sluizen'})).toContainText('Bron onbereikbaar')
  await expect(page.locator('summary').filter({hasText:'Waterdelen'})).toContainText('1 object · deelresultaat')
  await page.locator('summary').filter({hasText:'Waterhoogte'}).click()
  await expect(page.getByText(/Meetpunt buiten objectcirkel/)).toBeVisible()
  await expect(page.getByText(/12 cm t.o.v. NAP.*verouderd/)).toBeVisible()
  await page.getByRole('button',{name:/Testwatergang ·/}).click()
  await expect(page.locator('.map-breadcrumb')).toContainText('52.092, 5.121')
  await page.getByRole('button',{name:'Watermetingen',exact:true}).click()
  await page.locator('summary').filter({hasText:'Waterdelen'}).click()
  await page.getByRole('button',{name:'Gebruik als onderzoekspunt'}).click()
  await expect(page.locator('.map-breadcrumb')).toContainText('Testwatergang')
  await expect(page.getByText('Waterbeeld rond de locatie')).toHaveCount(0)
  await page.getByRole('button',{name:'Informatiebronnen',exact:true}).click()
  const waterStatus=page.locator('details').filter({has:page.locator('summary').filter({hasText:/^Waterincidentanalyse \(/})})
  await waterStatus.locator('summary').click()
  await expect(waterStatus.getByRole('listitem').filter({hasText:'Waterdelen ·'})).toContainText('Beperkt antwoord')
  await expect(waterStatus.getByRole('listitem').filter({hasText:'Sluizen ·'})).toContainText('Opvraag mislukt')
  await expect(waterStatus.getByRole('listitem').filter({hasText:'Stuwen ·'})).toContainText('Geen treffer in de bevraagde selectie')
})
test('adres verschijnt tijdens typen en wordt met een tik gekozen',async({page})=>{
  await page.route(/locatieserver.*\/suggest\?/,route=>route.fulfill({json:{response:{docs:[
    {id:'adres-test',weergavenaam:'Teststraat 1, Utrecht'},
  ]}}}))
  await page.route(/locatieserver.*\/lookup\?/,route=>route.fulfill({json:{response:{docs:[
    {weergavenaam:'Teststraat 1, Utrecht',centroide_ll:'POINT(5.121 52.092)'},
  ]}}}))
  await page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'}).fill('Teststraat')
  await page.getByRole('option',{name:'Teststraat 1, Utrecht',exact:true}).click()
  await expect(page.locator('.map-breadcrumb')).toContainText('Teststraat 1, Utrecht')
})
test('GPS probeert opnieuw als de eerste locatiebepaling geen positie geeft',async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(navigator,'geolocation',{value:{
      getCurrentPosition(success:PositionCallback,error:PositionErrorCallback,options:PositionOptions){
        window.setTimeout(()=>{
          if(!options.enableHighAccuracy){error({code:2,message:'mock',PERMISSION_DENIED:1,POSITION_UNAVAILABLE:2,TIMEOUT:3});return}
          success({coords:{longitude:5.125,latitude:52.10,accuracy:24},timestamp:Date.now()} as GeolocationPosition)
        },0)
      },
    }})
  })
  await page.reload()
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await page.getByRole('button',{name:'Huidige GPS-locatie',exact:true}).click()
  await expect(page.getByText('GPS ±24 m')).toBeVisible()
  await expect(page.locator('.map-breadcrumb')).toContainText('52.10000, 5.12500')
})
test('testdocument blijft na offline herladen downloadbaar en gaat alleen mee in de back-up',async({page,context})=>{
  test.setTimeout(75_000)
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.12')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  const incidents=page.getByRole('button',{name:'Incidenten',exact:true})
  const workspace=page.getByRole('button',{name:'Werkruimte',exact:true})
  const documents=page.getByRole('button',{name:'Documenten',exact:true})
  await incidents.click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await workspace.click()
  await documents.click()
  const input=page.getByLabel('Kies testdocument',{exact:true})
  const text='Synthetische overdracht, vertrouwelijk noch operationeel.\n'
  const choose=(name:string,content:string)=>input.evaluate((element,{name,content})=>{
    const files=new DataTransfer()
    files.items.add(new File([content],name,{type:'application/octet-stream'}))
    const field=element as HTMLInputElement
    field.files=files.files
    field.dispatchEvent(new Event('change',{bubbles:true}))
  },{name,content})
  const save=page.getByRole('button',{name:'Testdocument bewaren'})
  await choose('proef.pdf','<html>Vermomde invoer</html>')
  await save.click()
  await expect(page.getByRole('alert')).toContainText('De inhoud komt niet overeen')
  await choose('overdracht.txt',text)
  await save.click()
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.documents?.[0]?.name).toBe('overdracht.txt')

  await page.getByRole('complementary',{name:'Incidenten',exact:true}).getByRole('button',{name:'Rapportage',exact:true}).click()
  const reportExport=page.waitForEvent('download')
  await page.getByRole('button',{name:'JSON',exact:true}).click()
  const exported=JSON.parse(await downloadedText(await reportExport))
  expect(exported.incident.documents[0]).toMatchObject({name:'overdracht.txt',format:'txt'})
  expect(exported.incident.documents[0]).not.toHaveProperty('content')
  const backupExport=page.waitForEvent('download')
  await page.getByRole('button',{name:'Incidentback-up met bijlagen',exact:true}).click()
  const backup=JSON.parse(await downloadedText(await backupExport))
  expect(backup.data.incidents[0].documents[0].content).toBe(btoa(text))
  await restoreLocalData(page,backup.data)

  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:20_000}).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await incidents.click()
  if(!(await workspace.isVisible()))await page.getByRole('button',{name:/OVD-/}).first().click()
  await workspace.click()
  await documents.click()
  const downloaded=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download document',exact:true}).click()
  expect(await downloadedText(await downloaded)).toBe(text)
  await page.getByRole('button',{name:'Testdocument verwijderen',exact:true}).click()
  await expect(page.getByText('overdracht.txt',{exact:true})).toBeVisible()
  await page.getByRole('button',{name:'Bevestig verwijderen testdocument',exact:true}).click()
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.documents?.length).toBe(0)
  expect((await localData(page))?.incidents[0]?.log.map(entry=>entry.text)).toContain('Testdocument verwijderd · overdracht.txt')
})
test('testfoto blijft lokaal en offline beschikbaar, met expliciete foto-export',async({page,context},testInfo)=>{
  test.setTimeout(75_000)
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.12')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await pinSelection(page)
  const incidents=page.getByRole('button',{name:'Incidenten',exact:true})
  const photos=page.getByRole('button',{name:'Foto’s',exact:true})
  const workspace=page.getByRole('button',{name:'Werkruimte',exact:true})
  await incidents.click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await workspace.click()
  await photos.click()
  const input=page.getByLabel('Kies testfoto (JPEG of PNG)',{exact:true})
  const useJpeg=!!testInfo.project.use.hasTouch
  const selectFile=(accepted:boolean)=>input.evaluate(async (element,{ok,jpeg})=>{
    const canvas=document.createElement('canvas')
    canvas.width=8;canvas.height=6
    const ctx=canvas.getContext('2d')!
    ctx.fillStyle='#ff7000'
    ctx.fillRect(0,0,8,6)
    const type=jpeg?'image/jpeg':'image/png'
    let image:Blob|string=ok?await new Promise<Blob>(resolve=>canvas.toBlob(blob=>resolve(blob!),type)):'<svg />'
    if(jpeg&&image instanceof Blob){
      const marker=new TextEncoder().encode('Exif\0\0SYNTHETISCHE_LOCATIEMETADATA')
      image=new Blob([image.slice(0,2),Uint8Array.of(255,225,0,marker.length+2),marker,image.slice(2)],{type})
    }
    const files=new DataTransfer()
    files.items.add(new File([image],jpeg?'test.jpg':'test.png',{type}))
    const field=element as HTMLInputElement
    field.files=files.files
    field.dispatchEvent(new Event('change',{bubbles:true}))
  },{ok:accepted,jpeg:useJpeg})
  await selectFile(false)
  await page.getByLabel('Titel testfoto',{exact:true}).fill('Synthetisch oefenbeeld')
  await page.getByRole('button',{name:'Testfoto bewaren',exact:true}).click()
  await expect(page.getByRole('alert')).toContainText('geldig JPEG- of PNG-bestand')
  await selectFile(true)
  await page.getByRole('button',{name:'Testfoto bewaren',exact:true}).click()
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.photos?.[0]?.width).toBe(8)
  await page.getByText('Synthetisch oefenbeeld',{exact:true}).click()
  await expect.poll(()=>page.getByRole('img',{name:'Synthetisch oefenbeeld'}).evaluate(image=>(image as HTMLImageElement).naturalWidth)).toBe(8)

  await page.getByRole('complementary',{name:'Incidenten',exact:true}).getByRole('button',{name:'Rapportage',exact:true}).click()
  const exported=page.waitForEvent('download')
  await page.getByRole('button',{name:'JSON',exact:true}).click()
  expect(JSON.parse(await downloadedText(await exported)).incident.photos[0]).not.toHaveProperty('jpeg')
  const backupExport=page.waitForEvent('download')
  await page.getByRole('button',{name:'Incidentback-up met testfoto’s',exact:true}).click()
  const backup=JSON.parse(await downloadedText(await backupExport))
  expect(backup.data.incidents[0].photos[0].jpeg).toMatch(/^\/9j/)
  expect(atob(backup.data.incidents[0].photos[0].jpeg)).not.toContain('SYNTHETISCHE_LOCATIEMETADATA')
  const plainPdf=page.waitForEvent('popup')
  await page.getByRole('button',{name:'Afdrukrapport / PDF',exact:true}).click()
  const plainReport=await plainPdf
  await expect(plainReport.getByRole('heading',{name:'Testfoto’s'})).toBeVisible()
  await expect(plainReport.getByRole('img',{name:'Synthetisch oefenbeeld'})).toHaveCount(0)
  await plainReport.close()
  const pdf=page.waitForEvent('popup')
  await page.getByRole('button',{name:'Afdrukrapport met testfoto’s / PDF',exact:true}).click()
  const report=await pdf
  await expect(report.getByRole('img',{name:'Synthetisch oefenbeeld'})).toBeVisible()
  await report.close()
  await restoreLocalData(page,backup.data)

  await expect.poll(()=>page.evaluate(()=>Boolean(navigator.serviceWorker.controller)),{timeout:20_000}).toBe(true)
  await context.setOffline(true)
  await page.reload()
  await incidents.click()
  if(!(await workspace.isVisible()))await page.getByRole('button',{name:/OVD-/}).first().click()
  await workspace.click()
  await photos.click()
  await page.getByText('Synthetisch oefenbeeld',{exact:true}).click()
  await expect.poll(()=>page.getByRole('img',{name:'Synthetisch oefenbeeld'}).evaluate(image=>(image as HTMLImageElement).naturalWidth)).toBe(8)
  await page.getByRole('button',{name:'Testfoto verwijderen',exact:true}).click()
  await expect(page.getByRole('img',{name:'Synthetisch oefenbeeld'})).toBeVisible()
  await page.getByRole('button',{name:'Bevestig verwijderen testfoto',exact:true}).click()
  await expect.poll(async()=> (await localData(page))?.incidents[0]?.photos?.length).toBe(0)
  expect((await localData(page))?.incidents[0]?.log.map(entry=>entry.text)).toContain('Testfoto verwijderd · Synthetisch oefenbeeld')
})
test('historisch modelweer scheidt ontbrekende en toekomstige uren en exporteert alleen historie',async({page})=>{
  await page.clock.setFixedTime(new Date('2026-01-08T16:30:00Z'))
  await page.route(/api\.open-meteo\.com\/v1\/forecast\?/,route=>{
    const url=new URL(route.request().url())
    if(url.searchParams.get('past_days')!=='7')return route.abort()
    const time=['2025-12-30T12:00','2026-01-08T13:00','2026-01-08T14:00','2026-01-08T15:00','2026-01-08T16:00','2026-01-08T17:00']
    return route.fulfill({json:{hourly:{
      time,wind_speed_10m:[90,11,null,17,99,110],wind_gusts_10m:time.map(()=>20),
      wind_direction_10m:time.map(()=>270),temperature_2m:time.map(()=>9),precipitation:time.map(()=>0),
      relative_humidity_2m:time.map(()=>70),
    }}})
  })
  await page.getByLabel('Zoek adres, postcode of coördinaten').fill('52.09, 5.12')
  await page.getByRole('button',{name:'Zoeken',exact:true}).click()
  await page.getByRole('button',{name:'Meteorologie',exact:true}).click()
  await expect(page.getByRole('link',{name:'Officiële KNMI-weerwaarschuwingen'})).toHaveAttribute('href','https://www.knmi.nl/nederland-nu/weer/waarschuwingen')
  await expect(page.getByRole('link',{name:'KNMI-neerslagradar'})).toBeVisible()
  await page.getByText('Historisch modelweer',{exact:true}).click()
  await page.getByRole('button',{name:'Historisch modelweer ophalen',exact:true}).click()
  const hour=page.getByLabel('Historisch modeluur')
  await expect(hour.locator('option')).toHaveCount(2)
  await expect(hour).toHaveValue('1')
  await expect(page.getByText('2 van 168 voltooide modeluren',{exact:false})).toBeVisible()
  await expect(page.getByText(/Wind uit W \(270°\) · naar O \(90°\)/)).toBeVisible()
  const download=page.waitForEvent('download')
  await page.getByRole('button',{name:'Historisch modelweer als CSV'}).click()
  const report=await downloadedText(await download)
  expect(report).toContain('2026-01-08T15:00Z')
  expect(report).not.toContain('2026-01-08T14:00Z')
  expect(report).not.toContain('2026-01-08T16:00Z')
})
test('windkaart laadt meerdere modelpunten en toont de verwachting',async({page})=>{
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.reload()
  const now=new Date().toISOString().slice(0,16)
  const next=new Date(Date.now()+3600_000).toISOString().slice(0,16)
  await page.route(/api\.open-meteo\.com\/v1\/forecast/,route=>{
    const args=new URL(route.request().url()).searchParams
    const points=args.get('latitude')?.split(',')??[]
    expect(points.length).toBeGreaterThan(1)
    return route.fulfill({json:points.map(()=>({
      current:{time:now,wind_speed_10m:4,wind_direction_10m:270},
      hourly:{time:[next],wind_speed_10m:[28],wind_direction_10m:[260]},
    }))})
  })
  await page.getByRole('button',{name:'Meteorologie',exact:true}).click()
  await page.getByRole('button',{name:'Windkaart aanzetten'}).click()
  await expect(page.locator('.wind-map-key')).toContainText('Huidig modeltijdvak')
  const windCanvas=page.locator('.wind-flow-layer canvas')
  await expect(windCanvas).toBeVisible()
  await page.getByRole('button',{name:'Windanimatie afspelen'}).click()
  await expect.poll(()=>windCanvas.evaluate((canvas:HTMLCanvasElement)=>{
    const {width,height}=canvas
    const pixels=canvas.getContext('2d')!.getImageData(0,0,width,height).data
    for(let y=0;y<height;y++){
      let whiteRun=0
      for(let x=0;x<width;x++){
        const i=(y*width+x)*4
        whiteRun=pixels[i]>240&&pixels[i+1]>240&&pixels[i+2]>240&&pixels[i+3]>230?whiteRun+1:0
        // At 4 km/h the streak is about 14 px, with antialiasing at both ends.
        if(whiteRun>=10)return true
      }
    }
    return false
  })).toBe(true)
  const image=()=>windCanvas.evaluate((canvas:HTMLCanvasElement)=>canvas.toDataURL())
  const firstFrame=await image()
  await expect.poll(image).not.toBe(firstFrame)
  await page.getByRole('button',{name:'Windanimatie pauzeren'}).click()
  await expect(page.getByRole('button',{name:'Windanimatie afspelen'})).toBeVisible()
  await page.getByRole('button',{name:'Meteorologie',exact:true}).click()
  await page.getByLabel('Windkaart modeltijd').selectOption('1')
  await expect(page.locator('.wind-map-key')).toContainText('Verwachting')
})
