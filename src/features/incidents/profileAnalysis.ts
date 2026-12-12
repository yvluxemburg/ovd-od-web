import type {ProfileAnalysis} from '../../config'
import {isStale,type Weather} from '../../services/sources'
import type {WindSector} from '../environment'
import {downwind} from '../geometry'

export const analysisModeLabels:Record<ProfileAnalysis['mode'],string>={
  circle:'Rondom de locatie',upwind:'Herkomstsector · bovenwinds',downwind:'Verspreidingssector · benedenwinds',
}
const defaultDownwind=new Set(['incident-0','incident-1','incident-5','incident-6','incident-8','incident-9'])
export const defaultAnalysisRadius=(distances:number[])=>distances.includes(500)?500:distances[0]
export const incidentAnalysisMode=(type:string)=>defaultDownwind.has(type)?'downwind':'circle'
export function withAnalysisRadius(distances:number[],radius:number|undefined){
  return radius===undefined||distances.includes(radius)?distances:[...distances,radius].sort((a,b)=>a-b)
}
export function profileWindSector(settings:ProfileAnalysis,wind:Weather['current']|null|undefined,now=Date.now()):WindSector|undefined{
  if(settings.mode==='circle'||!wind||wind.speed<1||isStale(wind,now))return undefined
  return {mode:settings.mode,direction:settings.mode==='upwind'?wind.direction:downwind(wind.direction),
    angle:settings.angle,weatherAt:wind.at}
}
