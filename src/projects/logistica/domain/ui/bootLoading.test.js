import test from "node:test";
import assert from "node:assert/strict";
import { bootDone, bootProgress } from "./bootLoading.js";

test("bootDone: some quando tudo que começou terminou e ficou quieto um instante", () => {
  assert.equal(bootDone({ started: 3, done: 2, elapsedMs: 900, quietMs: 500 }), false);
  assert.equal(bootDone({ started: 3, done: 3, elapsedMs: 900, quietMs: 100 }), false, "pode vir mais carga logo atrás");
  assert.equal(bootDone({ started: 3, done: 3, elapsedMs: 900, quietMs: 250 }), true);
  assert.equal(bootDone({ started: 0, done: 0, elapsedMs: 300, quietMs: 300 }), true, "nada a carregar: some rápido");
});

test("bootDone: nunca prende a pessoa (no máximo 8 s)", () => {
  assert.equal(bootDone({ started: 5, done: 1, elapsedMs: 8000, quietMs: 0 }), true);
});

test("bootProgress: fração entre 0 e 1, sem voltar para trás", () => {
  assert.equal(bootProgress({ started: 0, done: 0 }), 0);
  assert.equal(bootProgress({ started: 4, done: 1 }), 0.25);
  assert.equal(bootProgress({ started: 8, done: 2 }, 0.25), 0.25, "chegou mais carga: a barra não recua");
});
