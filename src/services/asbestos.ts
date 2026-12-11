import {fetchBounded,query} from './network'
import {observeSource} from './sourceStatus'

export const asbestosLayerId='odu-asbestos-roofs'
export const asbestosService='https://geo.odu.nl/arcgis/rest/services/Hosted/Asbest/FeatureServer/0'
export const asbestosMetadata='https://geo.odu.nl/portal/home/item.html?id=bd1f9011a1904859a7e96e21e9907801'
export const asbestosCredit='Provincie Utrecht · Omgevingsdienst Utrecht'
export const asbestosNote='Kaartinventarisatie. Alleen onderzoek ter plaatse kan bevestigen of een dak asbest bevat.'
export const roofCategories=[
  {label:'Gesaneerd / niet verdacht',color:'#70a800'},
  {label:'Asbestverdacht',color:'#ffff00'},
  {label:'Niet beoordeeld op luchtfoto',color:'#ffaa00'},
  {label:'Niet verdacht (leisteen)',color:'#0084a8'},
  {label:'Categorie onbekend',color:'#828282'},
] as const
export function roofCategory(value:unknown){
  const index=typeof value==='number'?value:typeof value==='string'&&value.trim()?Number(value.replace(',','.')):NaN
  return roofCategories[index]??roofCategories[4]
}

export async function asbestosDetails(id:number,signal:AbortSignal){
  const url=query(asbestosService+'/query',{
    f:'json',objectIds:id,outFields:'straatnaam,huisnumm,huisletter,toevoeging,postcode,plaats,gemeente',returnGeometry:'false',
  })
  const fields=await observeSource('inspect:'+asbestosLayerId,signal,async()=>{
    const data=JSON.parse(await fetchBounded(url,signal,16_000,0))
    if(!Array.isArray(data?.features)||data.features.length>0&&(!data.features[0]?.attributes||typeof data.features[0].attributes!=='object')){
      throw Error('Geen gegevens voor dit dak ontvangen.')
    }
    return data.features[0]?.attributes as Record<string,unknown>|undefined
  },result=>result?'success':'empty')
  if(!fields)throw Error('Geen gegevens voor dit dak ontvangen.')
  const field=(name:string)=>['string','number'].includes(typeof fields[name])?String(fields[name]).trim():''
  const number=field('huisnumm')+field('huisletter')
  return {
    address:[field('straatnaam'),[number,field('toevoeging')].filter(Boolean).join(' ')].filter(Boolean).join(' '),
    place:[field('postcode'),field('plaats')].filter(Boolean).join(' '),
    municipality:field('gemeente'),
  }
}
