import test from "node:test";
import assert from "node:assert/strict";
import { buildPescador } from "./buildPescador.js";
import { emptyPescador, pescadorHeight } from "../../domain/pescador/pescador.js";

test("armário: uma caixa por posição, de baixo para cima, com tampa; altura pelo número de caixas", () => {
  const p = { ...emptyPescador("PE-01", "Linha"), x: 2, z: 3, rotation: 90 };
  const g = buildPescador(p);
  assert.deepEqual([g.userData.id, g.userData.kind], ["PE-01", "pescador"]);
  const boxes = g.userData.boxes;
  assert.deepEqual(boxes.map((b) => b.userData.drawerId), ["1", "2", "3", "4", "5", "6", "7", "8", "9", "10"]);
  assert.ok(boxes.every((b, i) => i === 0 || b.position.y > boxes[i - 1].position.y));
  assert.ok(boxes.every((b) => b.userData.lid && Number.isFinite(b.userData.closedZ)));
  assert.ok(Math.abs(g.userData.height - pescadorHeight(10)) < 1e-9);
  assert.deepEqual([g.position.x, g.position.z], [2, 3]);
  assert.ok(Math.abs(g.rotation.y - Math.PI / 2) < 1e-9);
  let cells = 0;
  g.traverse((o) => o.userData.toolId && cells++);
  assert.equal(cells, 0); // caixinhas só existem com a caixa aberta (pescadorControl)
});
