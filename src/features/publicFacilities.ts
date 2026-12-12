import {booleanIntersects} from '@turf/boolean-intersects'
import type {Coordinate} from '../config'
import {json,query} from '../services/network'
import {recordSource} from '../services/sourceStatus'
import type {Coverage,Result} from './environment'
import {distance} from './geometry'
import type {AreaGeometry} from './researchArea'

export const facilityGroups={
  schools:'School',
  childcare:'Kinderopvang',
  care:'Zorglocatie',
} as const
type Facility=keyof typeof facilityGroups
type SourcePoint={lat?:number;lon?:number;center?:{lat:number;lon:number};tags?:Record<string,string>}
export const publicFacilitiesSource='© OpenStreetMap-bijdragers · ODbL'
const source=publicFacilitiesSource
const errorCoverage=(status:string):Coverage[]=>Object.keys(facilityGroups).map(layerId=>({layerId,source,status,coverage:'unavailable'}))

function category(tags:Record<string,string>):Facility|undefined{
  if(tags.amenity==='school')return 'schools'
  if(tags.amenity==='childcare'||tags.amenity==='kindergarten')return 'childcare'
  if(['hospital','clinic','nursing_home'].includes(tags.amenity)||['hospital','clinic','nursing_home'].includes(tags.healthcare)
    ||tags.amenity==='social_facility'&&['nursing_home','assisted_living'].includes(tags.social_facility))return 'care'
}
const facilityType=new Map(Object.entries({hospital:'Ziekenhuis',clinic:'Kliniek',nursing_home:'Verpleeghuis',assisted_living:'Woonzorglocatie',kindergarten:'Peuter- of kleuteropvang'}))

export async function queryPublicFacilities(center:Coordinate,radius:number,area:AreaGeometry,bounds:number[],signal:AbortSignal,custom=false){
  if(radius>5000)return {results:[],coverage:errorCoverage('OSM-voorzieningen worden bevraagd tot 5 km van de incidentlocatie.')}
  const [west,south,east,north]=bounds
  const bbox=[Math.floor(south*100)/100,Math.floor(west*100)/100,
    Math.ceil(north*100)/100,Math.ceil(east*100)/100].join(',')
  const data='[out:json][timeout:6];nwr["amenity"~"^(school|childcare|kindergarten|hospital|clinic|nursing_home|social_facility)$"]('+bbox+');out center 401;'
  const startedAt=Date.now()
  try{
    const reply=await json<{elements?:SourcePoint[];remark?:unknown;osm3s?:{timestamp_osm_base?:string}}>(
      query('https://ovp.dresel.systems/api/interpreter',{data}),signal)
    if(!Array.isArray(reply.elements))throw Error('Ongeldig OSM-bronantwoord')
    if(reply.remark&&!reply.elements.length)throw Error('OSM-bevraging onderbroken')
    const limited=Boolean(reply.remark)||reply.elements.length>400
    const stamp=reply.osm3s?.timestamp_osm_base
    const updated=typeof stamp==='string'&&Number.isFinite(Date.parse(stamp))?stamp:undefined
    const results:Result[]=[]
    const seen=new Set<string>()
    for(const entry of reply.elements.slice(0,400)){
      const tags=entry.tags??{}
      const layerId=category(tags)
      const coordinates=entry.center??entry
      // Private home-based childcare is outside this overview.
      if(!layerId||tags.access==='private'||tags.childcare==='home'||tags.home_based==='yes'
        ||layerId==='childcare'&&!tags.name
        ||typeof coordinates.lon!=='number'||typeof coordinates.lat!=='number'
        ||!Number.isFinite(coordinates.lon)||!Number.isFinite(coordinates.lat))continue
      const position:Coordinate=[coordinates.lon,coordinates.lat]
      const meters=distance(center,position)
      const geometry={type:'Point' as const,coordinates:position}
      const name=(tags.name??'').slice(0,180)
      const key=[layerId,name,...position.map(p=>p.toFixed(5))].join('|')
      if(!custom&&meters>radius||!booleanIntersects(area,geometry)||seen.has(key))continue
      seen.add(key)
      const type=[tags.healthcare,tags.social_facility,tags.amenity].map(tag=>facilityType.get(tag)).find(Boolean)??facilityGroups[layerId]
      results.push({layerId,type,name,position,meters,source,updated:'Onbekend',geometry})
    }
    const coverage:Coverage[]=Object.keys(facilityGroups).map(layerId=>({layerId,source,updated,coverage:'partial',
      status:limited?'Deelresultaat · bronlimiet of onderbroken bevraging.':'OSM-selectie · dekking varieert, kaartpunten kunnen bij benadering liggen.'}))
    signal.throwIfAborted()
    recordSource('analysis:osm-facilities','partial',{startedAt})
    return {results,coverage}
  }catch{
    signal.throwIfAborted()
    recordSource('analysis:osm-facilities','failure',{startedAt})
    return {results:[],coverage:errorCoverage('OpenStreetMap kon niet worden bevraagd.')}
  }
}
