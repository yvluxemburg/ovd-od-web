import {X} from 'lucide-react'
import type {ObjectGroup} from './objectInfo'

export function MapObjectCard({groups,busy,close}:{groups:ObjectGroup[];busy:boolean;close:()=>void}){
  return <section className="vehicle-card map-object-card" aria-label="Kaartobjecten">
    <header>
      <strong>Kaartobjecten op dit punt</strong>
      <button className="plain" aria-label="Kaartobjecten sluiten" onClick={close}><X size={17}/></button>
    </header>
    {busy&&<p role="status">Kaartbronnen bevragen…</p>}
    {groups.filter(group=>group.state!=='empty').map((group,index)=><section className="map-object-group" key={group.source.id+'-'+index}>
      <h3>{group.source.name}</h3>
      {group.source.credit&&<small>Bron · {group.source.credit}</small>}
      {group.state==='failure'&&<p>Objectinformatie van deze laag is niet beschikbaar.</p>}
      {group.state==='partial'&&<p className="help">Een deel van de objecten wordt getoond. Zoom in voor een gerichtere selectie.</p>}
      {group.objects.map((object,objectIndex)=><article key={objectIndex}>
        {object.title!==group.source.name&&<h4>{object.title}</h4>}
        {object.fields.length?<dl>{object.fields.map((field,fieldIndex)=><div key={fieldIndex}>
          <dt>{field.label}</dt><dd>{field.value}</dd>
        </div>)}</dl>:<p>De bron levert bij dit object geen leesbare kenmerken.</p>}
      </article>)}
      {group.source.sourceNote&&<p className="help">{group.source.sourceNote}</p>}
    </section>)}
  </section>
}
