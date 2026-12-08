import test from "node:test";
import assert from "node:assert/strict";
import { hasEntrances, isEntrance, isLastEntrance, withDefaultEntrance } from "./entrances.js";
import { removeItem, removeWithUndo } from "../hangar/items.js";

const ent = (id, x = 0) => ({ id, type: "entrada", name: "Entrada", wall: "front", x, length: 3, depth: 5, floor: 0 });
const copa = { id: "SL-09", type: "copa", name: "Copa", wall: "back", x: 0, length: 6, depth: 4, floor: 0 };
const lay = (rooms) => ({ kanbans: [], areas: [], paths: [], rooms });

test("a última entrada não sai", () => {
  const l = lay([ent("SL-01"), copa]);
  assert.equal(isLastEntrance(l, "SL-01"), true);
  assert.equal(isLastEntrance(l, "SL-09"), false);
  assert.equal(removeItem(l, "SL-01").rooms.length, 2);
  assert.equal(removeWithUndo(l, "SL-01").removed, null);
  const two = lay([ent("SL-01"), ent("SL-02", 10)]);
  assert.equal(removeItem(two, "SL-01").rooms.length, 1);
  assert.ok(removeWithUndo(two, "SL-02").removed);
});

test("withDefaultEntrance: cria uma no meio da frente; com entrada, não mexe", () => {
  const l = withDefaultEntrance(lay([]));
  assert.equal(l.rooms.length, 1);
  assert.ok(isEntrance(l.rooms[0]));
  assert.deepEqual([l.rooms[0].wall, l.rooms[0].x, l.rooms[0].id], ["front", 0, "SL-01"]);
  assert.equal(hasEntrances(l), true);
  assert.equal(withDefaultEntrance(l), l);
  assert.equal(hasEntrances(lay([copa])), false);
});
