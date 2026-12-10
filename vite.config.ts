import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({
  base: './',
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
    generateBundle(_, bundle) {
      const assets = ['./', './index.html', './manifest.webmanifest', './icons/app.svg', './icons/app-192.png', './icons/app-512.png', ...Object.keys(bundle).map(name => './' + name)]
      const key = 'ovd-od-' + assets.join('|').replace(/[^a-zA-Z0-9]/g, '')
      this.emitFile({ type:'asset', fileName:'sw.js', source:`
        const KEY = ${JSON.stringify(key)}
        const assets = ${JSON.stringify(assets)}
        self.addEventListener('install', event => event.waitUntil(caches.open(KEY).then(cache => cache.addAll(assets))))
        self.addEventListener('activate', event => event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(key => key.startsWith('ovd-od-') && key !== KEY).map(key => caches.delete(key)))).then(() => self.clients.claim())))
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
            icon: new URL('icons/app-192.png', self.registration.scope).href,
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
})
