import {useEffect,useMemo,useRef,useState} from 'react'
import {Field,Notice} from '../../components/common'
import type {Coordinate} from '../../config'
import {analysisBoundary,type AreaGeometry} from '../researchArea'
import {asCsv,asJson,clickDownload,printTextReport,reserveReport} from '../reports'
import {analyzePopulation,type PopulationRun} from './analysis'
import {methods,type Method,type Plan,type PopulationResult,type PopulationSummary} from './calculate'
import {cbsPage,cbsSource,fieldKeys,populationFields,reportYear,type Resolution} from './catalog'
import {coverage,formattedCount,formattedCoverage,populationFeatures,populationLimit,populationNote,populationPrintText,populationRows,populationText,type PopulationSnapshot} from './report'
import type {PopulationMapMode} from './mapDisplay'
import type {ScenarioChange} from './scenarios'
import {populationMunicipality} from './municipality'

export type AreaChoice={id:string;name:string;geometry:AreaGeometry;administrative?:true}
const presets='100, 250, 500, 1000, 2000, 5000, 10000'
const labels={complete:'Opvraag afgerond',partial:'Onvolledig',failed:'Opvraag mislukt',skipped:'Niet bevraagd'}
const figures=['aantalInwoners','aantalInwoners0Tot15Jaar','aantalInwoners65JaarEnOuder','aantalPartHuishoudens','aantalWoningen'] as const
const ageBands=fieldKeys.slice(1,6)
const areaLabel=(area:number)=>new Intl.NumberFormat('nl-NL',{maximumFractionDigits:3}).format(area/1e6)+' km²'
const date=(time:string)=>new Date(time).toLocaleString('nl-NL')

function planSelection(origin:Coordinate|null,mode:string,distances:string,areas:AreaChoice[],choice:string,compare:string){
  if(mode==='area'){
    const area=areas.find(item=>item.id===choice)
    const second=compare&&compare!==choice?areas.find(item=>item.id===compare):undefined
    return {plans:area?[
      {name:second?'A · '+area.name:area.name,geometry:area.geometry,administrative:area.administrative},
      ...(second?[{name:'B · '+second.name,geometry:second.geometry,administrative:second.administrative}]:[]),
    ]:[],error:area?'':'Kies een getekend, geïmporteerd of bestaand aandachtsgebied.'}
  }
  if(!origin)return {plans:[],error:'Kies eerst een kaartlocatie of open een incident.'}
  const radii=distances.split(/[;,\s]+/).filter(Boolean).map(Number)
  if(!radii.length||radii.length>7||radii.some(value=>!Number.isInteger(value)||value<10||value>10000)){
    return {plans:[],error:'Vul één tot zeven afstanden in van 10 tot 10.000 meter.'}
  }
  const plans:Plan[]=[...new Set(radii)].sort((a,b)=>a-b).map(radius=>({
    name:'Binnen '+radius.toLocaleString('nl-NL')+' m',geometry:analysisBoundary(origin,radius),radius,
  }))
  return {plans,error:''}
}

function AnalysisTable({rows}:{rows:PopulationSummary[]}){
  return <div className="population-table"><table>
    <caption className="sr-only">Inwoners, woningen en kwetsbaarheid per gebied</caption>
    <thead><tr>{['Gebied','Inwoners','0–14 jaar','65+','Huishoudens','Woningen','Kwetsbaar (REV)','Zeer kwetsbaar (REV)','Dekking','BAG / opp.¹'].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
    <tbody>{rows.map(row=><tr key={row.name}><th scope="row">{row.name}</th>
      {figures.map(key=><td key={key}>{formattedCount(row.fields[key].estimate)}</td>)}
      <td>{row.revCounts?.kwetsbaar??'–'}</td><td>{row.revCounts?.['zeer kwetsbaar']??'–'}</td>
      <td>{formattedCoverage(coverage(row))}</td><td>{row.bag} / {row.areaWeighted}</td></tr>)}</tbody>
  </table><small>¹ Aantal randvierkanten per methode. Bij afstandszones staat een REV-object in de eerste zone die het raakt.</small></div>
}

function PopulationFigures({value,result}:{value:PopulationSummary;result:PopulationResult}){
  const density=value.fields.aantalInwoners.estimate
  const areaComplete=coverage(value)>.999999&&result.sources.cbs==='complete'
  const estimate=result.method==='touched'?'Indicatie uit alle geraakte vierkanten':areaComplete?'Indicatieve schatting':'Indicatie uit gepubliceerde deelgegevens'
  const maximum=Math.max(1,...ageBands.map(key=>value.fields[key].estimate??0))
  return <>
    <div className="population-lead">
      <strong>{formattedCount(density)}</strong><span>geregistreerde inwoners · {estimate}</span>
      <small>{value.name} · {areaLabel(value.area)} · {formattedCoverage(coverage(value))} met gepubliceerde inwonercijfers</small>
    </div>
    <dl className="population-metrics">
      {figures.slice(1).map(key=><div key={key}><dt>{populationFields[key]}</dt><dd>{formattedCount(value.fields[key].estimate)}</dd>
        <small>{formattedCoverage(Math.min(1,value.fields[key].coverage/value.area))} geografische dekking</small></div>)}
      <div><dt>Kwetsbaar / zeer kwetsbaar (REV)</dt><dd>{value.revCounts?value.revCounts.kwetsbaar+' / '+value.revCounts['zeer kwetsbaar']:'Onbekend'}</dd>
        <small>{labels[result.sources.rev]}</small></div>
      <div><dt>Gemiddelde dichtheid</dt><dd>{density!==null&&areaComplete&&result.method!=='touched'?formattedCount(1e6*density/value.area)+' / km²':'Onbekend'}</dd></div>
    </dl>
    {!!value.revUses?.length&&<details><summary>Gebruiksfuncties in het REV</summary>
      <ul>{value.revUses.map(({label,count})=><li key={label}>{label} · {count} registraties</li>)}</ul>
      <p className="help">Geregistreerde functies geven zicht op mogelijke aanwezigheid. Bezetting en aantallen aanwezigen zijn onbekend.</p>
    </details>}
    <details>
      <summary>Leeftijd, geslacht en huishoudens</summary>
      <ul className="population-bars">{ageBands.map(key=>{
        const metric=value.fields[key]
        return <li key={key}><span>{populationFields[key]}</span><strong>{formattedCount(metric.estimate)}</strong>
          {metric.estimate!==null&&<div aria-hidden="true"><i style={{width:metric.estimate/maximum*100+'%'}}/></div>}</li>
      })}</ul>
      <dl className="coordinate-list">{fieldKeys.slice(6).filter(key=>!figures.some(f=>f===key)).map(key=>
        <div key={key}><dt>{populationFields[key]}</dt><dd>{formattedCount(value.fields[key].estimate)}</dd></div>)}</dl>
      <p className="help">CBS rondt kenmerken afzonderlijk af. Beschikbaarheid kan per groep verschillen.</p>
    </details>
    <details>
      <summary>Methode en gegevenskwaliteit</summary>
      <ul>
        <li>{methods[result.method]} · {value.full} hele vierkanten en {value.intersected-value.full} randvierkanten.</li>
        <li>Randweging inwoners · {value.bag} met woonobjecten en {value.areaWeighted} op basis van oppervlakte.</li>
        <li>Oppervlaktegewogen vergelijking · {formattedCount(value.areaResidents)} geregistreerde inwoners uit gepubliceerde waarden.</li>
        <li>{value.fields.aantalInwoners.withheld} geraakte vierkanten met afgeschermd inwonercijfer · {value.fields.aantalInwoners.unavailable} met een ander ontbrekend inwonercijfer.</li>
        <li>Ruimtelijke ondergrens uit gepubliceerde hele vierkanten · {formattedCount(value.low)}. Ruimtelijke bovengrens · {value.high===null?'onbekend door onvolledige dekking':formattedCount(value.high)}.</li>
        <li>CBS {labels[result.sources.cbs]} · BAG {labels[result.sources.bag]} · REV {labels[result.sources.rev]}.</li>
      </ul>
      <p className="help">De grenzen beschrijven het verschil tussen hele en geraakte vierkanten. CBS-afronding en geheimhouding blijven van invloed. BAG-woonobjecten kunnen een andere peildatum en bezettingsgraad hebben. Een leeg CBS-vak kan ook buiten de landelijke bron liggen.</p>
    </details>
  </>
}

type Props={origin:Coordinate|null;offline:boolean;choices:AreaChoice[];preferred:string;result:PopulationRun|null;
  setResult:(result:PopulationRun|null)=>void;selectGeometry:(area:AreaGeometry)=>void;draw:(rectangle:boolean)=>void;capture:()=>Promise<string|undefined>;
  showOnMap:(area:AreaGeometry)=>void;
  mapMode:PopulationMapMode;setMapMode:(mode:PopulationMapMode)=>void;showChanges:(change:ScenarioChange|null)=>void;
  snapshots:PopulationSnapshot[];incident?:{number:string;save?:(result:PopulationResult,notes:string)=>void};status:(value:string)=>void}
export function PopulationPanel({origin,offline,choices,preferred,result,setResult,selectGeometry,draw,capture,showOnMap,snapshots,incident,status,mapMode,setMapMode,showChanges}:Props){
  const [mode,setMode]=useState(preferred?'area':'buffer')
  const [choice,setChoice]=useState(preferred||choices[0]?.id||'')
  const [compare,setCompare]=useState('')
  const [municipality,setMunicipality]=useState<AreaChoice>()
  const [municipalityBusy,setMunicipalityBusy]=useState(false)
  const [distances,setDistances]=useState('500')
  const [resolution,setResolution]=useState<Resolution|'auto'>('auto')
  const [method,setMethod]=useState<Method>('auto')
  const [index,setIndex]=useState(-1)
  const [history,setHistory]=useState('')
  const [historyCompare,setHistoryCompare]=useState('')
  const [notes,setNotes]=useState('')
  const [run,setRun]=useState(0)
  const [armed,setArmed]=useState(!!preferred)
  const [pending,setPending]=useState(false)
  const [error,setError]=useState('')
  const trigger=useRef(!!preferred)
  const [completed,setCompleted]=useState('')
  const allChoices=useMemo(()=>municipality?[...choices,municipality]:choices,[choices,municipality])
  const plan=useMemo(()=>planSelection(origin,mode,distances,allChoices,choice,compare),[origin,mode,distances,allChoices,choice,compare])
  const signature=JSON.stringify([plan.plans,resolution,method,run,offline])
  const request=useRef<AbortController|null>(null)
  const municipalRequest=useRef<AbortController|null>(null)
  useEffect(()=>()=>municipalRequest.current?.abort(),[])
  useEffect(()=>{
    if(!armed||!plan.plans.length||!trigger.current)return
    const control=new AbortController()
    request.current=control
    const timer=setTimeout(()=>{
      setPending(true);setError('');setHistory('')
      void analyzePopulation(plan.plans,resolution,method,control.signal,offline).then(next=>{
        if(control.signal.aborted)return
        setResult(next);setCompleted(signature);setIndex(-1);selectGeometry(next.plans.at(-1)!.geometry);showChanges(null)
      }).catch(e=>{if(!control.signal.aborted)setError(e instanceof Error?e.message:'Bevolkingsanalyse mislukt.')})
        .finally(()=>{if(!control.signal.aborted)setPending(false)})
    },300)
    return ()=>{clearTimeout(timer);control.abort()}
  },[armed,plan,method,resolution,offline,run,signature,setResult,selectGeometry,showChanges])
  const snapshot=snapshots.find(item=>item.id===history)
  const output=snapshot?.result??result
  const selectedIndex=index===-1?(output?.summaries.length??1)-1:index
  const main=output?.summaries[selectedIndex]
  const current=!snapshot&&completed===signature
  const previous=snapshots.find(item=>item.id===historyCompare&&item.id!==history)
  const comparison=previous?.result.summaries.at(-1)??(output&&main&&output.summaries.length>1?output.summaries[selectedIndex===0?1:0]:null)
  const comparable=!previous||previous.result.resolution===output?.resolution&&previous.result.year===output?.year&&previous.result.method===output?.method
  const resultChange=snapshot?undefined:result?.change
  const busy=pending&&plan.plans.length>0&&armed
  function chooseResult(i:number,next=output){
    if(next?.plans[i])selectGeometry(next.plans[i].geometry)
    setIndex(i)
  }
  async function printPopulation(output:PopulationResult){
    try{
      const tab=reserveReport()
      const text=populationPrintText(output,incident?.number)
      try{
        const image=await capture()
        printTextReport('Bevolkingsanalyse',image?text:text+'\n\nKaartbeeld niet beschikbaar.',{tab,image})
      }catch{printTextReport('Bevolkingsanalyse',text+'\n\nKaartbeeld niet beschikbaar.',{tab})}
    }catch(error){status(error instanceof Error?error.message:'Het afdrukvenster kon niet worden geopend.')}
  }
  return <>
    <section className="card form-stack" aria-label="Bevolkingsanalyse instellen">
      {incident&&<strong>Incident {incident.number}</strong>}
      <p className="help">Schat de geregistreerde woonbevolking binnen een kaartgebied. Geometrische aandachtsgebieden dienen voor eerste beeldvorming.</p>
      <Field label="Analysegebied"><select value={mode} onChange={event=>setMode(event.target.value)}>
        <option value="buffer">Afstand rond locatie</option><option value="area">Bestaand of eigen vlak</option>
      </select></Field>
      {mode==='buffer'?<>
        <Field label="Afstanden in meters"><input value={distances} onChange={event=>setDistances(event.target.value)} maxLength={70}/></Field>
        <button onClick={()=>setDistances(presets)}>Alle standaardafstanden gebruiken</button>
      </>:<><Field label="Kies een begrenzing"><select value={choice} onChange={event=>setChoice(event.target.value)}>
        <option value="">Kies een gebied</option>{allChoices.map(area=><option value={area.id} key={area.id}>{area.name}</option>)}
      </select></Field>
      {allChoices.length>1&&<Field label="Vergelijk met begrenzing"><select value={compare} onChange={event=>setCompare(event.target.value)}>
        <option value="">Geen tweede gebied</option>{allChoices.filter(area=>area.id!==choice).map(area=><option value={area.id} key={area.id}>{area.name}</option>)}
      </select></Field>}</>}
      <div className="action-row"><button onClick={()=>draw(false)}>Vlak tekenen</button><button onClick={()=>draw(true)}>Rechthoek tekenen</button>
        <button disabled={!origin||offline||municipalityBusy} onClick={()=>{
          if(!origin)return
          const control=new AbortController();municipalRequest.current?.abort();municipalRequest.current=control
          setMunicipalityBusy(true);setError('')
          void populationMunicipality(origin,control.signal).then(area=>{
            if(control.signal.aborted)return
            setMunicipality(area);setMode('area');setChoice(area.id);trigger.current=true;setArmed(true)
          }).catch(e=>{if(!control.signal.aborted)setError(e instanceof Error?e.message:'Gemeentegrens niet beschikbaar.')})
            .finally(()=>{if(!control.signal.aborted)setMunicipalityBusy(false)})
        }}>{municipalityBusy?'Gemeente ophalen…':'Gemeente op locatie'}</button>
      </div>
      <Field label="CBS-raster"><select aria-label="CBS-raster" value={resolution} onChange={event=>setResolution(event.target.value==='auto'?'auto':Number(event.target.value) as Resolution)}>
        <option value="auto">Automatisch · 100 m of 500 m</option><option value="100">100 × 100 m</option><option value="500">500 × 500 m</option>
      </select></Field>
      <Field label="Berekeningsmethode"><select value={method} onChange={event=>setMethod(event.target.value as Method)}>
        {Object.entries(methods).map(([id,label])=><option value={id} key={id}>{label}</option>)}
      </select></Field>
      {offline&&<Notice>Offline. De app kan alleen een passende opvraag uit deze sessie hergebruiken. Vastgelegde incidentanalyses blijven beschikbaar.</Notice>}
      {plan.error&&<p className="help">{plan.error}</p>}
      {(busy||armed&&!current&&plan.plans.length>0&&!error)&&<p role="status">{busy?'Bevolkingsanalyse uitvoeren…':'Gebied of instellingen gewijzigd.'}</p>}
      {error&&<Notice><span role="alert">{error}</span></Notice>}
      <div className="action-row">
        <button className="primary" disabled={!plan.plans.length||busy} onClick={()=>{
          selectGeometry(plan.plans.at(-1)!.geometry);trigger.current=true;setArmed(true);setRun(value=>value+1)
        }}>Bevolking berekenen</button>
        {busy&&<button onClick={()=>{request.current?.abort();trigger.current=false;setPending(false);setArmed(false)}}>Annuleren</button>}
      </div>
      <small><a href={cbsPage} target="_blank" rel="noreferrer">{cbsSource}</a> · 1 januari {reportYear}</small>
    </section>
    {snapshots.length>0&&<section className="card">
      <Field label="Historische incidentanalyse"><select value={history} onChange={event=>{
        const id=event.target.value;setHistory(id);setIndex(-1)
        const found=snapshots.find(item=>item.id===id)
        if(found){selectGeometry(found.result.plans.at(-1)!.geometry);showChanges(null);setMapMode('off')}
      }}><option value="">Toon laatste berekening in deze sessie</option>
        {snapshots.map(item=><option key={item.id} value={item.id}>{date(item.savedAt)} · {item.result.resolution} m</option>)}</select></Field>
      {snapshot?.notes&&<p>{snapshot.notes}</p>}
      {snapshot?.wind&&<p className="help">Modelwind {snapshot.wind.speed} km/u uit {snapshot.wind.direction}° · {date(snapshot.wind.at)}</p>}
      <Field label="Vergelijk met vastgelegde analyse"><select value={historyCompare} onChange={event=>setHistoryCompare(event.target.value)}>
        <option value="">Geen vergelijking</option>{snapshots.filter(item=>item.id!==history).map(item=><option key={item.id} value={item.id}>{date(item.savedAt)}</option>)}
      </select></Field>
    </section>}
    {output&&main&&<section className="card form-stack" aria-label="Resultaat bevolkingsanalyse">
      {snapshot?<strong>Vastgelegde analyse · {date(snapshot.savedAt)}</strong>:!current&&<Notice>Eerder resultaat. De huidige invoer is hier nog niet in verwerkt.</Notice>}
      <p className="help">{populationNote} Bron opgevraagd {date(output.at)} · {output.resolution} m · peildatum 1 januari {output.year}.
        {!snapshot&&result?.cached?' Hergebruikt uit deze sessie.':''}</p>
      {output.summaries.length>1&&<Field label="Gebied in het dashboard"><select value={selectedIndex} onChange={event=>chooseResult(Number(event.target.value))}>
        {output.summaries.map((row,i)=><option key={i} value={i}>{row.name}</option>)}
      </select></Field>}
      <PopulationFigures value={main} result={output}/>
      {comparison&&<details><summary>Verschil met {previous?date(previous.savedAt):comparison.name}</summary>
        {!comparable&&<Notice>Peildatum, CBS-raster of methode verschilt tussen deze analyses.</Notice>}
        <ul>{['aantalInwoners','aantalWoningen','aantalPartHuishoudens'].map(key=>{
          const field=key as 'aantalInwoners'|'aantalWoningen'|'aantalPartHuishoudens'
          const a=main.fields[field].estimate,b=comparison.fields[field].estimate
          return <li key={key}>{populationFields[field]} · {a===null||b===null?'Onbekend':formattedCount(a-b)}</li>
        })}
        <li>Kwetsbare REV-registraties · {main.revCounts&&comparison.revCounts?main.revCounts.kwetsbaar-comparison.revCounts.kwetsbaar:'Onbekend'}</li>
        <li>Zeer kwetsbare REV-registraties · {main.revCounts&&comparison.revCounts?main.revCounts['zeer kwetsbaar']-comparison.revCounts['zeer kwetsbaar']:'Onbekend'}</li>
        <li>Oppervlakteverschil · {areaLabel(main.area-comparison.area)}</li>
        <li>Dekking inwonercijfers · {formattedCoverage(coverage(main))} en {formattedCoverage(coverage(comparison))}</li></ul>
        <p className="help">Verschillen volgen uit de gepubliceerde gegevens en de geometrie van de gekozen gebieden.</p>
      </details>}
      {resultChange&&<div className="form-stack">
        <small>Overlap tussen A en B · {areaLabel(resultChange.overlap)}</small>
        <button onClick={()=>showChanges(resultChange)}>Toon uitbreiding en afname op kaart</button>
        <small>Groen · alleen in B. Oranje · alleen in A.</small>
      </div>}
      {output.summaries.length>1&&<details><summary>{output.plans.every(plan=>plan.radius)?'Cumulatieve afstanden':'Scenario’s'}</summary><AnalysisTable rows={output.summaries}/></details>}
      {output.zones.length>0&&<details><summary>Afzonderlijke afstandszones</summary><AnalysisTable rows={output.zones}/></details>}
      {!snapshot&&result?.grid.length!==0&&<div className="form-stack">
        <Field label="Kaartweergave analyse"><select aria-label="Kaartweergave analyse" value={mapMode} onChange={event=>setMapMode(event.target.value as PopulationMapMode)}>
          <option value="off">Alleen de grens</option><option value="quality">Databeschikbaarheid in het CBS-raster</option><option value="heat">Heatmap van gepubliceerde cijfers</option>
        </select></Field>
        {mapMode==='quality'&&<small>Paars · gepubliceerd positief. Groenblauw · gepubliceerde nul. Oker streep · afgeschermd. Grijze stippels · ontbrekend veld. Leeg · geen CBS-vierkant ontvangen.</small>}
        {mapMode==='heat'&&<small>Paars naar rood · hogere concentratie. De interpolatie geeft een visueel beeld en voegt geen geografische detailgegevens toe.</small>}
      </div>}
      <div className="action-row">
        <button onClick={()=>{const geometry=output.plans[selectedIndex]?.geometry;if(geometry)showOnMap(geometry)}}>Toon grens op kaart</button>
        <button onClick={()=>asCsv('ovd-od-bevolking.csv',populationRows(output))}>CSV voor Excel</button>
        <button onClick={()=>asJson('ovd-od-bevolking.geojson',{type:'FeatureCollection',features:populationFeatures(output)})}>GeoJSON</button>
        <button onClick={()=>void capture().then(url=>{if(url)clickDownload('ovd-od-bevolking.png',url)}).catch(e=>status(String(e)))}>Kaart-PNG</button>
        <button onClick={()=>void printPopulation(output)}>Afdrukken / PDF</button>
        <button onClick={()=>void navigator.clipboard.writeText(populationText(output,main)).then(()=>status('SITRAP-tekst gekopieerd')).catch(()=>status('Klembord is niet beschikbaar.'))}>Kopieer SITRAP-tekst</button>
      </div>
      {incident?.save&&current&&snapshots.length<populationLimit&&<div className="form-stack">
        <Field label="Notitie bij momentopname"><textarea value={notes} onChange={event=>setNotes(event.target.value)} maxLength={1000}/></Field>
        <button onClick={()=>{
          if(!result)return
          const {at,year,version,resolution,method,sources,plans,summaries,zones}=result
          incident.save?.({at,year,version,resolution,method,sources,plans,summaries,zones},notes);setNotes('')
        }}>Vastleggen bij incident</button>
      </div>}
    </section>}
  </>
}
