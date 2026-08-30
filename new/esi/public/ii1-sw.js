/* II.I Explore service worker: installability + light shell cache. */
const CACHE = "ii1-shell-v4";
const PRECACHE = [
  "/explore",
  "/explore/search",
  "/explore/discover",
  "/explore/profile",
  "/explore/line",
  "/explore/messages",
  "/explore/install",
  "/ii1.webmanifest",
  "/icons/ii1-192.png",
  "/icons/ii1-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE).catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event?.data?.type === "SKIP_WAITING") {
    self.skipWaiting();
  }
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache API or auth traffic.
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          (url.pathname.startsWith("/explore") ||
            url.pathname.startsWith("/icons/") ||
            url.pathname === "/ii1.webmanifest")
        ) {
          const copy = response.clone();
          void caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === "navigate") {
          const shell = await caches.match("/explore");
          if (shell) return shell;
        }
        return Response.error();
      }),
  );
});
