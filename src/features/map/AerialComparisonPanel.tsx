import {useState} from 'react'
import {Field,Notice} from '../../components/common'
import {aerialCredit,aerialDefault,aerialPhotos,aerialSourcePage,type AerialPair,type AerialPhoto} from './aerialComparison'

export function AerialComparisonPanel({active,offline,start,stop}:{active:AerialPair|null;offline:boolean;start:(pair:AerialPair)=>void;stop:()=>void}){
  const [pair,setPair]=useState<AerialPair>(active??aerialDefault)
  const select=(side:keyof AerialPair,label:string)=><Field label={label}>
    <select value={pair[side]} onChange={event=>setPair(previous=>({...previous,[side]:event.target.value as AerialPhoto}))}>
      {Object.entries(aerialPhotos).map(([id,photo])=><option key={id} value={id}>{photo.label} · {photo.depth}</option>)}
    </select>
  </Field>
  return <section className="card form-stack" aria-label="Luchtfoto’s vergelijken">
    {select('left','Luchtfoto links')}
    {select('right','Luchtfoto rechts')}
    <p className="help">Verschuif de scheidslijn op de kaart. Jaargangen kunnen verschillen in opnamedatum en resolutie.</p>
    {offline&&<Notice>Voor het laden van luchtfoto’s is internet nodig.</Notice>}
    <button className="primary" disabled={offline||pair.left===pair.right} onClick={()=>start(pair)}>
      {active?'Vergelijking bijwerken':'Vergelijken op de kaart'}
    </button>
    {active&&<button onClick={stop}>Vergelijking stoppen</button>}
    <a href={aerialSourcePage} target="_blank" rel="noreferrer">{aerialCredit}</a>
  </section>
}
