import {RefreshCw,Wind} from 'lucide-react'
import type {Config,Coordinate} from '../../config'
import {compass,downwind} from '../geometry'
import {isStale,knmiRadarUrl,knmiWarningsUrl,type Weather} from '../../services/sources'
import {dateTime} from '../reports'
import {Notice} from '../../components/common'
import {windStops} from './windField'
import {WeatherHistoryPanel} from './WeatherHistoryPanel'
export const windSpeed=(speed:number,units:Config['units'])=>units==='imperial'?(speed/1.609344).toFixed(1)+' mph':speed.toFixed(1)+' km/u'
export function WindScale({units}:{units:Config['units']}){
  return <div className="wind-scale" role="img" aria-label={'Windsnelheid van 0 tot '+windSpeed(80,units)}>
    <div style={{background:'linear-gradient(to right,'+windStops.map(({speed,rgb})=>'rgb('+rgb.join(',')+') '+speed/80*100+'%').join(',')+')'}}/>
    <div className="wind-scale-labels">{[0,20,40,60,80].map(speed=><small key={speed}>{Math.round(units==='imperial'?speed/1.609344:speed)}{speed===80?'+':''}</small>)}</div>
  </div>
}
type WindControls={enabled:boolean;available:boolean;active:number;times:string[];status:string;toggle:()=>void;setFrame:(i:number)=>void;refresh:()=>void}
export function WeatherPanel({weather,index,setIndex,refresh,loading,error,units,wind,position}:{weather:Weather|null;index:number;setIndex:(i:number)=>void;refresh:()=>void;loading:boolean;error:string;units:Config['units'];wind:WindControls;position:Coordinate}){
  const samples=weather?[weather.current,...weather.hours]:[]
  const sample=samples[index]??samples[0]
  return <>
    <section className="card form-stack">
      <h3>KNMI</h3>
      <a className="button" href={knmiWarningsUrl} target="_blank" rel="noreferrer">Officiële KNMI-weerwaarschuwingen</a>
      <a className="button" href={knmiRadarUrl} target="_blank" rel="noreferrer">KNMI-neerslagradar</a>
      <a className="button" href="https://dataverkenner.knmi.nl/metingen/wind" target="_blank" rel="noreferrer">KNMI · actuele metingen van weerstations</a>
    </section>
    <section className="card form-stack">
      <div className="card-heading"><Wind size={19}/><h3>Windkaart</h3></div>
      <button className="outline-wide" aria-pressed={wind.enabled} disabled={!wind.available&&!wind.enabled} onClick={wind.toggle}>
        {wind.enabled?'Windkaart uitzetten':'Windkaart aanzetten'}
      </button>
      <p className="help">De deeltjes bewegen met de modelwind mee op 10 meter hoogte. De kleur en de snelheid van de animatie geven de windsnelheid aan. Tussen de modelpunten worden waarden geschat.</p>
      {wind.enabled&&<>
        {wind.status&&<p role="status">{wind.status}</p>}
        <button onClick={wind.refresh} disabled={!wind.available}>Windkaart verversen</button>
        {wind.times.length>0&&<label className="field"><span>Windkaart · modeltijd</span><select aria-label="Windkaart modeltijd" value={wind.active} onChange={e=>wind.setFrame(Number(e.target.value))}>
          {wind.times.map((time,i)=><option key={time} value={i}>{i===0?'Huidig modeltijdvak':'Verwachting'} · {dateTime(time)}</option>)}
        </select></label>}
        <p className="help"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · CC BY 4.0 · modelgegevens</p>
      </>}
    </section>
    <button className="outline-wide" onClick={refresh} disabled={loading}><RefreshCw size={16}/>{loading?'Weer ophalen…':'Weer ophalen op locatie'}</button>
    {error&&<Notice>{error}</Notice>}
    {!sample||!weather?<p className="help">Selecteer een kaartlocatie of gebruik het kaartmiddelpunt. Open-Meteo ontvangt afgeronde coördinaten.</p>:<>
      {isStale(weather.current)&&<Notice>De huidige modelgegevens zijn verouderd. Vernieuw voor een actueel beeld.</Notice>}
      <section className="card weather-card">
        <div className="card-heading"><Wind size={20}/><h3>{index===0?'Huidig modeltijdvak':'Verwachting'}</h3></div>
        <strong className="weather-speed">{windSpeed(sample.speed,units)}</strong>
        <p>Uit {compass(sample.direction)} ({sample.direction}°) · naar {compass(downwind(sample.direction))} ({downwind(sample.direction)}°)</p>
        <dl className="weather-grid"><div><dt>Windstoten</dt><dd>{windSpeed(sample.gust,units)}</dd></div><div><dt>Temperatuur</dt><dd>{sample.temperature} °C</dd></div><div><dt>Neerslag</dt><dd>{sample.rain} mm</dd></div><div><dt>Luchtvochtigheid</dt><dd>{sample.humidity}%</dd></div></dl>
        <p className="help">{dateTime(sample.at)} · modelgegevens</p>
        {index===0&&weather.hours[0]&&<p className="help">Volgend modeluur: {dateTime(weather.hours[0].at)} · {windSpeed(weather.hours[0].speed,units)} uit {compass(weather.hours[0].direction)}</p>}
      </section>
      <label className="field"><span>Verwachtingstijdlijn</span><input type="range" min="0" max={samples.length-1} value={index} onChange={e=>setIndex(Number(e.target.value))}/></label>
      <p className="help"><a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · CC BY 4.0 · opgehaald {dateTime(weather.received)}</p>
    </>}
    <WeatherHistoryPanel key={position.map(value=>value.toFixed(3)).join(',')} position={position} available={wind.available} units={units}/>
  </>
}
