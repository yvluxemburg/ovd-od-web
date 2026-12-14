import {expect,test} from '@playwright/test'
import {terrainService} from '../../src/services/terrainManagement'

test('SNL-kaart, zoeken, kaartklik en incidentanalyse gebruiken dezelfde registraties',async({page})=>{
  test.setTimeout(60_000)
  const bounds=[5.196,52.087,5.204,52.093]
  const [left,bottom,right,top]=bounds
  const polygon={type:'Polygon',coordinates:[[[left,bottom],[right,bottom],[right,top],[left,top],[left,bottom]]]}
  const records=['Oefenbeheer Actief','Oefenbeheer Verlopen'].map((name,index)=>({
    type:'Feature',id:index+1,geometry:polygon,properties:{objectid:index+1,naam_beheerder:name,
      regeling:'SNL-test',beheertype:'N15.02',beheertype_omschrijving:'Oefenbos',begindatum:Date.UTC(2020,0,1),einddatum:Date.UTC(index?2024:2090,11,31)},
  }))
  const collection={type:'FeatureCollection',features:records}
  await page.route(url=>url.protocol==='https:',route=>route.abort())
  await page.route(url=>url.href.startsWith(terrainService),route=>{
    const url=new URL(route.request().url()),q=url.searchParams
    if(q.has('returnExtentOnly'))return route.fulfill({json:{extent:{xmin:left,ymin:bottom,xmax:right,ymax:top}}})
    if(q.has('returnDistinctValues'))return route.fulfill({json:{features:records.map(({properties})=>({attributes:properties}))}})
    if(!url.pathname.endsWith('/query'))return route.fulfill({json:{drawingInfo:{renderer:{uniqueValueInfos:records.map(({properties})=>({value:properties.naam_beheerder,symbol:{color:[45,130,75,255]}}))}}}})
    return route.fulfill({json:collection})
  })
  await page.goto('./')
  const search=page.getByRole('combobox',{name:'Zoek adres, postcode of coördinaten'})
  await search.fill('beheerder: oefen')
  await page.getByRole('option',{name:'Oefenbeheer Actief · SNL'}).click()
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await expect(page.getByRole('switch',{name:'Terreinbeheerders'})).toHaveAttribute('aria-checked','true')
  await page.getByRole('button',{name:/^Terreinbeheerders/}).click()
  await page.getByText('Legenda en beheerdersfilter',{exact:false}).click()
  await page.getByRole('button',{name:'Toon alle beheerders'}).click()
  await page.getByRole('combobox',{name:'Geldigheid beheerovereenkomsten'}).selectOption('active')
  await page.getByRole('button',{name:'Paneel sluiten'}).click()
  const map=page.getByLabel('Interactieve kaart')
  await map.click()
  const info=page.getByRole('region',{name:'Kaartobjecten',exact:true})
  await expect(info.getByRole('heading',{name:'Oefenbeheer Actief',exact:true})).toBeVisible()
  await expect(info.getByRole('heading',{name:'Oefenbeheer Verlopen',exact:true})).toHaveCount(0)
  await info.getByRole('button',{name:'Kaartobjecten sluiten'}).click()
  await page.getByRole('button',{name:'Kaartlagen',exact:true}).click()
  await page.getByRole('button',{name:/^Terreinbeheerders/}).click()
  await page.getByRole('combobox',{name:'Geldigheid beheerovereenkomsten'}).selectOption('all')
  await page.getByRole('button',{name:'Paneel sluiten'}).click()
  await map.click()
  await expect(info.getByRole('heading',{name:'Oefenbeheer Verlopen',exact:true})).toBeVisible()
  await expect(info).toContainText('Meerdere terreinbeheerders geregistreerd')
  await expect(info).toContainText('Verlopen')
  await expect(info.getByRole('link',{name:'Bekijk bronregistratie'})).toHaveAttribute('href',terrainService)
  await info.getByRole('button',{name:'Kaartobjecten sluiten'}).click()
  await page.getByRole('button',{name:'Incidentlocatie plaatsen',exact:true}).click()
  await page.getByRole('button',{name:'Gebruik geselecteerde locatie',exact:true}).click()
  await page.getByRole('button',{name:'Incidenten',exact:true}).click()
  await page.getByRole('button',{name:'Nieuw incident'}).click()
  await page.getByRole('button',{name:'Incident registreren'}).click()
  await page.getByRole('button',{name:'Omgevingsanalyse',exact:true}).click()
  await page.getByRole('button',{name:/Analyseer en log bij incident/}).click()
  const analysis=page.getByRole('region',{name:'Terreinbeheerders in onderzoeksgebied'})
  await expect(analysis).toContainText('Oefenbeheer Actief')
  await expect(analysis).toContainText('Overlap tussen verschillende beheerders')
  const downloaded=page.waitForEvent('download')
  await page.getByRole('button',{name:'GeoJSON',exact:true}).click()
  const stream:AsyncIterable<Uint8Array>=await (await downloaded).createReadStream()
  const decoder=new TextDecoder()
  let contents=''
  for await(const chunk of stream)contents+=decoder.decode(chunk,{stream:true})
  expect(JSON.parse(contents+decoder.decode()).terrain.rows).toHaveLength(2)
})
