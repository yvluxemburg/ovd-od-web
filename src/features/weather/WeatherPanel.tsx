import {RefreshCw,Wind} from 'lucide-react'
import type {Config} from '../../config'
import {compass,downwind} from '../geometry'
import {isStale,type Weather} from '../../services/sources'
import {dateTime} from '../reports'
import {Notice} from '../../components/common'
export const windSpeed=(speed:number,units:Config['units'])=>units==='imperial'?(speed/1.609344).toFixed(1)+' mph':speed.toFixed(1)+' km/u'
export function WeatherPanel({weather,index,setIndex,refresh,loading,error,units}:{weather:Weather|null;index:number;setIndex:(i:number)=>void;refresh:()=>void;loading:boolean;error:string;units:Config['units']}){
  const samples=weather?[weather.current,...weather.hours]:[]
  const sample=samples[index]??samples[0]
  return <>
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
  </>
}
