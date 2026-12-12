import {appendFile} from 'node:fs/promises'
import {cbsType,cbsWfs,gridKey,populationLayers,reportYear} from '../src/features/population/catalog.ts'

const origin='https://yvluxemburg.github.io'
async function get(url,params={}){
  const uri=new URL(url)
  for(const [key,value] of Object.entries(params))uri.searchParams.set(key,value)
  const start=performance.now()
  const response=await fetch(uri,{headers:{Origin:origin},signal:AbortSignal.timeout(10000)})
  return {response,elapsed:Math.round(performance.now()-start)}
}
const checks=[]
async function check(name,test){
  try{checks.push([name,await test(),true])}
  catch(error){checks.push([name,error instanceof Error?error.message:String(error),false])}
}
function assert(ok,error){if(!ok)throw Error(error)}
function cors(response){
  return ['*',origin].includes(response.headers.get('access-control-allow-origin'))
}
await Promise.all([100,500].flatMap(size=>[
  check('PDOK CBS '+size+' m · WFS '+reportYear,async()=>{
    const {response,elapsed}=await get(cbsWfs(size),{service:'WFS',version:'2.0.0',request:'GetFeature',
      typeNames:cbsType(size),count:1,bbox:'136040,456040,136060,456060,EPSG:28992',outputFormat:'application/json',
      propertyName:[gridKey(size),'aantalInwoners','aantalWoningen','aantalPartHuishoudens'].join(',')})
    assert(response.ok&&cors(response),'HTTP of CORS gewijzigd')
    const first=(await response.json()).features?.[0]
    assert(first?.properties?.[gridKey(size)]&&Object.hasOwn(first.properties,'aantalInwoners'),'CBS-veld of proefvierkant gewijzigd')
    return 'HTTP '+response.status+' · '+elapsed+' ms'
  }),
  check('PDOK CBS '+size+' m · WMS '+reportYear,async()=>{
    const layer=populationLayers.find(item=>item.id==='population-'+size)
    const {response,elapsed}=await get(layer.url,{SERVICE:'WMS',REQUEST:'GetCapabilities',VERSION:'1.3.0'})
    assert(response.ok&&cors(response),'HTTP of CORS gewijzigd')
    const capabilities=await response.text()
    assert(capabilities.includes('<Name>'+layer.layer+'</Name>')&&capabilities.includes('<Name>'+layer.wmsStyle+'</Name>'),'CBS-laag of style gewijzigd')
    return 'HTTP '+response.status+' · '+elapsed+' ms'
  }),
  check('PDOK CBS '+size+' m · nieuw verslagjaar',async()=>{
    const reports=[]
    const current=new Date().getUTCFullYear()
    for(let year=reportYear+1;year<=Math.min(reportYear+3,current);year++){
      const {response}=await get(cbsWfs(size).replace('/'+reportYear+'/','/'+year+'/'),{service:'WFS',request:'GetCapabilities'})
      if(response.status===404){reports.push(year+' niet op deze jaarservice');continue}
      assert(response.ok,'Controle geeft HTTP '+response.status+' voor '+year)
      const body=await response.text()
      assert(body.includes('WFS_Capabilities'),'Ontvangen inhoud voor '+year+' is geen WFS-capaciteitenlijst')
      reports.push(year+' gedetecteerd. Koppel pas na controle van schema, peildatum en CBS-geheimhoudingsregels.')
    }
    return reports.join(' · ')||'Geen volgend kalenderjaar'
  }),
]))
await Promise.all([
  check('PDOK BAG · verblijfsobjecten',async()=>{
    const {response,elapsed}=await get('https://api.pdok.nl/kadaster/bag/ogc/v2/collections/verblijfsobject/items',
      {bbox:'5.11,52.09,5.12,52.10',f:'json',limit:1})
    assert(response.ok&&cors(response),'HTTP of CORS gewijzigd')
    const feature=(await response.json()).features?.[0]
    assert(feature?.geometry?.type==='Point'&&['identificatie','gebruiksdoel','status'].every(key=>Object.hasOwn(feature.properties??{},key)),
      'BAG-veld of puntgeometrie gewijzigd')
    return 'HTTP '+response.status+' · '+elapsed+' ms'
  }),
  check('REV · kwetsbare gebouwen en locaties',async()=>{
    const {response,elapsed}=await get('https://rev-portaal.nl/geoserver/wfs',{service:'WFS',version:'2.0.0',request:'GetFeature',
      typeNames:'rev_public:kgl_public',count:1,bbox:'136100,455500,136500,455900,EPSG:28992',outputFormat:'application/json',
      propertyName:'geometrie,identificatie,id_pand_bag,categorie_kwetsbaarheid,meest_kwetsbare_gebruiksfunctie'})
    assert(response.ok&&cors(response),'HTTP of CORS gewijzigd')
    const feature=(await response.json()).features?.[0]
    assert(!!feature?.geometry?.type&&Object.hasOwn(feature.properties??{},'categorie_kwetsbaarheid'),'REV-veld of geometrie gewijzigd')
    return 'HTTP '+response.status+' · '+elapsed+' ms'
  }),
])
const lines=['| Bron | Resultaat |','| --- | --- |',...checks.sort((a,b)=>a[0].localeCompare(b[0]))
  .map(([name,result,passed])=>'| '+name+' | '+(passed?'':'Mislukt · ')+String(result).replaceAll('|','/')+' |')]
console.log(lines.join('\n'))
if(process.env.GITHUB_STEP_SUMMARY)await appendFile(process.env.GITHUB_STEP_SUMMARY,lines.join('\n')+'\n')
if(checks.some(check=>!check[2]))process.exitCode=1
