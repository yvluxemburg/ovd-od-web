import {namespaces} from '../environment'

const storageKey=namespaces.push
const configuredUrl=import.meta.env.VITE_PUSH_URL
export const pushApi=(()=>{
  if(typeof configuredUrl!=='string'||!configuredUrl)return null
  try{
    const url=new URL(configuredUrl)
    if(url.protocol==='https:'||(url.protocol==='http:'&&['127.0.0.1','localhost'].includes(url.hostname)))return url.origin
  }catch{return null}
  return null
})()
export const pushToken=()=>localStorage.getItem(storageKey)
export const setPushToken=(token:string)=>localStorage.setItem(storageKey,token)
export const forgetPushToken=()=>localStorage.removeItem(storageKey)
export const createPushToken=()=>btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
export const decodePushKey=(value:string)=>Uint8Array.from(atob(value.replaceAll('-','+').replaceAll('_','/')),character=>character.charCodeAt(0))

export async function pushRequest<T>(path:string,body?:Record<string,unknown>,signal?:AbortSignal):Promise<T>{
  if(!pushApi)throw Error('De pushdienst is nog niet aangesloten.')
  const timeout=AbortSignal.timeout(9000)
  const response=await fetch(pushApi+path,{signal:signal?AbortSignal.any([signal,timeout]):timeout,credentials:'omit',
    ...(body?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}:{})})
  const data=await response.json()
  if(!response.ok)throw Error(typeof data.error==='string'?data.error:'De pushdienst is tijdelijk onbereikbaar.')
  return data as T
}

export async function unregisterPush(){
  const token=pushToken()
  const registration='serviceWorker' in navigator?await navigator.serviceWorker.getRegistration():undefined
  const subscription=await registration?.pushManager?.getSubscription()
  if(subscription)await subscription.unsubscribe()
  if(token&&pushApi)await pushRequest('/unregister',{token})
  forgetPushToken()
}
