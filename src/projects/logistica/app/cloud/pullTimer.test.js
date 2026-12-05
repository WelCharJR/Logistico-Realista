import test from "node:test";
import assert from "node:assert/strict";
import { PULL_MS, shouldPull, createPullTimer } from "./pullTimer.js";

test("intervalo: 5 minutos", () => assert.equal(PULL_MS, 300_000));

test("só busca com a aba visível, com rede e sem outra busca em andamento", () => {
  assert.equal(shouldPull({ hidden: false, onLine: true, inFlight: false }), true);
  assert.equal(shouldPull({ hidden: true, onLine: true, inFlight: false }), false);
  assert.equal(shouldPull({ hidden: false, onLine: false, inFlight: false }), false);
  assert.equal(shouldPull({ hidden: false, onLine: true, inFlight: true }), false);
});

// relógio e documento falsos
function rig() {
  const ticks = [];
  const docL = {};
  const doc = { hidden: false, addEventListener: (t, f) => (docL[t] = f), removeEventListener: (t) => delete docL[t] };
  const nav = { onLine: true };
  let calls = 0;
  let pending = null;
  const pull = () => {
    calls += 1;
    return pending ? pending.promise : Promise.resolve();
  };
  const timer = createPullTimer({
    pull,
    doc,
    nav,
    intervalMs: 1000,
    setInterval: (f, ms) => (ticks.push({ f, ms }), ticks.length),
    clearInterval: (id) => (ticks[id - 1].f = null),
  });
  const tick = async () => {
    ticks[0].f?.();
    await new Promise((r) => setImmediate(r));
  };
  const hold = () => {
    let resolve;
    pending = { promise: new Promise((r) => (resolve = r)) };
    return () => (pending = null, resolve());
  };
  return { timer, doc, nav, docL, tick, hold, calls: () => calls, ticks };
}

test("a cada intervalo, busca uma vez", async () => {
  const r = rig();
  assert.equal(r.ticks[0].ms, 1000);
  await r.tick();
  await r.tick();
  assert.equal(r.calls(), 2);
});

test("aba escondida ou sem rede: não busca", async () => {
  const r = rig();
  r.doc.hidden = true;
  await r.tick();
  r.doc.hidden = false;
  r.nav.onLine = false;
  await r.tick();
  assert.equal(r.calls(), 0);
});

test("voltar para o app busca na hora", async () => {
  const r = rig();
  r.docL.visibilitychange();
  assert.equal(r.calls(), 1);
  r.doc.hidden = true;
  r.docL.visibilitychange();
  assert.equal(r.calls(), 1);
});

test("busca ainda em andamento: o próximo tique não empilha outra", async () => {
  const r = rig();
  const release = r.hold();
  await r.tick();
  await r.tick();
  assert.equal(r.calls(), 1);
  release();
  await new Promise((res) => setImmediate(res));
  await r.tick();
  assert.equal(r.calls(), 2);
});

test("busca que falha não trava as próximas", async () => {
  const r = rig();
  let n = 0;
  const t = createPullTimer({ pull: () => (n++, Promise.reject(new Error("x"))), doc: r.doc, nav: r.nav, intervalMs: 5, setInterval: (f) => (r.ticks.push({ f }), r.ticks.length), clearInterval() {} });
  r.ticks.at(-1).f();
  await new Promise((res) => setImmediate(res));
  r.ticks.at(-1).f();
  assert.equal(n, 2);
  t.dispose();
});

test("depois de dispose, nada mais busca", async () => {
  const r = rig();
  r.timer.dispose();
  await r.tick();
  r.docL.visibilitychange?.();
  assert.equal(r.calls(), 0);
});
