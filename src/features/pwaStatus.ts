import {useEffect,useState} from 'react'

export function usePwaStatus(){
  const [state,setState]=useState({ready:false,waiting:false,failed:false})
  useEffect(()=>{
    if(!import.meta.env.PROD||!('serviceWorker' in navigator))return
    const workers=navigator.serviceWorker
    let active=true
    let registration:ServiceWorkerRegistration|undefined
    let installing:ServiceWorker|null=null
    let checkedAt=Date.now()

    const refresh=()=>{
      if(!active||!registration)return
      setState({
        ready:registration.active?.state==='activated',
        waiting:!!registration.waiting&&registration.active?.state==='activated',
        failed:!registration.active&&installing?.state==='redundant',
      })
    }
    const watchInstallation=()=>{
      installing?.removeEventListener('statechange',refresh)
      installing=registration?.installing??null
      installing?.addEventListener('statechange',refresh)
      refresh()
    }
    const checkForUpdate=()=>{
      if(!registration||document.visibilityState!=='visible'||!navigator.onLine||Date.now()-checkedAt<300_000)return
      checkedAt=Date.now()
      void registration.update().catch(()=>{})
    }
    workers.addEventListener('controllerchange',refresh)
    window.addEventListener('online',checkForUpdate)
    document.addEventListener('visibilitychange',checkForUpdate)
    void workers.register('./sw.js').then(entry=>{
      if(!active)return
      registration=entry
      entry.addEventListener('updatefound',watchInstallation)
      watchInstallation()
    }).catch(()=>{if(active)setState({ready:false,waiting:false,failed:true})})
    return ()=>{
      active=false
      registration?.removeEventListener('updatefound',watchInstallation)
      installing?.removeEventListener('statechange',refresh)
      workers.removeEventListener('controllerchange',refresh)
      window.removeEventListener('online',checkForUpdate)
      document.removeEventListener('visibilitychange',checkForUpdate)
    }
  },[])
  return state
}
