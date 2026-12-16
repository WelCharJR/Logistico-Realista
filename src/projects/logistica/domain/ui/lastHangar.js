import { isHangar } from "../factory/buildingTypes.js";

// O último hangar em que a pessoa estava: ao abrir o app de novo, ela já começa nele.
export const LAST_HANGAR_KEY = "logistica-ultimo-hangar";

export function rememberHangar(storage, id) {
  try {
    storage?.setItem(LAST_HANGAR_KEY, id);
  } catch {
    /* navegador sem armazenamento: só não lembra */
  }
}

// id do hangar guardado, se ainda existe e é hangar; senão null
export function startHangar(storage, factory) {
  let id = null;
  try {
    id = storage?.getItem(LAST_HANGAR_KEY) ?? null;
  } catch {
    return null;
  }
  return id && factory.buildings.some((b) => b.id === id && isHangar(b)) ? id : null;
}
