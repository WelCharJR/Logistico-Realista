import test from "node:test";
import assert from "node:assert/strict";
import { areaLabel, areaSignText } from "./buildAreaDecor.js";

const one = { count: 1, status: "working", andon: "green", aircraft: "kc390", progress: 40 };
const many = { count: 3, status: "stopped", andon: "red", aircraft: null, progress: null };
const none = { count: 0, status: "idle", andon: "off", aircraft: null, progress: null };

test("placa do totem: uma estação como hoje; várias com a pior situação; nenhuma vazia", () => {
  assert.equal(areaSignText(one, { type: "wing" }), "Em montagem · 40%");
  assert.equal(areaSignText({ ...one, progress: null }, { type: "generic" }), "Em montagem", "gabaritos não têm progresso");
  assert.equal(areaSignText(many, { type: "generic" }), "3 estações · Parada");
  assert.equal(areaSignText(none, { type: "wing" }), "");
});

test("texto do piso: aeronave só quando todas as estações são da mesma", () => {
  assert.equal(areaLabel({ type: "wing", name: "Asa", aircraft: "tucano" }, one).floor, "ASA · KC-390");
  assert.equal(areaLabel({ type: "wing", name: "Asa" }, many).floor, "ASA");
  assert.equal(areaLabel({ type: "generic", name: "Célula 2" }, many).floor, "CÉLULA 2");
});
