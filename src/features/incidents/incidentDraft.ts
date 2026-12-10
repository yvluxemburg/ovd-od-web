import type {Coordinate,Profile} from '../../config'
import type {Incident,IncidentLocation} from '../../storage'

export type IncidentDraft={
  type:string;location:Coordinate|null;address:string;description:string;
  date:string;start:string;template:boolean;
}

export function newIncidentDraft(profiles:Profile[],now:Date,template?:Pick<Incident,'type'>,marked?:IncidentLocation|null):IncidentDraft{
  const local=new Date(now.getTime()-now.getTimezoneOffset()*60_000).toISOString()
  return {
    type:template?profiles.find(profile=>profile.id===template.type)?.id??'':profiles[0]?.id??'',
    location:template?null:marked?.location??null,
    address:template?'':marked?.address??'',
    description:'',
    date:local.slice(0,10),start:local.slice(11,16),template:!!template,
  }
}

export function createIncidentRecord(draft:IncidentDraft,profiles:Profile[],id:string):Incident|undefined{
  const {type,location,address,description,date,start}=draft
  if(!location||!date||!start||!profiles.some(profile=>profile.id===type))return
  return {
    id,number:'OVD-'+date.replaceAll('-','')+'-'+id.slice(0,8).toUpperCase(),date,start,type,
    location:[...location],address,description,status:'Open',escalation:'',organizations:'',actions:'',
    observations:'',decisions:'',concerns:'',closed:'',log:[],checklist:[],
  }
}
