import {Search,X} from 'lucide-react'
import {useEffect,useRef,useState} from 'react'
import {parseCoordinate} from '../geometry'
import {searchPlaces,type Place} from '../../services/sources'
import {message} from '../../services/network'
export function SearchBox({onPlace,offline}:{onPlace:(p:Place)=>void;offline:boolean}){
  const [term,setTerm]=useState('')
  const [items,setItems]=useState<Place[]>([])
  const [error,setError]=useState('')
  const [busy,setBusy]=useState(false)
  const controller=useRef<AbortController|null>(null)
  useEffect(()=>()=>controller.current?.abort(),[])
  const clear=()=>{controller.current?.abort();setItems([]);setError('');setBusy(false)}
  const choose=(p:Place)=>{clear();setTerm(p.label);onPlace(p)}
  return <div className="search-wrap">
    <form className="searchbox" role="search" onSubmit={async e=>{
      e.preventDefault();clear()
      try{
        const text=term.trim()
        if(!text)return
        const point=parseCoordinate(text)
        if(point){choose({label:text,coordinate:point});return}
        if(offline){setError('Adreszoeken vereist verbinding. Coördinaten invoeren kan offline.');return}
        if(text.length<3){setError('Vul minstens drie tekens in.');return}
        const request=new AbortController();controller.current=request;setBusy(true)
        try{
          const matches=await searchPlaces(text,request.signal)
          if(request.signal.aborted)return
          setItems(matches);setError(matches.length?'':'Geen locaties gevonden in de respons van PDOK.')
        }catch(e){if(!request.signal.aborted)setError('PDOK onbereikbaar. '+message(e))}
        finally{if(!request.signal.aborted)setBusy(false)}
      }catch(e){setError(message(e))}
    }}>
      <Search size={19}/>
      <input aria-label="Zoek adres, postcode of coördinaten" placeholder="Zoek adres, postcode of coördinaten" value={term} maxLength={150} onChange={e=>{clear();setTerm(e.target.value)}}
        onKeyDown={e=>{if(e.key==='Escape')clear()}}/>
      {term&&<button type="button" aria-label="Zoekopdracht wissen" onClick={()=>{clear();setTerm('')}}><X size={15}/></button>}
      <button type="submit" className="search-submit">{busy?'Laden…':'Zoeken'}</button>
    </form>
    {(busy||error||items.length>0)&&<div className="search-results" aria-live="polite">
      {busy&&<p>Locaties zoeken… <button onClick={clear}>Annuleren</button></p>}
      {error&&<p>{error}</p>}
      {items.map((p,i)=><button key={i} onClick={()=>choose(p)}>{p.label}</button>)}
    </div>}
  </div>
}
