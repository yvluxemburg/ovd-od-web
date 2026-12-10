import {House,X} from 'lucide-react'
import {useEffect,useState} from 'react'
import {asbestosCredit,asbestosDetails,asbestosMetadata,asbestosNote,roofCategory} from '../../services/asbestos'

export type RoofSelection={id:number;category:unknown}

export function AsbestosRoofCard({roof,close}:{roof:RoofSelection;close:()=>void}){
  const [details,setDetails]=useState<Awaited<ReturnType<typeof asbestosDetails>>>()
  const [error,setError]=useState(false)
  useEffect(()=>{
    const request=new AbortController()
    void asbestosDetails(roof.id,request.signal).then(result=>{
      if(!request.signal.aborted)setDetails(result)
    }).catch(()=>{if(!request.signal.aborted)setError(true)})
    return ()=>request.abort()
  },[roof.id])
  const category=roofCategory(roof.category)
  return <section className="vehicle-card environment-object-card" aria-label="Dakgegevens ODU" aria-live="polite">
    <header><House size={19}/><strong>Dakgegevens ODU</strong>
      <button className="plain" aria-label="Dakgegevens sluiten" onClick={close}><X size={17}/></button>
    </header>
    <dl className="environment-object-data">
      <div><dt>Dakcategorie</dt><dd className="roof-status"><span aria-hidden="true" style={{backgroundColor:category.color}}/>{category.label}</dd></div>
      {details?.address&&<div><dt>Adres</dt><dd>{details.address}</dd></div>}
      {details?.place&&<div><dt>Postcode en plaats</dt><dd>{details.place}</dd></div>}
      {details?.municipality&&<div><dt>Gemeente</dt><dd>{details.municipality}</dd></div>}
    </dl>
    {!details&&<p>{error?'De adresgegevens zijn tijdelijk onbereikbaar.':'Adresgegevens laden…'}</p>}
    <p>{asbestosNote}</p>
    <small><a href={asbestosMetadata} target="_blank" rel="noreferrer">{asbestosCredit}</a></small>
  </section>
}
