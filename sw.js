const CACHE = 'app-v8';
const SHELL = ['./', 'index.html', 'app.js', 'worker.js', 'manifest.json', 'icon.svg'];
// Naršyklė leis jungtis tik čia (programos failai ir modelio atsisiuntimas)
const CSP = "default-src 'self'; style-src 'unsafe-inline'; " +
  "script-src 'self' https://cdn.jsdelivr.net blob: 'wasm-unsafe-eval'; worker-src 'self' blob:; " +
  "connect-src 'self' blob: https://cdn.jsdelivr.net https://huggingface.co https://*.huggingface.co https://*.hf.co; " +
  "form-action 'none'";

self.oninstall = e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => skipWaiting()));
self.onactivate = e => e.waitUntil(Promise.all(['app-v1', 'app-v2', 'app-v3', 'app-v4', 'app-v5', 'app-v6', 'app-v7'].map(k => caches.delete(k))).then(() => clients.claim()));
self.onfetch = e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return e.respondWith(new Response(null, { status: 403 }));
  const own = url.origin === location.origin;
  if (!own && url.host !== 'cdn.jsdelivr.net') return; // modelį talpina pati biblioteka
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let res = await cache.match(e.request, { ignoreSearch: own });
    if (!res) {
      res = await fetch(e.request);
      if (res.ok) await cache.put(e.request, res.clone());
    }
    if (!own) return res;
    const headers = new Headers(res.headers);
    headers.set('Content-Security-Policy', CSP);
    // leidžia naudoti kelias procesoriaus gijas
    headers.set('Cross-Origin-Opener-Policy', 'same-origin');
    headers.set('Cross-Origin-Embedder-Policy', 'require-corp');
    return new Response(res.body, { status: res.status, headers });
  })());
};
