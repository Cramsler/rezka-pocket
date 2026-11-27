const CACHE = "pocket-shell-v1";
const BUILD_ASSETS = /* build-assets */ [];
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((c) =>
        c.addAll([
          "/",
          "/manifest.webmanifest",
          "/icon-192.png",
          "/icon-512.png",
          ...BUILD_ASSETS,
        ]),
      ),
  );
  self.skipWaiting();
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});
self.addEventListener("fetch", (event) => {
  const u = new URL(event.request.url);
  // Account responses and video streams must never enter the offline cache.
  if (
    event.request.method !== "GET" ||
    u.origin !== location.origin ||
    u.pathname.startsWith("/api/")
  )
    return;
  if (event.request.mode === "navigate") {
    event.respondWith(
      fetch(event.request)
        .then(async (r) => {
          if (r.ok) await (await caches.open(CACHE)).put("/", r.clone());
          return r;
        })
        .catch(() => caches.match("/")),
    );
    return;
  }
  if (
    u.pathname.startsWith("/assets/") ||
    u.pathname.startsWith("/icon") ||
    u.pathname === "/manifest.webmanifest"
  )
    event.respondWith(
      caches.match(event.request).then(
        (cached) =>
          cached ||
          fetch(event.request).then(async (r) => {
            if (r.ok) await (await caches.open(CACHE)).put(event.request, r.clone());
            return r;
          }),
      ),
    );
});
