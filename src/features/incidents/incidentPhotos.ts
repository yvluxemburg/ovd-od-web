import type {Incident} from '../../storage'

export type IncidentPhoto={id:string;title:string;at:string;width:number;height:number;jpeg:string}
export const photoLimit=4
const inputLimit=8_000_000
const edge=1280
const storedLimit=240_000
const scanMarker=0xda
const startOfFrame=[0xc0,0xc1,0xc2]
const invalidPhoto='Gebruik een geldig JPEG- of PNG-bestand.'
const photoBase64=/^[A-Za-z0-9+/]+={0,2}$/

function jpegHeader(bytes:Uint8Array){
  if(bytes[0]!==0xff||bytes[1]!==0xd8)return
  const keep:[number,number][]=[[0,2]]
  let width=0,height=0
  for(let offset=2;offset+3<bytes.length;){
    const start=offset
    if(bytes[offset++]!==0xff)return
    while(bytes[offset]===0xff)offset++
    const marker=bytes[offset++]
    const size=(bytes[offset]<<8)|bytes[offset+1]
    const end=offset+size
    if(size<2||end>bytes.length)return
    if(startOfFrame.includes(marker)&&size>=8){
      height=(bytes[offset+3]<<8)|bytes[offset+4]
      width=(bytes[offset+5]<<8)|bytes[offset+6]
    }
    if(marker===scanMarker){
      if(width&&height&&end<bytes.length-2&&bytes.at(-2)===0xff&&bytes.at(-1)===0xd9){
        keep.push([start,bytes.length])
        return {width,height,keep,scanAt:end}
      }
      return
    }
    if(!(marker>=0xe0&&marker<=0xef)&&marker!==0xfe)keep.push([start,end])
    offset=end
  }
}

function imageHeader(bytes:Uint8Array<ArrayBuffer>){
  const jpeg=jpegHeader(bytes)
  if(jpeg)return {...jpeg,type:'image/jpeg'}
  const png=[137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82]
  if(bytes.length<33||!png.every((byte,i)=>bytes[i]===byte))return
  const header=new DataView(bytes.buffer)
  return {width:header.getUint32(16),height:header.getUint32(20),type:'image/png'}
}
const encode=(bytes:Uint8Array)=>btoa(Array.from(bytes,byte=>String.fromCharCode(byte)).join(''))
export const decodePhoto=(value:string)=>Uint8Array.from(atob(value),char=>char.charCodeAt(0))
export const photoUrl=(photo:IncidentPhoto)=>'data:image/jpeg;base64,'+photo.jpeg

export async function prepareIncidentPhoto(file:File,title:string):Promise<IncidentPhoto>{
  if(!file.size||file.size>inputLimit)throw Error('Kies een JPEG of PNG tot 8 MB.')
  const original=await file.arrayBuffer()
  const image=imageHeader(new Uint8Array(original))
  if(!image||!image.width||!image.height)throw Error(invalidPhoto)
  if(image.width>9000||image.height>9000||image.width*image.height>32_000_000)throw Error('Kies een foto met minder dan 32 megapixels.')
  const bitmap=await createImageBitmap(new Blob([original],{type:image.type})).catch(()=>{throw Error(invalidPhoto)})
  try{
    const ratio=Math.min(1,edge/Math.max(bitmap.width,bitmap.height))
    const width=Math.max(1,Math.round(bitmap.width*ratio)),height=Math.max(1,Math.round(bitmap.height*ratio))
    const canvas=document.createElement('canvas')
    canvas.width=width;canvas.height=height
    const context=canvas.getContext('2d',{alpha:false})
    if(!context)throw Error('De browser kan deze afbeelding niet verwerken.')
    context.fillStyle='#fff'
    context.fillRect(0,0,width,height)
    context.drawImage(bitmap,0,0,width,height)
    for(const quality of [.8,.65,.5,.35]){
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
      if(!blob)break
      if(blob.size>storedLimit)continue
      const bytes=new Uint8Array(await blob.arrayBuffer())
      const header=jpegHeader(bytes)
      if(!header||header.width!==width||header.height!==height)break
      const stripped=new Uint8Array(header.keep.reduce((size,[start,end])=>size+end-start,0))
      let offset=0
      for(const [start,end] of header.keep){stripped.set(bytes.subarray(start,end),offset);offset+=end-start}
      const photo={id:crypto.randomUUID(),title:title.trim().slice(0,100),at:new Date().toISOString(),width,height,jpeg:encode(stripped)}
      if(validIncidentPhoto(photo))return photo
      break
    }
    throw Error('De foto kon niet als compacte JPEG worden opgeslagen. Kies een kleinere foto.')
  }finally{bitmap.close()}
}

export function validIncidentPhoto(value:Record<string,unknown>){
  const {title,at,jpeg,width,height}=value
  if(typeof title!=='string'||!title.trim()||title.length>100||typeof at!=='string'||at.length>40||!Number.isFinite(Date.parse(at))||
    typeof jpeg!=='string'||jpeg.length>Math.ceil(storedLimit/3)*4||jpeg.length%4!==0||!photoBase64.test(jpeg))return false
  let bytes:Uint8Array
  try{bytes=decodePhoto(jpeg)}catch{return false}
  const header=jpegHeader(bytes)
  if(!header||header.width!==width||header.height!==height||header.width>edge||header.height>edge||bytes.length>storedLimit||
    header.keep.reduce((size,[start,end])=>size+end-start,0)!==bytes.length)return false
  for(let i=header.scanAt;i<bytes.length-2;i++){
    if(bytes[i]!==0xff)continue
    const marker=bytes[++i]
    if(marker!==0&&(marker<0xd0||marker>0xd7))return false
  }
  return true
}

export function addIncidentPhoto(incident:Incident,photo:IncidentPhoto,logId:string){
  const photos=incident.photos??[]
  if(photos.length>=photoLimit||photos.some(item=>item.id===photo.id))return incident
  return {...incident,photos:[...photos,photo],log:[...incident.log,{id:logId,at:photo.at,category:'Waarneming',text:'Testfoto toegevoegd · '+photo.title}]}
}

export function removeIncidentPhoto(incident:Incident,id:string,at:string,logId:string){
  const photo=incident.photos?.find(item=>item.id===id)
  if(!photo)return incident
  return {...incident,photos:incident.photos!.filter(item=>item.id!==id),log:[...incident.log,
    {id:logId,at,category:'Actie',text:'Testfoto verwijderd · '+photo.title}]}
}

export const photoMetadata=(photos:IncidentPhoto[]|undefined)=>photos?.map(({id,title,at,width,height})=>({id,title,at,width,height}))
