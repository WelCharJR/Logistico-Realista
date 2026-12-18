import test from "node:test";
import assert from "node:assert/strict";
import { lawnMask } from "./lawnMask.js";

test("fábrica vazia: tudo gramado", () => {
  const m = lawnMask({ buildings: [] }, { cx: 0, cz: 0, size: 10, cells: 4 });
  assert.equal(m.length, 16);
  assert.ok(m.every((v) => v === 255));
});

test("prédio e rua tiram o gramado", () => {
  const b = { id: "P-01", type: "predio", x: 0, z: 0, width: 10, depth: 10, rotation: 0 };
  const road = { id: "S-01", kind: "road", width: 6, closed: false, points: [[-50, 20], [50, 20]] };
  const f = { buildings: [b], site: { surfaces: [road] } };
  const size = 100;
  const cells = 100; // 1 m por célula, janela de -50 a 50
  const m = lawnMask(f, { cx: 0, cz: 0, size, cells });
  const at = (x, z) => m[Math.floor(z + 50) * cells + Math.floor(x + 50)];
  assert.equal(at(0, 0), 0);
  assert.equal(at(0, 20), 0);
  assert.equal(at(30, -30), 255);
});

test("prédio girado: a folga de 1 m acompanha o giro", () => {
  const b = { id: "P-01", type: "predio", x: 0, z: 0, width: 20, depth: 4, rotation: 90 };
  const m = lawnMask({ buildings: [b] }, { cx: 0, cz: 0, size: 40, cells: 40 });
  const at = (x, z) => m[Math.floor(z + 20) * 40 + Math.floor(x + 20)];
  assert.equal(at(0.5, 8), 0, "ao longo do eixo girado");
  assert.equal(at(8, 0.5), 255, "fora, no sentido que era o comprimento");
});
