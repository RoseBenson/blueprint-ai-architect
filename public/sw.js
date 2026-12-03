// Lets the app open without a connection once it has been visited.
// Pages are fetched fresh when online (so updates arrive), and fall back to the saved copy offline.
// The built files have hashed names, so they are saved once and reused.
const CACHE = "blueprint-v1";
const SHELL = ["./", "./favicon.svg", "./manifest.webmanifest", "./icon-192.png"];

// Saves the page plus every script, style and font it uses, so the whole app works offline, not just what was seen.
async function precache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(SHELL);
  try {
    const html = await (await fetch("./")).text();
    const assets = [...html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)].map((m) => new URL(m[1], self.location.href).href);
    for (const url of assets) {
      await cache.add(url);
      if (url.endsWith(".css")) {
        const css = await (await fetch(url)).text();
        const fonts = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => new URL(m[1].replace(/["']/g, ""), url).href).filter((f) => f.endsWith(".woff2"));
        await Promise.all(fonts.map((f) => cache.add(f).catch(() => {})));
      }
    }
  } catch { /* the pages and files are still saved as they are used */ }
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(precache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put("./", copy)); return res; })
        .catch(() => caches.match("./")),
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
