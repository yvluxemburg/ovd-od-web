import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import {version} from './package.json'
import {resolveBuild} from './src/buildTargets'
const runtime=globalThis as typeof globalThis & {process?:{env:Record<string,string|undefined>}}
const {target,info}=resolveBuild(runtime.process?.env??{},version)
const icons=[192,512].map(size=>({src:'icons/'+target.icon+'-'+size+'.png',sizes:size+'x'+size,type:'image/png',purpose:size===512?'any maskable':'any'}))
const manifest=JSON.stringify({
  id:target.manifestId,name:target.name,short_name:target.shortName,description:'Operationele omgevingskaart en incidentregistratie',
  lang:'nl',start_url:'./',scope:'./',display:'standalone',background_color:'#142b3e',theme_color:'#12283a',icons,
})
export default defineConfig(({command})=>({
  base: command==='build'&&info.environment==='production'?target.basePath:'./',
  define:{__OVD_BUILD__:JSON.stringify(info)},
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('/node_modules/')) return
          if (/\/node_modules\/(react|react-dom|scheduler)\//.test(id)) return 'react'
          if (/\/node_modules\/(ol|rbush|quickselect|pbf|earcut)\//.test(id)) return 'openlayers'
          if (/\/node_modules\/(proj4|mgrs|wkt-parser)\//.test(id)) return 'projection'
        },
      },
    },
  },
  plugins: [react(), {
    name: 'offline-shell',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest',(_request,response)=>{
        response.setHeader('Content-Type','application/manifest+json')
        response.end(manifest)
      })
    },
    transformIndexHtml(html) {
      return html.replace('<title>OvD-OD 2.0</title>','<title>'+target.name+'</title>')
    },
    async generateBundle(_, bundle) {
      const assets = ['./', './index.html', './manifest.webmanifest', './build-info.json', './icons/app.svg', ...icons.map(icon=>'./'+icon.src), ...Object.keys(bundle).map(name => './' + name)]
      const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify({info,assets})))
      const key = target.cachePrefix+Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('').slice(0,24)
      this.emitFile({type:'asset',fileName:'build-info.json',source:JSON.stringify({...info,serviceWorker:key})+'\n'})
      this.emitFile({type:'asset',fileName:'manifest.webmanifest',source:manifest})
      this.emitFile({ type:'asset', fileName:'sw.js', source:`
        const KEY = ${JSON.stringify(key)}
        const assets = ${JSON.stringify(assets)}
        self.addEventListener('install', event => event.waitUntil(caches.open(KEY).then(cache => cache.addAll(assets))))
        self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith(${JSON.stringify(target.cachePrefix)}) && key !== KEY).map(key => caches.delete(key)))).then(() => self.clients.claim())))
        self.addEventListener('fetch', event => {
          if (event.request.method !== 'GET') return
          const scope = new URL(self.registration.scope)
          const url = new URL(event.request.url)
          const appNavigation = event.request.mode === 'navigate' && url.origin === scope.origin && url.pathname === scope.pathname
          if (!appNavigation && !assets.some(path => new URL(path, scope).href === url.href)) return
          event.respondWith(caches.open(KEY).then(async cache => await cache.match(appNavigation ? scope.href : event.request) || fetch(event.request)))
        })
        self.addEventListener('push', event => {
          let data
          try { data = event.data?.json() } catch { return }
          if (!data || typeof data.title !== 'string' || typeof data.body !== 'string') return
          const id = typeof data.alertId === 'string' && /^[a-zA-Z0-9-]{1,80}$/.test(data.alertId) ? data.alertId : ''
          let source
          try {
            const url = new URL(data.sourceUrl)
            if (url.origin === 'https://zwaailicht.nl' && !url.pathname.startsWith('/api/')) source = url.href
          } catch {}
          event.waitUntil(self.registration.showNotification(data.title.slice(0,120), {
            body: data.body.slice(0,180), tag: typeof data.tag === 'string' ? data.tag.slice(0,120) : 'ovd-od',
            icon: new URL(${JSON.stringify(icons[0].src)}, self.registration.scope).href,
            data: { id, source }, actions: source ? [{action:'bron', title:'Open bron'}] : [],
          }))
        })
        self.addEventListener('notificationclick', event => {
          event.notification.close()
          const target = new URL('./', self.registration.scope)
          const data = event.notification.data
          if (event.action === 'bron' && data?.source) {
            const source = new URL(data.source)
            if (source.origin === 'https://zwaailicht.nl') {
              event.waitUntil(clients.openWindow(source.href))
              return
            }
          }
          if (data?.id && /^[a-zA-Z0-9-]{1,80}$/.test(data.id)) target.searchParams.set('p2000', data.id)
          event.waitUntil((async () => {
            const windows = await clients.matchAll({type:'window', includeUncontrolled:true})
            const existing = windows.find(client => client.url.startsWith(self.registration.scope))
            if (existing) {
              try {
                const current = await existing.navigate(target.href)
                if (current) { await current.focus(); return }
              } catch {}
            }
            await clients.openWindow(target.href)
          })())
        })
      ` })
    },
  }],
}))
