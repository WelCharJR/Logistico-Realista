// Ferramentas de desenvolvedor (barra de dados de teste: Demo, Pior caso, Planta…): só no modo de
// desenvolvimento; com a nuvem ligada, só para o e-mail do dono (VITE_DEV_EMAIL no .env.local).
const norm = (e) => (e || "").trim().toLowerCase();

export function devToolsAllowed({ dev, cloud, email, owner }) {
  if (!dev) return false;
  if (!cloud) return true;
  return Boolean(norm(owner)) && norm(email) === norm(owner);
}
