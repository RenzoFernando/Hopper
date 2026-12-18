/// <reference lib="webworker" />

import { receiveSharedPayload, sharedText } from "./lib/share-target-storage";

declare const self: ServiceWorkerGlobalScope & {
  __WB_MANIFEST: Array<{ url: string; revision?: string | null }>;
};

const CACHE_NAME = "hopper-shell-v9";
const CACHE_PREFIX = "hopper-shell";
const PRECACHE = self.__WB_MANIFEST;
const SHELL_URLS = [
  "/",
  "/index.html",
  "/manifest.webmanifest",
  "/assets/favicon.svg",
  "/assets/icons/hopper.svg",
  "/assets/icons/hopper-192.png",
  "/assets/icons/hopper-512.png"
];

function absoluteUrl(path: string) {
  return new URL(path, self.location.origin).toString();
}

async function handleShareTarget(request: Request) {
  const next = new URL("/share", request.url);
  try {
    const form = await request.formData();
    const files = [...form.values()].flatMap((value, index) => {
      if (!(value instanceof File) || value.size === 0 && !value.name) return [];
      return [value.name ? value : new File([value], "archivo-compartido-" + (index + 1), { type: value.type })];
    });
    const payload = {
      title: String(form.get("title") || ""),
      text: String(form.get("text") || ""),
      url: String(form.get("url") || ""),
      files
    };
    const titleWithoutFile = /\.(m4a|mp3|aac|wav|amr|ogg|opus|flac|mp4|mov|webm|jpg|jpeg|png|heic|webp|gif|pdf|zip)$/i.test(payload.title.trim())
      && !sharedText({ ...payload, title: "" });
    if (!files.length && (titleWithoutFile || !sharedText(payload))) {
      next.searchParams.set("shareError", "empty");
    } else {
      const received = await receiveSharedPayload(payload);
      next.searchParams.set("received", "1");
      next.searchParams.set("id", received.id);
    }
  } catch {
    next.searchParams.set("shareError", "storage");
  }
  return Response.redirect(next, 303);
}

async function cacheResponse(cache: Cache, requestUrl: string, response: Response) {
  if (!response.ok) return;
  await cache.put(absoluteUrl(requestUrl), response.clone());
}

async function warmShell() {
  const cache = await caches.open(CACHE_NAME);
  const precacheUrls = PRECACHE.map((entry) => new URL(entry.url, self.location.origin).pathname);

  await Promise.allSettled(precacheUrls.map(async (url) => {
    const response = await fetch(absoluteUrl(url), { cache: "reload" });
    await cacheResponse(cache, url, response);
  }));

  await Promise.allSettled(SHELL_URLS.map(async (url) => {
    const response = await fetch(absoluteUrl(url), { cache: "reload" });
    await cacheResponse(cache, url, response);
  }));

  const rootResponse = await cache.match(absoluteUrl("/"));
  if (rootResponse) await cache.put(absoluteUrl("/index.html"), rootResponse.clone());
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    await warmShell();
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (
    event.request.method === "POST"
    && url.origin === self.location.origin
    && (url.pathname === "/share" || url.pathname === "/share-target.html")
  ) {
    event.respondWith(handleShareTarget(event.request));
    return;
  }

  if (event.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_hopper_proxy/") || url.pathname.startsWith("/local-storage/")) return;

  if (event.request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(event.request, { cache: "no-cache" });
        // No reemplazar la shell PWA con una de las guías HTML indexables.
        if (response.ok && (url.pathname === "/" || url.pathname === "/index.html")) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put(absoluteUrl("/index.html"), response.clone());
        }
        return response;
      } catch {
        const cache = await caches.open(CACHE_NAME);
        return (await cache.match(absoluteUrl("/index.html"))) || (await cache.match(absoluteUrl("/"))) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    try {
      const response = await fetch(event.request, { cache: "no-cache" });
      if (response.ok) await cache.put(event.request, response.clone());
      return response;
    } catch {
      return (await cache.match(event.request)) || Response.error();
    }
  })());
});
