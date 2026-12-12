import {indexHomes,overlapWithCell,projectPopulationArea,summarizePopulation,type Method,type Plan,type PopulationResult} from './calculate'
import type {Resolution} from './catalog'
import type {Cell,Home,Retrieval,RevObject} from './sources'
import {compareAreas,type ScenarioChange} from './scenarios'

export type CalculationInput={plans:Plan[];size:Resolution;method:Method;cbs:Retrieval<Cell>;bag:Retrieval<Home>;rev:Retrieval<RevObject>}
export type GridCell=Pick<Cell,'id'|'bounds'>&{residents:Cell['values']['aantalInwoners']}
export type CalculationOutput=Pick<PopulationResult,'summaries'|'zones'>&{grid:GridCell[];change?:ScenarioChange}
self.onmessage=(event:MessageEvent<CalculationInput>)=>{
  try{
    const {plans,size,method,cbs,bag,rev}=event.data
    const homes=indexHomes(bag.state==='complete'?bag.items:[],size)
    const areas=plans.map(plan=>projectPopulationArea(plan.geometry))
    const summaries=plans.map((plan,i)=>summarizePopulation(plan.name,areas[i],undefined,size,method,cbs,homes,rev))
    const zones=method!=='touched'&&plans.every(plan=>plan.radius!==undefined)&&plans.length>1?plans.map((_,i)=>{
      const label=(plans[i-1]?.radius??0).toLocaleString('nl-NL')+'–'+plans[i].radius!.toLocaleString('nl-NL')+' m'
      return summarizePopulation(label,areas[i],areas[i-1],size,method,cbs,homes,rev)
    }):[]
    const grid=cbs.items.flatMap(cell=>areas.some(area=>overlapWithCell(area.rings,cell.bounds)>.001)?
      [{id:cell.id,bounds:cell.bounds,residents:cell.values.aantalInwoners}]:[])
    const change=plans.length===2&&plans.every(plan=>plan.radius===undefined)?compareAreas(areas[0],areas[1]):undefined
    self.postMessage({summaries,zones,grid,change} satisfies CalculationOutput)
  }catch(error){self.postMessage({error:error instanceof Error?error.message:'Ruimtelijke berekening mislukt.'})}
}
