import {calculationVersion,projectPopulationArea,validatePopulationArea,type Method,type Plan,type PopulationResult} from './calculate'
import {reportYear,type Resolution} from './catalog'
import {fetchCells,fetchHomes,fetchVulnerability,type Bounds,type Retrieval} from './sources'
import type {CalculationInput,CalculationOutput} from './profile.worker'

export type PopulationRun=PopulationResult&Pick<CalculationOutput,'grid'|'change'>&{cached:boolean}

function calculate(input:CalculationInput,signal:AbortSignal){
  return new Promise<CalculationOutput>((resolve,reject)=>{
    signal.throwIfAborted()
    const worker=new Worker(new URL('./profile.worker.ts',import.meta.url),{type:'module'})
    const close=()=>{worker.terminate();signal.removeEventListener('abort',cancel)}
    const cancel=()=>{close();reject(signal.reason)}
    signal.addEventListener('abort',cancel,{once:true})
    worker.onmessage=(event:MessageEvent<CalculationOutput&{error?:string}>)=>{
      close()
      if(event.data.error)reject(Error(event.data.error))
      else resolve(event.data)
    }
    worker.onerror=()=>{close();reject(Error('De ruimtelijke berekening kon niet worden uitgevoerd.'))}
    worker.postMessage(input)
  })
}

const cache=new Map<string,{cbs:CalculationInput['cbs'];bag:CalculationInput['bag'];rev:CalculationInput['rev'];at:string}>()
export function choosePopulationResolution(plans:Plan[],choice:Resolution|'auto'){
  plans.forEach(plan=>{if(plan.radius===undefined&&!plan.administrative)validatePopulationArea(plan.geometry)})
  const areas=plans.map(plan=>projectPopulationArea(plan.geometry).bounds)
  const bounds:Bounds=[Math.min(...areas.map(b=>b[0])),Math.min(...areas.map(b=>b[1])),
    Math.max(...areas.map(b=>b[2])),Math.max(...areas.map(b=>b[3]))]
  const width=bounds[2]-bounds[0],height=bounds[3]-bounds[1]
  const size=choice==='auto'?(width>6500||height>6500?500:100):choice
  const pad=([Math.floor(bounds[0]/size)*size,Math.floor(bounds[1]/size)*size,
    Math.ceil(bounds[2]/size)*size,Math.ceil(bounds[3]/size)*size] as Bounds)
  if((pad[2]-pad[0])*(pad[3]-pad[1])/(size*size)>6000){
    throw Error('Dit gebied is te groot voor deze rasterresolutie. Kies 500 m of een kleiner analysegebied.')
  }
  return {bounds,pad,size}
}

export async function analyzePopulation(plans:Plan[],choice:Resolution|'auto',method:Method,signal:AbortSignal,offline:boolean):Promise<PopulationRun>{
  const {pad,size}=choosePopulationResolution(plans,choice)
  const useBag=method==='auto'||method==='bag'
  const key=[reportYear,size,...pad,useBag].join(':')
  let retrieved=cache.get(key)
  const requestSignal=AbortSignal.any([signal,AbortSignal.timeout(45000)])
  const cached=!!retrieved&&(offline||retrieved.cbs.state==='complete'&&retrieved.bag.state!=='failed'&&retrieved.rev.state!=='failed'&&
    Date.now()-Date.parse(retrieved.at)<120000)
  if(!offline&&!cached){
    const safely=async<T,>(promise:Promise<Retrieval<T>>):Promise<Retrieval<T>>=>{
      try{return await promise}catch{signal.throwIfAborted();return {items:[],state:'failed'}}
    }
    const [cbs,bag,rev]=await Promise.all([
      safely(fetchCells(pad,size,requestSignal)),
      useBag?safely(fetchHomes(pad,requestSignal)):Promise.resolve({items:[],state:'skipped'} as const),
      safely(fetchVulnerability(pad,requestSignal)),
    ])
    signal.throwIfAborted()
    retrieved={cbs,bag:{...bag,items:[...bag.items]},rev,at:new Date().toISOString()}
    if(cbs.state!=='failed'){
      cache.set(key,retrieved)
      if(cache.size>3)cache.delete(cache.keys().next().value!)
    }
  }
  if(!retrieved)throw Error('Voor deze uitsnede zijn in deze sessie geen CBS-gegevens beschikbaar. Vraag de analyse online op.')
  const {cbs,bag,rev,at}=retrieved
  if(cbs.state==='failed')throw Error('CBS-vierkanten konden niet worden opgehaald. Er is geen inwoneraantal berekend.')
  const result=await calculate({plans,size,method,cbs,bag,rev},signal)
  return {at,year:reportYear,version:calculationVersion,resolution:size,method,
    sources:{cbs:cbs.state,bag:bag.state,rev:rev.state},plans,...result,cached}
}
