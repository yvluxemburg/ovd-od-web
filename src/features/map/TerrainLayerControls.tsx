import {useEffect,useState} from 'react'
import {loadTerrainLegend,terrainColor,type TerrainFilters} from '../../services/terrainManagement'

export function TerrainLayerControls({value,change,offline}:{value?:TerrainFilters;change:(filters:TerrainFilters)=>void;offline:boolean}){
  const [legend,setLegend]=useState<Awaited<ReturnType<typeof loadTerrainLegend>>>([])
  const [error,setError]=useState(false)
  const filters=value??{managers:[],activeOnly:false}
  useEffect(()=>{
    if(offline)return
    const control=new AbortController()
    void loadTerrainLegend(control.signal).then(result=>{
      if(!control.signal.aborted){setLegend(result);setError(false)}
    }).catch(()=>{if(!control.signal.aborted)setError(true)})
    return ()=>control.abort()
  },[offline])
  const entries=[...new Map([...filters.managers.map(name=>({name,color:undefined})),...legend].map(item=>[item.name,item])).values()]
  return <div className="form-stack">
    <p className="help">Geregistreerde SNL-beheergebieden in Utrecht. Zoek in de adresbalk met <strong>beheerder:</strong> gevolgd door (een deel van) de naam of de geregistreerde landgoednaam.</p>
    <label>Overeenkomsten <select aria-label="Geldigheid beheerovereenkomsten" value={filters.activeOnly?'active':'all'}
      onChange={event=>change({...filters,activeOnly:event.target.value==='active'})}>
      <option value="all">Alle beschikbare overeenkomsten</option><option value="active">Alleen aantoonbaar actief</option>
    </select></label>
    <details>
      <summary>Legenda en beheerdersfilter{filters.managers.length?' · '+filters.managers.length+' geselecteerd':''}</summary>
      <p className="help">Zonder selectie zijn alle beheerders zichtbaar. De filters gelden voor de kaart en kaartklik.</p>
      {error&&<p role="status">Legenda tijdelijk niet beschikbaar. De kaart gebruikt herkenbare vervangende kleuren.</p>}
      {offline&&!entries.length&&<p role="status">Legenda vereist een verbinding.</p>}
      {!!filters.managers.length&&<button onClick={()=>change({...filters,managers:[]})}>Toon alle beheerders</button>}
      <ul className="roof-legend" aria-label="Legenda terreinbeheerders">{entries.map(({name,color})=><li key={name}>
        <label><input type="checkbox" checked={filters.managers.includes(name)} onChange={event=>change({...filters,managers:event.target.checked?
          [...filters.managers,name]:filters.managers.filter(item=>item!==name)})}/>
        <span aria-hidden="true" style={{display:'inline-block',backgroundColor:color??terrainColor(name)}}/> {name}</label>
      </li>)}</ul>
    </details>
  </div>
}
