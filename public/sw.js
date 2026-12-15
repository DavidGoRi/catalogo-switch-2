// Service worker de la web instalable: permite abrirla sin conexión con los últimos precios descargados.
//  - Páginas: primero la red (siempre lo último); sin conexión, la última copia guardada.
//  - Código y datos de /assets/ (nombres con hash, no cambian): primero la caché.
//  - Portadas y capturas de otras webs: la copia guardada al momento y se renueva por detrás (máx. 400).
const VERSION = 'v1'
const PAGINAS = `paginas-${VERSION}`
const CODIGO = `codigo-${VERSION}`
const IMAGENES = `imagenes-${VERSION}`
const MAX_IMAGENES = 400

self.addEventListener('install', e => {
  e.waitUntil(caches.open(PAGINAS).then(c => c.add(new Request('./', { cache: 'reload' }))).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  const actuales = [PAGINAS, CODIGO, IMAGENES]
  e.waitUntil(
    caches.keys()
      .then(claves => Promise.all(claves.filter(k => !actuales.includes(k)).map(k => caches.delete(k))))
      .then(() => self.clients.claim()),
  )
})

async function recortar(nombre, max) {
  const cache = await caches.open(nombre)
  const claves = await cache.keys()
  for (const k of claves.slice(0, Math.max(0, claves.length - max))) await cache.delete(k)
}

self.addEventListener('fetch', e => {
  const req = e.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  if (req.mode === 'navigate') {
    e.respondWith(
      fetch(req)
        .then(r => {
          if (r.ok) caches.open(PAGINAS).then(c => c.put('./', r.clone()))
          return r
        })
        .catch(async () => (await caches.match(req, { ignoreSearch: true })) ?? (await caches.match('./'))),
    )
    return
  }

  if (url.origin === location.origin && url.pathname.includes('/assets/')) {
    e.respondWith(
      caches.match(req).then(
        hit => hit ?? fetch(req).then(r => {
          if (r.ok) caches.open(CODIGO).then(c => c.put(req, r.clone()))
          return r
        }),
      ),
    )
    return
  }

  if (req.destination === 'image') {
    e.respondWith(
      caches.open(IMAGENES).then(async cache => {
        const hit = await cache.match(req)
        const red = fetch(req)
          .then(r => {
            if (r.ok || r.type === 'opaque') cache.put(req, r.clone()).then(() => recortar(IMAGENES, MAX_IMAGENES))
            return r
          })
          .catch(() => hit)
        return hit ?? red
      }),
    )
  }
})
