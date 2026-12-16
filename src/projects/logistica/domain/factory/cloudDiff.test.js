import test from "node:test";
import assert from "node:assert/strict";
import { splitFactory, joinFactory, diffFactory, replaceBuilding, removeBuilding, renameBuildingId } from "./cloudDiff.js";
import { gaviaoPeixotoFactory } from "../demo/gaviaoPeixoto.js";

const NOW = Date.parse("2026-12-04T12:00:00Z");
const planta = () => gaviaoPeixotoFactory(NOW);
const clone = (x) => structuredClone(x);

test("dividir e juntar a planta devolve a mesma fábrica", () => {
  const f = planta();
  const { site, buildings } = splitFactory(f);
  assert.equal(site.buildings, undefined);
  assert.deepEqual(buildings.map((b) => b.ord), f.buildings.map((_, i) => i));
  assert.deepEqual(joinFactory(site, [...buildings].reverse()), f, "a ordem vem de ord");
});

test("juntar sem nenhum hangar válido: null", () => {
  assert.equal(joinFactory(splitFactory(planta()).site, []), null);
});

test("mover um kanban de um hangar: só ele muda", () => {
  const prev = planta();
  const next = clone(prev);
  const h = next.buildings.find((b) => b.content?.kanbans?.length);
  h.content.kanbans[0].x += 1;
  assert.deepEqual(diffFactory(prev, next), { site: false, upserts: [h.id], deletes: [] });
});

test("mudança do pátio, prédio apagado e ordem trocada", () => {
  const prev = planta();
  const ground = clone(prev);
  ground.site.ground = ground.site.ground === "grass" ? "dirt" : "grass";
  assert.deepEqual(diffFactory(prev, ground), { site: true, upserts: [], deletes: [] });
  const gone = clone(prev);
  const [removed] = gone.buildings.splice(3, 1);
  const d = diffFactory(prev, gone);
  assert.deepEqual(d.deletes, [removed.id]);
  assert.ok(d.upserts.every((id) => gone.buildings.findIndex((b) => b.id === id) >= 3), "só os que mudaram de posição");
  const swapped = clone(prev);
  [swapped.buildings[0], swapped.buildings[1]] = [swapped.buildings[1], swapped.buildings[0]];
  assert.deepEqual(diffFactory(prev, swapped).upserts.sort(), [prev.buildings[0].id, prev.buildings[1].id].sort());
  assert.deepEqual(diffFactory(prev, clone(prev)), { site: false, upserts: [], deletes: [] });
});

test("trocar, inserir, remover e renomear prédio", () => {
  const f = planta();
  const novo = { ...clone(f.buildings[0]), id: "H-99", name: "Novo" };
  const inserted = replaceBuilding(f, "H-99", novo, 2);
  assert.equal(inserted.buildings[2].id, "H-99");
  assert.equal(inserted.buildings.length, f.buildings.length + 1);
  const changed = replaceBuilding(inserted, "H-99", { ...novo, name: "Outro" }, 2);
  assert.equal(changed.buildings[2].name, "Outro");
  assert.equal(changed.buildings.length, inserted.buildings.length);
  assert.equal(removeBuilding(changed, "H-99").buildings.some((b) => b.id === "H-99"), false);
  const renamed = renameBuildingId(inserted, "H-99", "H-98");
  assert.equal(renamed.buildings[2].id, "H-98");
  assert.equal(f.buildings.some((b) => b.id === "H-99"), false, "não muda a fábrica original");
});

// Revisão final: o banco (jsonb) devolve as chaves em outra ordem; isso não é mudança (senão quem
// recebe devolve a mudança e duas pessoas no mesmo hangar ficam num vai e vem sem fim).
test("ordem das chaves não conta como mudança", () => {
  const prev = planta();
  const next = clone(prev);
  const h = next.buildings.find((b) => b.content?.kanbans?.length);
  const k = h.content.kanbans[0];
  h.content.kanbans[0] = Object.fromEntries(Object.entries(k).reverse());
  next.site = Object.fromEntries(Object.entries(next.site).reverse());
  assert.deepEqual(diffFactory(prev, next), { site: false, upserts: [], deletes: [] });
});

test("diffFactory: prédio e pátio intocados (mesma referência) nem são serializados", () => {
  let serialized = 0;
  const heavy = { id: "H-01", type: "hangar", toJSON() { serialized++; return { id: "H-01" }; } };
  const ground = { kind: "grass", toJSON() { serialized++; return { kind: "grass" }; } };
  const prev = { version: 2, site: { ground }, buildings: [heavy, { id: "H-02", name: "a" }] };
  const next = { ...prev, buildings: [heavy, { id: "H-02", name: "b" }] };
  assert.deepEqual(diffFactory(prev, next), { site: false, upserts: ["H-02"], deletes: [] });
  assert.equal(serialized, 0);
});

test("diffFactory: pátio que trocou uma chave vazia por outra conta como mudança", () => {
  const prev = { version: 2, site: { ground: "grass", old: undefined }, buildings: [] };
  const next = { version: 2, site: { ground: "grass", novo: 1 }, buildings: [] };
  assert.equal(diffFactory(prev, next).site, true);
});
