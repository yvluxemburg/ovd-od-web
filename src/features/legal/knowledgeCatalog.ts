import catalog from './knowledgeCatalog.json'

type LegalSource={label:string;publisher:string;url:string;verifiedOn:string;versionFrom?:string}
type Reference={source:string;anchor?:string;note?:string}
type LegalTopic={id:string;title:string;category:string;summary:string;attention:string;tags:string[];references:Reference[]}
export const legalSources:Readonly<Record<string,LegalSource>>=catalog.sources
export const legalTopics:readonly LegalTopic[]=catalog.entries
export const legalCategories=[...new Set(legalTopics.map(topic=>topic.category))]

const officialHosts=new Map([
  ['wetten.overheid.nl','Wetten.overheid.nl'],['iplo.nl','Informatiepunt Leefomgeving'],
  ['omgevingswet.overheid.nl','Omgevingsloket'],['www.rijksoverheid.nl','Rijksoverheid'],
])

export function legalLink(reference:Reference){
  if(!Object.hasOwn(legalSources,reference.source))return null
  const source=legalSources[reference.source]
  try{
    const url=new URL(source.url)
    if(url.protocol!=='https:'||url.port||url.username||url.password||officialHosts.get(url.hostname)!==source.publisher)return null
    if(reference.anchor)url.hash=reference.anchor
    return {...source,href:url.href,note:reference.note}
  }catch{return null}
}

const searchable=(text:string)=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^a-z0-9:.]+/g,' ').trim()
export function findLegalTopics(query:string,category:string){
  const terms=searchable(query).split(/\s+/).filter(Boolean)
  return legalTopics.filter(topic=>{
    if(category&&category!==topic.category)return false
    const haystack=searchable([topic.title,topic.summary,topic.category,...topic.tags,
      ...topic.references.flatMap(reference=>[legalSources[reference.source]?.label,reference.note])].join(' '))
    return terms.every(term=>haystack.includes(term))
  })
}

const day=86_400_000
export function legalReviewStatus(verification:string,now:number){
  const verified=Date.parse(verification+'T00:00:00Z')
  if(!Number.isFinite(verified)||verified>Math.floor(now/day)*day)return 'unchecked'
  return now-verified>=90*day?'review':'checked'
}
