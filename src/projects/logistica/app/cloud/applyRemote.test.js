import test from "node:test";
import assert from "node:assert/strict";
import { applyRemoteEvent } from "./applyRemote.js";

const f = () => ({
  version: 2,
  site: { ground: "grass", surfaces: [] },
  buildings: [
    { id: "H-01", type: "hangar", name: "A" },
    { id: "P-01", type: "refeitorio", name: "R" },
    { id: "H-02", type: "hangar", name: "B" },
  ],
});

test("mudança remota de prédio existente troca só ele", () => {
  const next = applyRemoteEvent(f(), { table: "building", type: "upsert", id: "H-02", ord: 2, data: { id: "H-02", type: "hangar", name: "B2" } });
  assert.deepEqual(next.buildings.map((b) => b.name), ["A", "R", "B2"]);
});

test("prédio novo entra na posição dele; apagado sai", () => {
  const added = applyRemoteEvent(f(), { table: "building", type: "upsert", id: "H-03", ord: 1, data: { id: "H-03", type: "hangar", name: "C" } });
  assert.deepEqual(added.buildings.map((b) => b.id), ["H-01", "H-03", "P-01", "H-02"]);
  const gone = applyRemoteEvent(f(), { table: "building", type: "delete", id: "P-01" });
  assert.deepEqual(gone.buildings.map((b) => b.id), ["H-01", "H-02"]);
});

test("pátio remoto troca o pátio e mantém os prédios", () => {
  const next = applyRemoteEvent(f(), { table: "site", type: "upsert", id: "@site", data: { version: 2, site: { ground: "dirt", surfaces: [] } } });
  assert.equal(next.site.ground, "dirt");
  assert.equal(next.buildings.length, 3);
});

test("apagar o último hangar não é aplicado (o app precisa de um hangar)", () => {
  const one = { ...f(), buildings: [f().buildings[0], f().buildings[1]] };
  assert.equal(applyRemoteEvent(one, { table: "building", type: "delete", id: "H-01" }), one);
});
