// Regras do service worker (puras, testáveis no node): o que cada pedido faz.
// "bypass": rede direto (nuvem, POST, o próprio worker); "shell": abre o app guardado;
// "cache-first": arquivo do site (guardado no install ou no primeiro uso); "swr": fontes do Google.
export const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

export function routeFor({ method, mode, url }, origin) {
  if (method !== "GET") return "bypass";
  const u = new URL(url);
  if (FONT_HOSTS.includes(u.hostname)) return "swr";
  if (u.origin !== origin) return "bypass";
  if (mode === "navigate") return "shell";
  if (u.pathname.endsWith("/sw.js")) return "bypass";
  return "cache-first";
}

// Só respostas boas ficam guardadas: um 404 guardado viraria erro permanente sem internet.
export const shouldStore = (res) => !!res && res.ok === true;
