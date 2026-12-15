import {describe,expect,it,vi} from 'vitest'
import {planningCatalog,planningLayers} from '../src/features/planning/catalog'
import {normalizePlanning,parsePlanningResponse,planningDocumentUrl} from '../src/features/planning/location'

describe('openbare planologische registratie',()=>{
  it('migreert versie 5 met 39 uitgeschakelde planlagen',()=>{
    const previous={...defaults,catalogRevision:5 as const,layers:defaults.layers.filter(layer=>!layer.id.startsWith('plan-'))}
    expect(updateCatalog(previous).layers).toEqual([...previous.layers,...planningLayers])
    expect(planningCatalog).toHaveLength(39)
    expect(planningLayers.every(layer=>!layer.active)).toBe(true)
  })
  it('scheidt overlappende planobjecten en weigert onveilige documentlinks',()=>{
    const raw=parsePlanningResponse("GetFeatureInfo results:\nLayer 'enkelbestemming'\n  Feature 1:\n    naam = 'Wonen'\n    datum = '2024-01-01'\n  Feature 2:\n    naam = 'Gemengd'\n    vaststellingsdatum = '2023-01-01'\n",['enkelbestemming'])
    const items=raw.map(row=>normalizePlanning(row,'imro'))
    expect(items.map(item=>item.name)).toEqual(['Wonen','Gemengd'])
    expect(items[0].dates).toMatchObject({plan:'2024-01-01',adopted:undefined})
    expect(items[1].dates.adopted).toBe('2023-01-01')
    expect(planningDocumentUrl('javascript:alert(1)')).toBeUndefined()
    expect(planningDocumentUrl('https://ruimtelijkeplannen.nl.example.com/doc')).toBeUndefined()
    expect(planningDocumentUrl('http://ruimtelijkeplannen.nl/documents/x')).toBe('https://ruimtelijkeplannen.nl/documents/x')
  })
  it('onderscheidt een leeg planantwoord van een fout en verwerkt HTML als tekst',()=>{
    expect(parsePlanningResponse('GetFeatureInfo results:\n\n  Search returned no results.',['bouwvlak'])).toEqual([])
    expect(()=>parsePlanningResponse('<ServiceExceptionReport/>',['bouwvlak'])).toThrow()
    const html='<html><title>GetFeatureInfo output</title><table><caption>bouwvlak</caption><tr><th>naam</th></tr><tr><td><script>alert(1)</script>Publiek &amp; groen</td></tr></table></html>'
    const rows=parsePlanningResponse(html,['bouwvlak'])
    expect(rows[0].properties.naam).toBe('Publiek & groen')
  })
  it('koppelt een DSO-bronvariant aan de opgevraagde gebiedsaanwijzingen',()=>{
    const body="GetFeatureInfo results:\nLayer 'LU.ZoningElement.local'\n  Feature 7:\n    description = 'Oefenaanwijzing'\n"
    const rows=parsePlanningResponse(body,['LU.SpatialPlan','LU.ZoningElement'])
    expect(rows[0].layer).toBe('LU.ZoningElement')
    expect(normalizePlanning(rows[0],'dso').name).toBe('Oefenaanwijzing')
  })
})
import VectorLayer from 'ol/layer/Vector'
import Feature from 'ol/Feature'
import Circle from 'ol/geom/Circle'
import Polygon from 'ol/geom/Polygon'
import {get as getProjection} from 'ol/proj'
import {defaults,updateCatalog,validateConfig,safeUrl} from '../src/config'
import {combineBackup,makeBackup,parseBackup} from '../src/features/settings/backup'
import {csv,environmentPrintText,reportGeo,reportRows} from '../src/features/reports'
import {createSnapshot,recordSnapshot,savedPointCount,snapshotAnalysisSummary,snapshotGeo,validSnapshot} from '../src/features/incidents/incidentSnapshots'
import {prepareIncidentDocument,readIncidentDocument} from '../src/features/incidents/incidentDocuments'
import {openActions,recordAction,sitrepText,type ActionInput} from '../src/features/incidents/incidentWork'
import {recordSample,sampleFeatures,sampleRows,type SampleInput} from '../src/features/incidents/incidentSamples'
import {handoverText} from '../src/features/incidents/incidentHandover'
import {moveIncident,searchIncidents} from '../src/features/incidents/incidentArchive'
import {createIncidentRecord,newIncidentDraft} from '../src/features/incidents/incidentDraft'
import type {Incident,LocalData} from '../src/storage'
import {coordinateLabel,distance,downwind,fromRD,parseCoordinate,ring,toRD} from '../src/features/geometry'
import {elevationUrl,readElevation,sampleElevationLine} from '../src/features/map/elevationProfile'
import {fileElevationRoutes} from '../src/features/map/fileElevationRoutes'
import {fieldKeys,readPublished} from '../src/features/population/catalog'
import {indexHomes,overlapWithCell,projectPopulationArea,summarizePopulation} from '../src/features/population/calculate'
import {compareAreas,intersectAreas} from '../src/features/population/scenarios'
import {gridBounds,revCategory,type Cell} from '../src/features/population/sources'
import type {Coordinate} from '../src/config'
import type {AreaGeometry} from '../src/features/researchArea'
import {analysisOutline,boundaryGeometry,boundarySize,pointInResearchArea,polygonGeometry,readResearchArea,readSearchBoundary} from '../src/features/researchArea'
import {createLayer,geojson} from '../src/features/map/layers'
import {describeMapObject} from '../src/features/map/objectInfo'
import {recordMapObject,type MapObjectSelection} from '../src/features/incidents/incidentMapObjects'
import {findLegalTopics,legalLink,legalReviewStatus,legalSources,legalTopics} from '../src/features/legal/knowledgeCatalog'
import {mergeP2000,p2000Window,recentP2000,type P2000Alert} from '../src/services/p2000'
import {incidentAnalysisMode,profileWindSector,withAnalysisRadius} from '../src/features/incidents/profileAnalysis'
import {DrawingHistory,exportDrawing,validDrawing} from '../src/features/map/drawings'
import {parseLocalMapFile} from '../src/features/map/localFiles'
import {fileSearchAreas} from '../src/features/map/fileSearchAreas'
import {selectSpatialObjects,spatialSelectionGeo} from '../src/features/map/spatialSelection'
import {activateMapProfile,finishMapProfile,informationLayerLimit,readMapProfileRestore} from '../src/features/map/mapProfiles'
import {analyzeTerrain,calculateTerrain} from '../src/features/terrainAnalysis'
import {fetchTerrain,terrainCredit,terrainId,terrainService,terrainStatus,type TerrainPolygon} from '../src/services/terrainManagement'

describe('SNL-terreinbeheer',()=>{
  const rectangle=(left:number,right:number):AreaGeometry=>({type:'Polygon',coordinates:[[
    [left,450000],[right,450000],[right,450100],[left,450100],[left,450000],
  ].map(point=>fromRD(point as Coordinate))]})
  const record=(id:number,manager:string,left:number,right:number):TerrainPolygon=>({
    id,geometry:rectangle(left,right),record:{manager,province:'Utrecht',source:terrainCredit,sourceUrl:terrainService,
      type:'Oefenbeheertype',scheme:'SNL',start:'2025-01-01',end:'2028-12-31',updated:'',status:'Actief'},
  })
  it('knipt in RD, verenigt per beheerder en telt overlap tussen beheerders één keer',()=>{
    const result=calculateTerrain(rectangle(140000,140100),fromRD([140075,450050]),[
      record(1,'A',139980,140060),record(2,'A',140040,140080),record(3,'B',140070,140120),record(4,'C',140070,140085),
    ])
    expect(result.partial).toBe(false)
    expect(result.rows.map(row=>[row.name,row.polygons,row.atIncident])).toEqual([['A',2,true],['B',1,true],['C',1,true]])
    expect(result.rows[0].m2).toBeCloseTo(8000,1)
    expect(result.rows[0].percent).toBeCloseTo(80,2)
    expect(result.overlapM2).toBeCloseTo(1500,1)
  })
  it('laat aflopende overeenkomsten op de einddatum actief en behandelt ontbrekende grenzen conservatief',()=>{
    expect(terrainStatus('2020-01-01','2026-12-14','2026-12-14')).toBe('Actief')
    expect(terrainStatus('2020-01-01','2026-12-14','2026-12-15')).toBe('Verlopen')
    expect(terrainStatus('2027-01-01','','2026-12-14')).toBe('Toekomstig')
    expect(terrainStatus('2020-01-01','','2026-12-14')).toBe('Onbekend')
  })
  it('voegt de kaartlaag toe aan een bestaand catalogusprofiel zonder activering',()=>{
    const previous={...defaults,catalogRevision:4 as const,layers:defaults.layers.filter(layer=>layer.id!==terrainId)}
    const updated=updateCatalog(previous)
    expect(updated.layers.slice(0,-1)).toEqual(previous.layers)
    expect(updated.layers.at(-1)).toMatchObject({id:terrainId,active:false})
    expect(validateConfig(updated)).toEqual(updated)
  })
  it('pagineert een begrensde bronquery en verwijdert dubbele object-ID’s',async()=>{
    const fetch=vi.fn(async (url:string)=>{
      const offset=Number(new URL(url).searchParams.get('resultOffset'))
      const feature=(objectid:number)=>({type:'Feature',geometry:rectangle(140000,140100),properties:{objectid,naam_beheerder:'Oefenbeheer'}})
      return Response.json({type:'FeatureCollection',exceededTransferLimit:!offset,features:offset?[feature(1),feature(2)]:[feature(1)]})
    })
    vi.stubGlobal('fetch',fetch)
    try{
      const batch=await fetchTerrain([5.27,52.07,5.28,52.08],new AbortController().signal)
      expect(fetch).toHaveBeenCalledTimes(2)
      expect(batch.polygons.map(item=>item.id)).toEqual([1,2])
      expect(batch.partial).toBe(false)
    }finally{vi.unstubAllGlobals()}
  })
  it('onderscheidt een lege selectie, buiten Utrecht en een onbeschikbare bron',async()=>{
    const province=rectangle(139900,140200)
    let fail=false
    vi.stubGlobal('fetch',vi.fn(async (url:string)=>url.startsWith(terrainService)?
      fail?new Response(null,{status:503}):Response.json({type:'FeatureCollection',features:[]}):
      Response.json({features:[{geometry:province,properties:{naam:'Utrecht'}}]})))
    const signal=new AbortController().signal
    try{
      expect((await analyzeTerrain(rectangle(140000,140100),fromRD([140000,450050]),[5.1,52,5.2,52.01],signal)).state).toBe('empty')
      expect((await analyzeTerrain(rectangle(141000,141100),fromRD([141000,450050]),[5.2,52,5.3,52.01],signal)).state).toBe('outside')
      fail=true
      expect((await analyzeTerrain(rectangle(140000,140100),fromRD([140000,450050]),[5.3,52,5.4,52.01],signal)).state).toBe('unavailable')
    }finally{vi.unstubAllGlobals()}
  })
  it('bewaart de beheeranalyse bij een incident en neemt die op in de bestaande rapporten',()=>{
    const center=fromRD([140075,450050])
    const at='2026-12-14T10:00:00Z'
    const incident=createIncidentRecord({...newIncidentDraft(defaults.incidentTypes,new Date(at)),location:center},defaults.incidentTypes,'oefen-incident')!
    const calculations=calculateTerrain(rectangle(140000,140100),center,[record(1,'Oefenbeheer',140000,140100)])
    const analysis={center,at,radius:100,results:[],coverage:[],terrain:{...calculations,state:'success' as const,at}}
    const snapshot=createSnapshot(incident,{id:'oefen-opname',at,label:'Terreinbeheer',config:defaults,analysis,weather:null})
    const saved=recordSnapshot(incident,snapshot,'oefen-log',true)
    expect(validSnapshot(snapshot)).toBe(true)
    expect(saved.log.at(-1)?.text).toContain('Oefenbeheer')
    expect(JSON.stringify(reportRows(defaults,saved,null,null))).toContain('Oefenbeheer')
    expect(environmentPrintText(analysis,'metric')).toContain('Oefenbeheer')
    expect(JSON.stringify(reportGeo(saved,null))).toContain('Oefenbeheer')
  })
})
import {isStale} from '../src/services/sources'
import {airFreshness,latestAirMeasurement} from '../src/services/air'
import {normalizeWaterReading,waterFreshness} from '../src/services/water'
import {environmentMapCount,summarizeEnvironment} from '../src/features/summarizeEnvironment'
import {normalizeWindGrid} from '../src/features/weather/windField'
import type {Analysis, Result} from '../src/features/environment'
import {forgetChangedLayers,forgetSource,getSourceStatus,observeSource,recordSource,subscribeSourceStatus} from '../src/services/sourceStatus'

describe('lokale testdocumenten',()=>{
  it('bewaart de exacte bytes en toetst bestandstype en inhoud bij herstel',async()=>{
    const bytes='{"oefening":"synthetisch"}'
    const document=await prepareIncidentDocument(new File([bytes],'../Test.JSON',{type:'application/json'}))
    expect(document.name).toBe('_Test.json')
    expect(new TextDecoder().decode(readIncidentDocument(document))).toBe(bytes)
    expect(readIncidentDocument({...document,size:1})).toBeUndefined()
    expect(readIncidentDocument({...document,name:'../../test.json'})).toBeUndefined()
    expect(readIncidentDocument({...document,content:'<svg>'})).toBeUndefined()
    await expect(prepareIncidentDocument(new File(['%PDF-1.7\n<script>'],'test.pdf'))).rejects.toThrow('bestandstype')
    await expect(prepareIncidentDocument(new File(['ongeldige json'],'test.json'))).rejects.toThrow('bestandstype')
    await expect(prepareIncidentDocument(new File(['oefening'],'test.html'))).rejects.toThrow('Kies een PDF')
  })
})

describe('ruimtelijke objectselectie',()=>{
  it('selecteert echte raakvlakken en bewaart de volledige geometrie zonder vrije bronvelden',()=>{
    const area:AreaGeometry={type:'Polygon',coordinates:[
      [[5.12,52.09],[5.13,52.09],[5.13,52.10],[5.12,52.10],[5.12,52.09]],
      [[5.123,52.093],[5.127,52.093],[5.127,52.097],[5.123,52.097],[5.123,52.093]],
    ]}
    const shapes=[
      {type:'Point',coordinates:[5.125,52.095]},
      {type:'LineString',coordinates:[[5.119,52.091],[5.131,52.091]]},
      {type:'Point',coordinates:[5.11,52.09]},
    ]
    const features=geojson.readFeatures({type:'FeatureCollection',features:shapes.map((geometry,index)=>({
      type:'Feature',geometry,properties:{naam:'Proef '+index,privé:'Wordt niet geëxporteerd'},
    }))},{featureProjection:'EPSG:3857'})
    const selection=selectSpatialObjects(area,[{spec:{id:'proef',name:'Proeflaag',credit:'Testbron'},features}])
    expect(selection.objects.map(item=>item.title)).toEqual(['Proef 1'])
    expect(selection.objects[0].extent[0]).toBeCloseTo(5.119,5)
    const exported=spatialSelectionGeo(area,selection)
    expect(exported.features[1].properties).toEqual({naam:'Proef 1',kaartlaag:'Proeflaag',bron:'Testbron'})
  })
})

describe('bevolkingsanalyse met CBS-vierkanten',()=>{
  const [x,y]=[136000,455000]
  const cell:Cell={id:'E1360N4550',bounds:[x,y,x+100,y+100],values:Object.fromEntries(fieldKeys.map(key=>[key,80])) as Cell['values']}
  const rect=(left:number,bottom:number,right:number,top:number):Coordinate[]=>[[x+left,y+bottom],[x+right,y+bottom],[x+right,y+top],[x+left,y+top],[x+left,y+bottom]]
  const area=(rings:Coordinate[][]):AreaGeometry=>({type:'Polygon',coordinates:rings.map(ring=>ring.map(fromRD))})
  const summarize=(rings:Coordinate[][],overrides:Partial<Cell>= {},method:'area'|'bag'|'touched'='area',homes=new Map<string,Coordinate[]>())=>
    summarizePopulation('Test',projectPopulationArea(area(rings)),undefined,100,method,{items:[{...cell,...overrides}],state:'complete'},homes,{state:'skipped',items:[]})
  it('geeft de boekvoorbeelden 32 en 16 en dedupliceert woonobjecten',()=>{
    const shape=rect(0,0,40,100)
    const homes=Array.from({length:25},(_,i)=>({id:String(i),point:[x+(i<5?20:80),y+i+1] as Coordinate}))
    const index=indexHomes([...homes,homes[0]],100)
    expect(gridBounds(cell.id,100)).toEqual(cell.bounds)
    expect(summarize([shape]).fields.aantalInwoners.estimate).toBeCloseTo(32,3)
    expect(summarize([shape],{},'bag',index).fields.aantalInwoners.estimate).toBeCloseTo(16,3)
    expect(summarize([shape],{},'bag').fields.aantalInwoners.estimate).toBeCloseTo(32,3)
    expect(summarize([shape],{},'touched').fields.aantalInwoners.estimate).toBe(80)
  })
  it('behandelt nul, publicatiebeperkingen, ontbrekende gebieden en ruimtelijke bovengrenzen afzonderlijk',()=>{
    expect(readPublished(0)).toBe(0)
    expect(readPublished(-99997)).toBe('withheld')
    expect(readPublished(-99995)).toBe('unavailable')
    expect(revCategory('zeerKwetsbaar')).toBe('zeer kwetsbaar')
    const area=[rect(0,0,120,100)]
    const withheld=summarize(area,{values:{...cell.values,aantalInwoners:'withheld'}})
    expect(withheld.fields.aantalInwoners).toEqual({estimate:null,coverage:0,withheld:1,unavailable:0})
    expect(withheld.high).toBeNull()
    const zero=summarize(area,{values:{...cell.values,aantalInwoners:0}})
    expect(zero.fields.aantalInwoners.estimate).toBe(0)
    expect(Math.abs(zero.fields.aantalInwoners.coverage-10000)).toBeLessThan(.1)
    expect(zero.high).toBeNull()
  })
  it('trekt gaten en binnenringen af, en controleert overlap met een tweede geometrische berekening',()=>{
    const outer=projectPopulationArea(area([rect(0,0,100,100),rect(20,20,60,60)]))
    const inner=projectPopulationArea(area([rect(0,0,10,10)]))
    const independent=compareAreas(outer,projectPopulationArea(area([rect(0,0,100,100)])))
    expect(Math.abs(overlapWithCell(outer.rings,cell.bounds)-8400)).toBeLessThan(.1)
    expect(independent.overlap).toBeCloseTo(8400,1)
    const zone=summarizePopulation('Zone',outer,inner,100,'area',{items:[cell],state:'complete'},new Map(),{state:'skipped',items:[]})
    expect(zone.fields.aantalInwoners.estimate).toBeCloseTo(66.4,2)
    expect(zone.area).toBeCloseTo(8300,1)
  })
  it('geeft een overlap met een gat en telt een gedeelde rand niet als oppervlak',()=>{
    const first=projectPopulationArea(area([rect(0,0,100,100),rect(35,35,65,65)]))
    const second=projectPopulationArea(area([rect(25,0,125,100)]))
    const overlap=intersectAreas(first,second)
    expect(overlap.area).toBeCloseTo(6600,1)
    expect(overlap.geometry.coordinates).toHaveLength(1)
    expect(overlap.geometry.coordinates[0]).toHaveLength(2)
    expect(intersectAreas(first,projectPopulationArea(area([rect(100,0,120,100)]))).area).toBeLessThan(.01)
  })
})

describe('AHN-hoogteprofiel',()=>{
  it('houdt geïmporteerde lijnstukken afzonderlijk en gebruikt alleen horizontale coördinaten',()=>{
    const file=parseLocalMapFile('routes.geojson',JSON.stringify({type:'FeatureCollection',features:[
      {type:'Feature',properties:{},geometry:{type:'Point',coordinates:[5.2,52.09]}},
      {type:'Feature',properties:{name:'Spatiëring'},geometry:{type:'GeometryCollection',geometries:[
        {type:'LineString',coordinates:[[5.12,52.09,45],[5.121,52.091,46]]},
        {type:'MultiLineString',coordinates:[[[5.2,52.09],[5.21,52.09]],[[5.3,52.09],[5.31,52.09]]]},
      ]}},
    ]}))
    const routes=fileElevationRoutes(file.data)
    expect(routes.map(route=>route.id)).toEqual(['1:0','1:1','1:2'])
    expect(routes[0]).toMatchObject({label:'Spatiëring · object 2 · deel 1',line:[[5.12,52.09],[5.121,52.091]]})
    expect(sampleElevationLine(routes[1].line).at(-1)?.meters).toBeLessThan(800)
  })
  it('bemonstert de hele lijn in RD in volgorde, ook na een bocht',()=>{
    const points=sampleElevationLine([fromRD([150000,460000]),fromRD([150100,460000]),fromRD([150100,460100])])
    expect(points).toHaveLength(21)
    expect(points[0].meters).toBe(0)
    expect(points[10].rd[0]).toBeCloseTo(150100,2)
    expect(points[10].rd[1]).toBeCloseTo(460000,2)
    expect(points[20].meters).toBeCloseTo(200,2)
    expect(points[20].rd[1]).toBeCloseTo(460100,2)
    expect(()=>sampleElevationLine([fromRD([150000,460000]),fromRD([150005,460000])])).toThrow(/10 meter/)
    expect(()=>sampleElevationLine([fromRD([150000,460000]),fromRD([161000,460000])])).toThrow(/10 kilometer/)
    expect(new URL(elevationUrl([150000,460000])).searchParams.get('BBOX')).toBe('149989.750,459990.250,150009.750,460010.250')
  })
  it('onderscheidt een hoogte onder NAP, NoData en een ongeldig bronantwoord',()=>{
    const reply=(value_list:unknown)=>({type:'FeatureCollection',features:[{properties:{value_list}}]})
    for(const value of [-3.6,'-3.6',0,'0'])expect(readElevation(reply(value))).toBe(Number(value))
    for(const value of ['',null,'NaN','-9999','3.4028235e+38'])expect(readElevation(reply(value))).toBeNull()
    expect(readElevation({type:'FeatureCollection',features:[]})).toBeNull()
    expect(()=>readElevation({error:'Onbereikbaar'})).toThrow()
  })
})

describe('analysevoorstel bij een incidentprofiel',()=>{
  it('valideert de configuratie, accepteert oude profielen en bewaart de nieuwe instelling in een back-up',()=>{
    const analysis={radius:850,mode:'upwind',angle:42} as const
    const config={...defaults,incidentTypes:defaults.incidentTypes.map((profile,i)=>i===0?{...profile,analysis}:profile)}
    expect(validateConfig(defaults).incidentTypes[0].analysis).toBeUndefined()
    expect(parseBackup(makeBackup({config,incidents:[],complaints:[]})).config.incidentTypes[0].analysis).toEqual(analysis)
    for(const invalid of [{...analysis,radius:20_001},{...analysis,angle:0},{...analysis,mode:'vrij'},{...analysis,radius:100.5}]){
      expect(()=>validateConfig({...config,incidentTypes:[{...config.incidentTypes[0],analysis:invalid}]})).toThrow(/Ongeldig analysevoorstel/)
    }
    expect(withAnalysisRadius([500,1000],850)).toEqual([500,850,1000])
  })
  it('gebruikt de juiste windrichting en laat de bestaande incidenttypes hun standaardvorm houden',()=>{
    const now=Date.parse('2026-01-03T10:00:00Z')
    const wind={at:new Date(now).toISOString(),speed:5,direction:270,gust:7,temperature:10,rain:0,humidity:85}
    const settings={mode:'upwind',radius:850,angle:42} as const
    expect(profileWindSector(settings,wind,now)).toMatchObject({mode:'upwind',angle:42,direction:270})
    expect(profileWindSector({...settings,mode:'downwind'},wind,now)).toMatchObject({direction:90})
    expect(profileWindSector(settings,{...wind,speed:0},now)).toBeUndefined()
    expect(profileWindSector(settings,wind,now+24*60*60_000)).toBeUndefined()
    expect(incidentAnalysisMode('incident-0')).toBe('downwind')
    expect(incidentAnalysisMode('incident-3')).toBe('circle')
  })
})

describe('P2000-kaartperiode',()=>{
  it('houdt de exacte 48-uursgrens aan en dedupliceert dezelfde alarmering',()=>{
    const now=Date.parse('2026-01-03T10:00:00Z')
    const at=(age:number)=>new Date(now-age).toISOString()
    expect(recentP2000(at(p2000Window),now)).toBe(true)
    expect(recentP2000(at(p2000Window+1),now)).toBe(false)
    expect(recentP2000('onbekend',now)).toBe(false)
    const base:P2000Alert={id:'a',at:at(3000),url:'https://zwaailicht.nl/utrecht/demo-a',city:'Utrecht',
      service:'brandweer',priority:'',category:'',position:[5.12,52.09],units:[]}
    expect(mergeP2000([[base,{...base,id:'c',at:at(p2000Window+1)}],[base,{...base,id:'b',at:at(1000)}]],now)
      .map(alert=>alert.id)).toEqual(['b','a'])
  })
})

describe('juridische kennisbank',()=>{
  it('heeft unieke onderwerpen met geldige verwijzingen naar officiële bronnen',()=>{
    expect(new Set(legalTopics.map(topic=>topic.id)).size).toBe(legalTopics.length)
    for(const topic of legalTopics){
      expect(topic.references.length).toBeGreaterThan(0)
      for(const reference of topic.references)expect(legalLink(reference)).not.toBeNull()
    }
    for(const [id,source] of Object.entries(legalSources)){
      expect(legalLink({source:id})).not.toBeNull()
      expect(source.verifiedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/)
      if(source.versionFrom)expect(source.versionFrom<=source.verifiedOn).toBe(true)
    }
    expect(legalLink({source:'constructor'})).toBeNull()
    expect(legalLink({source:'awb',anchor:'Hoofdstuk5_Titeldeel5.2_Artikel5:18'})?.href)
      .toBe('https://wetten.overheid.nl/BWBR0005537#Hoofdstuk5_Titeldeel5.2_Artikel5:18')
  })
  it('zoekt lokaal op afkortingen, artikelnummers en accenten en signaleert oude verificaties',()=>{
    expect(findLegalTopics('AWB 5:18','Toezicht en handhaving').map(item=>item.id)).toEqual(['monsterneming'])
    expect(findLegalTopics('chemicalien','Externe veiligheid').map(item=>item.id)).toEqual(['stoffen'])
    expect(findLegalTopics('grip','Wetgeving')).toEqual([])
    expect(legalReviewStatus('2026-01-01',Date.parse('2026-04-02'))).toBe('review')
    expect(legalReviewStatus('2026-01-01',Date.parse('2026-01-02'))).toBe('checked')
    expect(legalReviewStatus('2026-02-01',Date.parse('2026-01-02'))).toBe('unchecked')
  })
})

describe('kenmerken in de kaartpop-up',()=>{
  it('bewaart de selectie en logregel samen, voorkomt dubbelen en exporteert het kaartpunt',()=>{
    const at='2026-01-03T10:00:00.000Z'
    const savedAt='2026-01-03T10:02:00.000Z'
    const draft=newIncidentDraft(defaults.incidentTypes,new Date(at))
    const incident=createIncidentRecord({...draft,location:[5.20,52.09]},defaults.incidentTypes,'test-incident')!
    const selected:MapObjectSelection={source:{id:'parcel',name:'Kadastrale percelen',credit:'Kadaster · PDOK'},
      object:{title:'Oefenperceel',fields:[{label:'Geregistreerde perceeloppervlakte',value:'824 m²'}]},position:[5.21,52.10],observedAt:at}
    const saved=recordMapObject(incident,selected,'kaartobject-1',savedAt,'logkaart-1')
    expect(saved.location).toEqual(incident.location)
    expect(saved.log.at(-1)).toMatchObject({mapObjectId:'kaartobject-1',at:savedAt})
    expect(recordMapObject(saved,selected,'kaartobject-2',savedAt,'logkaart-2')).toBe(saved)
    selected.object.fields[0].value='800 m²'
    expect(saved.mapObjects?.[0]?.object.fields[0]?.value).toBe('824 m²')
    const local={config:defaults,incidents:[saved],complaints:[]}
    expect(parseBackup(makeBackup(local)).incidents[0]).toEqual(saved)
    expect(()=>parseBackup(makeBackup({...local,incidents:[{...saved,mapObjects:[]}]}))).toThrow(/ongeldige testregistraties/)
    expect(reportRows(defaults,saved,null,null)).toContainEqual(['Vastgelegde kaartobjecten'])
    expect(reportGeo(saved,null).features.at(-1)).toMatchObject({
      geometry:{type:'Point',coordinates:[5.21,52.10]},properties:{locationMeaning:'Bevraagd kaartpunt'},
    })
  })
  const source=(id:string)=>({id,name:'Kaartlaag',credit:'Testbron'})
  it('gebruikt de officiële BAG- en BRK-attributen met verschillende oppervlaktebetekenissen',()=>{
    const pand=describeMapObject(source('bag'),{bouwjaar:'1982',identificatie:'0344100000039864',oppervlakte_min:'75',status:'Pand in gebruik'})
    expect(pand?.fields).toEqual(expect.arrayContaining([
      {label:'Oorspronkelijk bouwjaar',value:'1982'},{label:'BAG-pandnummer',value:'0344100000039864'},
      {label:'Kleinste gebruiksoppervlakte (verblijfsobject)',value:'75 m²'},
    ]))
    const perceel=describeMapObject(source('parcel'),{kadastraleGemeenteWaarde:'Utrecht',sectie:'B',perceelnummer:'23',
      kadastraleGrootteWaarde:'1250.0',soortGrootteWaarde:'Vastgesteld',perceelnummerPlaatscoordinaatX:'136777'})
    expect(perceel?.title).toBe('Utrecht B 23')
    expect(perceel?.fields).toContainEqual({label:'Geregistreerde perceeloppervlakte',value:'1.250 m²'})
    expect(JSON.stringify(perceel)).not.toContain('136777')
  })
  it('verbergt persoonsgegevens uit het REV en behandelt ontbrekende AHN-cellen als leeg',()=>{
    const fields=describeMapObject(source('rev'),{bedrijfsnaam:'Voorbeeldbedrijf',naam_exploitant:'Privépersoon',
      eigenaar:'Privépersoon',telefoon:'0612345678',labels:'["Opslag","LPG"]'})?.fields
    expect(fields).toEqual([{label:'Geregistreerde inrichting',value:'Voorbeeldbedrijf'},{label:'Activiteiten',value:'Opslag, LPG'}])
    expect(describeMapObject(source('ahn'),{value_list:'3.402823466e+38'})).toBeNull()
    expect(describeMapObject(source('ahn'),{value_list:'-0.8'})?.fields).toEqual([{label:'Maaiveldhoogte',value:'-0,8 m NAP'}])
  })
})

describe('kaarttekeningen',()=>{
  it('bewaart de laatst uitgevoerde handeling en wist de volgende stappen na een nieuwe wijziging',()=>{
    const history=new DrawingHistory()
    let value=0
    const change=(next:number)=>{
      const previous=value
      value=next
      history.record({undo:()=>{value=previous},redo:()=>{value=next}})
    }
    change(1)
    change(2)
    history.undo()
    expect(value).toBe(1)
    history.redo()
    expect(value).toBe(2)
    history.undo()
    change(3)
    expect(history.canRedo).toBe(false)
    history.clear()
    expect(history.canUndo).toBe(false)
  })

  it('weigert een kruisende polygoon en houdt een aangepaste cirkel exporteerbaar als vlak',()=>{
    const invalid=new Polygon([[[0,0],[4,4],[0,4],[5,0],[0,0]]])
    expect(validDrawing(invalid)).toBe(false)
    const circle=new Circle([580_000,6_810_000],400)
    const feature=new Feature(circle)
    feature.set('label','Tekening opgeslagen')
    const before=geojson.writeFeatureObject(exportDrawing(feature),{featureProjection:'EPSG:3857'})
    circle.setRadius(700)
    const after=geojson.writeFeatureObject(exportDrawing(feature),{featureProjection:'EPSG:3857'})
    expect(after.geometry.type).toBe('Polygon')
    expect(after.geometry).not.toEqual(before.geometry)
    expect(after.properties).toEqual(before.properties)
    expect(feature.getGeometry()).toBe(circle)
  })
})

describe('lokale kaartbestanden',()=>{
  it('bouwt een deelbare collectie met alleen bruikbare geometrieën en eenvoudige kenmerken',()=>{
    const file=parseLocalMapFile('Oefenroute.geojson',`{"type":"FeatureCollection","features":[
      {"type":"Feature","id":"start","geometry":{"type":"Point","coordinates":[5.1,52.1,8]},
       "properties":{"name":"Oefenpunt","extra":{"detail":true},"__proto__":"gereserveerd"}},
      {"type":"Feature","geometry":null}
    ]}`)
    expect(file.skipped).toBe(1)
    expect(file.extent).toEqual([5.1,52.1,5.1,52.1])
    expect(file.data.features).toEqual([{type:'Feature',id:'start',
      geometry:{type:'Point',coordinates:[5.1,52.1,8]},properties:{name:'Oefenpunt'}}])
  })

  it('weigert een eigen projectie, onvolledige lijnen en een open vlak',()=>{
    expect(()=>parseLocalMapFile('kaart.json','{"type":"Point","coordinates":[155000,463000],"crs":{}}')).toThrow('coördinatenstelsel')
    expect(()=>parseLocalMapFile('kaart.geojson','{"type":"LineString","coordinates":[[5,52]]}')).toThrow('ongeldige')
    expect(()=>parseLocalMapFile('kaart.geojson','{"type":"Polygon","coordinates":[[[5,52],[6,52],[6,53],[5,53]]]}')).toThrow('niet gesloten')
    expect(()=>parseLocalMapFile('kaart.geojson','{"type":"LineString","coordinates":[[5,52],[5.1,52,10]]}')).toThrow('coördinaatdimensie')
  })

  it('weigert excessieve objectaantallen voordat de kaartlaag wordt opgebouwd',()=>{
    const point={type:'Feature',geometry:{type:'Point',coordinates:[5,52]}}
    const collection={type:'FeatureCollection',features:Array.from({length:2001},()=>point)}
    expect(()=>parseLocalMapFile('kaart.geojson',JSON.stringify(collection))).toThrow('meer dan 2.000 objecten')
  })
  it('behoudt alle vlakken en gaten als mogelijke zoekgrens',()=>{
    const ring=[[5.12,52.09,2],[5.13,52.09,2],[5.12,52.1,2],[5.12,52.09,2]]
    const hole=[[5.121,52.092,2],[5.123,52.092,2],[5.121,52.093,2],[5.121,52.092,2]]
    const shape=(type:string,coordinates:unknown,name:string)=>({type:'Feature',properties:{name},geometry:{type,coordinates}})
    const file=parseLocalMapFile('Oefengebied.geojson',JSON.stringify({type:'FeatureCollection',features:[
      shape('Polygon',[ring],'Individueel'),shape('Polygon',[ring,hole],'Met gat'),
      shape('MultiPolygon',[[ring],[hole]],'Meerdere delen'),shape('MultiPolygon',[[ring]],'Eén deel'),
    ]}))
    const choices=fileSearchAreas(file.data)
    expect(choices.areas.map(area=>area.name)).toEqual(['Individueel','Met gat','Meerdere delen','Eén deel'])
    expect(choices.hasComplexAreas).toBe(false)
    expect(choices.areas[1].shape).toEqual({type:'Polygon',coordinates:[ring,hole]})
    expect(file.data.features).toHaveLength(4)
  })
  it('valideert gaten en losse delen en berekent de netto oppervlakte',()=>{
    const center:[number,number]=[5.12,52.09]
    const shell=[[5.12,52.09],[5.13,52.09],[5.12,52.10],[5.12,52.09]]
    const hole=[[5.122,52.092],[5.124,52.092],[5.122,52.094],[5.122,52.092]]
    const other=[[5.14,52.09],[5.15,52.09],[5.14,52.10],[5.14,52.09]]
    const shape={type:'MultiPolygon',coordinates:[[shell,hole],[other]]}
    const area=readSearchBoundary(shape,center)
    expect(boundaryGeometry(area.outline)).toEqual(shape)
    const perimeter=readSearchBoundary({type:'MultiPolygon',coordinates:[[shell],[other]]},center)
    expect(boundarySize(area.outline)).toBeLessThan(boundarySize(perimeter.outline))
    expect(()=>readSearchBoundary({type:'Polygon',coordinates:[shell,other]},center)).toThrow('Gaten')
    expect(()=>readSearchBoundary({type:'MultiPolygon',coordinates:[[shell],[hole]]},center)).toThrow('gescheiden')
  })
})

describe('herstel van kaartprofielen',()=>{
  const withLayer=(...ids:string[]):LocalData=>({incidents:[],complaints:[],config:{...defaults,baseline:'osm',
    layers:defaults.layers.map(layer=>({...layer,active:ids.includes(layer.id),opacity:layer.id==='bag'?.45:layer.opacity}))}})
  const profile=(name:string,...layers:string[])=>({id:'oefenprofiel',name,steps:[],layers})
  const activeIds=(data:LocalData)=>data.config.layers.filter(layer=>!layer.base&&layer.active).map(layer=>layer.id)

  it('herstelt de weergave van vóór het eerste profiel en behoudt gewijzigde broninformatie',()=>{
    const before=withLayer('bag','quiet')
    const selected=activateMapProfile(before,profile('Water','waterboards'),'replace')
    expect(activeIds(selected)).toEqual(['waterboards'])
    const added=activateMapProfile(selected,profile('Een aanvullend thema','bag'),'add')
    expect(activeIds(added)).toEqual(expect.arrayContaining(['waterboards','bag']))
    expect(added.mapProfileRestore?.name).toBe('Een aanvullend thema')
    const custom={...defaults.layers.find(layer=>layer.id==='bag')!,id:'nieuw',active:true,name:'Eigen bron'}
    const changed={...added,config:{...added.config,baseline:'brt',organization:'Andere naam',layers:[
      ...added.config.layers.filter(layer=>layer.id!=='quiet').reverse().map(layer=>layer.id==='bag'?{...layer,opacity:.2,favorite:true}:layer),
      custom,
    ]}}
    const restored=finishMapProfile(changed,true)
    expect(restored.mapProfileRestore).toBeUndefined()
    expect(restored.config.baseline).toBe('osm')
    expect(restored.config.organization).toBe('Andere naam')
    expect(restored.config.layers.map(layer=>layer.id)).toEqual([...before.config.layers.filter(layer=>layer.id!=='quiet').map(layer=>layer.id),'nieuw'])
    expect(restored.config.layers.find(layer=>layer.id==='bag')).toMatchObject({opacity:.45,favorite:true})
    expect(activeIds(restored)).toEqual(['bag','nieuw'])
  })

  it('neemt bij een ongewijzigde kaart geen herstelpunt en respecteert de activeringslimiet',()=>{
    const ids=defaults.layers.filter(layer=>!layer.base).map(layer=>layer.id)
    const limited=withLayer(...ids.slice(0,informationLayerLimit))
    expect(activateMapProfile(limited,profile('Volle kaart',ids[informationLayerLimit]),'add')).toBe(limited)
    const many=activateMapProfile(withLayer(),profile('Volle kaart',...ids.slice(0,informationLayerLimit+1)),'replace')
    expect(activeIds(many)).toHaveLength(informationLayerLimit)
    const kept=finishMapProfile(many,false)
    expect(kept.config).toBe(many.config)
    expect(kept.mapProfileRestore).toBeUndefined()
  })

  it('valideert oude en beschadigde opslag en draagt het herstelpunt niet over via een back-up',()=>{
    const selected=activateMapProfile(withLayer('bag'),profile('Oefenprofiel','quiet'),'replace')
    const checkpoint=selected.mapProfileRestore!
    expect(readMapProfileRestore(undefined)).toBeUndefined()
    expect(readMapProfileRestore({...checkpoint,layers:[{...checkpoint.layers[0],opacity:Infinity}]})).toBeUndefined()
    expect(readMapProfileRestore(JSON.parse(JSON.stringify(checkpoint)))).toEqual(checkpoint)
    expect(makeBackup(selected).data).not.toHaveProperty('mapProfileRestore')
    const backup=parseBackup(makeBackup(withLayer()))
    expect(combineBackup(selected,backup,false).mapProfileRestore).toBe(checkpoint)
    expect(combineBackup(selected,backup,true).mapProfileRestore).toBeUndefined()
  })
})

describe('bronstatus',()=>{
  it('bewaart de eerdere ontvangsttijd bij falen en vergeet een gewijzigde bron',()=>{
    const layer=defaults.layers[0]
    const id='inspect:'+layer.id
    const listener=vi.fn()
    const stop=subscribeSourceStatus(listener)
    try{
      recordSource(id,'partial',{checkedAt:20,startedAt:10})
      recordSource(id,'failure',{checkedAt:30})
      recordSource(id,'success',{checkedAt:25})
      expect(getSourceStatus()[id]).toEqual(expect.objectContaining({outcome:'failure',checkedAt:30,lastSuccessAt:20}))
      expect(listener).toHaveBeenCalledTimes(2)
      forgetChangedLayers([layer],[{...layer,opacity:.4}])
      expect(getSourceStatus()[id]).toBeDefined()
      forgetChangedLayers([layer],[{...layer,url:'https://example.test/other'}])
      expect(getSourceStatus()[id]).toBeUndefined()
    }finally{stop();forgetSource(id)}
  })

  it('telt een lege selectie als antwoord en laat een afgebroken opvraag ongemoeid',async()=>{
    const id='water-analysis:test'
    const control=new AbortController()
    try{
      await observeSource(id,control.signal,async()=>[],()=>'empty')
      const empty=getSourceStatus()[id]
      expect(empty.outcome).toBe('empty')
      expect(empty.lastSuccessAt).toBe(empty.checkedAt)
      const reason=Error('Testannulering')
      await expect(observeSource(id,control.signal,async()=>{
        control.abort(reason)
        throw reason
      })).rejects.toBe(reason)
      expect(getSourceStatus()[id]).toBe(empty)
    }finally{forgetSource(id)}
  })

  it('bevraagt een mislukte vectorselectie bij een nieuw kaartbeeld, zonder verzoeklus',async()=>{
    const layer={...defaults.layers.find(item=>item.protocol==='WFS')!,id:'source-test'}
    const fetch=vi.fn().mockResolvedValueOnce(new Response('',{status:404}))
      .mockResolvedValueOnce(new Response(JSON.stringify({type:'FeatureCollection',features:[]})))
    vi.stubGlobal('fetch',fetch)
    const control=new AbortController()
    let mapLayer
    try{
      mapLayer=await createLayer(layer,control.signal,()=>{})
      if(!(mapLayer instanceof VectorLayer))throw Error('Vectorlaag ontbreekt')
      const source=mapLayer.getSource()!
      const projection=getProjection('EPSG:3857')!
      const extent=[570_000,6_810_000,571_000,6_811_000]
      const failed=new Promise(resolve=>source.once('featuresloaderror',resolve))
      source.loadFeatures(extent,10,projection)
      await failed
      expect(getSourceStatus()['map:'+layer.id]?.outcome).toBe('failure')
      source.loadFeatures([...extent],10,projection)
      expect(fetch).toHaveBeenCalledTimes(1)
      const loaded=new Promise(resolve=>source.once('featuresloadend',resolve))
      source.loadFeatures([571_000,6_810_000,572_000,6_811_000],10,projection)
      await loaded
      expect(fetch).toHaveBeenCalledTimes(2)
      expect(getSourceStatus()['map:'+layer.id]?.outcome).toBe('success')
    }finally{
      control.abort()
      mapLayer?.dispose()
      forgetSource('map:'+layer.id)
      vi.unstubAllGlobals()
    }
  })
})

describe('incidentwerkruimte',()=>{
  const at='2026-03-01T10:00:00Z'
  const legacy:Incident={id:'test',number:'TEST-1',date:'2026-03-01',start:'10:00',type:'incident-0',location:[5.12,52.09],
    address:'',description:'Synthetische melding',status:'Open',escalation:'',organizations:'',actions:'',observations:'Feitelijke waarneming',
    decisions:'',concerns:'',closed:'',log:[],checklist:[]}
  const input:ActionInput={title:'  Bronhouder bellen  ',owner:'Waterbeheer',deadline:'2026-03-02',notes:'',priority:'Hoog',status:'Open'}
  const event={id:'actie-a',logId:'log-a',at,editing:false}
  const sampleTime='2026-03-01T10:00:00.000Z'
  const sampleInput:SampleInput={number:' TEST-W1 ',kind:'Oppervlaktewater',position:[5.15,52.1],takenAt:sampleTime,
    description:'Synthetische oefening',conditions:'',observations:'Geen meting ingevoerd',transfer:'Oefenoverdracht'}
  const sampleEvent={id:'monster-a',logId:'log-monster',at:sampleTime,editing:false}
  it('bewaart de werkelijke grens van een getekende selectie in rapportage en back-up',()=>{
    const area=readResearchArea([[5.119,52.088],[5.119,52.092],[5.124,52.088],[5.119,52.088]],legacy.location)
    const analysis:Analysis={center:legacy.location,radius:area.radius,polygon:area.outline,at,results:[],coverage:[]}
    const snapshot=createSnapshot(legacy,{id:'polygoon',at,label:'Testvlak',config:defaults,weather:null,analysis})
    area.outline[1]=[5.2,52.1]
    const saved=recordSnapshot(legacy,snapshot,'log-polygoon')
    expect(validSnapshot(snapshot)).toBe(true)
    expect(snapshotGeo(snapshot).features[1].geometry).toEqual({type:'Polygon',coordinates:[[
      [5.119,52.088],[5.119,52.092],[5.124,52.088],[5.119,52.088],
    ]]})
    const restored=parseBackup(makeBackup({config:defaults,incidents:[saved],complaints:[]}))
    expect(restored.incidents[0].snapshots).toEqual([snapshot])
    expect(validSnapshot({...snapshot,analysis:{...snapshot.analysis,polygon:[[5,52],[6,52],[5,52]]}})).toBe(false)
    const accurate={...analysis,polygon:snapshot.analysis!.polygon}
    expect(reportRows(defaults,saved,null,accurate)).toContainEqual(['Onderzoeksgebied','Getekend zoekgebied'])
    expect(reportGeo(saved,accurate).features[1]).toMatchObject({properties:{kind:'Onderzoeksgebied',distanceFrom:legacy.location}})
  })
  it('bewaart de volledige samengestelde grens in een geëxporteerde momentopname en herstelt die uit een back-up',()=>{
    const shell=[[5.119,52.088],[5.125,52.088],[5.119,52.094],[5.119,52.088]]
    const hole=[[5.120,52.089],[5.122,52.089],[5.120,52.091],[5.120,52.089]]
    const other=[[5.130,52.088],[5.133,52.088],[5.130,52.092],[5.130,52.088]]
    const area=readSearchBoundary({type:'MultiPolygon',coordinates:[[shell,hole],[other]]},legacy.location)
    const analysis:Analysis={center:legacy.location,radius:area.radius,polygon:area.outline,at,results:[],coverage:[]}
    const snapshot=createSnapshot(legacy,{id:'samengesteld',at,label:'Testvlak',config:defaults,weather:null,analysis})
    const saved=recordSnapshot(legacy,snapshot,'log-samengesteld')
    const restored=parseBackup(makeBackup({config:defaults,incidents:[saved],complaints:[]}))
    const restoredSnapshot=restored.incidents[0].snapshots![0]
    expect(snapshotGeo(restoredSnapshot).features[1].geometry).toEqual({type:'MultiPolygon',coordinates:[[shell,hole],[other]]})
  })
  it('gebruikt bij een sjabloon uitsluitend het beschikbare type en maakt een leeg nieuw dossier',()=>{
    const source:Incident={...legacy,type:'incident-3',status:'Afgesloten',closed:sampleTime,archivedAt:sampleTime,
      address:'Oude oefenlocatie',checklist:['Afgevinkt in het oude dossier'],log:[{id:'oud',at,category:'Actie',text:'Oude notitie'}],
      handover:{text:'Oude overdracht',generatedAt:sampleTime,updatedAt:sampleTime}}
    const mark={location:source.location,address:source.address}
    const now=new Date(2026,1,16,14,25)
    const draft=newIncidentDraft(defaults.incidentTypes,now,source,mark)
    expect(draft).toEqual({type:source.type,location:null,address:'',description:'',date:'2026-02-16',start:'14:25',template:true})
    expect(createIncidentRecord(draft,defaults.incidentTypes,'test-nieuw')).toBeUndefined()
    const incident=createIncidentRecord({...draft,location:[5.31,52.25],description:'Nieuwe melding'},defaults.incidentTypes,'abcdef12-01')
    expect(incident).toEqual({
      id:'abcdef12-01',number:'OVD-20260216-ABCDEF12',date:'2026-02-16',start:'14:25',type:source.type,
      location:[5.31,52.25],address:'',description:'Nieuwe melding',status:'Open',escalation:'',organizations:'',actions:'',
      observations:'',decisions:'',concerns:'',closed:'',log:[],checklist:[],
    })
    expect(source).toMatchObject({status:'Afgesloten',address:mark.address,location:mark.location})
  })
  it('vereist een typekeuze bij een verwijderd profiel en behoudt normaal een vooraf gekozen kaartmarkering',()=>{
    const now=new Date(2026,1,16,14,25)
    const mark={location:legacy.location,address:'Vooraf gemarkeerd'}
    const draft=newIncidentDraft(defaults.incidentTypes,now,{type:'verwijderd'},mark)
    expect(draft).toMatchObject({type:'',location:null,address:''})
    expect(createIncidentRecord({...draft,location:mark.location},defaults.incidentTypes,'test-nieuw')).toBeUndefined()
    expect(newIncidentDraft(defaults.incidentTypes,now,undefined,mark)).toMatchObject({
      type:defaults.incidentTypes[0].id,location:mark.location,address:mark.address,template:false,
    })
  })
  it('archiveert en hervat een volledig dossier zonder status, locatie of bestaande registraties te wijzigen',()=>{
    const closed={...legacy,status:'Afgesloten',closed:sampleTime}
    const withAction=recordAction(closed,input,event)
    const withSample=recordSample(withAction,sampleInput,sampleEvent)
    const snapshot=createSnapshot(withSample,{id:'beeld',at,label:'Vastgelegd beeld',config:defaults,weather:null,analysis:null})
    const report={text:'Bewaar mijn concept',generatedAt:sampleTime,updatedAt:sampleTime}
    const full={...recordSnapshot(withSample,snapshot,'log-beeld'),sitrep:report,handover:report}
    const transition={id:'archiveer',at:'2026-03-01T10:05:00.000Z'}
    const archived=moveIncident(full,true,transition)
    expect(archived).toMatchObject({...full,archivedAt:transition.at,log:expect.arrayContaining(full.log)})
    expect(archived.log.at(-1)).toMatchObject({category:'Dossierbeheer',text:'Incident gearchiveerd'})
    expect(moveIncident(archived,true,transition)).toBe(archived)
    const resumed=moveIncident(archived,false,{id:'hervat',at:'2026-03-01T10:06:00.000Z'})
    expect(resumed.archivedAt).toBeUndefined()
    expect(resumed.log.slice(0,-2)).toEqual(full.log)
    expect(resumed).toMatchObject({...full,log:expect.arrayContaining(full.log)})
    const base={config:defaults,incidents:[archived],complaints:[],mapIncident:{id:archived.id}}
    const restored=parseBackup(makeBackup(base))
    expect(restored.incidents).toEqual([archived])
    expect(restored.mapIncident).toBeUndefined()
    expect(()=>parseBackup(makeBackup({...base,incidents:[{...archived,archivedAt:'2026-02-31T10:00:00.000Z'}]}))).toThrow(/ongeldige testregistraties/)
    expect(reportRows(defaults,archived,null,null)).toContainEqual(['Gearchiveerd op',transition.at])
    expect(reportGeo(archived,null).features[0].properties).toMatchObject({archivedAt:transition.at})
  })
  it('zoekt lokaal over nummer, type, status, adres en omschrijving binnen de juiste lijst',()=>{
    const older=moveIncident({...legacy,address:'Hôtel oefenlocatie',number:'TEST-OU'},true,{id:'oud',at:sampleTime})
    const newer=moveIncident({...legacy,address:'Hôtel oefenlocatie',number:'TEST-NI'},true,{id:'nieuw',at:'2026-03-02T10:00:00.000Z'})
    const all=[legacy,older,newer]
    const name=()=> 'Bedrijfsbrand'
    expect(searchIncidents(all,true,'HOTEL   bedrijfsbrand',name)).toEqual([newer,older])
    expect(searchIncidents(all,true,'test-ni synthetische',name)).toEqual([newer])
    expect(searchIncidents(all,false,'open test-1',name)).toEqual([legacy])
    expect(searchIncidents(all,false,'test-ni',name)).toEqual([])
  })
  it('houdt de monsterlocatie los van het incident en valideert nummers en verwijzingen ook bij herstel',()=>{
    const recorded=recordSample(legacy,sampleInput,sampleEvent)
    expect(recorded.location).toEqual(legacy.location)
    expect(recorded.samples?.[0]).toMatchObject({number:'TEST-W1',position:[5.15,52.1]})
    expect(recorded.log[0]).toMatchObject({sampleId:'monster-a',category:'Monsterneming'})
    expect(recordSample(recorded,{...sampleInput,number:'test-w1'},{...sampleEvent,id:'monster-b'})).toBe(recorded)
    expect(recordSample(recorded,sampleInput,{...sampleEvent,editing:true})).toBe(recorded)
    expect(recordSample(legacy,{...sampleInput,position:[5.15,100]},sampleEvent)).toBe(legacy)
    expect(recordSample(legacy,{...sampleInput,takenAt:'2026-02-31T10:00:00.000Z'},sampleEvent)).toBe(legacy)
    const updated=recordSample(recorded,{...sampleInput,observations:'Aanvullende testwaarneming'},
      {...sampleEvent,editing:true,logId:'wijziging',at:'2026-03-01T10:01:00.000Z'})
    expect(updated.log[1]).toMatchObject({sampleId:'monster-a',text:expect.stringContaining('bijgewerkt')})
    expect(updated.samples?.[0].createdAt).toBe(sampleTime)
    expect(sampleRows(updated.samples!)[1]).toContain('Aanvullende testwaarneming')
    expect(sampleFeatures(updated.samples!)[0]).toMatchObject({
      geometry:{type:'Point',coordinates:[5.15,52.1]},properties:{recordType:'monsterneming',rd:[expect.any(Number),expect.any(Number)]},
    })
    expect(reportGeo(updated,null).features).toHaveLength(2)
    const base={config:defaults,incidents:[updated],complaints:[]}
    expect(parseBackup(makeBackup(base)).incidents[0]).toEqual(updated)
    expect(()=>parseBackup(makeBackup({...base,incidents:[{...updated,samples:[]}]}))).toThrow(/ongeldige testregistraties/)
    expect(()=>parseBackup(makeBackup({...base,incidents:[{...updated,samples:[...updated.samples!,
      {...updated.samples![0],id:'dubbel',number:'test-w1'}]}]}))).toThrow(/ongeldige testregistraties/)
  })
  it('zet openstaande acties, vastgelegde monsters en bronactualiteit in de overdracht',()=>{
    let incident=recordAction(legacy,input,event)
    incident=recordAction(incident,{...input,title:'Afgehandelde oefenactie',status:'Afgerond'},
      {...event,id:'actie-b',logId:'log-b'})
    incident=recordSample(incident,sampleInput,sampleEvent)
    const snapshot=createSnapshot(incident,{id:'moment-overdracht',at,label:'Vastgelegd eerste beeld',config:defaults,
      weather:null,analysis:null})
    incident=recordSnapshot(incident,snapshot,'log-overdracht')
    const text=handoverText(incident,{seenAt:at,organization:'Oefendienst',type:'Testmelding',formatTime:time=>time})
    expect(text).toContain('Bronhouder bellen')
    expect(text).toContain('Deadline: 2026-03-02')
    expect(text).not.toContain('Afgehandelde oefenactie')
    expect(text).toContain('TEST-W1 · Oppervlaktewater')
    expect(text).toContain('Oefenoverdracht')
    expect(text).toContain('Vastgelegd eerste beeld')
    expect(text).toContain('Geen modelweer in de opname.')
    const full={...incident,handover:{text,generatedAt:at,updatedAt:at}}
    expect(parseBackup(makeBackup({config:defaults,incidents:[full],complaints:[]})).incidents[0].handover).toEqual(full.handover)
    expect(reportRows(defaults,full,null,null)).toContainEqual(['Overdrachtsconcept',at])
  })
  it('werkt op een oud dossier en legt iedere echte actiewijziging eenmaal gekoppeld vast',()=>{
    const first=recordAction(legacy,input,event)
    expect(first.actionItems?.[0]).toMatchObject({title:'Bronhouder bellen',createdAt:at,status:'Open'})
    expect(first.log).toHaveLength(1)
    expect(first.log[0]).toMatchObject({id:'log-a',category:'Actie',actionItemId:'actie-a'})
    expect(recordAction(first,input,{...event,editing:true})).toBe(first)
    const done=recordAction(first,{...input,status:'Afgerond'},{...event,logId:'log-b',editing:true})
    expect(openActions(done)).toEqual([])
    expect(done.actionItems?.[0].completedAt).toBe(at)
    expect(done.log[1].text).toContain('van Open naar Afgerond')
    const reopened=recordAction(done,input,{...event,logId:'log-c',editing:true})
    expect(openActions(reopened)[0].completedAt).toBeUndefined()
    expect(recordAction(legacy,{...input,deadline:'2026-02-31'},event)).toBe(legacy)
  })
  it('neemt alleen vastgelegde gegevens en open acties op in een concept en bewaart de nieuwe velden via back-up',()=>{
    const withAction=recordAction({...legacy,bob:{uncertainties:'Bron nog vaststellen'}},input,event)
    const text=sitrepText(withAction,{seenAt:at,position:'52.09, 5.12',weather:'',analysis:''})
    expect(text).toContain('Onzekerheden en aandachtspunten\nBron nog vaststellen')
    expect(text).toContain('Openstaande acties\n– Bronhouder bellen')
    expect(text).toContain('Milieueffecten en risico’s\nNog niet vastgelegd.')
    const completed=recordAction(withAction,{...input,status:'Afgerond'},{...event,logId:'log-b',editing:true})
    expect(sitrepText(completed,{seenAt:at,position:'52.09, 5.12',weather:'',analysis:''})).not.toContain('Bronhouder bellen')
    const full={...completed,sitrep:{text,generatedAt:at,updatedAt:at}}
    const backup=makeBackup({config:defaults,incidents:[full],complaints:[]})
    expect(parseBackup(backup).incidents[0]).toEqual(full)
    expect(reportRows(defaults,full,null,null)).toContainEqual(['SITRAP-concept',at])
    expect(()=>parseBackup({...backup,data:{...backup.data,incidents:[{...full,actionItems:[]}]}})).toThrow(/ongeldige testregistraties/)
  })
  it('bevriest de juiste locatie, bronstanden en representatieve analysepunten zonder ruwe geometrie',()=>{
    const position=legacy.location
    const weather={position,received:at,current:{at:'2026-03-01T07:00:00Z',speed:14,gust:20,direction:270,temperature:10,rain:0,humidity:77},hours:[]}
    const analysis:Analysis={center:position,radius:500,at,coverage:[{layerId:'schools',source:'Voorbeeldbron',status:'Deelresultaat',coverage:'partial'}],
      results:Array.from({length:15},(_,index)=>({layerId:'schools',type:'School',name:'Testschool '+index,position,meters:20-index,
        source:'Voorbeeldbron',updated:'Onbekend',geometry:{type:'Polygon',coordinates:[]}}))}
    const snapshot=createSnapshot(legacy,{id:'moment-a',at,label:'  Eerste beeld ',config:defaults,weather,analysis})
    weather.current.speed=50
    analysis.coverage[0].status='Nieuwe status'
    analysis.results[14].position=[6,53]
    expect(snapshot.weather).toMatchObject({staleAtCapture:true,current:{speed:14}})
    expect(snapshot.analysis?.coverage[0].status).toBe('Deelresultaat')
    expect(snapshotAnalysisSummary(snapshot.analysis!)).toContain('beperkte brondekking')
    const unavailable={...snapshot.analysis!,total:0,categories:[],coverage:[{...analysis.coverage[0],coverage:'unavailable' as const}]}
    expect(snapshotAnalysisSummary(unavailable)).toBe('Geen bruikbare bronselectie vastgelegd.')
    expect(savedPointCount(snapshot.analysis!)).toBe(12)
    expect(snapshot.analysis?.categories[0].points[0]).toMatchObject({name:'Testschool 14',position})
    expect(snapshot.analysis?.categories[0].points[0]).not.toHaveProperty('geometry')
    expect(validSnapshot(snapshot)).toBe(true)
    expect(snapshotGeo(snapshot).features).toHaveLength(14)
    const recorded=recordSnapshot(legacy,snapshot,'log-moment')
    expect(recorded.log[0]).toMatchObject({snapshotId:'moment-a',text:'Bronmomentopname vastgelegd · Eerste beeld'})
    expect(reportGeo(recorded,null).features).toHaveLength(15)
    expect(reportRows(defaults,recorded,null,null)).toContainEqual(['Historische bronmomentopnamen'])
    const backup=makeBackup({config:defaults,incidents:[recorded],complaints:[]})
    expect(parseBackup(backup).incidents[0].snapshots).toEqual([snapshot])
    expect(()=>parseBackup({...backup,data:{...backup.data,incidents:[{...recorded,snapshots:[]}]}})).toThrow(/ongeldige testregistraties/)
    const elsewhere=createSnapshot({...legacy,location:[5.3,52.3]},{id:'moment-b',at,label:'',config:defaults,weather,analysis})
    expect(elsewhere.weather).toBeUndefined()
    expect(elsewhere.analysis).toBeUndefined()
    expect(recordSnapshot(legacy,elsewhere,'log-b')).toBe(legacy)
  })
  it('bewaart de keuze om bronnen over te slaan in een momentopname, rapport en back-up',()=>{
    const analysis:Analysis={center:legacy.location,radius:500,at,results:[],coverage:[
      {layerId:'schools',source:'OpenStreetMap',status:'Niet bevraagd',coverage:'skipped'},
      {layerId:'rev',source:'REV',status:'Bevraagde selectie ontvangen.',coverage:'returned'},
    ]}
    expect(summarizeEnvironment(analysis).attention.some(section=>section.id==='schools')).toBe(false)
    const snapshot=createSnapshot(legacy,{id:'moment-selectie',at,label:'Bronselectie',config:defaults,weather:null,analysis})
    const saved=recordSnapshot(legacy,snapshot,'log-selectie')
    const roundtrip=parseBackup(makeBackup({config:defaults,incidents:[saved],complaints:[]})).incidents[0]
    expect(roundtrip.snapshots?.[0]?.analysis?.coverage).toEqual(analysis.coverage)
    expect(snapshotAnalysisSummary(snapshot.analysis!)).toContain('bronselectie beperkt door gebruiker')
    expect(reportGeo(saved,analysis).analysisCoverage).toEqual(analysis.coverage)
  })
})
describe('coördinaten en indicatieve gebieden',()=>{
  it('verwerpt een kruisend, open of te ver weg gelegen zoekgebied',()=>{
    const anchor:[number,number]=[5.12,52.09]
    expect(()=>readResearchArea([[5.12,52.09],[5.13,52.10],[5.12,52.10],[5.13,52.09],[5.12,52.09]],anchor)).toThrow(/kruisen/)
    expect(()=>readResearchArea([[5.12,52.09],[5.13,52.10],[5.12,52.10],[5.13,52.09]],anchor)).toThrow(/gesloten/)
    expect(()=>readResearchArea([[6.1,52],[6.12,52],[6.1,52.01],[6.1,52]],anchor)).toThrow(/20 km/)
    expect(analysisOutline(anchor,500)).toEqual(ring(anchor,500))
    expect(readResearchArea(analysisOutline(anchor,500),anchor).outline).toHaveLength(73)
  })
  it('plaatst een doorsneden weg op de grens van het vlak wanneer de dichtstbijzijnde plek erbuiten ligt',()=>{
    const center:[number,number]=[5.117,52.09]
    const area=readResearchArea([[5.12,52.088],[5.12,52.094],[5.128,52.094],[5.128,52.088],[5.12,52.088]],center)
    const shape={type:'LineString' as const,coordinates:[[5.117,52.09],[5.13,52.09]]}
    const road=geojson.readGeometry(shape)
    if(!road)throw Error('De synthetische weg ontbreekt.')
    const crossing=pointInResearchArea(area.outline,center,road,shape,center)
    expect(crossing?.[0]).toBeCloseTo(5.12,8)
    expect(crossing?.[1]).toBeCloseTo(52.09,8)
    const coordinates:[number,number]=[5.124,52.09]
    expect(pointInResearchArea(area.outline,center,road,shape,coordinates)).toEqual(coordinates)
    expect(polygonGeometry(area.outline).coordinates[0]).toEqual(area.outline)
  })
  it('leest WGS84 met punten of decimale komma’s en ondersteunt RD',()=>{
    expect(parseCoordinate('52.09, 5.12')).toEqual([5.12,52.09])
    expect(parseCoordinate('WGS84 52,09; 5,12')).toEqual([5.12,52.09])
    expect(parseCoordinate('Utrecht 3511')).toBeUndefined()
    const position=parseCoordinate('RD 155000 463000')!
    expect(toRD(position)[0]).toBeCloseTo(155000,0)
    expect(toRD(position)[1]).toBeCloseTo(463000,0)
    expect(coordinateLabel(position)).toMatch(/^52\.15/)
  })
  it('bouwt een gesloten sector op de gevraagde afstand',()=>{
    const origin:[number,number]=[5.12,52.09]
    const positions=ring(origin,500,downwind(270),60)
    expect(positions.at(-1)).toEqual(origin)
    expect(distance(origin,positions[1] as [number,number])).toBeCloseTo(500,3)
    expect(downwind(270)).toBe(90)
  })
})
describe('configuratie en uitwisseling',()=>{
  it('valideert en combineert lokale back-ups zonder bestaande instellingen te overschrijven',()=>{
    const base={config:defaults,incidents:[],complaints:[]}
    const sample={id:'synthetisch',type:'Geur',address:'',at:'2026-01-01T12:00:00Z',observations:'Test',location:[5.2,52.1] as [number,number],checklist:[]}
    const imported=parseBackup(makeBackup({...base,config:{...defaults,name:'Test'},complaints:[sample]}))
    const merged=combineBackup(base,imported,false)
    expect(merged.config.name).toBe('OvD-OD')
    expect(merged.complaints).toEqual([sample])
    expect(()=>combineBackup({...base,complaints:[{...sample,observations:'Bestaand'}]},imported,true)).toThrow(/hetzelfde ID/)
    expect(()=>parseBackup(makeBackup({...base,complaints:[{...sample,location:[5.2,120]}]}))).toThrow(/ongeldige/)
  })
  it('bouwt modelwind voor meerdere posities en tekent naar de stroomrichting',()=>{
    const data={current:{time:'2026-03-01T10:00',wind_speed_10m:30,wind_direction_10m:270},
      hourly:{time:['2026-03-01T11:00'],wind_speed_10m:[40],wind_direction_10m:[0]}}
    const now=Date.parse('2026-03-01T10:05Z')
    const grid=normalizeWindGrid([[5.1,52],[5.3,52]],[data,data],now)
    expect(grid.frames[0]).toHaveLength(2)
    expect(grid.frames[0][0]).toMatchObject({direction:90,speed:30})
    expect(grid.frames[1][0]).toMatchObject({direction:180,speed:40})
    expect(()=>normalizeWindGrid([[5.1,52]],[data],now+2*3600_000)).toThrow('Geen recent windmodel')
  })
  it('zet kwetsbare objecten voorop en houdt wegfragmenten uit de kaartmarkeringen',()=>{
    const make=(layerId:string,meters:number):Result=>({layerId,meters,position:[5.12,52.09],source:'Testbron',updated:'Onbekend',name:'',type:layerId,geometry:null})
    const analysis:Analysis={center:[5.12,52.09],radius:500,at:'2026-03-01T10:00:00Z',
      results:[...Array.from({length:250},(_,i)=>make('bgt',i)),make('vulnerable',55),make('vulnerable',25),make('buildings',12)],
      coverage:[{layerId:'vulnerable',source:'REV',coverage:'returned',status:'Bevraagd'},{layerId:'bgt',source:'BGT',coverage:'partial',status:'Deelresultaat'}]}
    const overview=summarizeEnvironment(analysis)
    expect(overview.attention[0].objects.map(r=>r.meters)).toEqual([25,55])
    expect(overview.context.find(group=>group.id==='roads')?.objects).toHaveLength(250)
    expect(overview.attention.flatMap(g=>g.objects.slice(0,environmentMapCount(g,false))).map(r=>r.layerId)).toEqual(['vulnerable','vulnerable'])
    const roads=overview.context.find(group=>group.id==='roads')!
    expect(environmentMapCount(roads,false)).toBe(0)
    expect(environmentMapCount(roads,true)).toBe(250)
    expect(overview).toMatchObject({limited:true,hasAttention:true,hasCoverage:true})
    const empty=summarizeEnvironment({...analysis,results:[],coverage:[]})
    expect(empty).toMatchObject({limited:true,hasAttention:false,hasCoverage:false})
  })
  it('behoudt een negatieve waterstand en onderdrukt een geblokkeerde kwaliteitscode',()=>{
    const center:[number,number]=[5.12,52.09]
    const properties={CODE:'test',GROOTHEIDCODE:'WATHTE',WAARDE_LAATSTE_METING:-42,KWALITEITSWAARDE_CODE:'00',EENHEIDCODE:'cm',
      HOEDANIGHEIDCODE:'NAP',TIJDSTIP_LAATSTE_METING:'2026-03-01T10:00:00Z'}
    const feature={geometry:{type:'Point',coordinates:center},properties}
    expect(normalizeWaterReading(feature,center,5000,'WATHTE')).toMatchObject({value:-42,datum:'NAP'})
    expect(normalizeWaterReading({...feature,properties:{...properties,KWALITEITSWAARDE_CODE:'99'}},center,5000,'WATHTE')).toMatchObject({value:null})
    expect(normalizeWaterReading(feature,center,5000,'Q')).toBeNull()
    expect(waterFreshness(properties.TIJDSTIP_LAATSTE_METING,Date.parse('2026-03-01T13:00:00Z'))).toBe('stale')
  })
  it('onderscheidt een nulmeting, ontbrekende meetgegevens en verouderde waarden',()=>{
    const end='2026-03-01T10:00:00+01:00'
    const rows=[{formula:'PM25',value:0,timestamp_measured_end:end},{formula:'PM25',value:99,timestamp_measured:'2026-03-01T11:00:00'}]
    expect(latestAirMeasurement(rows,'PM25')).toEqual({value:0,end,start:null})
    expect(latestAirMeasurement(rows,'PM10')).toBeNull()
    expect(airFreshness(end,Date.parse('2026-03-01T12:01:00Z'))).toBe('stale')
    expect(airFreshness(end,Date.parse('2026-03-01T08:30:00Z'))).toBe('invalid')
  })
  it('voegt provinciale lagen eenmaal toe aan bestaande configuraties',()=>{
    const existing={...defaults,catalogRevision:undefined,layers:defaults.layers.filter(l=>!l.id.startsWith('utrecht-')&&!['waterboards','hydro','hydro-works','bro-decisions','ahn','odu-asbestos-roofs'].includes(l.id)&&!l.id.startsWith('rev-area-'))}
    const next=updateCatalog(existing)
    expect(next.layers.slice(0,existing.layers.length)).toEqual(existing.layers)
    expect(next.layers.slice(existing.layers.length)).toHaveLength(13)
    expect(validateConfig(next)).toEqual(next)
    const edited={...next,layers:next.layers.filter(l=>l.id!=='utrecht-lead')}
    expect(updateCatalog(edited)).toBe(edited)
  })
  it('voegt de ODU-dakenlaag toe aan een catalogus van vóór deze kaartlaag',()=>{
    const previous={...defaults,catalogRevision:2 as const,layers:defaults.layers.filter(layer=>layer.id!=='odu-asbestos-roofs'&&layer.id!==terrainId&&!layer.id.startsWith('population-')&&!layer.id.startsWith('plan-'))}
    expect(updateCatalog(previous).layers).toEqual(defaults.layers)
  })
  it('accepteert de meegeleverde configuratie',()=>expect(validateConfig(structuredClone(defaults))).toEqual(defaults))
  it('weigert scripts, referenties naar onbestaande lagen en ongeldige merkkleuren',()=>{
    expect(safeUrl('javascript:alert(1)')).toBe(false)
    expect(safeUrl('https://naam:geheim@example.org/')).toBe(false)
    expect(()=>validateConfig({...defaults,logo:'data:image/svg+xml;base64,aA=='})).toThrow()
    expect(()=>validateConfig({...defaults,baseline:'onbekend'})).toThrow()
    expect(()=>validateConfig({...defaults,primary:'red'})).toThrow()
  })
  it('neutraliseert spreadsheetformules in tekst',()=>expect(csv([[' =1+1','a"b',-42]])).toBe('\uFEFF"\' =1+1";"a""b";"-42"'))
  it('herkent verouderde meteorologie',()=>{
    const sample={at:'2026-01-01T10:00:00Z',speed:2,gust:3,direction:20,temperature:5,rain:0,humidity:77}
    expect(isStale(sample,Date.parse('2026-01-01T11:31:00Z'))).toBe(true)
    expect(isStale(sample,Date.parse('2026-01-01T10:10:00Z'))).toBe(false)
  })
})
