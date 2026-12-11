import GPX from 'ol/format/GPX'
import KML from 'ol/format/KML'
import type {GeoJSONFeature,GeoJSONFeatureCollection,GeoJSONGeometry} from 'ol/format/GeoJSON'
import type SimpleGeometry from 'ol/geom/SimpleGeometry'
import type {Extent} from 'ol/extent'
import {geojson} from './layers'

export const localFileLimit=2*1024*1024
export const localFileSlots=8
const featureLimit=2000
const positionLimit=40_000
export type LocalMapFile={
  id:string;name:string;visible:boolean;data:GeoJSONFeatureCollection;extent:Extent;skipped:number
}
type ImportedFile=Omit<LocalMapFile,'id'|'visible'>
type RecordValue=Record<string,unknown>
const invalidShape='Het bestand bevat een ongeldige of niet-ondersteunde geometrie.'
const reference='Gebruik WGS84-coördinaten in de volgorde lengtegraad, breedtegraad.'
const projection={dataProjection:'EPSG:4326',featureProjection:'EPSG:4326'}
const own=(record:RecordValue,key:string)=>Object.hasOwn(record,key)?record[key]:undefined
const object=(value:unknown):value is RecordValue=>!!value&&typeof value==='object'&&!Array.isArray(value)

function readGeoJson(text:string):unknown[]{
  let value:unknown
  try{value=JSON.parse(text)}catch{throw Error('Dit GeoJSON-bestand bevat ongeldige JSON.')}
  if(!object(value))throw Error('Dit bestand bevat geen GeoJSON-object.')
  if(Object.hasOwn(value,'crs'))throw Error('Een GeoJSON-bestand met een afwijkend of verouderd coördinatenstelsel wordt niet geopend. '+reference)
  if(value.type==='FeatureCollection'){
    if(!Array.isArray(value.features))throw Error('De objectenlijst in dit GeoJSON-bestand is ongeldig.')
    return value.features
  }
  return value.type==='Feature'?[value]:[{type:'Feature',geometry:value}]
}

function readXml(text:string,extension:'gpx'|'kml'):unknown[]{
  const invalidDefinition='Dit XML-bestand verwijst naar een documenttypedefinitie. Verwijder deze en probeer opnieuw.'
  const afterProlog=text.trimStart().replace(/^(?:(?:<\?[\s\S]*?\?>|<!--[\s\S]*?-->)\s*)+/,'')
  if(/^<!\s*(?:DOCTYPE|ENTITY)\b/i.test(afterProlog))throw Error(invalidDefinition)
  const document=new DOMParser().parseFromString(text,'application/xml')
  if(document.doctype)throw Error(invalidDefinition)
  if(document.documentElement.localName!==extension||document.getElementsByTagNameNS('*','parsererror').length)throw Error('Dit is geen geldig '+extension.toUpperCase()+'-bestand.')
  const pending:[Element,number][]=[[document.documentElement,0]]
  let elements=0
  while(pending.length){
    const [element,depth]=pending.pop()!
    if(++elements>160_000||depth>32)throw Error('Dit XML-bestand is te uitgebreid. Verdeel het in kleinere bestanden.')
    if(extension==='kml'&&['NetworkLink','Style','StyleMap'].includes(element.localName)){
      element.remove()
      continue
    }
    for(const child of element.children)pending.push([child,depth+1])
  }
  const format=extension==='kml'?new KML({extractStyles:false,showPointNames:false}):new GPX()
  const features=format.readFeatures(document,projection)
  if(features.length>featureLimit)throw Error('Dit bestand bevat meer dan 2.000 objecten. Verdeel het in kleinere bestanden.')
  return features.map(feature=>{
    const shape=feature.getGeometry()
    const geometry=shape?geojson.writeGeometryObject(shape,projection):null
    const layout=extension==='gpx'?(shape as SimpleGeometry|undefined)?.getLayout():undefined
    return {type:'Feature',geometry,properties:feature.getProperties(),noAltitude:layout==='XYM'}
  })
}

function readProperties(value:unknown){
  if(!object(value))return null
  const entries=Object.entries(value).filter(([key,v])=>
    key.length<=100&&!['geometry','__proto__','constructor','prototype'].includes(key)&&
    (typeof v==='string'||typeof v==='boolean'||typeof v==='number'&&Number.isFinite(v)))
  return Object.fromEntries(entries.slice(0,40).map(([key,v])=>[key,typeof v==='string'?v.slice(0,1000):v]))
}

export function parseLocalMapFile(name:string,text:string):ImportedFile{
  const extension=name.split('.').at(-1)?.toLowerCase()
  const values=extension==='json'||extension==='geojson'?readGeoJson(text):
    extension==='kml'||extension==='gpx'?readXml(text,extension):null
  if(!values)throw Error('Kies een GeoJSON-, KML- of GPX-bestand.')
  if(values.length>featureLimit)throw Error('Dit bestand bevat meer dan 2.000 objecten. Verdeel het in kleinere bestanden.')

  const extent:Extent=[Infinity,Infinity,-Infinity,-Infinity]
  let positions=0
  let skipped=0
  const position=(value:unknown,noAltitude:boolean):number[]=>{
    if(!Array.isArray(value)||value.length<2||value.length>4||!value.every(Number.isFinite)){
      throw Error(invalidShape+' '+reference)
    }
    const [lon,lat]=value
    if(Math.abs(lon)>180||Math.abs(lat)>85.05112878)throw Error('Een coördinaat valt buiten het bereik van de kaart. '+reference)
    if(++positions>positionLimit)throw Error('Dit bestand bevat meer dan 40.000 coördinaten. Verdeel het in kleinere bestanden.')
    extent[0]=Math.min(extent[0],lon);extent[1]=Math.min(extent[1],lat)
    extent[2]=Math.max(extent[2],lon);extent[3]=Math.max(extent[3],lat)
    return value.slice(0,noAltitude?2:3)
  }
  const parts=<T>(value:unknown,minimum:number,parse:(item:unknown)=>T):T[]=>{
    if(!Array.isArray(value)||value.length<minimum)throw Error(invalidShape)
    return value.map(parse)
  }
  const geometry=(raw:unknown,noAltitude:boolean,depth=0):GeoJSONGeometry=>{
    if(!object(raw)||depth>8||Object.hasOwn(raw,'crs'))throw Error(invalidShape)
    let dimensions:number|undefined
    const xy=(value:unknown)=>{
      const coordinate=position(value,noAltitude)
      if(dimensions!==undefined&&dimensions!==coordinate.length)throw Error('Gebruik binnen één vorm overal dezelfde coördinaatdimensie.')
      dimensions=coordinate.length
      return coordinate
    }
    const line=(value:unknown)=>parts(value,2,xy)
    const ring=(value:unknown)=>{
      const points=parts(value,4,xy)
      const [x,y]=points[0],last=points[points.length-1]
      if(x!==last[0]||y!==last[1])throw Error('Een vlak in het kaartbestand is niet gesloten.')
      return points
    }
    const polygon=(value:unknown)=>parts(value,1,ring)
    const coords=own(raw,'coordinates')
    switch(raw.type){
      case 'Point':return {type:raw.type,coordinates:xy(coords)}
      case 'MultiPoint':return {type:raw.type,coordinates:parts(coords,1,xy)}
      case 'LineString':return {type:raw.type,coordinates:line(coords)}
      case 'MultiLineString':return {type:raw.type,coordinates:parts(coords,1,line)}
      case 'Polygon':return {type:raw.type,coordinates:polygon(coords)}
      case 'MultiPolygon':return {type:raw.type,coordinates:parts(coords,1,polygon)}
      case 'GeometryCollection':return {type:raw.type,geometries:parts(raw.geometries,1,item=>geometry(item,noAltitude,depth+1))}
      default:throw Error(invalidShape)
    }
  }
  const features:GeoJSONFeature[]=[]
  for(const entry of values){
    if(!object(entry)||entry.type!=='Feature'||!Object.hasOwn(entry,'geometry')||Object.hasOwn(entry,'crs'))throw Error(invalidShape)
    if(entry.geometry===null){skipped++;continue}
    const feature:GeoJSONFeature={type:'Feature',geometry:geometry(entry.geometry,entry.noAltitude===true&&extension==='gpx'),
      properties:readProperties(entry.properties)}
    if(typeof entry.id==='string'&&entry.id.length<=200||typeof entry.id==='number'&&Number.isFinite(entry.id))feature.id=entry.id
    features.push(feature)
  }
  if(!features.length)throw Error('Het bestand bevat geen kaartobjecten die kunnen worden getoond.')
  return {name,data:{type:'FeatureCollection',features},extent,skipped}
}
