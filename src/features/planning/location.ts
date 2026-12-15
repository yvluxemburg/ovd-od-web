import TileWMS from 'ol/source/TileWMS'
import {fromLonLat} from 'ol/proj'
import type {GeoJSONGeometry} from 'ol/format/GeoJSON'
import type {Coordinate,Layer} from '../../config'
import {fetchBounded,HttpResponseError,message} from '../../services/network'
import {recordSource} from '../../services/sourceStatus'
import {planningCatalog,planningEntry,planningScope,planningSources,planningWarning,type PlanningSource} from './catalog'

type Attribute={label:string;value:string}
type Raw={layer:string;id:string;properties:Record<string,unknown>;geometry?:GeoJSONGeometry}
export type PlanningObject={id:string;type:string;name:string;source:PlanningSource;classification?:string;documentId?:string;authority?:string;
  status?:string;dates:{adopted?:string;published?:string;effective?:string;objectVersion?:string;plan?:string};documentUrl?:string;attributes:Attribute[];geometry?:GeoJSONGeometry}
export type PlanningGroup={id:string;state:'success'|'empty'|'partial'|'unavailable'|'failure';objects:PlanningObject[];message?:string}
export type PlanningReading={at:string;position:Coordinate;groups:PlanningGroup[];cached?:true}
export const planHitLimit=20
const record=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x)
const value=(x:unknown):string=>Array.isArray(x)?x.map(value).filter(Boolean).join(' · ').slice(0,350):
  typeof x==='number'&&Number.isFinite(x)?String(x):typeof x==='string'&&!/^(null|nil)$/i.test(x.trim())?x.trim().slice(0,350):''
const entriesFor=(source:PlanningSource)=>planningCatalog.filter(entry=>entry.source===source)
function sourceLayer(name:string,names:string[]){
  return names.find(key=>name===key)??names.find(key=>name.startsWith(key+'_')||name.startsWith(key+'.'))??({
    spatialplan:'LU.SpatialPlan',zoning_element:'LU.ZoningElement',zoningelements:'LU.ZoningElement',
    supplementaryregulation:'LU.SupplementaryRegulation',supplementary_regulation:'LU.SupplementaryRegulation',
  } as Record<string,string>)[name]
}
export function parsePlanningText(body:string,names:string[]):Raw[]{
  if(!body.startsWith('GetFeatureInfo results:'))throw Error('Onverwacht formaat van de planbron.')
  if(/^GetFeatureInfo results:\s*Search returned no results\.\s*$/.test(body))return []
  let layer='', current:Raw|undefined
  const rows:Raw[]=[]
  for(const line of body.split(/\r?\n/)){
    const header=/^Layer '([^']+)'\s*$/.exec(line)
    if(header){layer=sourceLayer(header[1],names)??'';current=undefined;continue}
    const item=/^\s+Feature ([^:]+):\s*$/.exec(line)
    if(item){current=layer?{layer,id:item[1],properties:Object.create(null)}:undefined;if(current)rows.push(current);continue}
    const field=/^\s+([\w.:-]+) = '(.*)'\s*$/.exec(line)
    if(field&&current)current.properties[field[1]]=field[2]
  }
  if(!rows.length)throw Error('Geen leesbare objecten in het bronantwoord.')
  return rows
}
function parseJson(body:string,names:string[]):Raw[]{
  const data=JSON.parse(body)
  if(data?.type!=='FeatureCollection'||!Array.isArray(data.features))throw Error('Onverwacht GeoJSON-formaat.')
  const rows=data.features.flatMap((f:unknown)=>{
    if(!record(f)||!record(f.properties))return []
    const id=value(f.id)
    const prefix=names.find(name=>id.startsWith(name+'.'))??id.split('.')[0]
    const layer=sourceLayer(prefix,names)??(names.length===1?names[0]:undefined)
    return layer?[{layer,id,properties:f.properties}]:[]
  })
  if(data.features.length&&!rows.length)throw Error('GeoJSON bevat geen herkenbare lagen.')
  return rows
}
function parsePlanningXml(body:string,names:string[]):Raw[]{
  if(/<!DOCTYPE|<!ENTITY/i.test(body))throw Error('XML met documenttype of entiteiten is geweigerd.')
  const xml=new DOMParser().parseFromString(body,'application/xml')
  if(xml.querySelector('parsererror'))throw Error('XML-antwoord is ongeldig.')
  const root=xml.documentElement
  if(root.localName!=='FeatureCollection'&&root.localName!=='msGMLOutput')throw Error('Geen WMS-objectverzameling in XML.')
  return [...root.getElementsByTagName('*')].flatMap(element=>{
    const gmlMember=element.localName.endsWith('_feature')
    if(!gmlMember&&element.parentElement?.localName!=='featureMember')return []
    const layer=sourceLayer(element.localName.replace(/_feature$/,''),names)
    if(!layer)return []
    const properties=Object.fromEntries([...element.children].filter(child=>!child.children.length)
      .map(child=>[child.localName,child.textContent??'']))
    return [{layer,id:element.getAttribute('gml:id')??String(properties.fuuid??''),properties}]
  })
}
const htmlEntities:Record<string,string>={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '}
const plainCell=(html:string)=>html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi,'')
  .replace(/<[^>]*>/g,'').replace(/&([a-z]+|#\d+|#x[0-9a-f]+);/gi,(entity:string,key:string)=>{
    if(key[0]!=='#')return htmlEntities[key]??entity
    const numeric=key[1].toLowerCase()==='x'?parseInt(key.slice(2),16):Number(key.slice(1))
    return numeric<=0x10ffff?String.fromCodePoint(numeric):''
  }).trim()
function parsePlanningHtml(body:string,names:string[]):Raw[]{
  if(!/<title>\s*GetFeatureInfo output\s*<\/title>/i.test(body))throw Error('Geen herkenbare PDOK-objecttabel.')
  const tables=[...body.matchAll(/<table\b[^>]*>([\s\S]*?)<\/table>/gi)]
  if(!tables.length&&!/no results|no features/i.test(body))throw Error('Geen leesbare objecttabel in het antwoord.')
  return tables.flatMap(([,table])=>{
    const layer=sourceLayer(plainCell(table.match(/<caption\b[^>]*>([\s\S]*?)<\/caption>/i)?.[1]??''),names)
    if(!layer)return []
    const labels=[...table.matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/gi)].map(cell=>plainCell(cell[1]))
    return [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].flatMap(([,row])=>{
      const cells=[...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map(cell=>plainCell(cell[1]))
      if(!cells.length||cells.length!==labels.length)return []
      const properties=Object.fromEntries(labels.map((label,index)=>[label,cells[index]]))
      return [{layer,id:properties.fuuid??properties.identificatie??'',properties}]
    })
  })
}
export function parsePlanningResponse(body:string,names:string[]):Raw[]{
  const text=body.trimStart()
  if(text.startsWith('{'))return parseJson(text,names)
  if(/^<!doctype html|^<html\b/i.test(text))return parsePlanningHtml(text,names)
  if(text.startsWith('<'))return parsePlanningXml(text,names)
  return parsePlanningText(text,names)
}
const hilucs:Record<string,string>={'1':'Primaire productie (o.a. landbouw en bosbouw)','2':'Secundaire productie (o.a. industrie en bouw)',
  '3':'Diensten en commercieel gebruik','4':'Infrastructuur, logistiek en nutsvoorzieningen','5':'Wonen','6':'Overig gebruik',
  '1_1':'Agrarisch gebruik','1_2':'Bosbouw'}
const code=(x:string)=>x.replace(/\/$/,'').split('/').at(-1)??x
export function planningDocumentUrl(raw:string){
  try{
    const url=new URL(raw)
    if(!['http:','https:'].includes(url.protocol)||url.username||url.password||url.port||
      !['ruimtelijkeplannen.nl','www.ruimtelijkeplannen.nl','omgevingswet.overheid.nl','officielebekendmakingen.nl','zoek.officielebekendmakingen.nl','lokaleregelgeving.overheid.nl'].includes(url.hostname))return
    url.protocol='https:'
    return url.href
  }catch{return undefined}
}
export function normalizePlanning(row:Raw,source:PlanningSource):PlanningObject{
  const catalog=entriesFor(source).find(item=>item.layer.layer===row.layer)
  const fields=new Map(Object.entries(row.properties).map(([key,v])=>[key.toLowerCase(),value(v)]))
  const get=(...keys:string[])=>keys.map(key=>fields.get(key)).find(Boolean)
  const type=catalog?.layer.name??row.layer
  const classification=get('hilucslandusehref','hilucslanduselink','hilucslanduse','supplementaryregulationhrefs','supplementaryregulationlink','supplementaryregulation','bestemmingshoofdgroep','gebiedsaanduidinggroep')
  const codes=classification?.split(' · ').flatMap(raw=>raw.match(/https?:\/\/[^\s,"]+/g)??[raw]).map(code)??[]
  const translated=codes.map(c=>hilucs[c.match(/^\d+(?:_\d+)*/)?.[0]??'']??c).join(' · ')
  const documentId=get('plangebied','plan','planhref','officialdocumenthref','dossierid')
  const authority=get('naamoverheid','bevoegdgezag','authority')
  const status=get('planstatus','processstepgeneralhref','processstepgeneral','dossierstatus')
  const dates={adopted:get('vaststellingsdatum','ordinancedate'),published:get('publicatiedatum','publicationdate'),
    effective:get('validfrom','inwerkingtredingsdatum'),objectVersion:get('beginlifespanversion'),plan:get('datum')}
  const documentUrl=['verwijzingnaartekst','verwijzingnaarobjectgerichtetekst','officialdocument','officialdocumenthref','planlink']
    .flatMap(key=>(get(key)??'').split(',')).map(planningDocumentUrl).find(Boolean)
  const attributes=[
    ['Classificatie (bron)',classification],['INSPIRE-gebruik',classification&&get('hilucslandusehref','hilucslanduselink','hilucslanduse')?translated:undefined],
    ['Beoogd gebruik volgens bron',get('specificlanduse','specificlandusehref','hoofdfuncties')],['Plan- of documentidentificatie',documentId],
    ['Dossierstatus',get('dossierstatus')],['Planstatus of processtap',status],['Overheid volgens bron',authority],
    ['Vaststellingsdatum',dates.adopted],['Publicatiedatum',dates.published],['Ingangsdatum volgens bron',dates.effective],
    ['Begin objectversie',dates.objectVersion],['Plandatum volgens bron',dates.plan],['Plantype',get('typeplan','plantypename','plantypenamehref')],
    ['Maatvoering',get('maatvoering')],['Aanduiding',get('aanduiding','gebiedsaanduidinggroep','specificsupplementaryregulation')],
    ['Regelkarakter volgens bron',get('regulationnaturehref','regulationnature')],['Artikelnummer',get('artikelnummer')],
  ].flatMap(([label,v])=>v?[{label:label!,value:v}]:[])
  return {id:get('identificatie','localid','inspireididentifierlocalid','fuuid')??row.id,type,
    name:get('naam','officialtitle','description','name')||translated||type,source,classification,documentId,authority,status,dates,documentUrl,attributes,
    ...(row.geometry?{geometry:row.geometry}:{})}
}

const cache=new Map<string,PlanningReading>()
async function queryPlanningBatch(items:NonNullable<ReturnType<typeof planningEntry>>[],position:Coordinate,signal:AbortSignal){
  const {source}=items[0]
  const names=items.map(item=>item.layer.layer)
  const startedAt=Date.now()
  const wms=new TileWMS({url:items[0].layer.url,params:{VERSION:'1.3.0',LAYERS:names.join(',')}})
  const load=(format:string)=>{
    const url=wms.getFeatureInfoUrl(fromLonLat(position),.5,'EPSG:3857',{INFO_FORMAT:format,FEATURE_COUNT:planHitLimit})
    if(!url)throw Error('Geen WMS-opvraag voor dit punt.')
    return fetchBounded(url,signal,650_000,0)
  }
  let rows:Raw[]
  try{
    const body=await load('text/plain')
    try{rows=parsePlanningResponse(body,names)}catch{rows=parsePlanningResponse(await load('application/json'),names)}
  }catch(error){
    signal.throwIfAborted()
    const state=error instanceof TypeError||error instanceof DOMException||error instanceof HttpResponseError&&error.status===429?'unavailable':'failure'
    return items.map(({layer})=>{
      recordSource('inspect:'+layer.id,'failure',{startedAt})
      return {id:layer.id,state,objects:[],message:message(error).slice(0,180)} satisfies PlanningGroup
    })
  }finally{wms.dispose()}
  return items.map(({layer})=>{
    const matches=rows.filter(row=>row.layer===layer.layer)
    const seen=new Set<string>()
    const objects=matches.slice(0,planHitLimit).map(row=>normalizePlanning(row,source)).filter(item=>{
      const key=JSON.stringify([item.id,item.documentId,item.name,item.attributes])
      if(seen.has(key))return false
      seen.add(key);return true
    })
    const state=matches.length>=planHitLimit?'partial':objects.length?'success':'empty'
    recordSource('inspect:'+layer.id,state,{startedAt})
    return {id:layer.id,state,objects} satisfies PlanningGroup
  })
}
export async function inspectPlanning(position:Coordinate,layers:Layer[],signal:AbortSignal,budgetMs?:number):Promise<PlanningReading>{
  signal.throwIfAborted()
  const included=new Set(layers.flatMap(layer=>planningEntry(layer)?[layer.id]:[]))
  const selected=planningCatalog.filter(item=>included.has(item.layer.id))
  const key=JSON.stringify([position,selected.map(item=>item.layer.id)])
  const previous=cache.get(key)
  if(previous&&Date.now()-Date.parse(previous.at)<180_000)return {...previous,cached:true}
  const batches=Object.keys(planningSources).flatMap(source=>{
    const items=selected.filter(item=>item.source===source)
    return Array.from({length:Math.ceil(items.length/12)},(_,index)=>items.slice(index*12,index*12+12))
  })
  const groups:PlanningGroup[]=[]
  const budget=budgetMs===undefined?undefined:AbortSignal.timeout(budgetMs)
  const request=budget?AbortSignal.any([signal,budget]):signal
  for(let offset=0;offset<batches.length&&!request.aborted;offset+=3){
    await Promise.all(batches.slice(offset,offset+3).map(async batch=>{
      try{groups.push(...await queryPlanningBatch(batch,position,request))}
      catch(error){if(signal.aborted||!budget?.aborted)throw error}
    }))
  }
  signal.throwIfAborted()
  const received=new Map(groups.map(group=>[group.id,group]))
  const ordered=selected.map(({layer})=>{
    const group=received.get(layer.id)
    if(group)return group
    recordSource('inspect:'+layer.id,'failure')
    return {id:layer.id,state:'unavailable',objects:[],message:'Tijdslimiet van de automatische puntbevraging bereikt.'} satisfies PlanningGroup
  })
  const result={at:new Date().toISOString(),position,groups:ordered}
  if(ordered.every(group=>group.state==='success'||group.state==='empty')){
    if(cache.size>=8)cache.delete(cache.keys().next().value!)
    cache.set(key,result)
  }
  return result
}
export const planGroupLayer=(group:PlanningGroup)=>planningCatalog.find(item=>item.layer.id===group.id)
export const planState={success:'Resultaten beschikbaar',empty:'Geen object aangetroffen in deze respons',partial:'Deelresultaat · bronlimiet bereikt',
  unavailable:'Bron tijdelijk onbereikbaar',failure:'Bevraging mislukt of gegevens onleesbaar'} as const
export function planningReport(reading:PlanningReading){
  return ['Planologische informatie · Kadaster / PDOK',reading.at+' · WGS84 '+reading.position.join(', '),planningWarning,planningScope,
    ...reading.groups.map(group=>{
      const entry=planGroupLayer(group)
      return [entry?planningSources[entry.source].name+' · '+entry.layer.name:group.id,planState[group.state],group.message,entry?.layer.sourcePage,
        ...group.objects.map(item=>[item.name,item.id,...item.attributes.map(field=>field.label+' '+field.value),item.documentUrl].filter(Boolean).join(' · '))].filter(Boolean).join(' | ')
    })]
}
export function planningBrief(reading:PlanningReading){
  const objects=reading.groups.flatMap(group=>group.objects)
  const names=[...new Set(objects.map(item=>item.name))].slice(0,5)
  const failed=reading.groups.filter(group=>group.state==='failure'||group.state==='unavailable'||group.state==='partial').length
  return ['Planologie · '+reading.at,objects.length+' ontvangen objecten',...names,failed?failed+' lagen met beperkt of ontbrekend antwoord':'',planningWarning].filter(Boolean).join(' · ')
}
export function validPlanningReading(x:unknown):x is PlanningReading{
  const short=(item:unknown,max:number):item is string=>typeof item==='string'&&item.length<=max
  return record(x)&&short(x.at,40)&&Number.isFinite(Date.parse(x.at))&&Array.isArray(x.position)&&x.position.length===2&&
    x.position.every((v,i)=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=(i?90:180))&&
    (x.cached===undefined||x.cached===true)&&Array.isArray(x.groups)&&x.groups.length<=planningCatalog.length&&x.groups.every(g=>
      record(g)&&planningCatalog.some(entry=>entry.layer.id===g.id)&&typeof g.state==='string'&&Object.hasOwn(planState,g.state)&&
      (g.message===undefined||short(g.message,180))&&Array.isArray(g.objects)&&g.objects.length<=planHitLimit&&g.objects.every(o=>
        record(o)&&short(o.id,350)&&short(o.name,350)&&short(o.type,150)&&typeof o.source==='string'&&Object.hasOwn(planningSources,o.source)&&
        ['classification','documentId','authority','status'].every(key=>o[key]===undefined||short(o[key],350))&&
        record(o.dates)&&Object.values(o.dates).every(v=>v===undefined||short(v,350))&&o.geometry===undefined&&
        (o.documentUrl===undefined||short(o.documentUrl,1000)&&!!planningDocumentUrl(o.documentUrl))&&
        Array.isArray(o.attributes)&&o.attributes.length<=24&&o.attributes.every(f=>record(f)&&short(f.label,100)&&short(f.value,350))))
}
