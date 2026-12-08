import test from "node:test";
import assert from "node:assert/strict";
import { roomCardModel } from "./roomCardModel.js";

const ent = (id, x = 0) => ({ id, type: "entrada", name: "Entrada", wall: "front", x, length: 3, depth: 5, floor: 0 });
const aud = { id: "SL-02", type: "auditorio", name: "Auditório", wall: "back", x: 0, length: 14, depth: 6, floor: 1, ownStair: false };
const copa = { id: "SL-03", type: "copa", name: "Copa", wall: "back", x: 15, length: 6, depth: 4, floor: 0 };
const lay = (rooms) => ({ rooms });

test("entrada única: sem andar, sem escada própria, Apagar bloqueado", () => {
  const m = roomCardModel(ent("SL-01"), lay([ent("SL-01"), copa]));
  assert.equal(m.showFloor, false);
  assert.equal(m.showOwnStair, false);
  assert.equal(m.canRemove, false);
  assert.equal(m.removeHint, "O hangar precisa de pelo menos uma entrada");
  assert.ok(m.types.some((t) => t.value === "entrada" && t.label === "Entrada de pessoas"));
  assert.equal(roomCardModel(ent("SL-01"), lay([ent("SL-01"), ent("SL-04", 10)])).canRemove, true);
});

test("sala de cima: andar e escada própria", () => {
  const m = roomCardModel(aud, lay([aud]));
  assert.deepEqual([m.showFloor, m.showOwnStair, m.canRemove, m.removeHint], [true, true, true, null]);
});

test("copa: andar sim, escada própria não", () => {
  const m = roomCardModel(copa, lay([copa]));
  assert.deepEqual([m.showFloor, m.showOwnStair, m.canRemove], [true, false, true]);
  assert.equal(m.types.length, 8);
});
