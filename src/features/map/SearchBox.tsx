import {Crosshair,Search,X} from 'lucide-react'
import {useEffect,useId,useRef,useState} from 'react'
import {parseCoordinate} from '../geometry'
import {lookupPlace,searchPlaces,suggestPlaces,type Place,type Suggestion} from '../../services/sources'
import {message} from '../../services/network'
import {recordSource} from '../../services/sourceStatus'
import {searchTerrain} from '../../services/terrainManagement'
const terrainTerm=(text:string)=>/^beheerder\s*:\s*(.*)$/i.exec(text)?.[1]
export function SearchBox({onPlace,offline,onLocate}:{onPlace:(p:Place)=>void;offline:boolean;onLocate:()=>void}){
  const [term,setTerm]=useState('')
  const [items,setItems]=useState<(Place|Suggestion)[]>([])
  const [active,setActive]=useState(-1)
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const controller=useRef<AbortController|null>(null)
  const debounce=useRef<ReturnType<typeof setTimeout>|undefined>(undefined)
  const listId=useId()
  function stop(){clearTimeout(debounce.current);controller.current?.abort()}
  useEffect(()=>()=>{clearTimeout(debounce.current);controller.current?.abort()},[])
  const clear=()=>{stop();setItems([]);setActive(-1);setError('');setBusy(false)}
  const choose=(p:Place)=>{clear();setTerm(p.label);onPlace(p)}
  async function load<T>(get:(signal:AbortSignal)=>Promise<T>, done:(data:T)=>void,provider='PDOK'){
    const request=new AbortController()
    const startedAt=Date.now()
    controller.current=request
    setBusy(true)
    try{
      const result=await get(request.signal)
      if(!request.signal.aborted){if(provider==='PDOK')recordSource('address','success',{startedAt});done(result)}
    }catch(error){
      if(!request.signal.aborted){
        if(provider==='PDOK')recordSource('address','failure',{startedAt})
        setError(provider+(provider==='PDOK'?': ':' · ')+message(error))
      }
    }
    finally{if(!request.signal.aborted)setBusy(false)}
  }
  function select(item:Place|Suggestion){
    if('coordinate' in item){choose(item);return}
    clear()
    setTerm(item.label)
    void load(signal=>lookupPlace(item.id,signal),choose)
  }
  function change(value:string){
    clear();setTerm(value)
    const text=value.trim()
    const manager=terrainTerm(text)
    if(manager!==undefined){
      if(!offline&&manager.length>=3)debounce.current=setTimeout(()=>void load(signal=>searchTerrain(manager,signal),setItems,'Provincie Utrecht – SNL'),350)
      return
    }
    if(offline||text.length<3||!/\p{L}/u.test(text)&&!/\d{4}/.test(text))return
    try{if(parseCoordinate(text)||/^(rd|wgs84|gps)\b/i.test(text))return}catch{return}
    debounce.current=setTimeout(()=>void load(signal=>suggestPlaces(text,signal),setItems),300)
  }
  return <div className="search-wrap" onBlur={e=>{if(!e.currentTarget.contains(e.relatedTarget))clear()}}>
    <form className="searchbox" role="search" onSubmit={async e=>{
      e.preventDefault()
      if(active>=0&&items[active]){select(items[active]);return}
      clear()
      try{
        const text=term.trim()
        if(!text)return
        const manager=terrainTerm(text)
        if(manager!==undefined){
          if(offline){setError('Terreinbeheerders zoeken vereist verbinding.');return}
          if(manager.length<3){setError('Vul na beheerder: minstens drie tekens in.');return}
          await load(signal=>searchTerrain(manager,signal),matches=>{
            setItems(matches);setError(matches.length?'':'Geen terreinbeheerder gevonden in de SNL-bron.')
          },'Provincie Utrecht – SNL')
          return
        }
        const point=parseCoordinate(text)
        if(point){choose({label:text,coordinate:point});return}
        if(offline){setError('Adreszoeken vereist verbinding. Coördinaten invoeren kan offline.');return}
        if(text.length<3){setError('Vul minstens drie tekens in.');return}
        await load(signal=>searchPlaces(text,signal),matches=>{
          setItems(matches);setError(matches.length?'':'Geen locaties gevonden in de respons van PDOK.')
        })
      }catch(e){setError(message(e))}
    }}>
      <Search size={19}/>
      <input role="combobox" aria-expanded={items.length>0} aria-autocomplete="list" aria-controls={items.length?listId:undefined}
        aria-activedescendant={active>=0?listId+'-'+active:undefined} autoComplete="off"
        aria-label="Zoek adres, postcode of coördinaten" placeholder="Zoek adres, postcode of coördinaten" value={term} maxLength={150} onChange={e=>change(e.target.value)}
        onKeyDown={e=>{
          if(e.key==='Escape')clear()
          if(items.length&&(e.key==='ArrowDown'||e.key==='ArrowUp')){
            e.preventDefault()
            const step=e.key==='ArrowDown'?1:-1
            setActive(i=>i<0?(step===1?0:items.length-1):(i+step+items.length)%items.length)
          }
        }}/>
      {term&&<button type="button" aria-label="Zoekopdracht wissen" onClick={()=>{clear();setTerm('')}}><X size={15}/></button>}
      <button type="submit" className="search-submit">Zoeken</button>
      <button type="button" className="search-gps" title="Gebruik locatie van dit apparaat" aria-label="Huidige GPS-locatie" onClick={()=>{clear();onLocate()}}><Crosshair size={20}/></button>
    </form>
    {(busy||error||items.length>0)&&<div className="search-results">
      {busy&&<p role="status">Locaties zoeken…</p>}
      {error&&<p role="status">{error}</p>}
      {items.length>0&&<div role="listbox" aria-label="Gevonden locaties" id={listId}>
        {items.map((p,i)=><button role="option" aria-selected={active===i} id={listId+'-'+i} key={i} onPointerDown={e=>e.preventDefault()} onClick={()=>select(p)}>{p.label}</button>)}
      </div>}
    </div>}
  </div>
}
