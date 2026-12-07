import type {ReactNode} from 'react'
export function Field({label,children}:{label:string;children:ReactNode}){return <label className="field"><span>{label}</span>{children}</label>}
export function Empty({children}:{children:ReactNode}){return <p className="empty">{children}</p>}
export function Notice({children}:{children:ReactNode}){return <div className="notice">{children}</div>}
export function ActionRow({children}:{children:ReactNode}){return <div className="action-row">{children}</div>}
export function Checklist({steps,checked,onChange}:{steps:string[];checked:string[];onChange:(v:string[])=>void}){
  if(!steps.length)return null
  return <section className="card"><h3>Checklist</h3>{steps.map((step,i)=><label className="check-line" key={i}>
    <input type="checkbox" checked={checked.includes(step)} onChange={e=>onChange(e.target.checked?[...checked,step]:checked.filter(s=>s!==step))}/>{step}</label>)}</section>
}
