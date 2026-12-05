import { removeBuilding, replaceBuilding } from "../../domain/factory/cloudDiff.js";
import { isHangar } from "../../domain/factory/buildingTypes.js";

// Aplica na fábrica uma mudança vinda da nuvem (evento de cloudSync/supabaseApi). Devolve a mesma
// fábrica quando não há o que mudar (ou quando a mudança deixaria a fábrica sem nenhum hangar).
export function applyRemoteEvent(factory, ev) {
  if (ev.table === "site") return ev.data ? { ...ev.data, buildings: factory.buildings } : factory;
  if (ev.type === "delete") {
    if (!factory.buildings.some((b) => b.id === ev.id)) return factory;
    const next = removeBuilding(factory, ev.id);
    return next.buildings.some(isHangar) ? next : factory;
  }
  return ev.data ? replaceBuilding(factory, ev.id, ev.data, ev.ord) : factory;
}
