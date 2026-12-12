import type {Incident,LocalData} from '../../storage'

export function removeIncident(data:LocalData,id:string):LocalData{
  const incidents=data.incidents.filter(incident=>incident.id!==id)
  if(incidents.length===data.incidents.length)return data
  const mark=data.mapIncident
  return {...data,incidents,mapIncident:mark&&'id' in mark&&mark.id===id?undefined:mark}
}

export function archiveTimestamp(value:unknown):value is string{
  return typeof value==='string'&&value.length===24&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString()===value
}

export function moveIncident(incident:Incident,archive:boolean,event:{id:string;at:string}):Incident{
  if(Boolean(incident.archivedAt)===archive||!archiveTimestamp(event.at))return incident
  return {...incident,archivedAt:archive?event.at:undefined,
    log:[...incident.log,{id:event.id,at:event.at,category:'Dossierbeheer',
      text:archive?'Incident gearchiveerd':'Incident teruggezet naar werkvoorraad'}],
  }
}

const searchText=(value:string)=>value.toLocaleLowerCase('nl-NL').normalize('NFD').replace(/\p{M}/gu,'')

export function searchIncidents(incidents:Incident[],archive:boolean,query:string,typeName:(id:string)=>string){
  const terms=searchText(query.trim()).split(/\s+/).filter(Boolean)
  const matches=incidents.filter(incident=>{
    if(Boolean(incident.archivedAt)!==archive)return false
    if(!terms.length)return true
    const text=searchText([incident.number,typeName(incident.type),incident.status,incident.date,incident.address,incident.description].join(' '))
    return terms.every(term=>text.includes(term))
  })
  return archive?matches.sort((a,b)=>(b.archivedAt??'').localeCompare(a.archivedAt??'')):matches
}
