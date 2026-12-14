import {booleanIntersects} from '@turf/boolean-intersects'
import type {Coordinate,Layer} from '../../config'
import {fetchTerrain,includeTerrain,terrainFields,terrainId,terrainProvince} from '../../services/terrainManagement'
import {recordSource} from '../../services/sourceStatus'
import {terrainArea} from '../terrainAnalysis'
import type {ObjectGroup} from './objectInfo'

export async function inspectTerrain(source:Layer,point:Coordinate,signal:AbortSignal):Promise<ObjectGroup|null>{
  const startedAt=Date.now()
  try{
    const batch=await fetchTerrain([...point,...point],signal,point)
    const objects=batch.polygons.filter(item=>includeTerrain(item.record,source.terrainFilters))
      .sort((a,b)=>a.record.manager.localeCompare(b.record.manager,'nl')||a.id-b.id)
      .map(item=>({title:item.record.manager,fields:terrainFields(item.record,terrainArea(item.geometry))}))
    const count=new Set(objects.map(object=>object.title)).size
    let message=count>1?'Meerdere terreinbeheerders geregistreerd op dit punt.':undefined
    if(!objects.length&&!batch.partial){
      if(batch.polygons.length)message='Geen beheerregistratie voldoet aan de ingestelde filters.'
      else{
        try{message=booleanIntersects(await terrainProvince(signal),{type:'Point',coordinates:point})?
          'Geen beheerregistratie aangetroffen.':'Locatie ligt buiten de Utrechtse dekking.'}
        catch{signal.throwIfAborted();message='Geen registratie gevonden; geografische dekking niet bevestigd.'}
      }
    }
    if(batch.cached)message=[message,'Uit sessiecache · opgehaald '+new Date(batch.at).toLocaleString('nl-NL')+'.'].filter(Boolean).join(' ')
    recordSource('inspect:'+terrainId,batch.partial?'partial':objects.length?'success':'empty',batch.cached?{checkedAt:Date.parse(batch.at)}:{startedAt})
    return {source,objects,state:batch.partial?'partial':'success',message}
  }catch{
    if(signal.aborted)return null
    recordSource('inspect:'+terrainId,'failure',{startedAt})
    return {source,objects:[],state:'failure'}
  }
}
