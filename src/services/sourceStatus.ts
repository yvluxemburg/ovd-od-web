import type {Layer} from '../config'

export type SourceOutcome='success'|'empty'|'partial'|'failure'
export type SourceObservation={outcome:SourceOutcome;checkedAt:number;lastSuccessAt?:number;duration?:number;dataAt?:string}

type Observations=Readonly<Record<string,SourceObservation>>
let snapshot:Observations={}
const listeners=new Set<()=>void>()

export function getSourceStatus(){return snapshot}
export function subscribeSourceStatus(listener:()=>void){
  listeners.add(listener)
  return ()=>{listeners.delete(listener)}
}

export function recordSource(id:string,outcome:SourceOutcome,{checkedAt=Date.now(),startedAt,dataAt}:{
  checkedAt?:number;startedAt?:number;dataAt?:string
}={}){
  const previous=snapshot[id]
  if(previous?.checkedAt>checkedAt)return
  const lastSuccessAt=outcome==='failure'?previous?.lastSuccessAt:checkedAt
  if(previous?.checkedAt===checkedAt&&previous.outcome===outcome)return
  snapshot={...snapshot,[id]:{outcome,checkedAt,lastSuccessAt,dataAt,duration:startedAt===undefined?undefined:Math.max(0,checkedAt-startedAt)}}
  for(const listener of listeners)listener()
}

export async function observeSource<T>(id:string,signal:AbortSignal,load:()=>Promise<T>,
  classify:(result:T)=>SourceOutcome=()=>'success'){
  signal.throwIfAborted()
  const startedAt=Date.now()
  try{
    const result=await load()
    signal.throwIfAborted()
    recordSource(id,classify(result),{startedAt})
    return result
  }catch(error){
    if(!signal.aborted)recordSource(id,'failure',{startedAt})
    throw error
  }
}

export function forgetSource(id:string){
  if(!Object.hasOwn(snapshot,id))return
  const next={...snapshot}
  delete next[id]
  snapshot=next
  for(const listener of listeners)listener()
}

export function forgetChangedLayers(previous:Layer[],next:Layer[]){
  for(const layer of previous){
    const current=next.find(item=>item.id===layer.id)
    if(current&&current.url===layer.url&&current.protocol===layer.protocol&&current.layer===layer.layer&&current.wfsAxis===layer.wfsAxis)continue
    forgetSource('map:'+layer.id)
    forgetSource('analysis:'+layer.id)
    forgetSource('inspect:'+layer.id)
  }
}
