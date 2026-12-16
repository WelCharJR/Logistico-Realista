// Fábrica na nuvem: uma linha do pátio (a fábrica sem os prédios) e uma linha por prédio, com a
// posição dele na lista (ord). Funções puras: dividir, juntar, comparar e trocar prédios.
import { sanitizeFactory } from "./factory.js";

export function splitFactory(factory) {
  const { buildings, ...site } = factory;
  return { site, buildings: buildings.map((data, ord) => ({ id: data.id, ord, data })) };
}

// rows: [{ id, ord, data }] em qualquer ordem. null se não sobrar nenhum hangar válido.
export function joinFactory(site, rows) {
  const buildings = [...rows].sort((a, b) => a.ord - b.ord).map((r) => r.data);
  return sanitizeFactory({ ...site, buildings })?.factory ?? null;
}

// JSON com as chaves em ordem: o banco (jsonb) devolve as chaves noutra ordem, e isso não é mudança
const sortKeys = (_k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]])) : v);
export const canonical = (x) => JSON.stringify(x, sortKeys);
const key = canonical;

// Mesmas chaves apontando para os mesmos objetos: nada mudou (as edições trocam só o que mexem).
const sameRefs = (a, b) => {
  const ka = Object.keys(a);
  return ka.length === Object.keys(b).length && ka.every((k) => k in b && a[k] === b[k]);
};

// O que mudou de prev para next: o pátio, os prédios novos ou alterados (inclusive de posição na
// lista) e os apagados. Prédio intocado mantém a referência: nem é serializado (a fábrica inteira
// em JSON a cada tecla levava ~140 ms numa fábrica grande).
export function diffFactory(prev, next) {
  const a = splitFactory(prev), b = splitFactory(next);
  const before = new Map(a.buildings.map((r) => [r.id, r]));
  const upserts = b.buildings.filter((r) => {
    const old = before.get(r.id);
    return !old || old.ord !== r.ord || (old.data !== r.data && key(old.data) !== key(r.data));
  }).map((r) => r.id);
  const now = new Set(b.buildings.map((r) => r.id));
  const deletes = a.buildings.filter((r) => !now.has(r.id)).map((r) => r.id);
  return { site: !sameRefs(a.site, b.site) && key(a.site) !== key(b.site), upserts, deletes };
}

// Troca o prédio `id` por `data` (ou insere na posição `ord`, se não existir).
export function replaceBuilding(factory, id, data, ord) {
  const buildings = factory.buildings.filter((b) => b.id !== id);
  const at = Math.max(0, Math.min(buildings.length, ord ?? factory.buildings.findIndex((b) => b.id === id)));
  buildings.splice(at, 0, { ...data, id });
  return { ...factory, buildings };
}

export const removeBuilding = (factory, id) => ({ ...factory, buildings: factory.buildings.filter((b) => b.id !== id) });

export const renameBuildingId = (factory, oldId, newId) => ({
  ...factory,
  buildings: factory.buildings.map((b) => (b.id === oldId ? { ...b, id: newId } : b)),
});
