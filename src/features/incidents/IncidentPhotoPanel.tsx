import {useEffect,useRef,useState} from 'react'
import {ActionRow,Field,Notice} from '../../components/common'
import type {Incident} from '../../storage'
import {dateTime,download} from '../reports'
import {addIncidentPhoto,decodePhoto,photoLimit,photoUrl,prepareIncidentPhoto,removeIncidentPhoto} from './incidentPhotos'
import type {IncidentChange} from './incidentWork'

export function IncidentPhotoPanel({incident,change,writable}:{
  incident:Incident;change:(update:IncidentChange)=>void;writable:boolean
}){
  const [file,setFile]=useState<File|null>(null)
  const [title,setTitle]=useState('')
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [confirm,setConfirm]=useState('')
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>()=>pending.current?.abort(),[])
  const photos=incident.photos??[]
  const disabled=!writable||busy||photos.length>=photoLimit
  return <section className="card form-stack" aria-label="Testfoto’s bij incident">
    <h3>Testfoto’s bij incident</h3>
    <p className="help">Gebruik alleen testbeelden zonder herkenbare personen of vertrouwelijke informatie. Foto’s worden lokaal verkleind en als JPEG zonder de oorspronkelijke metadata opgeslagen.</p>
    {writable&&<form className="form-stack" onSubmit={async event=>{
      event.preventDefault()
      if(disabled||!file||!title.trim())return
      const control=new AbortController()
      pending.current=control
      setBusy(true);setNotice('')
      try{
        const photo=await prepareIncidentPhoto(file,title)
        if(control.signal.aborted)return
        const logId=crypto.randomUUID()
        change(current=>addIncidentPhoto(current,photo,logId))
        setFile(null);setTitle('')
      }catch(error){if(!control.signal.aborted)setNotice(error instanceof Error?error.message:'Foto kon niet worden opgeslagen.')}
      finally{if(!control.signal.aborted)setBusy(false)}
    }}>
      <Field label="Kies testfoto (JPEG of PNG)"><input type="file" accept="image/jpeg,image/png,.jpg,.jpeg,.png" disabled={disabled}
        onChange={event=>{setFile(event.target.files?.[0]??null);event.target.value='';setNotice('')}}/></Field>
      {file&&<p className="help">Testfoto geselecteerd · {Math.ceil(file.size/1000)} kB</p>}
      <Field label="Titel testfoto"><input maxLength={100} value={title} disabled={disabled} onChange={event=>setTitle(event.target.value)} required/></Field>
      <button disabled={disabled||!file||!title.trim()}>{busy?'Foto verwerken…':'Testfoto bewaren'}</button>
      {photos.length>=photoLimit&&<p className="help">Het maximum van {photoLimit} testfoto’s is bereikt.</p>}
    </form>}
    {notice&&<div role="alert"><Notice>{notice}</Notice></div>}
    {!photos.length&&<p className="help">Er zijn nog geen testfoto’s vastgelegd.</p>}
    {photos.map(photo=><details key={photo.id} className="log-row">
      <summary>{photo.title}</summary>
      <img className="incident-photo" src={photoUrl(photo)} alt={photo.title} loading="lazy" decoding="async"/>
      <small>{dateTime(photo.at)} · {photo.width} × {photo.height} pixels</small>
      <ActionRow>
        <button onClick={()=>{
          try{download(incident.number+'-testfoto-'+photo.id.slice(0,8)+'.jpg',decodePhoto(photo.jpeg),'image/jpeg')}
          catch{setNotice('De opgeslagen foto kon niet worden geëxporteerd.')}
        }}>Download JPEG</button>
        {writable&&confirm!==photo.id&&<button onClick={()=>setConfirm(photo.id)}>Testfoto verwijderen</button>}
        {writable&&confirm===photo.id&&<>
          <button onClick={()=>{
            const at=new Date().toISOString(),logId=crypto.randomUUID()
            change(current=>removeIncidentPhoto(current,photo.id,at,logId));setConfirm('')
          }}>Bevestig verwijderen testfoto</button>
          <button onClick={()=>setConfirm('')}>Annuleren</button>
        </>}
      </ActionRow>
    </details>)}
  </section>
}
