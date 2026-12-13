import {useEffect,useRef,useState} from 'react'
import type {Config,Coordinate} from '../../config'
import {Field,Notice} from '../../components/common'
import {getWeatherHistory,type WeatherPoint} from '../../services/sources'
import {observeSource} from '../../services/sourceStatus'
import {compass,coordinateLabel,downwind} from '../geometry'
import {asCsv,dateTime} from '../reports'

export function WeatherHistoryPanel({position,available,units}:{
  position:Coordinate;available:boolean;units:Config['units']
}){
  const request=useRef<AbortController|null>(null)
  const [hours,setHours]=useState<WeatherPoint[]>([])
  const [index,setIndex]=useState(0)
  const [received,setReceived]=useState('')
  const [error,setError]=useState('')
  const [loading,setLoading]=useState(false)
  useEffect(()=>()=>request.current?.abort(),[])
  const point=hours[index]
  const speed=(kmh:number)=>units==='imperial'?(kmh/1.609344).toFixed(1)+' mph':kmh.toFixed(1)+' km/u'
  async function load(){
    const control=new AbortController()
    request.current?.abort()
    request.current=control
    setHours([]);setError('');setReceived('');setLoading(true)
    try{
      const history=await observeSource('weather-history',control.signal,()=>getWeatherHistory(position,control.signal),
        rows=>rows.length===168?'success':rows.length?'partial':'empty')
      if(control.signal.aborted)return
      setHours(history);setIndex(Math.max(0,history.length-1));setReceived(new Date().toISOString())
    }catch(error){
      if(!control.signal.aborted)setError(error instanceof Error?error.message:'De historische weerbron is onbereikbaar.')
    }finally{
      if(!control.signal.aborted)setLoading(false)
    }
  }
  return <details className="card form-stack">
    <summary>Historisch modelweer</summary>
    <p className="help">Uurwaarden van de afgelopen zeven dagen voor {coordinateLabel(position)}. Open-Meteo ontvangt afgeronde coördinaten. De waarden komen uit een weermodel. Raadpleeg een weerstation voor waarnemingen.</p>
    <button onClick={()=>void load()} disabled={loading||!available}>{loading?'Uurwaarden ophalen…':'Historisch modelweer ophalen'}</button>
    {!available&&<p className="help">Online toegang tot Open-Meteo moet beschikbaar zijn.</p>}
    {error&&<Notice>{error}</Notice>}
    {received&&!point&&<p role="status">Geen bruikbare historische uurwaarden ontvangen.</p>}
    {point&&<>
      <Field label="Historisch modeluur"><select value={index} onChange={event=>setIndex(Number(event.target.value))}>
        {hours.map(({at},i)=><option key={at} value={i}>{dateTime(at)}</option>)}
      </select></Field>
      <dl className="weather-grid">
        <div><dt>Wind op 10 m</dt><dd>{speed(point.speed)}</dd></div>
        <div><dt>Windstoten</dt><dd>{speed(point.gust)}</dd></div>
        <div><dt>Temperatuur</dt><dd>{point.temperature} °C</dd></div>
        <div><dt>Neerslag per uur</dt><dd>{point.rain} mm</dd></div>
        <div><dt>Luchtvochtigheid</dt><dd>{point.humidity}%</dd></div>
      </dl>
      <p>Wind uit {compass(point.direction)} ({point.direction}°) · naar {compass(downwind(point.direction))} ({downwind(point.direction)}°)</p>
      <p className="help">{hours.length} van 168 voltooide modeluren · opgehaald {dateTime(received)} · <a href="https://open-meteo.com/en/docs" target="_blank" rel="noreferrer">Open-Meteo</a> · CC BY 4.0</p>
      <button onClick={()=>asCsv('ovd-od-historisch-modelweer.csv',[
        ['Bron','Open-Meteo · historische modeluren'],['Opgehaald (UTC)',received],['Lengtegraad',position[0]],['Breedtegraad',position[1]],
        ['Modeluur (UTC)','Wind (km/u)','Windstoten (km/u)','Wind uit (°)','Wind naar (°)','Temperatuur (°C)','Neerslag (mm)','Luchtvochtigheid (%)'],
        ...hours.map(row=>[row.at,row.speed,row.gust,row.direction,downwind(row.direction),row.temperature,row.rain,row.humidity]),
      ])}>Historisch modelweer als CSV</button>
    </>}
  </details>
}
