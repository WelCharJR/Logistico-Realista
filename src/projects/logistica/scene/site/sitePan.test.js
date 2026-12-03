import test from "node:test";
import assert from "node:assert/strict";
import { clampTarget, zoomTowards, keyPanStep, panLimits, PAN } from "./sitePan.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≠ ${b}`);

test("câmera livre: o alvo fica dentro do pátio com folga", () => {
  const lim = panLimits({ minX: 0, maxX: 100, minZ: -50, maxZ: 50 });
  assert.deepEqual(lim, { minX: -PAN.margin, maxX: 100 + PAN.margin, minZ: -50 - PAN.margin, maxZ: 50 + PAN.margin });
  assert.deepEqual(clampTarget({ x: 9999, z: -9999 }, lim), { x: lim.maxX, z: lim.minZ });
  assert.deepEqual(clampTarget({ x: 10, z: 5 }, lim), { x: 10, z: 5 });
  assert.deepEqual(clampTarget({ x: 10, z: 5 }, null), { x: 10, z: 5 });
});

test("câmera livre: aproximar com a roda vai na direção do cursor", () => {
  const t = zoomTowards({ x: 0, z: 0 }, { x: 100, z: 40 }, 200, 100);
  close(t.x, 50);
  close(t.z, 20);
  const back = zoomTowards({ x: 0, z: 0 }, { x: 100, z: 40 }, 100, 200);
  close(back.x, -100); // afastar empurra para o lado oposto, como num mapa
});

test("câmera livre: setas e WASD andam no chão conforme o giro da câmera", () => {
  // giro 0: câmera ao sul (+z) olhando para o norte (−z)
  const up = keyPanStep(0, 100, "up");
  close(up.dx, 0);
  close(up.dz, -100 * PAN.keyStep);
  const right = keyPanStep(0, 100, "right");
  close(right.dx, 100 * PAN.keyStep);
  close(right.dz, 0);
  const turned = keyPanStep(Math.PI / 2, 100, "up"); // câmera a leste olhando para oeste
  close(turned.dx, -100 * PAN.keyStep);
  close(turned.dz, 0);
});
