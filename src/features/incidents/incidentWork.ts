import type {Incident} from '../../storage'
import {populationText} from '../population/report'

export const actionStatuses=['Open','In uitvoering','Afgerond'] as const
export const actionPriorities=['Hoog','Normaal','Laag'] as const
export const actionLimit=200
export const sitrepLimit=160_000
export type ActionInput={
  title:string; owner:string; deadline:string; notes:string;
  status:typeof actionStatuses[number];priority:typeof actionPriorities[number];
}
export type ActionItem=ActionInput&{id:string;createdAt:string;updatedAt:string;completedAt?:string}
export const bobFields=[
  ['facts','Vastgestelde feiten'],['assumptions','Aannames'],['uncertainties','Onzekerheden'],
  ['assessment','Oordeel'],['effects','Milieueffecten en risico’s'],['expected','Verwachte ontwikkelingen'],['advice','Advies'],
] as const
export type Bob=Partial<Record<typeof bobFields[number][0],string>>
export type Sitrep={text:string;generatedAt:string;updatedAt:string;snapshotId?:string}
export type IncidentChange=(current:Incident)=>Incident

export function validActionDeadline(value:string){
  if(!value)return true
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return false
  const date=new Date(value+'T00:00:00Z')
  return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value
}

export function recordAction(incident:Incident,input:ActionInput,event:{id:string;logId:string;at:string;editing:boolean}):Incident{
  const items=incident.actionItems??[]
  const previous=items.find(item=>item.id===event.id)
  const title=input.title.trim()
  if(!title||!validActionDeadline(input.deadline)||Boolean(previous)!==event.editing||(!previous&&items.length>=actionLimit))return incident
  const fields={...input,title,owner:input.owner.trim(),notes:input.notes.trim()}
  if(previous&&(Object.keys(fields) as (keyof ActionInput)[]).every(key=>previous[key]===fields[key]))return incident
  const item:ActionItem={
    ...fields,id:event.id,createdAt:previous?.createdAt??event.at,updatedAt:event.at,
    ...(input.status==='Afgerond'?{completedAt:previous?.completedAt??event.at}:{}),
  }
  const description=previous?previous.status===item.status?'Actie bijgewerkt':`Actiestatus gewijzigd van ${previous.status} naar ${item.status}`:'Actie toegevoegd'
  return {...incident,
    actionItems:previous?items.map(existing=>existing===previous?item:existing):[...items,item],
    log:[...incident.log,{id:event.logId,at:event.at,category:'Actie',text:`${description} · ${item.title}`,actionItemId:item.id}],
  }
}

export const openActions=(incident:Incident)=>(incident.actionItems??[]).filter(item=>item.status!=='Afgerond')
export const actionRows=(incident:Incident)=>[
  ['Actie-ID','Actie','Verantwoordelijke','Prioriteit','Status','Deadline','Toelichting','Aangemaakt','Bijgewerkt','Afgerond'],
  ...(incident.actionItems??[]).map(item=>[item.id,item.title,item.owner,item.priority,item.status,item.deadline,item.notes,item.createdAt,item.updatedAt,item.completedAt??'']),
]

export function sitrepText(incident:Incident,context:{seenAt:string;position:string;weather:string;analysis:string;source?:string}){
  const bob=incident.bob
  const pending=openActions(incident).map(item=>[
    item.title,item.status,item.priority,item.owner,item.deadline&&'deadline '+item.deadline,
  ].filter(Boolean).join(' · '))
  const sections=[
    ['Situatiebeeld',incident.description],['Vastgestelde feiten',bob?.facts],['Waarnemingen',incident.observations],
    ['Aannames',bob?.assumptions],['Onzekerheden en aandachtspunten',[bob?.uncertainties,incident.concerns].filter(Boolean).join('\n')],
    ['Oordeel',bob?.assessment],['Milieueffecten en risico’s',bob?.effects],['Genomen maatregelen',incident.actions],
    ['Betrokken organisaties',incident.organizations],['Besluiten',incident.decisions],['Openstaande acties',pending.length?pending.map(line=>'– '+line).join('\n'):'Geen open acties vastgelegd.'],
    ['Verwachte ontwikkelingen',bob?.expected],['Advies',bob?.advice],['Meteorologie',context.weather],['Omgevingsanalyse',context.analysis],
  ]
  const population=incident.population?.[0]
  if(population)sections.push(['Bevolkingsanalyse · laatst lokaal vastgelegd',
    population.result.summaries.map(summary=>populationText(population.result,summary)).join('\n')])
  return [
    'SITRAP · '+incident.number,`Opgesteld ${context.seenAt}`,`Status ${incident.status}`,`Locatie ${[incident.address,context.position].filter(Boolean).join(' · ')}`,
    ...(context.source?[context.source]:[]),
    ...sections.map(([heading,value])=>`\n${heading}\n${value?.trim()||'Nog niet vastgelegd.'}`),
  ].join('\n')
}
