import type {Coordinate, Layer} from '../config'
import {distance} from './geometry'
import {analysisBoundary,areaVertices,pointInResearchArea,readSearchBoundary,type AreaGeometry,type SearchBoundary} from './researchArea'
import {geojson,vectorRequest} from './map/layers'
import {fetchBounded,message,query,ResponseTooLarge} from '../services/network'
import {recordSource} from '../services/sourceStatus'
import {booleanIntersects} from '@turf/boolean-intersects'
import {facilityGroups,publicFacilitiesSource,queryPublicFacilities} from './publicFacilities'
import {asbestosLayerId,asbestosService,roofCategory} from '../services/asbestos'
import {bagEndpoint,revCategory} from './population/sources'
import type {EnvironmentPopulation} from './environmentPopulation'
import {isTerrainLayer,terrainCredit,terrainId} from '../services/terrainManagement'
import {analyzeTerrain,terrainStateText,type TerrainAnalysis} from './terrainAnalysis'
import {planningEntry} from './planning/catalog'
import {inspectPlanning,type PlanningReading} from './planning/location'
export type WindSector={mode:'upwind'|'downwind'; direction:number; angle:number; weatherAt:string}
export type Result={layerId:string;type:string;name:string;position:Coordinate;meters:number;source:string;updated:string;geometry:unknown;
  reference?:string;classifications?:string[];details?:{label:string;value:string}[]}
export type Coverage={layerId:string;source:string;status:string;coverage:'returned'|'partial'|'unavailable'|'skipped'|'map-only';updated?:string}
export type Analysis={center:Coordinate;radius:number;at:string;results:Result[];coverage:Coverage[];population?:EnvironmentPopulation;sector?:WindSector;polygon?:SearchBoundary;terrain?:TerrainAnalysis;planning?:PlanningReading}
export type AnalysisSourceSelection={layerIds:string[];facilities:boolean}
export const analysisLayerLimit=100

export const bagLocations='bag-locations'
export const protectionZones='utrecht-waterzones'
type AnalysisAdapter=Pick<Layer,'protocol'|'url'|'layer'|'analysisType'>
const adapters:Record<string,AnalysisAdapter>={
  [protectionZones]:{protocol:'WFS',url:'https://services.geodata-utrecht.nl/geoserver/w01_2_grondwater/wfs',
    layer:'w01_2_grondwater:Grondwaterbeschermingszones',analysisType:'Grondwaterbeschermingszone'},
  parcel:{protocol:'WFS',url:'https://service.pdok.nl/kadaster/brk-kadastrale-kaart/wfs/v5_0',layer:'kadastralekaart:Perceel',analysisType:'Kadastraal perceel'},
  'utrecht-soil':{protocol:'WFS',url:'https://services.geodata-utrecht.nl/geoserver/m01_2_bodem/wfs',layer:'m01_2_bodem:Bodemkaart_2024',analysisType:'Bodemvlak (Utrecht)'},
  'utrecht-lead':{protocol:'WFS',url:'https://services.geodata-utrecht.nl/geoserver/m01_2_bodem/wfs',layer:'m01_2_bodem:Loodverwachtingskaart',analysisType:'Loodverwachtingsvlak (Utrecht)'},
}
const bagSource:Layer={id:bagLocations,name:'BAG-verblijfsobjecten',category:'Gebouwen',protocol:'OGC API Features',url:bagEndpoint,layer:'',
  credit:'Kadaster · PDOK',active:false,opacity:1,favorite:false,analysisType:'BAG-verblijfsobject'}
export function analysisLayers(layers:Layer[]){
  const candidates=layers.flatMap(layer=>{
    const adapter=adapters[layer.id]
    if(adapter&&layer.protocol==='WMS'&&layer.url===adapter.url.replace('/wfs','/wms'))return [{...layer,...adapter,...(layer.id==='parcel'?{wfsAxis:'latlon' as const}:{})}]
    if(layer.id===asbestosLayerId&&layer.url===asbestosService&&layer.protocol==='ArcGIS FeatureServer')return [{...layer,analysisType:'Dakcontour'}]
    return layer.analysisType&&!isTerrainLayer(layer)&&['OGC API Features','WFS','GeoJSON','ArcGIS FeatureServer','ArcGIS MapServer'].includes(layer.protocol)?[layer]:[]
  })
  return [bagSource,...candidates.filter(layer=>layer.id!==bagLocations)]
}
const skipped=(layerId:string,source:string):Coverage=>({layerId,source,coverage:'skipped',status:'Niet bevraagd · buiten de gekozen bronselectie.'})
const buildingUse=new Map(Object.entries({
  woonfunctie:'Wonen',bijeenkomstfunctie:'Bijeenkomsten',gezondheidszorgfunctie:'Gezondheidszorg',kantoorfunctie:'Kantoor',
  logiesfunctie:'Overnachten',onderwijsfunctie:'Onderwijs',sportfunctie:'Sport',winkelfunctie:'Winkel',industriefunctie:'Industrie',
  celfunctie:'Detentie',overigegebruiksfunctie:'Overig gebruik',
}))
const riskLabels=new Map(Object.entries({
  OpslagtankGas:'Gasopslagtank',OpslagOntplofbaarCiviel:'Opslag van ontplofbare stoffen',
}))
const label=(value:unknown)=>typeof value==='string'?value.trim().slice(0,200):''
function objectDetails(layerId:string,properties:Record<string,unknown>){
  if(layerId==='vulnerable'){
    const category=label(properties.categorie_kwetsbaarheid)
    const use=buildingUse.get(label(properties.meest_kwetsbare_gebruiksfunctie).toLowerCase().replace(/\s/g,''))
    return [{label:'Kwetsbaarheid volgens het register',value:category},{label:'Waarvoor gebruikt',value:use??''}]
      .filter(field=>field.value)
  }
  if(layerId==='rev'){
    const category=label(properties.rev_categorie)
    const registered=label(properties.labels)
    return [
      {label:'Activiteit',value:riskLabels.get(registered)??label(properties.omschrijving)},
      {label:'Categoriecode in het register',value:category},
      {label:'Bronhouder',value:label(properties.bronhouder)},
    ].filter(field=>field.value)
  }
}
function attributes(layerId:string,p:Record<string,unknown>){
  if(layerId==='vulnerable'){
    const category=revCategory(p.categorie_kwetsbaarheid)
    return [category==='Onbekend'?'Kwetsbaarheidsklasse onbekend':category[0].toUpperCase()+category.slice(1)]
  }
  if(layerId===bagLocations){
    const raw=Array.isArray(p.gebruiksdoel)?p.gebruiksdoel:label(p.gebruiksdoel).split(/[,;|]/)
    return [...new Set(raw.map(value=>buildingUse.get(label(value).toLowerCase().replace(/\s/g,''))??'Gebruiksdoel onbekend'))]
  }
  if(layerId===protectionZones)return [label(p.TYPE)||label(p.LEGENDA)||'Type zone onbekend']
  if(layerId===asbestosLayerId)return [roofCategory(p.cat_dak).label]
}

const bagStatus='Verblijfsobject in gebruik'
type FeaturePage={features:unknown[];numberMatched?:number;totalFeatures?:number;exceededTransferLimit?:boolean;links?:{rel:string;href:string}[]}
async function readFeatures(layer:Layer,bounds:number[],signal:AbortSignal){
  let limit=layer.id===bagLocations?500:250
  let url=vectorRequest(layer,bounds,limit)
  if(layer.id===asbestosLayerId)url=query(url,{orderByFields:'objectid'})
  const read=async(request:string)=>{
    const data=JSON.parse(await fetchBounded(request,signal,2_000_000,0)) as FeaturePage
    if(!Array.isArray(data.features))throw Error('Onverwacht antwoordformaat.')
    return data
  }
  let data:FeaturePage
  try{data=await read(url)}
  catch(error){
    if(!(error instanceof ResponseTooLarge)||layer.protocol==='GeoJSON')throw error
    limit=35;url=vectorRequest(layer,bounds,limit)
    if(layer.id===asbestosLayerId)url=query(url,{orderByFields:'objectid'})
    data=await read(url)
  }
  const features=[...data.features]
  if(layer.id===bagLocations||layer.id===asbestosLayerId){
    const origin=new URL(url)
    const seen=new Set([url])
    for(let page=1;page<8;page++){
      const next=data.links?.find(value=>value.rel==='next')?.href
      const moreAsbestos=layer.id===asbestosLayerId&&(data.exceededTransferLimit||data.features.length>=limit)
      if(!next&&!moreAsbestos)break
      if(!data.features.length)break
      const target=new URL(next??query(url,{resultOffset:features.length,orderByFields:'objectid'}),url)
      if(target.origin!==origin.origin||target.pathname!==origin.pathname||seen.has(target.href))break
      seen.add(target.href)
      try{data=await read(target.href);features.push(...data.features)}
      catch{signal.throwIfAborted();return {features,truncated:true}}
    }
  }
  const moreResults=Number(data.numberMatched??data.totalFeatures)>features.length||!!data.links?.some(value=>value.rel==='next')||
    data.exceededTransferLimit===true||(layer.id!==bagLocations&&data.features.length>=limit)
  return {features,truncated:limit<250||moreResults}
}

export async function analyze(center:Coordinate,radius:number,layers:Layer[],signal:AbortSignal,sector?:WindSector,polygon?:SearchBoundary,selection?:AnalysisSourceSelection):Promise<Analysis>{
  const custom=polygon?readSearchBoundary(polygon,center):undefined
  const researchArea=analysisBoundary(center,custom?.radius??radius,sector,custom?.outline)
  const outline=areaVertices(researchArea)
  const xs=outline.map(p=>p[0]),ys=outline.map(p=>p[1])
  const bounds=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)]
  const range=custom?.radius??radius
  if(custom)sector=undefined
  const candidates=analysisLayers(layers)
  const upwind=sector?.mode==='upwind'
  const activeSelection=upwind?undefined:selection
  const sources=upwind?candidates.filter(layer=>layer.id==='rev'):
    activeSelection?candidates.filter(layer=>activeSelection.layerIds.includes(layer.id)):candidates
  const useFacilities=!upwind&&(activeSelection?.facilities??true)
  const results:Result[]=[],coverage:Coverage[]=[]
  const planLayers=layers.filter(planningEntry)
  const [base,facilities,terrain,planning]=await Promise.all([
    queryConfiguredLayers(center,range,signal,sector,researchArea,bounds,sources,custom?.outline),
    useFacilities?queryPublicFacilities(center,range,researchArea,bounds,signal,!!custom):undefined,
    layers.some(isTerrainLayer)?analyzeTerrain(researchArea,center,bounds,signal):undefined,
    planLayers.length?inspectPlanning(center,planLayers,signal,3500):undefined,
  ])
  results.push(...base.results,...(facilities?.results??[]))
  coverage.push(...base.coverage,...(facilities?.coverage??[]))
  if(terrain)coverage.push({layerId:terrainId,source:terrainCredit,status:terrainStateText(terrain),updated:terrain.at,
    coverage:terrain.state==='unavailable'?'unavailable':terrain.state==='partial'?'partial':'returned'})
  if(activeSelection){
    for(const layer of candidates)if(!activeSelection.layerIds.includes(layer.id))coverage.push(skipped(layer.id,layer.name+' · '+layer.credit))
    if(!useFacilities)for(const [layerId,label] of Object.entries(facilityGroups))coverage.push(skipped(layerId,label+' · '+publicFacilitiesSource))
  }
  if(!upwind){
    const candidateIds=new Set(candidates.map(layer=>layer.id))
    for(const layer of layers){
      if(!layer.base&&!isTerrainLayer(layer)&&!planningEntry(layer)&&!candidateIds.has(layer.id)&&!layer.id.startsWith('population-')){
        coverage.push({layerId:layer.id,source:layer.name+' · '+layer.credit,coverage:'map-only',status:'Kaartweergave beschikbaar · geen geschikte gebiedsbevraging aangesloten.'})
      }
    }
  }
  return {center,radius:range,at:new Date().toISOString(),results:results.sort((a,b)=>a.meters-b.meters),coverage,sector,...(terrain?{terrain}:{}),...(planning?{planning}:{}),
    ...(custom?{polygon:custom.outline}:{})}
}

async function queryConfiguredLayers(center:Coordinate,radius:number,signal:AbortSignal,sector:WindSector|undefined,
  researchArea:AreaGeometry,bounds:number[],sources:Layer[],custom?:SearchBoundary){
  const results:Result[]=[],coverage:Coverage[]=[]
  async function searchLayer(layer:Layer){
    signal.throwIfAborted()
    const source=layer.name+' · '+layer.credit
    const startedAt=Date.now()
    try{
      const {features:items,truncated}=await readFeatures(layer,bounds,AbortSignal.any([signal,AbortSignal.timeout(20000)]))
      const features=geojson.readFeatures({type:'FeatureCollection',features:items},{featureProjection:'EPSG:4326'})
      let ungeocoded=0, matched=0
      const seen=new Set<string>()
      for(const f of features){
        if(layer.id===bagLocations&&![bagStatus,bagStatus+' (niet ingemeten)'].includes(f.get('status')))continue
        const reference=String(f.get('identificatie')??f.get('objectid')??f.getId()??'').slice(0,180)
        if(reference&&seen.has(reference))continue
        const geometry=f.getGeometry()
        if(!geometry){ungeocoded++;continue}
        const nearest=geometry.intersectsCoordinate(center)?center:geometry.getClosestPoint(center) as Coordinate
        const shape=geojson.writeGeometryObject(geometry)
        if((sector||custom)&&!booleanIntersects(researchArea,shape))continue
        const position=custom||sector?pointInResearchArea(custom??researchArea,center,geometry,shape,nearest):nearest
        if(!position){ungeocoded++;continue}
        const meters=distance(center,position)
        if(!Number.isFinite(meters)||!sector&&!custom&&meters>radius)continue
        const name=[f.get('WINNING'),f.get('naam'),f.get('name'),f.get('sitenameGeographicalnameSpellingSpellingofnameText'),
          ...(layer.id==='rev'?[f.get('bedrijfsnaam'),f.get('locatieomschrijving')]:[])].map(label).find(Boolean)??''
        if(reference)seen.add(reference)
        const modified=f.get('tijdstipRegistratie')??f.get('tijdstip_registratie')??f.get('datum_laatste_mutatie')??f.get('latestChange')
        const updated=typeof modified==='string'&&Number.isFinite(Date.parse(modified))?modified:'Onbekend'
        const usage=f.get('gebruiksdoelen')
        const type=layer.id==='buildings'&&Array.isArray(usage)&&usage.includes('woonfunctie')?'BAG-pand met woonfunctie':layer.analysisType!
        const classifications=attributes(layer.id,f.getProperties())
        const details=objectDetails(layer.id,f.getProperties())??classifications?.map(value=>({label:'Categorie',value}))
        results.push({layerId:layer.id,type,name,position,meters,source,updated,geometry:shape,
          classifications:classifications?.length?classifications:[type],
          ...(reference&&reference!==name?{reference}:{}),...(details?.length?{details}:{})})
        matched++
      }
      coverage.push({layerId:layer.id,source,coverage:truncated||ungeocoded?'partial':'returned',
        status:matched+' treffers'+(truncated?' in deelresultaat (bron- of opvraaglimiet).':' in de bevraagde selectie.')+(ungeocoded?' Zonder bruikbaar kaartpunt: '+ungeocoded+'.':'')})
      signal.throwIfAborted()
      recordSource('analysis:'+layer.id,truncated||ungeocoded?'partial':'success',{startedAt})
    }catch(error){
      signal.throwIfAborted()
      recordSource('analysis:'+layer.id,'failure',{startedAt})
      coverage.push({layerId:layer.id,source,coverage:'unavailable',status:'Onbeschikbaar · '+message(error)})
    }
  }
  for(let offset=0;offset<sources.length;offset+=3)await Promise.all(sources.slice(offset,offset+3).map(searchLayer))
  return {results,coverage}
}
