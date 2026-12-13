import {useState} from 'react'
import type {Coordinate} from '../../config'
import {ActionRow,Field,Notice} from '../../components/common'
import {projectPopulationArea,validatePopulationArea} from '../population/calculate'
import {intersectAreas} from '../population/scenarios'
import {readSearchBoundary,type AreaGeometry,type SearchBoundary} from '../researchArea'
import {asJson} from '../reports'

export type OverlapChoice={id:string;name:string;geometry:AreaGeometry}
type Result=ReturnType<typeof intersectAreas>&{label:string}
const squareMeters=new Intl.NumberFormat('nl-NL',{maximumFractionDigits:0})

export function AreaOverlapPanel({choices,readDrawings,location,useArea}:{
  choices:OverlapChoice[];readDrawings:()=>OverlapChoice[];location:Coordinate|null;useArea:(area:SearchBoundary,label:string)=>void
}){
  const [drawings,setDrawings]=useState<OverlapChoice[]>([])
  const [first,setFirst]=useState('')
  const [second,setSecond]=useState('')
  const [result,setResult]=useState<Result|null>(null)
  const [error,setError]=useState('')
  const all=[...choices,...drawings]
  const clear=()=>{setError('');setResult(null)}
  const a=all.find(area=>area.id===first),b=all.find(area=>area.id===second)
  const options=all.map(area=><option key={area.id} value={area.id}>{area.name}</option>)
  return <details className="card form-stack" onToggle={event=>{
    if(event.currentTarget.open){setDrawings(readDrawings());clear()}
  }}>
    <summary>Gebiedsoverlap</summary>
    <p className="help">Kies twee vlakken om hun gemeenschappelijke gebied te berekenen.</p>
    {all.length<2?<Notice>Voeg twee kaartvlakken toe via Tekenen, Aandachtsgebieden of Kaartbestand openen.</Notice>:
      <form className="form-stack" onSubmit={event=>{
        event.preventDefault()
        clear()
        if(!a||!b||a===b)return
        try{
          validatePopulationArea(a.geometry);validatePopulationArea(b.geometry)
          setResult({...intersectAreas(projectPopulationArea(a.geometry),projectPopulationArea(b.geometry)),
            label:('Overlap · '+a.name+' en '+b.name).slice(0,150)})
        }catch(error){setError(error instanceof Error?error.message:'Overlap kon niet worden berekend.')}
      }}>
        <Field label="Eerste gebied"><select value={first} onChange={event=>{setFirst(event.target.value);clear()}}><option value="">Kies een gebied</option>{options}</select></Field>
        <Field label="Tweede gebied"><select value={second} onChange={event=>{setSecond(event.target.value);clear()}}><option value="">Kies een gebied</option>{options}</select></Field>
        <button disabled={!a||!b||a===b}>Overlap berekenen</button>
      </form>}
    {result&&(result.area<1?<p role="status">Geen gemeenschappelijke oppervlakte van ten minste 1 m².</p>:<>
      <p role="status"><strong>{squareMeters.format(result.area)} m²</strong> overlap</p>
      <ActionRow>
        <button disabled={!location} onClick={()=>{
          if(!location)return
          try{useArea(readSearchBoundary(result.geometry,location).outline,result.label)}
          catch(error){setError(error instanceof Error?error.message:'Dit vlak is ongeschikt als zoekgebied.')}
        }}>Gebruik overlap als zoekgebied</button>
        <button onClick={()=>asJson('ovd-od-gebiedsoverlap.geojson',{type:'FeatureCollection',features:[
          {type:'Feature',geometry:result.geometry,properties:{naam:result.label,oppervlakte_m2:Math.round(result.area)}},
        ]})}>Overlap als GeoJSON</button>
      </ActionRow>
      {!location&&<p className="help">Zet een incidentlocatie vast om de overlap als zoekgebied te gebruiken.</p>}
    </>)}
    {error&&<Notice>{error}</Notice>}
  </details>
}
