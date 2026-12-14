import type {Incident} from '../../storage'
import {decodeBoundedFile,encodeFile} from './fileEncoding'

export const documentLimit=4
export const documentBytes=500_000
export const documentFormats=['pdf','txt','csv','json'] as const
type Format=typeof documentFormats[number]
export type IncidentDocument={id:string;name:string;format:Format;size:number;at:string;content:string}

function documentName(name:string){
  const extension=/\.([a-z0-9]+)$/i.exec(name.trim())?.[1].toLowerCase()
  const format=documentFormats.find(value=>value===extension)
  if(!format)return
  const original=name.trim().slice(0,-format.length-1)
  const stem=Array.from(original,char=>char.charCodeAt(0)<32||char.charCodeAt(0)===127||/[<>:"/\\|?*\u202a-\u202e\u2066-\u2069]/u.test(char)?'_':char)
    .join('').replace(/^[.\s]+/g,'').slice(0,90).replace(/[.\s]+$/g,'')||'testdocument'
  return {name:stem+'.'+format,format}
}

function matchesFormat(bytes:Uint8Array<ArrayBuffer>,format:Format){
  if(format==='pdf'){
    const decoder=new TextDecoder()
    return /^%PDF-(?:1\.[0-7]|2\.0)[\r\n]/.test(decoder.decode(bytes.subarray(0,12)))&&
      /(?:^|[\r\n])%%EOF[\t \r\n]*$/.test(decoder.decode(bytes.subarray(-512)))
  }
  try{
    const value=new TextDecoder('utf-8',{fatal:true}).decode(bytes)
    if(!value.trim())return false
    for(let i=0;i<value.length;i++){
      const code=value.charCodeAt(i)
      if(code<32&&code!==9&&code!==10&&code!==13||code===127)return false
    }
    if(format==='json')JSON.parse(value)
    return true
  }catch{return false}
}

export async function prepareIncidentDocument(file:File):Promise<IncidentDocument>{
  const label=documentName(file.name)
  if(!label)throw Error('Kies een PDF-, TXT-, CSV- of JSON-bestand.')
  if(!file.size||file.size>documentBytes)throw Error('Kies een bestand van 1 byte tot 500 kB.')
  const bytes=new Uint8Array(await file.arrayBuffer())
  if(!matchesFormat(bytes,label.format))throw Error('De inhoud komt niet overeen met het bestandstype. Gebruik PDF of geldige UTF-8-tekst.')
  return {id:crypto.randomUUID(),...label,size:bytes.length,at:new Date().toISOString(),content:encodeFile(bytes)}
}

export function readIncidentDocument(value:Record<string,unknown>){
  const {name,format,size,at,content}=value
  if(typeof name!=='string'||name.length>95||typeof at!=='string'||at.length>40||!Number.isFinite(Date.parse(at)))return
  const label=documentName(name)
  if(!label||label.name!==name||label.format!==format)return
  const bytes=decodeBoundedFile(content,documentBytes)
  if(!bytes||!bytes.length||bytes.length!==size||!matchesFormat(bytes,label.format))return
  return bytes
}

export function addIncidentDocument(incident:Incident,document:IncidentDocument,logId:string){
  const documents=incident.documents??[]
  if(documents.length>=documentLimit||documents.some(item=>item.id===document.id))return incident
  return {...incident,documents:[...documents,document],log:[...incident.log,
    {id:logId,at:document.at,category:'Waarneming',text:'Testdocument toegevoegd · '+document.name}]}
}

export function removeIncidentDocument(incident:Incident,id:string,at:string,logId:string){
  const documents=incident.documents??[]
  const document=documents.find(item=>item.id===id)
  if(!document)return incident
  return {...incident,documents:documents.filter(item=>item.id!==id),log:[...incident.log,
    {id:logId,at,category:'Actie',text:'Testdocument verwijderd · '+document.name}]}
}

export const documentMetadata=(documents:IncidentDocument[]|undefined)=>documents?.map(({id,name,format,size,at})=>({id,name,format,size,at}))
