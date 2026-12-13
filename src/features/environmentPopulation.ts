import {analysisBoundary,describeAnalysisArea} from './researchArea'
import type {Analysis} from './environment'
import {fieldKeys,populationFields} from './population/catalog'
import type {PopulationField} from './population/catalog'
import type {PopulationRun} from './population/analysis'
import {formattedCount,formattedCoverage} from './population/report'

export type EnvironmentPopulation={status:'unavailable';message:string}|{
  status:'available';year:number;resolution:100|500;at:string;cached:boolean;partial:boolean;bag:number;areaWeighted:number;
  fields:{key:PopulationField;estimate:number|null;coverage:number}[];
}

export async function populationForEnvironment(area:Pick<Analysis,'center'|'radius'|'sector'|'polygon'>,signal:AbortSignal):Promise<EnvironmentPopulation>{
  try{
    const {analyzePopulation}=await import('./population/analysis')
    const plan={name:describeAnalysisArea(area),geometry:analysisBoundary(area.center,area.radius,area.sector,area.polygon),
      ...(area.polygon?{}:{radius:area.radius})}
    return environmentPopulation(await analyzePopulation([plan],'auto','auto',signal,false))
  }catch(error){
    signal.throwIfAborted()
    return {status:'unavailable',message:error instanceof Error?error.message.slice(0,250):'CBS-gegevens konden niet worden berekend.'}
  }
}

export function environmentPopulation(run:PopulationRun):EnvironmentPopulation{
  const summary=run.summaries[0]
  return {status:'available',year:run.year,resolution:run.resolution,at:run.at,cached:run.cached,
    partial:run.sources.cbs!=='complete',bag:summary.bag,areaWeighted:summary.areaWeighted,
    fields:fieldKeys.map(key=>({key,estimate:summary.fields[key].estimate,coverage:Math.min(1,summary.fields[key].coverage/summary.area)}))}
}

export function populationLine(population:EnvironmentPopulation|undefined){
  if(!population)return ''
  if(population.status==='unavailable')return 'Inwoners onbekend · CBS niet beschikbaar'
  const total=population.fields.find(field=>field.key==='aantalInwoners')
  if(!total||total.estimate===null)return 'Inwoners onbekend · geen gepubliceerde cijfers voor dit gebied'
  return `Circa ${formattedCount(total.estimate)} geregistreerde inwoners · ${formattedCoverage(total.coverage)} geografische dekking`
}

export function populationMetric(field:Extract<EnvironmentPopulation,{status:'available'}>['fields'][number]){
  return {label:populationFields[field.key],value:formattedCount(field.estimate),coverage:formattedCoverage(field.coverage)}
}
