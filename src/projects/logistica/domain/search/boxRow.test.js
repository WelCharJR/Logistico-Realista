import test from "node:test";
import assert from "node:assert/strict";
import { boxAim } from "./boxRow.js";

const slot = (id, code) => ({ id, code });

test("mira na caixa escolhida e diz até onde vão as outras com o mesmo material", () => {
  const kanban = { x: 10, z: 5, rotation: 0, slots: [slot("D-2", "MS1"), slot("C-4", "MS1"), slot("C-5", "ms1 "), slot("A-9", "AN3")] };
  const aim = boxAim(kanban, kanban.slots[0]);
  assert.ok(Math.abs(aim.x - (10 + (1 - 4.5) * 0.5)) < 1e-9 && aim.z === 5);
  assert.deepEqual([aim.row.from, aim.row.to], [0, 1.5], "da coluna 2 à 5");
  assert.ok(Math.abs(aim.row.y - (aim.y + 0.26)) < 1e-9, "meio entre as fileiras C e D");
});

test("estante girada: o ponto acompanha o giro; caixa sozinha: sem outras dos lados", () => {
  const kanban = { x: 0, z: 0, rotation: 90, slots: [slot("A-1", "X")] };
  const aim = boxAim(kanban, kanban.slots[0]);
  assert.ok(Math.abs(aim.x) < 1e-9 && Math.abs(aim.z - 2.25) < 1e-9);
  assert.deepEqual([aim.row.from, aim.row.to, aim.row.y], [0, 0, aim.y]);
});
