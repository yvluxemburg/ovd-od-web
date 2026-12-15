import {X} from 'lucide-react'
import {defaults,type Coordinate} from '../../config'
import {sameMapObject,type IncidentMapObject,type MapObjectSelection} from '../incidents/incidentMapObjects'
import type {ObjectGroup,ObjectSource} from './objectInfo'
import {PlanningPanel} from '../planning/PlanningPanel'
import type {PlanningReading} from '../planning/location'

export type MapObjectTarget={number:string;objects:IncidentMapObject[];full:boolean;save:(object:MapObjectSelection)=>void;
  savePlanning?:(reading:PlanningReading,snapshotId?:string)=>void;planningFull?:boolean;snapshots?:{id:string;label:string}[]}
function canKeep(source:ObjectSource){
  return defaults.layers.some(layer=>layer.id===source.id&&layer.url===source.url&&layer.layer===source.layer&&layer.protocol===source.protocol)
}

export function MapObjectCard({groups,busy,position,observedAt,target,close,planning,planningBusy}:{
  groups:ObjectGroup[];busy:boolean;position:Coordinate;observedAt:string;target?:MapObjectTarget;close:()=>void;
  planning?:PlanningReading;planningBusy?:boolean;
}){
  return <section className="vehicle-card map-object-card" aria-label="Kaartobjecten">
    <header>
      <strong>Kaartobjecten op dit punt</strong>
      <button className="plain" aria-label="Kaartobjecten sluiten" onClick={close}><X size={17}/></button>
    </header>
    {busy&&<p role="status">Kaartbronnen bevragen…</p>}
    {(planning||planningBusy)&&<PlanningPanel reading={planning} position={position} busy={planningBusy}
      save={target?.savePlanning} full={target?.planningFull} attach={target?.snapshots}/>}
    {groups.filter(group=>group.state!=='empty').map((group,index)=><section className="map-object-group" key={group.source.id+'-'+index}>
      <h3>{group.source.name}</h3>
      {group.source.credit&&<small>Bron · {group.source.credit}</small>}
      {group.source.sourcePage&&<p><a href={group.source.sourcePage} rel="noreferrer" target="_blank">Bekijk bronregistratie</a></p>}
      {group.message&&<p className="help">{group.message}</p>}
      {group.state==='failure'&&<p>Objectinformatie van deze laag is niet beschikbaar.</p>}
      {group.state==='partial'&&<p className="help">Een deel van de objecten wordt getoond. Zoom in voor een gerichtere selectie.</p>}
      {group.objects.map((object,objectIndex)=>{
        const {id,name,credit}=group.source
        const selection={source:{id,name,credit},object,position,observedAt}
        const canSave=target&&object.fields.length>0&&canKeep(group.source)
        const saved=canSave&&target.objects.some(item=>sameMapObject(item,selection))
        return <article key={objectIndex}>
          {object.title!==group.source.name&&<h4>{object.title}</h4>}
          {object.fields.length?<dl>{object.fields.map((field,fieldIndex)=><div key={fieldIndex}>
            <dt>{field.label}</dt><dd>{field.value}</dd>
          </div>)}</dl>:<p>De bron levert bij dit object geen leesbare kenmerken.</p>}
          {canSave&&(saved?<small>Vastgelegd bij incident {target.number}.</small>:
            target.full?<small>Dit incident bevat het maximum aantal kaartobjecten.</small>:
              <button onClick={()=>target.save(selection)}>Bewaar bij incident {target.number}</button>)}
        </article>
      })}
      {group.source.sourceNote&&<p className="help">{group.source.sourceNote}</p>}
    </section>)}
  </section>
}
