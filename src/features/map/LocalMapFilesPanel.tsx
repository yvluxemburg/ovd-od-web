import {useEffect,useMemo,useRef,useState} from 'react'
import {Activity,Download,FolderOpen,ScanLine,Trash2} from 'lucide-react'
import {ActionRow,Field,Notice} from '../../components/common'
import {asJson} from '../reports'
import type {AreaGeometry} from '../researchArea'
import {message as describeError} from '../../services/network'
import {fileSearchAreas} from './fileSearchAreas'
import {fileElevationRoutes} from './fileElevationRoutes'
import type {Coordinate} from '../../config'
import {localFileLimit,localFileSlots,parseLocalMapFile,type LocalMapFile} from './localFiles'

type ResearchAction=(outline:AreaGeometry,label:string)=>void
type ElevationAction=(line:Coordinate[],label:string)=>void
const withoutAltitude=(polygon:number[][][])=>polygon.map(ring=>ring.map(([x,y])=>[x,y]))

function FileResearchControl({file,useArea}:{file:LocalMapFile;useArea?:ResearchAction}){
  const [picked,setPicked]=useState(0)
  const [error,setError]=useState('')
  const {areas,hasComplexAreas}=useMemo(()=>fileSearchAreas(file.data),[file.data])
  const area=areas[picked]
  return <>
    {hasComplexAreas&&<p className="help">Gegroepeerde geometrieën staan op de kaart. Kies voor analyse een vlak of multivlak als afzonderlijk kaartobject.</p>}
    {area&&<>
      {areas.length>1&&<Field label="Vlak voor omgevingsanalyse"><select value={picked} onChange={event=>{setPicked(Number(event.target.value));setError('')}}>
        {areas.map((item,index)=><option key={item.index} value={index}>{item.name} · object {item.index+1}</option>)}
      </select></Field>}
      {!useArea&&<p className="help">Zet eerst de incidentlocatie vast op de kaart.</p>}
      <button disabled={!useArea} onClick={()=>{
        setError('')
        const {shape}=area
        try{useArea?.(shape.type==='Polygon'?{type:shape.type,coordinates:withoutAltitude(shape.coordinates)}:
          {type:shape.type,coordinates:shape.coordinates.map(withoutAltitude)},file.name+' · '+area.name)}catch(error){setError(describeError(error))}
      }}><ScanLine size={16}/> Gebruik als zoekgebied</button>
      {error&&<Notice><span role="alert">{error}</span></Notice>}
    </>}
  </>
}

function FileElevationControl({file,useRoute}:{file:LocalMapFile;useRoute:ElevationAction}){
  const routes=useMemo(()=>fileElevationRoutes(file.data),[file.data])
  const [picked,setPicked]=useState('')
  const [error,setError]=useState('')
  const route=routes.length===1?routes[0]:routes.find(item=>item.id===picked)
  if(!routes.length)return null
  return <>
    {routes.length>1&&<Field label="Route voor hoogteprofiel"><select value={picked} onChange={event=>{setPicked(event.target.value);setError('')}}>
      <option value="">Kies een route of deeltraject</option>
      {routes.map(item=><option key={item.id} value={item.id}>{item.label}</option>)}
    </select></Field>}
    <button disabled={!route} onClick={()=>{
      if(!route)return
      setError('')
      try{useRoute(route.line,file.name+' · '+route.label)}catch(error){setError(describeError(error))}
    }}><Activity size={16}/> Gebruik voor hoogteprofiel</button>
    {error&&<Notice><span role="alert">{error}</span></Notice>}
  </>
}

export function LocalMapFilesPanel({files,add,toggle,remove,zoom,useArea,useRoute}:{files:LocalMapFile[];
  add:(file:LocalMapFile)=>void;toggle:(id:string)=>void;remove:(id:string)=>void;zoom:(file:LocalMapFile)=>void;
  useArea?:ResearchAction;
  useRoute:ElevationAction;
}){
  const [busy,setBusy]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const job=useRef<AbortController|null>(null)
  useEffect(()=>()=>job.current?.abort(),[])

  async function importFile(file:File){
    if(busy||files.length>=localFileSlots)return
    setError('');setMessage('')
    if(file.size>localFileLimit){setError('Kies een kaartbestand van maximaal 2 MiB.');return}
    job.current?.abort()
    const control=new AbortController()
    job.current=control
    setBusy(true)
    try{
      const text=await file.text()
      if(control.signal.aborted)return
      const imported=parseLocalMapFile(file.name,text)
      add({...imported,id:crypto.randomUUID(),visible:true})
      setMessage(imported.name+' geopend · '+imported.data.features.length+' op de kaart'+
        (imported.skipped?' · '+imported.skipped+' zonder geometrie overgeslagen':''))
    }catch(error){
      if(!control.signal.aborted)setError(error instanceof Error?error.message:'Het kaartbestand kon niet worden geopend.')
    }finally{
      if(!control.signal.aborted)setBusy(false)
    }
  }
  return <details className="card local-map-files">
    <summary><FolderOpen size={16}/> Lokale kaartbestanden{files.length>0&&' ('+files.length+')'}</summary>
    <div className="form-stack">
      <Field label="Kies GeoJSON, KML of GPX"><input type="file" accept=".geojson,.json,.kml,.gpx" disabled={busy||files.length>=localFileSlots}
        onChange={event=>{
          const file=event.target.files?.[0]
          event.target.value=''
          if(file)void importFile(file)
        }}/></Field>
      <p className="help">Maximaal 2 MiB per bestand. Bestanden blijven op dit apparaat zolang deze sessie geopend is.</p>
      {busy&&<p role="status">Kaartbestand lezen…</p>}
      {error&&<Notice><span role="alert">{error}</span></Notice>}
      {message&&<p role="status">{message}</p>}
      {files.length>=localFileSlots&&<Notice>Verwijder een kaartbestand om ruimte te maken.</Notice>}
      {files.map(file=><section className="local-map-file" key={file.id} aria-label={file.name}>
        <label><input type="checkbox" checked={file.visible} onChange={()=>toggle(file.id)}/> {file.name}</label>
        <small>{file.data.features.length===1?'1 kaartobject':file.data.features.length+' kaartobjecten'}</small>
        <ActionRow>
          <button disabled={!file.visible} onClick={()=>zoom(file)}><ScanLine size={16}/> Toon op kaart</button>
          <button onClick={()=>asJson(file.name.replace(/\.[^.]+$/,'')+'.geojson',file.data)}><Download size={16}/> Exporteer als GeoJSON</button>
          <button onClick={()=>{remove(file.id);setMessage(file.name+' van de kaart verwijderd')}}><Trash2 size={16}/> Verwijder bestand</button>
        </ActionRow>
        <FileResearchControl file={file} useArea={useArea}/>
        <FileElevationControl file={file} useRoute={useRoute}/>
      </section>)}
    </div>
  </details>
}
