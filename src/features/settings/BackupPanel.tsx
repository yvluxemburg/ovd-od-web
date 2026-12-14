import {useState} from 'react'
import {ActionRow,Notice} from '../../components/common'
import type {LocalData} from '../../storage'
import {asJson} from '../reports'
import {makeBackup,maximumBackupBytes,parseBackup} from './backup'

export function BackupPanel({data,restore}:{data:LocalData;restore:(backup:LocalData,replaceConfig:boolean)=>Promise<void>}){
  const [backup,setBackup]=useState<LocalData>()
  const [replaceConfig,setReplaceConfig]=useState(false)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  return <section className="card form-stack">
    <h3>Lokale back-up</h3>
    <p className="help">Een back-up bevat instellingen, testregistraties, testfoto’s en testdocumenten als leesbaar JSON. Gebruik uitsluitend toegestane gegevens. Een import voegt nieuwe registraties toe en stopt bij conflicten.</p>
    <button disabled={busy} onClick={()=>{
      const backup=makeBackup(data)
      if(new Blob([JSON.stringify(backup,null,2)]).size>maximumBackupBytes){setNotice('Back-up groter dan 12 MB. Exporteer incidenten afzonderlijk via Rapportage.');return}
      asJson('ovd-od-lokale-backup.json',backup)
    }}>Back-up downloaden</button>
    <label>Back-upbestand kiezen<input type="file" accept=".json,application/json" disabled={busy} onChange={async event=>{
      const file=event.target.files?.[0]
      event.target.value=''
      setBackup(undefined);setReplaceConfig(false);setNotice('')
      if(!file)return
      setBusy(true)
      try{
        if(file.size>maximumBackupBytes)throw Error('Back-up is groter dan 12 MB.')
        setBackup(parseBackup(JSON.parse(await file.text())))
      }catch(error){setNotice(error instanceof Error?error.message:'Bestand kon niet worden gelezen.')}
      finally{setBusy(false)}
    }}/></label>
    {backup&&<>
      <p>{backup.incidents.length} {backup.incidents.length===1?'incident':'incidenten'} en {backup.complaints.length} {backup.complaints.length===1?'klacht':'klachten'} in dit bestand.</p>
      <label className="check-line"><input type="checkbox" checked={replaceConfig} onChange={event=>setReplaceConfig(event.target.checked)}/>Ook instellingen vervangen</label>
      {replaceConfig&&<p className="help">Geïmporteerde kaartinstellingen kunnen externe kaartdiensten activeren.</p>}
      <ActionRow><button disabled={busy} onClick={async()=>{
        setBusy(true);setNotice('')
        try{await restore(backup,replaceConfig);setBackup(undefined);setNotice('Back-up lokaal verwerkt.')}
        catch(error){setNotice(error instanceof Error?error.message:'De back-up kon niet worden opgeslagen.')}
        finally{setBusy(false)}
      }}>Back-up toepassen</button><button disabled={busy} onClick={()=>setBackup(undefined)}>Annuleren</button></ActionRow>
    </>}
    {notice&&<Notice>{notice}</Notice>}
  </section>
}
