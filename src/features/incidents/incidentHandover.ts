import type {Incident} from '../../storage'
import {coordinateLabel} from '../geometry'
import {actionPriorities,openActions} from './incidentWork'
import {snapshotAnalysisSummary,snapshotWind,type IncidentSnapshot} from './incidentSnapshots'

export const handoverLimit=600_000
export type Handover={text:string;generatedAt:string;updatedAt:string}

export function handoverText(incident:Incident,context:{seenAt:string;organization:string;type:string;formatTime:(time:string)=>string}){
  const actions=openActions(incident).sort((a,b)=>a.priority===b.priority
    ?(a.deadline||'9999').localeCompare(b.deadline||'9999')
    :actionPriorities.indexOf(a.priority)-actionPriorities.indexOf(b.priority))
  const actionLines=actions.map(item=>[
    `– ${item.title} · ${item.priority} · ${item.status}`,
    `  Verantwoordelijk: ${item.owner||'Nog niet vastgelegd'} · Deadline: ${item.deadline||'Nog niet vastgelegd'}`,
    ...(item.notes?['  '+item.notes]:[]),
  ].join('\n'))
  const samples=(incident.samples??[]).map(sample=>[
    `– ${sample.number} · ${sample.kind} · ${context.formatTime(sample.takenAt)} · ${coordinateLabel(sample.position)}`,sample.transfer,
  ].filter(Boolean).join('\n'))
  const snapshot=incident.snapshots?.reduce<IncidentSnapshot|undefined>(
    (latest,item)=>!latest||item.at>latest.at?item:latest,undefined)
  const sources=snapshot?[
    [snapshot.label,context.formatTime(snapshot.at),'locatie '+coordinateLabel(snapshot.location)].filter(Boolean).join(' · '),
    snapshot.weather?[snapshot.weather.source,context.formatTime(snapshot.weather.current.at),snapshotWind(snapshot.weather),
      snapshot.weather.staleAtCapture&&'al verouderd bij vastleggen'].filter(Boolean).join(' · '):'Geen modelweer in de opname.',
    snapshot.analysis?snapshotAnalysisSummary(snapshot.analysis):'Geen omgevingsanalyse in de opname.',
  ].join('\n'):'Geen bronmomentopname vastgelegd.'
  const sections=[
    ['Situatie',incident.description],['Vastgestelde feiten',incident.bob?.facts],['Waarnemingen',incident.observations],
    ['Genomen maatregelen',incident.actions],['Besluiten',incident.decisions],['Betrokken organisaties',incident.organizations],
    ['Aandachtspunten en onzekerheden',[incident.concerns,incident.bob?.uncertainties].filter(Boolean).join('\n')],
    ['Openstaande acties',actionLines.join('\n')||'Geen openstaande acties vastgelegd.'],
    ['Geregistreerde monsters',samples.join('\n')||'Geen monsters geregistreerd.'],
    ['Laatst vastgelegde bronmomentopname',sources],
  ]
  return [
    'Overdrachtsconcept · '+incident.number,context.organization,`Opgesteld ${context.seenAt}`,
    [context.type,incident.status,incident.escalation].filter(Boolean).join(' · '),
    'Locatie '+[incident.address,coordinateLabel(incident.location)].filter(Boolean).join(' · '),
    ...sections.map(([heading,value])=>`\n${heading}\n${value?.trim()||'Nog niet vastgelegd.'}`),
  ].join('\n')
}
