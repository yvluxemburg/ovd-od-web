import {useState} from 'react'
import {ActionRow,Field,Notice} from '../../components/common'
import {asJson} from '../reports'
import type {AreaGeometry} from '../researchArea'
import {spatialSelectionGeo,spatialSelectionLimit,type SpatialObject,type SpatialSelection} from './spatialSelection'
import type {OverlapChoice} from './AreaOverlapPanel'

export type SelectedObjects={area:AreaGeometry;name:string;selection:SpatialSelection}

export function SpatialSelectionPanel({choices,readDrawings,result,run,clear,focus}:{
  choices:OverlapChoice[];readDrawings:()=>OverlapChoice[];result:SelectedObjects|null;
  run:(area:OverlapChoice)=>void;clear:()=>void;focus:(item:SpatialObject)=>void
}){
  const [drawings,setDrawings]=useState<OverlapChoice[]>([])
  const [id,setId]=useState('')
  const [expanded,setExpanded]=useState(!!result)
  const [error,setError]=useState('')
  const all=[...choices,...drawings]
  const area=all.find(item=>item.id===id)
  const groups=new Map<string,SpatialObject[]>()
  for(const item of result?.selection.objects??[]){
    const group=groups.get(item.layer)
    if(group)group.push(item)
    else groups.set(item.layer,[item])
  }
  return <details className="card form-stack" open={expanded} onToggle={event=>{
    setExpanded(event.currentTarget.open)
    if(event.currentTarget.open)setDrawings(readDrawings())
  }}>
    <summary>Objecten selecteren in een gebied</summary>
    <p className="help">Selecteert geladen objecten uit zichtbare vectorlagen en lokale kaartbestanden. Kaartbeelden en nog niet geladen objecten vallen buiten deze selectie.</p>
    {all.length>0?<form className="form-stack" onSubmit={event=>{
      event.preventDefault()
      if(!area)return
      setError('')
      try{run(area)}
      catch(error){setError(error instanceof Error?error.message:'Objecten konden niet worden geselecteerd.')}
    }}>
      <Field label="Selectiegebied"><select value={id} onChange={event=>setId(event.target.value)}>
        <option value="">Kies een gebied</option>{all.map(item=><option key={item.id} value={item.id}>{item.name}</option>)}
      </select></Field>
      <button disabled={!area}>Selecteer kaartobjecten</button>
    </form>:<Notice>Voeg een kaartvlak toe via Tekenen, Aandachtsgebieden of Kaartbestand openen.</Notice>}
    {error&&<Notice>{error}</Notice>}
    {result&&<>
      <p role="status"><strong>{result.selection.objects.length} objecten geselecteerd</strong> · {result.name} · {result.selection.layers} zichtbare vectorlagen onderzocht</p>
      {result.selection.truncated&&<Notice>De selectie is afgebroken bij de verwerkingslimiet of bij {spatialSelectionLimit} treffers. Kies een kleiner gebied voor een vollediger overzicht.</Notice>}
      {result.selection.ignored>0&&<Notice>{result.selection.ignored} objecten konden geometrisch niet worden vergeleken.</Notice>}
      {[...groups].map(([label,objects])=><details key={label}>
        <summary>{label} ({objects.length})</summary>
        <div className="environment-details">{objects.map(item=><button key={item.id} className="result-row" onClick={()=>focus(item)}>
          <strong>{item.title}</strong>
        </button>)}</div>
      </details>)}
      <ActionRow>
        <button disabled={!result.selection.objects.length} onClick={()=>asJson('ovd-od-objectselectie.geojson',spatialSelectionGeo(result.area,result.selection))}>Objectselectie als GeoJSON</button>
        <button onClick={clear}>Selectie wissen</button>
      </ActionRow>
    </>}
  </details>
}
