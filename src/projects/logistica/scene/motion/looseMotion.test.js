import test from "node:test";
import assert from "node:assert/strict";
import { looseAtRest, stepLoose } from "./looseMotion.js";

// monte em rampa: 15 cm atrás, 6,5 cm na frente (como o da caixa)
const box = { minX: -0.18, maxX: 0.18, minZ: -0.27, maxZ: 0.27, ground: (z) => 0.065 + 0.085 * ((0.27 - z) / 0.54) };
const piece = (z = 0) => ({ x: 0, z, y: box.ground(z), vx: 0, vy: 0, vz: 0, ry: 0, spin: 0, r: 0.03 });
const rand = () => 0.5;
const run = (p, push, t) => { for (let s = 0; s < t; s += 1 / 60) stepLoose(p, push, box, 1 / 60, rand); return p; };

test("peça solta: parada no monte em rampa fica parada (atrito)", () => {
  const p = run(piece(), { az: 0, tilt: 0 }, 2);
  assert.equal(p.z, 0);
  assert.ok(looseAtRest(p));
});

test("peça solta: caixa puxada com força para a frente — a peça escorrega para trás e para na parede", () => {
  const p = piece();
  run(p, { az: 25, tilt: 0 }, 0.15); // tranco da puxada
  assert.ok(p.z < -0.1, "foi para trás: " + p.z);
  run(p, { az: 0, tilt: 0 }, 3);
  assert.ok(p.z >= box.minZ + p.r - 1e-9 && looseAtRest(p));
  assert.ok(p.y >= box.ground(p.z) - 1e-9, "sempre em cima do monte");
});

test("peça solta: tranco forte faz pular; caixa aberta inclinada faz escorregar para a frente", () => {
  const jump = piece();
  stepLoose(jump, { az: 40, tilt: 0 }, box, 1 / 60, rand);
  assert.ok(jump.vy > 0);
  const p = run(piece(-0.1), { az: 0, tilt: 0.6 }, 3);
  assert.ok(p.z > 0.2, "na frente: " + p.z);
});
