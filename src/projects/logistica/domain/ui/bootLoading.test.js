import test from "node:test";
import assert from "node:assert/strict";
import { bootDone, bootProgress } from "./bootLoading.js";

test("bootDone: some quando tudo que começou terminou e ficou quieto um instante", () => {
  const s = { scene: true };
  assert.equal(bootDone({ ...s, started: 3, done: 2, elapsedMs: 900, quietMs: 500 }), false);
  assert.equal(bootDone({ ...s, started: 3, done: 3, elapsedMs: 900, quietMs: 100 }), false, "pode vir mais carga logo atrás");
  assert.equal(bootDone({ ...s, started: 3, done: 3, elapsedMs: 900, quietMs: 250 }), true);
});

test("bootDone: só o código da tela chegou e a cena 3D ainda não começou — espera (celular lento)", () => {
  assert.equal(bootDone({ scene: false, started: 1, done: 1, elapsedMs: 2000, quietMs: 1500 }), false);
});

test("bootDone: nunca prende a pessoa (no máximo 8 s)", () => {
  assert.equal(bootDone({ started: 5, done: 1, elapsedMs: 8000, quietMs: 0 }), true);
});

test("bootProgress: fração entre 0 e 1, sem voltar para trás", () => {
  assert.equal(bootProgress({ started: 0, done: 0 }), 0);
  assert.equal(bootProgress({ started: 4, done: 1 }), 0.25);
  assert.equal(bootProgress({ started: 8, done: 2 }, 0.25), 0.25, "chegou mais carga: a barra não recua");
});
