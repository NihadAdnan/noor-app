/*
 * Lets the web version of Noor open without internet. Built into dist/sw.js by vite.config.ts, which fills in FILES (what
 * the app itself is made of) and VERSION. The Android app does not use it: there everything is on the phone already.
 * Hadiths, tafsir and recitations have their own store, see lib/library.ts.
 */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const APP = `noor-app-${VERSION}`;
/** The text of the Quran and other files that keep their name. They are not fetched again with every version. */
const DATA = 'noor-data-__DATA__';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(APP).then(cache => cache.addAll(FILES.map(file => new Request(file, { cache: 'reload' })))));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches
      .keys()
      .then(names => Promise.all(names.filter(n => /^noor-(app|data)-/.test(n) && n !== APP && n !== DATA).map(n => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

/** The page asks for the whole Quran once it is quiet */
self.addEventListener('message', event => {
  if (event.data !== 'keep-quran') return;
  event.waitUntil(
    caches.open(DATA).then(async cache => {
      for (let n = 1; n <= 114; n++) {
        const url = new URL(`quran/${n}.json`, self.registration.scope).href;
        if (await cache.match(url)) continue;
        const res = await fetch(url).catch(() => null);
        if (!res) return;
        if (res.ok) await cache.put(url, res);
      }
    })
  );
});

const soon = (promise, ms) => Promise.race([promise, new Promise((_, no) => setTimeout(no, ms, new Error('slow')))]);

self.addEventListener('fetch', event => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(self.registration.scope)) return;
  if (request.mode === 'navigate') {
    // The newest version when there is internet, otherwise the one that is here
    event.respondWith(
      soon(fetch(request), 4000)
        .then(res => (res.ok ? res : Promise.reject(new Error(String(res.status)))))
        .catch(async () => (await caches.match(new URL('index.html', self.registration.scope).href, { cacheName: APP })) ?? fetch(request))
    );
    return;
  }
  const file = url.href.slice(self.registration.scope.length);
  const isData = /^(quran|search|mosques|hadith)\//.test(file);
  if (!isData && !file.startsWith('assets/') && !FILES.includes(file)) return;
  event.respondWith(
    (async () => {
      const hit = await caches.match(request, { ignoreSearch: true });
      if (hit) return hit;
      const res = await fetch(request);
      if (res.status === 200) {
        const copy = res.clone();
        event.waitUntil(caches.open(isData ? DATA : APP).then(cache => cache.put(request, copy)).catch(() => {}));
      }
      return res;
    })()
  );
});
