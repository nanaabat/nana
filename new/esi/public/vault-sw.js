/* Esi Vault (vault.tryesi.com) service worker: installability + light shell cache. */
const CACHE = "esi-vault-shell-v1";
const PRECACHE = [
  "/projects",
  "/projects?tab=verse",
  "/vault.webmanifest",
  "/icons/esi-vault-192.png",
  "/icons/esi-vault-512.png",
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

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/auth")) return;

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (
          response.ok &&
          (url.pathname.startsWith("/projects") ||
            url.pathname.startsWith("/u/") ||
            url.pathname.startsWith("/icons/") ||
            url.pathname === "/vault.webmanifest" ||
            url.pathname === "/")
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
          const shell = await caches.match("/projects");
          if (shell) return shell;
        }
        return Response.error();
      }),
  );
});
