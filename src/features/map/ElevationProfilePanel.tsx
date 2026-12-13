import {useEffect,useRef,useState} from 'react'
import type {Coordinate} from '../../config'
import {Notice} from '../../components/common'
import {asCsv} from '../reports'
import {displayDistance,fromRD} from '../geometry'
import {elevationCredit,elevationRows,elevationSourcePage,fetchElevationProfile,sampleElevationLine,type ElevationResult,type ElevationSample} from './elevationProfile'

const loadingMessage='Maaiveldhoogtes worden opgehaald…'

export function useElevationProfile(){
  const [selection,setSelection]=useState<{line:Coordinate[];label?:string;samples?:ElevationSample[]}|null>(null)
  const [result,setResult]=useState<ElevationResult|null>(null)
  const [progress,setProgress]=useState('')
  const request=useRef<AbortController|null>(null)
  useEffect(()=>()=>request.current?.abort(),[])
  const stop=()=>{request.current?.abort();request.current=null;setProgress('')}
  const change=(line:Coordinate[]|null,label?:string)=>{
    const samples=line&&label?sampleElevationLine(line):undefined
    stop();setSelection(line?{line,label,samples}:null);setResult(null)
  }
  const load=async()=>{
    if(!selection||request.current)return
    const control=new AbortController()
    request.current=control
    try{
      const samples=selection.samples??sampleElevationLine(selection.line)
      setProgress(loadingMessage)
      setResult(null)
      const next=await fetchElevationProfile(samples,control.signal)
      if(request.current===control){setResult(next);setProgress('')}
    }catch(error){
      if(request.current===control)setProgress(error instanceof Error?error.message:'Het hoogteprofiel kon niet worden opgehaald.')
    }finally{
      if(request.current===control)request.current=null
    }
  }
  return {line:selection?.line??null,label:selection?.label,result,progress,busy:progress===loadingMessage,stop,change,load}
}

function ElevationChart({result}:{result:ElevationResult}){
  const heights=result.points.flatMap(point=>point.state==='height'?[point.height]:[])
  if(!heights.length)return null
  const low=Math.floor(Math.min(...heights))-1, high=Math.ceil(Math.max(...heights))+1
  const total=result.points.at(-1)!.meters
  const x=(meters:number)=>52+meters/total*330
  const y=(height:number)=>119-(height-low)/(high-low)*98
  let connect=false
  const path=result.points.map(point=>{
    if(point.state!=='height'){connect=false;return ''}
    const position=(connect?'L':'M')+x(point.meters)+','+y(point.height)
    connect=true
    return position
  }).join(' ')
  return <svg className="elevation-chart" viewBox="0 0 400 148" role="img" aria-label="Grafiek van de maaiveldhoogte langs de lijn">
    <path d="M52,19 V119 H388" fill="none" stroke="currentColor" opacity=".45"/>
    <text x="52" y="13">m NAP</text>
    <text x="46" y="24" textAnchor="end">{high}</text>
    <text x="46" y="122" textAnchor="end">{low}</text>
    <text x="52" y="139">0 m</text>
    <text x="386" y="139" textAnchor="end">{displayDistance(total,'metric')}</text>
    {low<0&&high>0&&<path d={`M52,${y(0)} H388`} fill="none" stroke="currentColor" strokeDasharray="4 4" opacity=".45"/>}
    <path d={path} fill="none" stroke="var(--link)" strokeWidth="2"/>
    {result.points.map(point=>point.state==='height'&&<circle key={point.meters} cx={x(point.meters)} cy={y(point.height)} r="3" fill="currentColor"/>)}
  </svg>
}

export function ElevationProfilePanel({profile,offline,draw,locate}:{profile:ReturnType<typeof useElevationProfile>;offline:boolean;draw:()=>void;locate:(point:Coordinate)=>void}){
  const {line,label,result,progress,busy,stop,change,load}=profile
  const heights=result?.points.flatMap(point=>point.state==='height'?[point.height]:[])??[]
  const missing=result?.points.filter(point=>point.state==='missing').length??0
  const failed=result?.points.filter(point=>point.state==='failed').length??0
  const formattedHeight=(height:number)=>height.toLocaleString('nl-NL',{maximumFractionDigits:2})+' m NAP'
  return <section className="card form-stack" aria-label="Maaiveld langs een lijn">
    <p className="help">Teken een lijn of kies een route onder Lokale kaartbestanden. Een profiel volgt een lijn van 10 meter tot 10 kilometer met maximaal 21 steekproefpunten.</p>
    {label&&<p><strong>Route</strong> · {label}</p>}
    <button className="outline-wide" onClick={draw}>{line?'Nieuwe lijn tekenen':'Lijn tekenen'}</button>
    {line&&<div className="action-row">
      {busy?<button onClick={stop}>Opvraag annuleren</button>:<button className="primary" disabled={offline} onClick={()=>void load()}>{result?'Hoogtes opnieuw opvragen':'Hoogtes opvragen'}</button>}
      <button onClick={()=>change(null)}>Profiel wissen</button>
    </div>}
    {offline&&<Notice>Offline. Opvragen van hoogtes vereist internet.</Notice>}
    {progress&&<p role="status">{progress}</p>}
    {result&&<>
      <strong>{heights.length} van {result.points.length} punten met een hoogte</strong>
      <small>Steekproef om de {displayDistance(result.points[1].meters,'metric')} langs de lijn.</small>
      {heights.length>0&&<p>Laagste gevonden hoogte {formattedHeight(Math.min(...heights))} · hoogste {formattedHeight(Math.max(...heights))}</p>}
      {missing>0&&<Notice>{missing} {missing===1?'punt':'punten'} zonder rasterwaarde.</Notice>}
      {failed>0&&<Notice>{failed} {failed===1?'hoogteopvraag':'hoogteopvragen'} mislukt. Je kunt de lijn opnieuw opvragen.</Notice>}
      <ElevationChart result={result}/>
      <details>
        <summary>Punten bekijken</summary>
        <ul className="source-status-list">{result.points.map(point=><li key={point.meters}>
          <strong>{displayDistance(point.meters,'metric')}</strong>
          <span>{point.state==='height'?formattedHeight(point.height):point.state==='missing'?'Geen rasterwaarde':'Opvraag mislukt'}</span>
          <button onClick={()=>locate(fromRD(point.rd))}>Centreer de kaart op dit punt</button>
        </li>)}</ul>
      </details>
      <button onClick={()=>asCsv('ovd-od-hoogteprofiel.csv',elevationRows(result))}>Hoogteprofiel downloaden (CSV)</button>
      <small>Opgevraagd {new Date(result.at).toLocaleString('nl-NL')}. De opnamedatum kan per kaartblad verschillen.</small>
    </>}
    <p className="help">Maaiveldhoogte uit een hoogteraster. Plaatselijke drempels, gebouwen en waterdiepte vallen buiten dit profiel. Gebruik de grafiek voor terreinverkenning.</p>
    <a href={elevationSourcePage} target="_blank" rel="noreferrer">{elevationCredit}</a>
  </section>
}
