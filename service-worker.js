const CACHE = "qeema-v2";
const SHELL = ["./", "./index.html", "./app.js", "./react.bundle.js", "./config.js", "./manifest.json", "./icon-192.png", "./icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).catch(() => {})); self.skipWaiting(); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k))))); self.clients.claim(); });
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.hostname.includes("firebaseio.com") || u.hostname.includes("googleapis.com") && u.pathname.includes("identitytoolkit")) return;
  e.respondWith(fetch(e.request).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => { try { c.put(e.request, copy); } catch (x) {} }); return r; }).catch(() => caches.match(e.request)));
});
