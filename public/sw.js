// LingoCat service worker: the app must work offline, yet never serve a stale build.
// Hence network first (the server is local, so this costs nothing) with the cache
// acting only as a fallback when the server does not respond.
const CACHE = 'lingocat-v2'

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(names => Promise.all(names.filter(name => name !== CACHE).map(name => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== location.origin) return

  event.respondWith(
    (async () => {
      try {
        const response = await fetch(request)
        if (response.ok) (await caches.open(CACHE)).put(request, response.clone())
        return response
      } catch {
        const cached = await caches.match(request)
        if (cached) return cached
        if (request.mode === 'navigate') {
          const start = await caches.match('/')
          if (start) return start
        }
        throw new Error('Offline and no cached copy available')
      }
    })(),
  )
})
