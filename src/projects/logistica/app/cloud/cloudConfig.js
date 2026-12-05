// Nuvem (Supabase) ligada só quando as duas variáveis existem (.env.local, fora do git).
// Sem elas o app funciona como sempre: tudo no navegador.
export function cloudConfig(env = import.meta.env) {
  const url = env?.VITE_SUPABASE_URL?.trim();
  const key = env?.VITE_SUPABASE_ANON_KEY?.trim();
  return url && key ? { url, key } : null;
}
