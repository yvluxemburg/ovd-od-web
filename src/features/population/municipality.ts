import {booleanIntersects} from '@turf/boolean-intersects'
import MultiPolygon from 'ol/geom/MultiPolygon'
import type {Coordinate} from '../../config'
import {fetchBounded,query} from '../../services/network'
import {observeSource} from '../../services/sourceStatus'
import {fromRD} from '../geometry'
import {areaVertices,type AreaGeometry} from '../researchArea'
import {projectPopulationArea} from './calculate'

export const municipalEndpoint='https://api.pdok.nl/kadaster/brk-bestuurlijke-gebieden/ogc/v1/collections/gemeentegebied/items'
export async function populationMunicipality([lon,lat]:Coordinate,signal:AbortSignal){
  return observeSource('population:municipality',signal,async()=>{
    const url=query(municipalEndpoint,{bbox:[lon-.00001,lat-.00001,lon+.00001,lat+.00001].join(','),limit:8,f:'json'})
    const reply=JSON.parse(await fetchBounded(url,signal,3_000_000,0)) as {features?:{geometry:AreaGeometry;properties?:{naam?:string}}[]}
    if(!Array.isArray(reply.features))throw Error('PDOK gaf geen leesbare gemeentegrenzen.')
    const matches=reply.features.filter(feature=>['Polygon','MultiPolygon'].includes(feature.geometry?.type)&&
      booleanIntersects(feature.geometry,{type:'Point',coordinates:[lon,lat]}))
    if(matches.length!==1)throw Error('Kies een locatie duidelijk binnen één gemeente.')
    const [item]=matches
    const projected=projectPopulationArea(item.geometry)
    const shape=new MultiPolygon(projected.rings)
    for(const tolerance of [10,20,40]){
      const simplified=shape.simplify(tolerance)
      if(!(simplified instanceof MultiPolygon))break
      const geometry:AreaGeometry={type:'MultiPolygon',coordinates:simplified.getCoordinates().map(poly=>poly.map(ring=>ring.map(point=>fromRD(point as Coordinate))))}
      if(areaVertices(geometry).length<=750&&geometry.coordinates.length)return {
        id:'municipal',name:(item.properties?.naam??'Gemeente')+' · vereenvoudigde BRK-grens ('+tolerance+' m)',geometry,administrative:true as const,
      }
    }
    throw Error('Deze gemeentegrens is te gedetailleerd. Teken een kleiner gebied of importeer een vereenvoudigde contour.')
  })
}
