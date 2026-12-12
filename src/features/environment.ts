import type {Coordinate, Layer} from '../config'
import {distance} from './geometry'
import {analysisBoundary,areaVertices,pointInResearchArea,readSearchBoundary,type AreaGeometry,type SearchBoundary} from './researchArea'
import {geojson,vectorRequest} from './map/layers'
import {fetchBounded,message,ResponseTooLarge} from '../services/network'
import {recordSource} from '../services/sourceStatus'
import {booleanIntersects} from '@turf/boolean-intersects'
import {facilityGroups,publicFacilitiesSource,queryPublicFacilities} from './publicFacilities'
export type WindSector={mode:'upwind'|'downwind'; direction:number; angle:number; weatherAt:string}
export type Result={layerId:string;type:string;name:string;position:Coordinate;meters:number;source:string;updated:string;geometry:unknown;
  reference?:string;details?:{label:string;value:string}[]}
export type Coverage={layerId:string;source:string;status:string;coverage:'returned'|'partial'|'unavailable'|'skipped';updated?:string}
export type Analysis={center:Coordinate;radius:number;at:string;results:Result[];coverage:Coverage[];sector?:WindSector;polygon?:SearchBoundary}
export type AnalysisSourceSelection={layerIds:string[];facilities:boolean}
export const analysisLayerLimit=8

export function analysisLayers(layers:Layer[]){
  const first=['vulnerable','rev','nature-vector','water','buildings']
  const rank=(id:string)=>first.includes(id)?first.indexOf(id):first.length
  return layers.filter(layer=>layer.analysisType&&['OGC API Features','WFS','GeoJSON'].includes(layer.protocol)).sort((a,b)=>rank(a.id)-rank(b.id))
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
  const [base,facilities]=await Promise.all([
    queryConfiguredLayers(center,range,signal,sector,researchArea,bounds,sources,custom?.outline),
    useFacilities?queryPublicFacilities(center,range,researchArea,bounds,signal,!!custom):undefined,
  ])
  results.push(...base.results,...(facilities?.results??[]))
  coverage.push(...base.coverage,...(facilities?.coverage??[]))
  if(activeSelection){
    for(const layer of candidates)if(!activeSelection.layerIds.includes(layer.id))coverage.push(skipped(layer.id,layer.name+' · '+layer.credit))
    if(!useFacilities)for(const [layerId,label] of Object.entries(facilityGroups))coverage.push(skipped(layerId,label+' · '+publicFacilitiesSource))
  }
  return {center,radius:range,at:new Date().toISOString(),results:results.sort((a,b)=>a.meters-b.meters),coverage,sector,
    ...(custom?{polygon:custom.outline}:{})}
}

async function queryConfiguredLayers(center:Coordinate,radius:number,signal:AbortSignal,sector:WindSector|undefined,
  researchArea:AreaGeometry,bounds:number[],sources:Layer[],custom?:SearchBoundary){
  const results:Result[]=[],coverage:Coverage[]=[]
  for(const layer of sources.slice(0,analysisLayerLimit)){
    signal.throwIfAborted()
    const source=layer.name+' · '+layer.credit
    const startedAt=Date.now()
    try{
      let limit=250
      let raw:string
      try{raw=await fetchBounded(vectorRequest(layer,bounds,limit),signal,2_000_000)}
      catch(error){
        if(!(error instanceof ResponseTooLarge)||layer.protocol==='GeoJSON')throw error
        limit=35
        raw=await fetchBounded(vectorRequest(layer,bounds,limit),signal,2_000_000,0)
      }
      const data=JSON.parse(raw)
      if(!Array.isArray(data.features)) throw Error('Onverwacht antwoordformaat.')
      const features=geojson.readFeatures(data,{featureProjection:'EPSG:4326'})
      let ungeocoded=0
      for(const f of features.slice(0,250)){
        const geometry=f.getGeometry()
        if(!geometry){ungeocoded++;continue}
        const nearest=geometry.intersectsCoordinate(center)?center:geometry.getClosestPoint(center) as Coordinate
        const shape=geojson.writeGeometryObject(geometry)
        if((sector||custom)&&!booleanIntersects(researchArea,shape))continue
        const position=custom?pointInResearchArea(custom,center,geometry,shape,nearest):nearest
        if(!position){ungeocoded++;continue}
        const meters=distance(center,position)
        if(!Number.isFinite(meters)||!sector&&!custom&&meters>radius)continue
        const name=[f.get('naam'),f.get('name'),f.get('sitenameGeographicalnameSpellingSpellingofnameText'),
          ...(layer.id==='rev'?[f.get('bedrijfsnaam'),f.get('locatieomschrijving')]:[])].map(label).find(Boolean)??''
        const reference=String(f.get('identificatie')??f.getId()??'').slice(0,180)
        const modified=f.get('tijdstipRegistratie')??f.get('tijdstip_registratie')??f.get('datum_laatste_mutatie')??f.get('latestChange')
        const updated=typeof modified==='string'&&Number.isFinite(Date.parse(modified))?modified:'Onbekend'
        const usage=f.get('gebruiksdoelen')
        const type=layer.id==='buildings'&&Array.isArray(usage)&&usage.includes('woonfunctie')?'BAG-pand met woonfunctie':layer.analysisType!
        const details=objectDetails(layer.id,f.getProperties())
        results.push({layerId:layer.id,type,name,position,meters,source,updated,geometry:shape,
          ...(reference&&reference!==name?{reference}:{}),...(details?.length?{details}:{})})
      }
      const truncated=limit<250 || data.features.length>=limit || Number(data.numberMatched??data.totalFeatures)>features.length || (Array.isArray(data.links) && data.links.some((v:{rel?:string})=>v?.rel==='next'))
      coverage.push({layerId:layer.id,source,coverage:truncated||ungeocoded?'partial':'returned',status:(truncated?'Deelresultaat (bron- of opvraaglimiet).':'Bevraagde selectie ontvangen.')+(ungeocoded?' Zonder bruikbaar kaartpunt: '+ungeocoded+'.':'')})
      signal.throwIfAborted()
      recordSource('analysis:'+layer.id,truncated||ungeocoded?'partial':'success',{startedAt})
    }catch(error){
      signal.throwIfAborted()
      recordSource('analysis:'+layer.id,'failure',{startedAt})
      coverage.push({layerId:layer.id,source,coverage:'unavailable',status:'Onbeschikbaar · '+message(error)})
    }
  }
  for(const layer of sources.slice(analysisLayerLimit))coverage.push({layerId:layer.id,source:layer.name,coverage:'unavailable',status:'Niet bevraagd vanwege de limiet van acht bronnen.'})
  return {results,coverage}
}
