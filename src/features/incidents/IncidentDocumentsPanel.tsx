import {useEffect,useRef,useState} from 'react'
import {ActionRow,Field,Notice} from '../../components/common'
import type {Incident} from '../../storage'
import {dateTime,download} from '../reports'
import {addIncidentDocument,documentFormats,documentLimit,prepareIncidentDocument,readIncidentDocument,removeIncidentDocument} from './incidentDocuments'
import type {IncidentChange} from './incidentWork'

export function IncidentDocumentsPanel({incident,change,writable}:{
  incident:Incident;change:(update:IncidentChange)=>void;writable:boolean
}){
  const [file,setFile]=useState<File|null>(null)
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [confirm,setConfirm]=useState('')
  const pending=useRef<AbortController|null>(null)
  useEffect(()=>()=>pending.current?.abort(),[])
  const documents=incident.documents??[]
  const disabled=!writable||busy||documents.length>=documentLimit
  return <section className="card form-stack" aria-label="Testdocumenten bij incident">
    <h3>Testdocumenten bij incident</h3>
    <p className="help">Voeg PDF, TXT, CSV of JSON toe tot 500 kB per bestand. Gebruik alleen synthetische testbestanden. De app bewaart de originele documentinhoud lokaal. Download een document om het in een eigen programma te openen.</p>
    {writable&&<form className="form-stack" onSubmit={async event=>{
      event.preventDefault()
      if(disabled||!file)return
      pending.current?.abort()
      const controller=new AbortController()
      pending.current=controller
      setBusy(true);setError('')
      try{
        const document=await prepareIncidentDocument(file)
        if(controller.signal.aborted)return
        const logId=crypto.randomUUID()
        change(current=>addIncidentDocument(current,document,logId))
        setFile(null)
      }catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Document kon niet worden opgeslagen.')}
      finally{if(!controller.signal.aborted)setBusy(false)}
    }}>
      <Field label="Kies testdocument"><input type="file" accept={documentFormats.map(format=>'.'+format).join(',')} disabled={disabled}
        onChange={event=>{setFile(event.target.files?.[0]??null);event.target.value='';setError('')}}/></Field>
      {file&&<p className="help">{file.name} · {Math.ceil(file.size/1000)} kB</p>}
      <button disabled={disabled||!file}>{busy?'Document controleren…':'Testdocument bewaren'}</button>
      {documents.length>=documentLimit&&<p className="help">Per incident zijn maximaal {documentLimit} testdocumenten beschikbaar.</p>}
    </form>}
    {error&&<div role="alert"><Notice>{error}</Notice></div>}
    {!documents.length&&<p className="help">Er zijn nog geen testdocumenten vastgelegd.</p>}
    {documents.map(document=><article key={document.id} className="log-row">
      <strong>{document.name}</strong>
      <small>{dateTime(document.at)} · {document.format.toUpperCase()} · {Math.ceil(document.size/1000)} kB</small>
      <ActionRow>
        <button onClick={()=>{
          const bytes=readIncidentDocument(document)
          if(!bytes){setError('Het opgeslagen document kon niet worden geëxporteerd.');return}
          setError('')
          download(document.name,bytes,'application/octet-stream')
        }}>Download document</button>
        {writable&&confirm!==document.id&&<button onClick={()=>setConfirm(document.id)}>Testdocument verwijderen</button>}
        {writable&&confirm===document.id&&<>
          <button onClick={()=>{
            const at=new Date().toISOString(),logId=crypto.randomUUID()
            change(current=>removeIncidentDocument(current,document.id,at,logId));setConfirm('')
          }}>Bevestig verwijderen testdocument</button>
          <button onClick={()=>setConfirm('')}>Annuleren</button>
        </>}
      </ActionRow>
    </article>)}
  </section>
}
