import type {Layer} from '../../config'
import {fetchBounded} from '../../services/network'
import {observeSource} from '../../services/sourceStatus'
import {waterFreshness} from '../../services/water'
import type {WaterOverlay} from '../../services/waterIncident'
import {fieldKeys,gridKey,populationFields,populationLayerSize,readPublished,reportYear,valueLabel} from '../population/catalog'

export type ObjectSource=Pick<Layer,'id'|'name'|'credit'|'sourceNote'>&Partial<Pick<Layer,'url'|'layer'|'protocol'|'sourcePage'>>
export type ObjectField={label:string;value:string}
export type ObjectDetails={title:string;fields:ObjectField[]}
export type ObjectGroup={source:ObjectSource;objects:ObjectDetails[];state:'success'|'empty'|'partial'|'failure';message?:string}
type WaterGroup=WaterOverlay['result']['groups'][number]
export type WaterMapObject={group:Pick<WaterGroup,'label'|'source'>;item:WaterGroup['objects'][number]}
type FieldRule=[string,string,('m²'|'m NAP'|'date')?]
type Properties=Record<string,unknown>

const bag:FieldRule[]=[
  ['bouwjaar','Oorspronkelijk bouwjaar'],['status','Pandstatus'],['gebruiksdoel','Geregistreerd gebruik'],
  ['aantal_verblijfsobjecten','Aantal verblijfsobjecten'],['oppervlakte_min','Kleinste gebruiksoppervlakte (verblijfsobject)','m²'],
  ['oppervlakte_max','Grootste gebruiksoppervlakte (verblijfsobject)','m²'],['identificatie','BAG-pandnummer'],
  ['documentdatum','Documentdatum','date'],['documentnummer','Documentnummer'],
]
const bgt:FieldRule[]=[
  ['status','Status'],['relatieve_hoogteligging','Relatieve hoogteligging'],['bronhouder','Bronhoudercode'],
  ['tijdstip_registratie','Datering van registratie','date'],['eind_registratie','Einde registratie','date'],['lokaal_id','Objectnummer'],
]
const boundaries:FieldRule[]=[
  ['naam','Naam'],['statnaam','Naam'],['waterbeheerder','Waterbeheerder'],['ligtInProvincieNaam','Provincie'],
  ['ligtInLandNaam','Land'],['identificatie','Gebiedscode'],['statcode','Gebiedscode'],['code','Code'],['waterbeheerdercode','Waterbeheerdercode'],
]
const nature:FieldRule[]=[
  ['sitename','Gebiedsnaam'],['naam','Gebiedsnaam'],['gebiedsnaam','Gebiedsnaam'],['siteName','Gebiedsnaam'],
  ['gebiedsnummer','Gebiedsnummer'],['sitpclas','Beschermingscategorie'],['desvalue','Aanduiding'],
  ['legfdate','Datum juridische status','date'],['localid','Gebiedsnummer'],
]
const rules:Record<string,FieldRule[]>={
  bag,buildings:bag,
  parcel:[['kadastraleGrootteWaarde','Geregistreerde perceeloppervlakte','m²'],['soortGrootteWaarde','Status oppervlakte'],
    ['kadastraleGemeenteWaarde','Kadastrale gemeente'],['AKRKadastraleGemeenteCodeWaarde','Kadastrale gemeentecode'],
    ['sectie','Sectie'],['perceelnummer','Perceelnummer'],['statusHistorieWaarde','Registratiestatus'],
    ['beginGeldigheid','Geldig vanaf','date'],['tijdstipRegistratie','Datering van registratie','date'],['identificatieLokaalID','Objectnummer']],
  bgt:[['functie','Functie wegdeel'],['plus_functie','Nadere functie'],['fysiek_voorkomen','Verharding'],['plus_fysiek_voorkomen','Nadere verharding'],...bgt],
  water:[['type','Type waterdeel'],['plus_type','Nader type'],...bgt],
  municipal:boundaries,province:boundaries,'safety-regions':boundaries,waterboards:boundaries,
  nature,'nature-vector':nature,cdda:nature,nnn:nature,quiet:nature,
  groundwater:[['name','Gebiedsnaam'],['zonetype','Type beschermingszone'],['waterbeheerder','Waterbeheerder'],['localid','Gebiedsnummer']],
  hydro:[['naam','Naam waterlichaam'],['bgttypewater','Type water'],['bgtplustypewater','Nader type'],['waterbeheerder','Waterbeheerder'],['statusobject','Registratiestatus']],
  'hydro-works':[['naam','Naam kunstwerk'],['type','Type kunstwerk'],['waterbeheerder','Waterbeheerder'],['statusobject','Registratiestatus']],
  'bro-decisions':[['naam','Locatienaam'],['sld_id','BRO-objectnummer'],['bro_id','BRO-objectnummer'],['status','Registratiestatus']],
  rev:[['bedrijfsnaam','Geregistreerde inrichting'],['locatieomschrijving','Locatieomschrijving'],['labels','Activiteiten'],
    ['rev_categorie','REV-categorie'],['bronhouder','Bronhouder'],['begin_geldigheid','Geldig vanaf','date'],
    ['eind_geldigheid','Geldig tot','date'],['tijdstip_registratie','Datering van registratie','date'],['identificatie','REV-objectnummer']],
  vulnerable:[['categorie_kwetsbaarheid','Geregistreerde kwetsbaarheid'],['meest_kwetsbare_gebruiksfunctie','Meest kwetsbare gebruiksfunctie'],
    ['gebruiksdoeleinden','Gebruiksdoelen'],['bronhouder','Bronhouder'],['tijdstip_registratie','Datering van registratie','date'],
    ['id_pand_bag','BAG-pandnummer'],['identificatie','REV-objectnummer']],
  'utrecht-waterzones':[['LEGENDA','Type beschermingszone'],['WINNING','Drinkwaterwinning'],['DIEPTEGRENS','Dieptegrens volgens bron'],
    ['DIEPTEGRENS_WKO','Dieptegrens voor warmte-koudeopslag'],['TEKST_ARTIKELEN','Toelichting provincie']],
  'utrecht-soil':[['NAAM_BODEM','Bodemtype'],['VEREENVOUDIGING','Hoofdgroep'],['CODE_BODEM','Bodemcode'],['METHODE','Methode'],['REVIS_DATE','Datum revisie','date']],
  ahn:[['value_list','Maaiveldhoogte','m NAP'],['GRAY_INDEX','Maaiveldhoogte','m NAP']],
}
const common:FieldRule[]=[
  ['naam','Naam'],['name','Naam'],['type','Type'],['omschrijving','Omschrijving'],['description','Omschrijving'],['status','Status'],
  ['functie','Functie'],['waterbeheerder','Waterbeheerder'],['bronhouder','Bronhouder'],['bron','Bron'],
  ['tijdstipregistratie','Datering van registratie','date'],['beginGeldigheid','Geldig vanaf','date'],['eindGeldigheid','Geldig tot','date'],
  ['GRAY_INDEX','Rasterwaarde volgens bron'],['value_list','Rasterwaarde volgens bron'],['identificatie','Objectnummer'],
]
const curated=new Set(['bag','buildings','parcel','bgt','water','rev','vulnerable','utrecht-soil','utrecht-waterzones','ahn'])
const keyName=(key:string)=>key.toLowerCase().replace(/[^a-z0-9]/g,'')
const asNumber=(value:string)=>/^[-+]?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(value)?Number(value.replace(',','.')):NaN
const formatNumber=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:2})
function scalar(value:unknown):string|undefined{
  if(typeof value==='boolean')return value?'Ja':'Nee'
  if(typeof value==='number')return Number.isFinite(value)?String(value):undefined
  if(Array.isArray(value))return value.slice(0,8).filter(v=>typeof v==='string'&&!/^https?:/i.test(v)).join(', ').slice(0,360)||undefined
  if(typeof value!=='string')return
  const clean=value.trim()
  if(!clean||/^(?:https?:|[<{]|null$|geenWaarde$|waardeOnbekend$)/i.test(clean))return
  if(clean.startsWith('[')){
    try{const values:unknown=JSON.parse(clean);return Array.isArray(values)?scalar(values):undefined}catch{return}
  }
  return clean.slice(0,360)
}
function formatField(value:unknown,format:FieldRule[2]){
  const text=scalar(value)
  if(!text)return
  if(format==='date'){
    const iso=text.match(/^(\d{4})-?(\d{2})-?(\d{2})(?:T|Z|$)/)
    if(iso)return [iso[3],iso[2],iso[1]].join('-')
  }
  if(format==='m²'||format==='m NAP'){
    const number=asNumber(text)
    if(!Number.isFinite(number)||format==='m NAP'&&Math.abs(number)>10000||format==='m²'&&number<=0)return
    return formatNumber.format(number)+' '+format
  }
  return text
}
const privateOrTechnical=/(eigenaar|houdernaam|contact|telefoon|email|exploitant|aanvrager|persoons|voornaam|achternaam|postcodepersoon|documentatieinfo|kvk|codespace|geometr|coord|rgb|shape|rotatie|guid|uuid|globalid|objectid|leeg$|href$|^url|^id$|^version$|^namespace$|^rdf)/
function plainLabel(key:string){
  const text=key.replace(/([a-z])([A-Z])/g,'$1 $2').replace(/[_:.]+/g,' ').trim().slice(0,80)
  return text?text[0].toUpperCase()+text.slice(1):'Bronveld'
}
export function describeMapObject(source:ObjectSource,properties:Properties):ObjectDetails|null{
  const grid=populationLayerSize(source)
  if(grid){
    const id=scalar(properties[gridKey(grid)])
    if(!id)return null
    const count=readPublished(properties.aantalInwoners)
    return {title:'CBS-vierkant '+id,fields:[
      ...fieldKeys.map(key=>({label:populationFields[key],value:valueLabel(readPublished(properties[key]))})),
      ...(typeof count==='number'?[{label:'Inwoners per km²',value:formatNumber.format(count*1e6/(grid*grid))}]:[]),
      {label:'Peildatum',value:'1 januari '+reportYear},{label:'Resolutie',value:grid+' × '+grid+' m'},
      {label:'Kwaliteit',value:'CBS-aantallen zijn afgerond. Een leeg publicatieveld telt niet als nul.'},
    ]}
  }
  const indexed=new Map(Object.entries(properties).slice(0,150).map(([key,value])=>[keyName(key),value]))
  const fieldRules=Object.hasOwn(rules,source.id)?rules[source.id]:[]
  const fields:ObjectField[]=[]
  const used=new Set<string>()
  for(const [key,label,format] of [...fieldRules,...(curated.has(source.id)?[]:common)]){
    const normalized=keyName(key)
    if(used.has(normalized))continue
    used.add(normalized)
    const value=formatField(indexed.get(normalized),format)
    if(value&&!fields.some(field=>field.label===label&&field.value===value))fields.push({label,value})
  }
  if(source.id==='ahn'&&!fields.length)return null
  if(!curated.has(source.id))for(const [key,raw] of Object.entries(properties).slice(0,150)){
    if(fields.length>=14)break
    const normalized=keyName(key)
    if(!normalized||used.has(normalized)||privateOrTechnical.test(normalized))continue
    used.add(normalized)
    const value=scalar(raw)
    if(value)fields.push({label:plainLabel(key),value})
  }
  const get=(key:string)=>scalar(indexed.get(keyName(key)))
  const title=source.id==='parcel'?(['kadastraleGemeenteWaarde','sectie','perceelnummer'].map(get).filter(Boolean).join(' ')||'Kadastraal perceel'):
    (source.id==='bag'||source.id==='buildings')?'BAG-pand':
      get('naam')??get('name')??get('statnaam')??get('sitename')??get('bedrijfsnaam')??get('NAAM_BODEM')??get('KOPPELING')??source.name
  return {title,fields}
}

export function describeWaterObject({group,item}:WaterMapObject):ObjectDetails{
  const {reading}=item
  const fields=[{label:'Bron',value:group.source}]
  if(item.manager)fields.push({label:'Waterbeheerder',value:item.manager})
  if(item.code)fields.push({label:'Object- of meetlocatiecode',value:item.code})
  if(item.status)fields.push({label:'Registratiestatus',value:item.status})
  if(item.registered)fields.push({label:'Datering van registratie',value:new Date(item.registered).toLocaleDateString('nl-NL')})
  if(reading){
    fields.push({label:group.label,value:reading.value===null?'Geen bruikbare meetwaarde':[formatNumber.format(reading.value),reading.unit,reading.datum].filter(Boolean).join(' ')})
    const age=waterFreshness(reading.at)
    const time=reading.at&&age!=='invalid'?new Date(reading.at).toLocaleString('nl-NL'):'Onbekend'
    fields.push({label:'Meettijd',value:time+(age==='stale'?' · verouderd':'')})
  }
  return {title:item.name,fields}
}

export const wmsFeatureCount=3
export async function inspectWms(source:ObjectSource,url:string,signal:AbortSignal):Promise<ObjectGroup|null>{
  try{
    return await observeSource('inspect:'+source.id,signal,async():Promise<ObjectGroup>=>{
      const data=JSON.parse(await fetchBounded(url,signal,200_000,0))
      if(!Array.isArray(data?.features))throw Error('Geen objectinformatie in het antwoord.')
      const objects=data.features.slice(0,wmsFeatureCount).flatMap((feature:unknown)=>{
        if(!feature||typeof feature!=='object'||!('properties' in feature))return []
        const properties=feature.properties
        if(!properties||typeof properties!=='object'||Array.isArray(properties))return []
        const object=describeMapObject(source,properties as Properties)
        return object?[object]:[]
      })
      const partial=data.features.length>=wmsFeatureCount||Number(data.numberMatched??data.totalFeatures)>data.features.length
      return {source,objects,state:partial?'partial':objects.length?'success':'empty'}
    },result=>result.state)
  }catch{return signal.aborted?null:{source,objects:[],state:'failure'}}
}

export function objectGroupText(group:ObjectGroup){
  if(group.state==='failure')return 'objectinformatie onbereikbaar of formaat niet ondersteund.'
  if(!group.objects.length)return 'geen object in de respons'
  return group.objects.map(object=>object.fields.map(({label,value})=>label+' '+value).join(' · ')||object.title).join(' | ')
}
