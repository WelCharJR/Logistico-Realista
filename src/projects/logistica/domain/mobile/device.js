import { hangarsOf } from "../factory/buildingTypes.js";

// Versão celular: tela estreita de toque (o app mede com matchMedia), ou forçada pelo endereço
// (?celular=1 liga, ?celular=0 desliga — para testar no PC e para fugir dela num tablet).
export function isMobileDevice({ coarseNarrow, search = "" }) {
  const forced = new URLSearchParams(search).get("celular");
  if (forced === "1") return true;
  if (forced === "0") return false;
  return !!coarseNarrow;
}

// No celular o app abre direto num hangar: o da Estrutura (H-02), por enquanto.
export function startHangarId(factory) {
  const hangars = hangarsOf(factory);
  return (hangars.find((b) => b.id === "H-02") || hangars.find((b) => /estrutura/i.test(b.name || "")) || hangars[0])?.id ?? null;
}
