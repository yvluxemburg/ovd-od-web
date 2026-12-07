const wms='?SERVICE=WMS&REQUEST=GetCapabilities'
const wmts='?SERVICE=WMTS&REQUEST=GetCapabilities'
const wmtsEndpoints=['kadaster/brt-achtergrondkaart/wmts/v2_0','hwh/luchtfotorgb/wmts/v1_0']
const wmsEndpoints=['kadaster/bag/wms/v2_0','kadaster/brk-kadastrale-kaart/wms/v5_0','kadaster/brk-bestuurlijke-gebieden/wms/v1_0','rvo/natura2000/wms/v1_0','provincies/grondwaterbeschermingsgebieden/wms/v1_0','provincies/natuurnetwerk-nederland/wms/v1_0','provincies/stiltegebieden/wms/v1_0','rvo/nationaal-beschermde-gebieden-cdda/wms/v1_0','cbs/gebiedsindelingen/2025/wms/v1_0','ienw/hoofdspoorwegen-omgevingslawaai-geharmoniseerd/wms/v1_0']
const bbox='?f=json&limit=2&bbox=5.1,52.07,5.13,52.10'
const urls=process.argv.length>2?process.argv.slice(2):[...wmtsEndpoints.map(s=>'https://service.pdok.nl/'+s+wmts),...wmsEndpoints.map(s=>'https://service.pdok.nl/'+s+wms),
  ...['lv/bgt/ogc/v1/collections/waterdeel/items','lv/bgt/ogc/v1/collections/wegdeel/items','kadaster/bag/ogc/v2/collections/pand/items'].map(s=>'https://api.pdok.nl/'+s+bbox),
  'https://api.pdok.nl/bzk/locatieserver/search/v3_1/free?q=Utrecht&rows=1',
  'https://api.open-meteo.com/v1/forecast?latitude=52.09&longitude=5.12&current=wind_speed_10m,wind_direction_10m',
  'https://tile.openstreetmap.org/9/263/168.png']
await Promise.all(urls.map(async url=>{
  try{
    const r=await fetch(url,{headers:{Origin:'https://example.github.io','User-Agent':'OvD-OD-source-verification/2.0'},signal:AbortSignal.timeout(13000)})
    const t=r.headers.get('content-type')?.includes('image')?'[image]':await r.text()
    console.log(JSON.stringify({url,status:r.status,cors:r.headers.get('access-control-allow-origin'),
      names:[...new Set([...t.matchAll(/<(?:ows:Identifier|Name)>([^<]+)<\//g)].map(m=>m[1]))].slice(0,40),sample:t.slice(0,130)}))
  }catch(e){console.log(JSON.stringify({url,error:String(e),cause:String(e.cause)}))}
}))
