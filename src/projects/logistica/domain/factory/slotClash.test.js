import test from "node:test";
import assert from "node:assert/strict";
import { moveClashingFills } from "./slotClash.js";
import { merge3 } from "./merge3.js";

const slot = (id, code = "") => ({ id, code, name: code ? "item " + code : "", qty: code ? 5 : 0, unit: "un" });
const hangar = (slots) => ({ id: "H-01", content: { kanbans: [{ id: "K-01", slots }] } });

test("moveClashingFills: os dois encheram a mesma caixa livre — a local vai para a próxima livre dos dois lados e nenhum material some", () => {
  const base = hangar([slot("A-1"), slot("A-2"), slot("A-3")]);
  const local = hangar([slot("A-1", "PN-LOCAL"), slot("A-2"), slot("A-3")]);
  const remote = hangar([slot("A-1", "PN-REMOTO"), slot("A-2", "PN-OUTRO"), slot("A-3")]);
  const moved = moveClashingFills(base, local, remote);
  const { merged, conflicts } = merge3(base, moved, remote);
  assert.deepEqual(merged.content.kanbans[0].slots.map((s) => s.code), ["PN-REMOTO", "PN-OUTRO", "PN-LOCAL"]);
  assert.deepEqual(conflicts, []);
});

test("moveClashingFills: sem caixa livre, ou caixa que já tinha material, fica como está (conflito normal)", () => {
  const base = hangar([slot("A-1", "PN-0")]);
  const local = hangar([slot("A-1", "PN-L")]);
  const remote = hangar([slot("A-1", "PN-R")]);
  assert.equal(moveClashingFills(base, local, remote), local);
  const full = moveClashingFills(hangar([slot("A-1")]), hangar([slot("A-1", "L")]), hangar([slot("A-1", "R")]));
  assert.equal(full.content.kanbans[0].slots[0].code, "L");
});
