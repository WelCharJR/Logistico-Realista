import test from "node:test";
import assert from "node:assert/strict";
import { MATERIAL_LABEL, MATERIAL_TONE, materialText } from "./materialText.js";

const at = (cellId, boxId = "3", pescadorId = "PE-01") => ({ pescadorId, boxId, cellId });

test("só no pescador: diz o lugar (e quantos lugares a mais)", () => {
  assert.equal(materialText({ status: "pescador", where: [], stash: [at("A2")] }), "No pescador PE-01 · Caixa 3 · A2");
  assert.equal(materialText({ status: "pescador", where: [], stash: [at("A2"), at("B1", "1")] }), "No pescador PE-01 · Caixa 3 · A2 (+1)");
  assert.deepEqual([MATERIAL_TONE.pescador, MATERIAL_LABEL.pescador], ["green", "No pescador"]);
});

test("kanban e pescador: texto do kanban com o pescador junto; os outros estados como antes", () => {
  const where = [{ kanbanId: "K-01", qty: 10, status: "full" }];
  assert.equal(materialText({ status: "full", where, stash: [at("A2")] }), "K-01 · 10 un · também no pescador");
  assert.equal(materialText({ status: "full", where, stash: [] }), "K-01 · 10 un");
  assert.equal(materialText({ status: "missing", where: [], stash: [] }), "não está em nenhum kanban");
  assert.equal(materialText({ status: "out", where: [{ kanbanId: "K-02" }], stash: [] }), "acabou em K-02");
  assert.equal(MATERIAL_LABEL.missing, "Não encontrado");
});
