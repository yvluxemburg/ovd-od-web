export class ResponseTooLarge extends Error {
  constructor(){super('De bron levert te veel gegevens.')}
}
export class HttpResponseError extends Error {
  constructor(readonly status:number){super('Bron gaf HTTP '+status+'.')}
}
export async function fetchBounded(url:string, signal?:AbortSignal, limit=2_000_000, retries=1){
  for(let attempt=0;;attempt++){
    signal?.throwIfAborted()
    const timeout=AbortSignal.timeout(9000)
    try{
      const response=await fetch(url,{signal:signal?AbortSignal.any([signal,timeout]):timeout,credentials:'omit',referrerPolicy:'no-referrer'})
      if(!response.ok) {
        if(response.status>=500 || response.status===429) throw new TypeError('Bron tijdelijk onbereikbaar (HTTP '+response.status+').')
        throw new HttpResponseError(response.status)
      }
      if(Number(response.headers.get('content-length'))>limit) { void response.body?.cancel(); throw new ResponseTooLarge() }
      const reader=response.body?.getReader()
      if(!reader) throw Error('De bron retourneert geen inhoud.')
      const decoder=new TextDecoder()
      let size=0, output=''
      try {
        for(;;){
          const {done,value}=await reader.read()
          if(done) return output+decoder.decode()
          size+=value.length
          if(size>limit){void reader.cancel();throw new ResponseTooLarge()}
          output+=decoder.decode(value,{stream:true})
        }
      } finally { reader.releaseLock() }
    } catch(error){
      if(signal?.aborted || attempt>=retries || !(error instanceof TypeError || timeout.aborted)) throw error
      await new Promise(resolve=>setTimeout(resolve,300))
    }
  }
}
export async function json<T>(url:string,signal?:AbortSignal){return JSON.parse(await fetchBounded(url,signal)) as T}
export function query(url:string,args:Record<string,string|number>){
  const u=new URL(url)
  Object.entries(args).forEach(([key,value])=>u.searchParams.set(key,String(value)))
  return u.href
}
export function message(e:unknown){return e instanceof Error ? e.message : 'Onbekende bronfout'}
