import test from "node:test";
import assert from "node:assert/strict";
import { isMobileDevice, startHangarId } from "./device.js";

test("celular: tela estreita de toque, ou forçado pelo endereço", () => {
  assert.equal(isMobileDevice({ coarseNarrow: false, search: "?celular=1" }), true);
  assert.equal(isMobileDevice({ coarseNarrow: true, search: "?celular=0" }), false);
  assert.equal(isMobileDevice({ coarseNarrow: true, search: "" }), true);
  assert.equal(isMobileDevice({ coarseNarrow: false, search: "?x=1" }), false);
});

const h = (id, name = id) => ({ id, name, type: "hangar" });
test("hangar inicial: H-02, senão um com Estrutura no nome, senão o primeiro", () => {
  assert.equal(startHangarId({ buildings: [h("H-01"), h("H-02")] }), "H-02");
  assert.equal(startHangarId({ buildings: [h("H-01"), h("H-07", "Estrutura ST")] }), "H-07");
  assert.equal(startHangarId({ buildings: [h("H-03"), h("H-04")] }), "H-03");
  assert.equal(startHangarId({ buildings: [{ id: "H-02", type: "predio" }, h("H-05", "ESTRUTURA B")] }), "H-05");
});
