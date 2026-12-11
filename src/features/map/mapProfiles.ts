import type {Config,Layer,Profile} from '../../config'
import type {LocalData} from '../../storage'

export const informationLayerLimit=8
type LayerDisplay=Pick<Layer,'id'|'active'|'opacity'>
export type MapProfileRestore={name:string;baseline:string;layers:LayerDisplay[]}
type Activation='replace'|'add'

const isRecord=(value:unknown):value is Record<string,unknown>=>!!value&&typeof value==='object'&&!Array.isArray(value)
const layerId=(value:unknown):value is string=>typeof value==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(value)

export function readMapProfileRestore(value:unknown):MapProfileRestore|undefined{
  if(!isRecord(value)||typeof value.name!=='string'||value.name.length>200||!value.name.trim()
    ||!layerId(value.baseline)||!Array.isArray(value.layers)||value.layers.length>100)return
  const ids=new Set<string>()
  for(const entry of value.layers){
    if(!isRecord(entry)||!layerId(entry.id)||ids.has(entry.id)||typeof entry.active!=='boolean'
      ||typeof entry.opacity!=='number'||!Number.isFinite(entry.opacity)||entry.opacity<0||entry.opacity>1)return
    ids.add(entry.id)
  }
  if(!ids.has(value.baseline))return
  return value as MapProfileRestore
}

export function activateMapProfile(data:LocalData,profile:Profile,mode:Activation):LocalData{
  const {config}=data
  const available=new Set(config.layers.filter(layer=>!layer.base).map(layer=>layer.id))
  const requested=new Set(profile.layers.filter(id=>available.has(id)))
  const active=mode==='add'?new Set(config.layers.filter(layer=>!layer.base&&layer.active).map(layer=>layer.id)):new Set<string>()
  // Automatic profiles add in map order. Manual profiles retain the order of the selection list.
  const candidates=mode==='add'?config.layers.map(layer=>layer.id):requested
  for(const id of candidates){
    if(active.size>=informationLayerLimit)break
    if(requested.has(id))active.add(id)
  }
  const layers=config.layers.map(layer=>layer.base||layer.active===active.has(layer.id)?layer:{...layer,active:active.has(layer.id)})
  if(layers.every((layer,index)=>layer===config.layers[index]))return data
  const checkpoint=data.mapProfileRestore??{
    baseline:config.baseline,
    layers:config.layers.map(({id,active,opacity})=>({id,active,opacity})),
  }
  return {...data,config:{...config,layers},mapProfileRestore:{...checkpoint,name:profile.name}}
}

function restoreDisplay(config:Config,checkpoint:MapProfileRestore):Config{
  const current=new Map(config.layers.map(layer=>[layer.id,layer]))
  const layers:Layer[]=[]
  for(const saved of checkpoint.layers){
    const layer=current.get(saved.id)
    if(!layer)continue
    layers.push({...layer,active:saved.active,opacity:saved.opacity})
    current.delete(saved.id)
  }
  let room=informationLayerLimit-layers.filter(layer=>!layer.base&&layer.active).length
  for(const layer of current.values()){
    if(layer.base||!layer.active){layers.push(layer);continue}
    layers.push(room>0?layer:{...layer,active:false})
    room--
  }
  const baseline=layers.some(layer=>layer.base&&layer.id===checkpoint.baseline)?checkpoint.baseline:config.baseline
  return {...config,baseline,layers}
}

export function finishMapProfile(data:LocalData,restore:boolean):LocalData{
  if(!data.mapProfileRestore)return data
  return {...data,config:restore?restoreDisplay(data.config,data.mapProfileRestore):data.config,mapProfileRestore:undefined}
}
