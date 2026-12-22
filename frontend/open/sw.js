// Network first for the public shell. Never persist API traffic or share links.
const version = "vestiaire-travel-1";
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", (event) => {
  const req = event.request,
    url = new URL(req.url);
  if (
    req.method !== "GET" ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/api/") ||
    url.pathname === "/shared"
  )
    return;
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        async () =>
          (await caches.match("/offline-shell", { cacheName: version })) ||
          new Response("Connect to download your offline edition.", {
            status: 503,
          }),
      ),
    );
  } else if (
    !url.search &&
    /^\/(assets\/[\w.-]+\.(js|css|woff2)|retail\/\d+\.webp)$/.test(url.pathname)
  ) {
    event.respondWith(
      caches
        .match(req, { cacheName: version })
        .then((hit) => hit || fetch(req))
        .catch(() => fetch(req)),
    );
  }
});
