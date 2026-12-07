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
          if (event.request.method !== 'GET' || !assets.some(path => new URL(path, self.registration.scope).href === event.request.url)) return
          event.respondWith(caches.open(KEY).then(async cache => await cache.match(event.request) || fetch(event.request)))
        })
      ` })
    },
  }],
})
