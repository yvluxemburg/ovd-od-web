import {ArrowLeft,ExternalLink} from 'lucide-react'
import {useState} from 'react'
import {Empty,Field,Notice} from '../../components/common'
import {findLegalTopics,legalCategories,legalLink,legalReviewStatus} from './knowledgeCatalog'

const date=(value:string)=>value.split('-').reverse().join('-')

export default function LegalKnowledgePanel({offline,now,back}:{offline:boolean;now:number;back:()=>void}){
  const [query,setQuery]=useState('')
  const [category,setCategory]=useState('')
  const results=findLegalTopics(query,category)
  return <section className="form-stack">
    <button className="plain back" onClick={back}><ArrowLeft size={17}/> Terug</button>
    <Notice>Gebruik deze kennisbank als vindwijzer. Controleer bij de officiële bron welke tekst geldt op de gewenste peildatum en voor de activiteit en locatie.</Notice>
    {offline&&<Notice>De kennisbank is offline leesbaar. Voor de officiële brontekst is internet nodig.</Notice>}
    <div className="card form-stack">
      <Field label="Zoek in de kennisbank"><input type="search" value={query} maxLength={120} onChange={event=>setQuery(event.target.value)}
        placeholder="Bijvoorbeeld monsterneming, 5:18 of bevoegd gezag"/></Field>
      <Field label="Onderwerp"><select value={category} onChange={event=>setCategory(event.target.value)}>
        <option value="">Alle onderwerpen</option>
        {legalCategories.map(item=><option key={item}>{item}</option>)}
      </select></Field>
    </div>
    <small className="help" role="status">{results.length} {results.length===1?'onderwerp':'onderwerpen'}</small>
    {!results.length&&<Empty>Geen onderwerpen gevonden. Probeer een andere zoekterm of kies Alle onderwerpen.</Empty>}
    {results.map(item=><details key={item.id} className="card legal-topic" open={results.length===1||undefined}>
      <summary><strong>{item.title}</strong><small>{item.category}</small></summary>
      <p>{item.summary}</p>
      <p className="help">{item.attention}</p>
      <ul className="legal-links">
        {item.references.map(reference=>{
          const source=legalLink(reference)
          if(!source)return null
          const review=legalReviewStatus(source.verifiedOn,now)
          return <li key={source.href}>
            <a href={source.href} target="_blank" rel="noreferrer">{source.label}{source.note?' · '+source.note:''} <ExternalLink size={14} aria-hidden="true"/></a>
            <small>{source.publisher} · {review==='unchecked'?'Verificatie onbekend':'Gecontroleerd op '+date(source.verifiedOn)}</small>
            {source.versionFrom&&<small>Versie bij controle geldig vanaf {date(source.versionFrom)}</small>}
            {review==='review'&&<small className="notice">Bron opnieuw controleren. De laatste controle is minstens 90 dagen geleden.</small>}
          </li>
        })}
      </ul>
    </details>)}
  </section>
}
