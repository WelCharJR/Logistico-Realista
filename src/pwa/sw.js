/* global __PRECACHE__, __VERSION__ */
import { routeFor, shouldStore } from "./swRoutes.js";

// Service worker do Hangar Digital (montado no build por scripts/pwa/vitePwa.mjs, que injeta a
// lista e a versão). Guarda o app na instalação: depois da primeira abertura com internet, ele abre
// sem rede. Versão nova espera a pessoa tocar em "Atualizar" (mensagem SKIP_WAITING): nunca troca
// sozinha no meio de uma edição. A nuvem (Supabase) não passa por aqui, com uma exceção: os arquivos
// de modelos de peças (depósito part-models), guardados para o "Conferir peça" abrir sem internet.
const APP = `logistico-app-${__VERSION__}`;
const RUNTIME = "logistico-runtime";
const FONTS = "logistico-fonts";
const MODELS = "logistico-models";
const at = (path) => new URL(path, self.registration.scope).href;

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(APP).then((c) => c.addAll(__PRECACHE__.map(at))));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("logistico-app-") && k !== APP).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
});

async function shell(request) {
  const cached = await caches.match(at("index.html"), { cacheName: APP });
  return cached || fetch(request);
}

async function cacheFirst(request, cacheName = RUNTIME) {
  const cached = await caches.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (shouldStore(res)) {
    const copy = res.clone();
    caches.open(cacheName).then((c) => c.put(request, copy));
  }
  return res;
}

async function staleWhileRevalidate(event) {
  const cache = await caches.open(FONTS);
  const cached = await cache.match(event.request);
  const fresh = fetch(event.request).then((res) => {
    if (res.ok || res.type === "opaque") cache.put(event.request, res.clone());
    return res;
  });
  if (cached) {
    event.waitUntil(fresh.catch(() => {}));
    return cached;
  }
  return fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const route = routeFor({ method: request.method, mode: request.mode, url: request.url }, self.location.origin);
  if (route === "shell") event.respondWith(shell(request));
  else if (route === "cache-first") event.respondWith(cacheFirst(request));
  else if (route === "swr") event.respondWith(staleWhileRevalidate(event));
  else if (route === "models") event.respondWith(cacheFirst(request, MODELS));
});
