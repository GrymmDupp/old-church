// Purple Door Community Service Worker (v1)
// Strictly caches public offline Codex reference & static shell only.
// NEVER caches /auth/*, /api/*, *.supabase.co, /admin/*, non-GET, or Cache-Control: no-store.

const STATIC_CACHE = 'pd-static-v1'
const CODEX_CACHE = 'pd-codex-v1'
const SHELL_CACHE = 'pd-shell-v1'
const ACTIVE_CACHES = new Set([STATIC_CACHE, CODEX_CACHE, SHELL_CACHE])

const PRECACHE_STATIC = [
  '/pwa/icons/pd-192.png',
  '/pwa/icons/pd-512.png',
  '/pwa/icons/field-192.png',
  '/pwa/icons/botanical-192.png',
  '/pwa/icons/notes-192.png',
]

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const [staticCache, codexCache, shellCache] = await Promise.all([
      caches.open(STATIC_CACHE),
      caches.open(CODEX_CACHE),
      caches.open(SHELL_CACHE),
    ])
    await Promise.allSettled([
      staticCache.addAll(PRECACHE_STATIC),
      codexCache.add('/offline/codex-app-ready.json'),
      shellCache.add('/offline'),
    ])
    self.skipWaiting()
  })())
})

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys()
    await Promise.all(keys.filter(k => !ACTIVE_CACHES.has(k)).map(k => caches.delete(k)))
    await self.clients.claim()
  })())
})

function isForbiddenUrl(url) {
  if (url.origin !== self.location.origin) return true
  const p = url.pathname
  if (p.startsWith('/auth') || p.startsWith('/api') || p.startsWith('/admin')) return true
  if (p === '/manifest.webmanifest') return true
  return false
}

self.addEventListener('fetch', event => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (isForbiddenUrl(url)) return

  // 1. Offline Codex snapshot: stale-while-revalidate
  if (url.pathname === '/offline/codex-app-ready.json') {
    event.respondWith((async () => {
      const cache = await caches.open(CODEX_CACHE)
      const cached = await cache.match(req)
      const fetchPromise = fetch(req).then(res => {
        if (res.ok && !/no-store/i.test(res.headers.get('cache-control') || '')) {
          cache.put(req, res.clone())
        }
        return res
      }).catch(() => cached)
      return cached || fetchPromise
    })())
    return
  }

  // 2. Static assets & PWA icons: cache-first
  if (url.pathname.startsWith('/_next/static/') || url.pathname.startsWith('/pwa/icons/') || url.pathname.startsWith('/brand/')) {
    event.respondWith((async () => {
      const cache = await caches.open(STATIC_CACHE)
      const cached = await cache.match(req)
      if (cached) return cached
      const res = await fetch(req)
      if (res.ok && !/no-store/i.test(res.headers.get('cache-control') || '')) {
        cache.put(req, res.clone())
      }
      return res
    })())
    return
  }

  // 3. Navigations to /community/*: network-first (3s timeout) -> /offline shell (never caches member HTML)
  if (req.mode === 'navigate' && (url.pathname === '/offline' || url.pathname.startsWith('/community'))) {
    event.respondWith((async () => {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 3000)
      try {
        const res = await fetch(req, { signal: controller.signal })
        clearTimeout(timer)
        return res
      } catch {
        clearTimeout(timer)
        const shellCache = await caches.open(SHELL_CACHE)
        const fallback = await shellCache.match('/offline')
        return fallback || new Response('Offline. Please reconnect and try again.', { status: 503, headers: { 'Content-Type': 'text/plain' } })
      }
    })())
  }
})
