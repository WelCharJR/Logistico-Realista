import test from "node:test";
import assert from "node:assert/strict";
import { CABINET } from "./cabinet.js";
import { canAdd, packDrawer } from "./drawerLayout.js";

const rasa = (tools = []) => ({ id: "1", depth: "rasa", tools });
const funda = (tools = []) => ({ id: "6", depth: "funda", tools });
const tool = (type, size, id) => ({ id, type, size });

function overlaps(a, b) {
  return Math.abs(a.x - b.x) * 2 < a.w + b.w && Math.abs(a.z - b.z) * 2 < a.d + b.d;
}

test("15 chaves de mandril cabem numa gaveta rasa sem sobrepor", () => {
  const drawer = rasa(Array.from({ length: 15 }, (_, i) => tool("chave-mandril", "unica", `1-${i + 1}`)));
  const { spots, overflow } = packDrawer(drawer);
  assert.equal(spots.length, 15);
  assert.deepEqual(overflow, []);
  for (let i = 0; i < spots.length; i++) {
    for (let j = i + 1; j < spots.length; j++) assert.equal(overlaps(spots[i], spots[j]), false);
  }
});

test("4 furadeiras grandes cabem na funda; não entram na rasa (alta)", () => {
  const drills = Array.from({ length: 4 }, (_, i) => tool("furadeira", "grande", `6-${i + 1}`));
  assert.deepEqual(canAdd(rasa([]), tool("furadeira", "grande", "1-01")), { ok: false, reason: "alta" });
  assert.equal(packDrawer(funda(drills)).overflow.length, 0);
});

test("furadeira compacta entra na rasa", () => {
  assert.deepEqual(canAdd(rasa([]), tool("furadeira", "compacta", "1-01")), { ok: true });
});

test("gaveta cheia recusa com 'cheia'", () => {
  const drills = Array.from({ length: 6 }, (_, i) => tool("furadeira", "grande", `6-${i + 1}`));
  const drawer = funda(drills);
  assert.equal(packDrawer(drawer).overflow.length, 0);
  assert.deepEqual(canAdd(drawer, tool("furadeira", "grande", "6-07")), { ok: false, reason: "cheia" });
});

test("todos os recortes ficam dentro da área útil e respeitam a margem", () => {
  const tools = [
    ...Array.from({ length: 15 }, (_, i) => tool("chave-mandril", "unica", `1-${i + 1}`)),
    ...Array.from({ length: 4 }, (_, i) => tool("furadeira", "grande", `1-${i + 16}`)),
  ];
  const { spots } = packDrawer(rasa(tools));
  const halfW = CABINET.inner.w / 2 - 0.03;
  const halfD = CABINET.inner.d / 2 - 0.03;
  for (const spot of spots) {
    assert.ok(Math.abs(spot.x) + spot.w / 2 <= halfW + 1e-10);
    assert.ok(Math.abs(spot.z) + spot.d / 2 <= halfD + 1e-10);
  }
});
