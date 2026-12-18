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

// referência: o jeito direto (célula a célula, perguntando a peça de terreno e os prédios)
import { surfaceAt } from "../../domain/factory/siteSurfaces.js";
import { toLocal } from "../../domain/factory/pose.js";
function lawnMaskDireto(factory, { cx, cz, size, cells }) {
  const out = new Uint8Array(cells * cells);
  const step = size / cells;
  for (let j = 0; j < cells; j++)
    for (let i = 0; i < cells; i++) {
      const pt = { x: cx - size / 2 + (i + 0.5) * step, z: cz - size / 2 + (j + 0.5) * step };
      const perto = (factory.buildings ?? []).some((b) => {
        const p = toLocal(b, pt);
        return Math.abs(p.x) <= b.width / 2 + 1 && Math.abs(p.z) <= b.depth / 2 + 1;
      });
      if (!surfaceAt(factory, pt) && !perto) out[j * cells + i] = 255;
    }
  return out;
}

function fabricaCheia(seed = 7) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const buildings = Array.from({ length: 20 }, (_, i) => ({ id: `P-${i}`, type: "predio", x: r() * 120 - 60, z: r() * 120 - 60, width: 8 + r() * 30, depth: 8 + r() * 30, rotation: r() * 90 }));
  const kinds = ["pavement", "parking", "runway", "taxiway", "dirt_runway", "bus_stop"];
  const rects = Array.from({ length: 40 }, (_, i) => ({ id: `R-${i}`, kind: kinds[i % kinds.length], x: r() * 120 - 60, z: r() * 120 - 60, width: 4 + r() * 20, depth: 4 + r() * 20, rotation: r() * 180 }));
  const roads = Array.from({ length: 20 }, (_, i) => ({ id: `S-${i}`, kind: "road", width: 4 + r() * 6, closed: i % 4 === 0, points: Array.from({ length: 10 }, () => [r() * 140 - 70, r() * 140 - 70]) }));
  return { buildings, site: { surfaces: [...rects, ...roads] } };
}

test("rápida e igual ao jeito direto, numa fábrica cheia (20 prédios, 40 pavimentos, 20 ruas)", () => {
  const f = fabricaCheia();
  const opts = { cx: 3, cz: -4, size: 135, cells: 270 };
  let m;
  let ms = Infinity;
  for (let k = 0; k < 3; k++) {
    const t0 = performance.now(); // melhor de 3: não depende da carga da máquina na hora
    m = lawnMask(f, opts);
    ms = Math.min(ms, performance.now() - t0);
  }
  assert.deepEqual(m, lawnMaskDireto(f, opts));
  assert.ok(ms < 60, `levou ${ms.toFixed(0)} ms (o jeito direto levava ~340 ms)`);
  assert.ok(m.some((v) => v === 0) && m.some((v) => v === 255));
});
