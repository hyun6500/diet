/* 앱 파일만 담는다. 시트와 주고받는 것은 건드리지 않는다.
   인터넷이 되면 언제나 새 파일을 먼저 쓰고, 안 될 때만 담아 둔 것을 꺼낸다 */
const BOX = "diet-1";
const MINE = url => url.origin === location.origin && url.pathname.startsWith(new URL("./", location).pathname);
const FONT = url => /^(cdn\.jsdelivr\.net|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(url.hostname);
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("diet-") && k !== BOX).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || !(MINE(url) || FONT(url))) return;
  const keep = r => { if (r.ok || r.type === "opaque"){ const c = r.clone(); caches.open(BOX).then(b => b.put(e.request, c)); } return r; };
  if (FONT(url)) e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(keep)));
  else e.respondWith(fetch(e.request).then(keep).catch(() => caches.match(e.request).then(r => r || caches.match(e.request, { ignoreSearch: true })).then(r => r || Response.error())));
});
