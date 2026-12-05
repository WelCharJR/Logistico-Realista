import test from "node:test";
import assert from "node:assert/strict";
import { mergeBoot } from "./bootMerge.js";

const H = (id, name = id) => ({ id, type: "hangar", name, x: 0, z: 0, rotation: 0, width: 40, depth: 30, content: { kanbans: [], areas: [], paths: [], cabinets: [] } });
const site = { version: 2, site: { ground: "grass", surfaces: [] } };
const local = { ...site, buildings: [H("H-01", "local"), H("H-02"), H("H-03", "criado sem rede")] };
const cloud = { site: { rev: 1, data: site }, rows: [{ id: "H-01", ord: 0, rev: 2, data: H("H-01", "nuvem") }, { id: "H-02", ord: 1, rev: 1, data: H("H-02", "nuvem") }, { id: "H-04", ord: 2, rev: 1, data: H("H-04", "de outro") }] };

test("ao abrir: a nuvem vale, menos o que ficou pendente aqui", () => {
  const pend = { "H-01": { delete: false }, "H-02": { delete: true }, "H-03": { delete: false } };
  const f = mergeBoot(local, cloud, (id) => pend[id] ?? null);
  const byId = Object.fromEntries(f.buildings.map((b) => [b.id, b.name]));
  assert.equal(byId["H-01"], "local", "mudança local pendente fica");
  assert.equal(byId["H-02"], undefined, "apagado sem rede continua apagado");
  assert.equal(byId["H-03"], "criado sem rede", "criado sem rede continua");
  assert.equal(byId["H-04"], "de outro", "o que outro criou chega");
});

test("sem pendências: exatamente a nuvem", () => {
  const f = mergeBoot(local, cloud, () => null);
  assert.deepEqual(f.buildings.map((b) => b.name), ["nuvem", "nuvem", "de outro"]);
});
