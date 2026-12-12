const CACHE_NAME = 'kalame-noor-audio-v1';
const AUDIO_PATH = /\/audio\/BASET\d{3}\.ogg$/;

self.addEventListener('install', event => event.waitUntil(self.skipWaiting()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  const names = await caches.keys();
  await Promise.all(names
    .filter(name => name.startsWith('kalame-noor-audio-') && name !== CACHE_NAME)
    .map(name => caches.delete(name)));
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !AUDIO_PATH.test(url.pathname)) return;

  event.respondWith((async () => {
    let cache;
    try {
      cache = await caches.open(CACHE_NAME);
    } catch (error) {
      return fetch(request);
    }
    const key = new Request(url.href, {method: 'GET'});
    let full;
    try {
      full = await cache.match(key);
    } catch (error) {
      return fetch(request);
    }
    if (!full) {
      const response = await fetch(key);
      if (!response.ok) return response;
      try {
        await cache.put(key, response.clone());
      } catch (error) {
        return response;
      }
      full = response;
    }

    const range = request.headers.get('range');
    const match = range && range.match(/^bytes=(\d+)-(\d*)$/);
    if (!match) return full;

    const data = await full.arrayBuffer();
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), data.byteLength - 1) : data.byteLength - 1;
    if (start >= data.byteLength || end < start) {
      return new Response(null, {status: 416, headers: {'Content-Range': `bytes */${data.byteLength}`}});
    }

    const headers = new Headers({
      'Accept-Ranges': 'bytes',
      'Content-Length': String(end - start + 1),
      'Content-Range': `bytes ${start}-${end}/${data.byteLength}`,
      'Content-Type': full.headers.get('content-type') || 'audio/ogg'
    });
    return new Response(data.slice(start, end + 1), {status: 206, headers});
  })());
});
