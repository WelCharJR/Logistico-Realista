import test from "node:test";
import assert from "node:assert/strict";
import { registerSw, requestPersist } from "./registerSw.js";

// Navegador falso: um registro com eventos, um "document" com visibilitychange.
function fake({ waiting = null, controller = null } = {}) {
  const listeners = {};
  const docListeners = {};
  const reg = {
    waiting,
    installing: null,
    updates: 0,
    update() {
      this.updates += 1;
    },
    addEventListener: (t, f) => (listeners[t] = f),
  };
  const sw = {
    controller,
    registered: null,
    register(url, opts) {
      this.registered = { url, opts };
      return Promise.resolve(reg);
    },
    swListeners: {},
    addEventListener(t, f) {
      this.swListeners[t] = f;
    },
  };
  const doc = { visibilityState: "visible", addEventListener: (t, f) => (docListeners[t] = f) };
  return { nav: { serviceWorker: sw }, doc, reg, listeners, docListeners };
}
const worker = (state = "installing") => {
  const l = {};
  return { state, messages: [], postMessage(m) { this.messages.push(m); }, addEventListener: (t, f) => (l[t] = f), fire: (t) => l[t]?.() };
};

test("fora do build de produção não registra nada", async () => {
  const f = fake();
  assert.equal(await registerSw({ nav: f.nav, doc: f.doc, prod: false, onUpdate() {} }), null);
  assert.equal(f.nav.serviceWorker.registered, null);
});

test("navegador sem service worker: segue sem ele", async () => {
  assert.equal(await registerSw({ nav: {}, doc: fake().doc, prod: true, onUpdate() {} }), null);
});

test("registra ./sw.js no escopo do app", async () => {
  const f = fake();
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate() {} });
  assert.deepEqual(f.nav.serviceWorker.registered, { url: "./sw.js", opts: { scope: "./" } });
});

test("versão nova já esperando (com app controlado): avisa uma vez", async () => {
  const f = fake({ waiting: worker("installed"), controller: {} });
  let n = 0;
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate: () => n++ });
  assert.equal(n, 1);
});

test("primeira instalação (sem controller) não é 'versão nova'", async () => {
  const f = fake({ waiting: worker("installed"), controller: null });
  let n = 0;
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate: () => n++ });
  assert.equal(n, 0);
});

test("versão nova baixada durante o uso: avisa quando termina de instalar", async () => {
  const f = fake({ controller: {} });
  let n = 0;
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate: () => n++ });
  const w = worker();
  f.reg.installing = w;
  f.listeners.updatefound();
  assert.equal(n, 0);
  w.state = "installed";
  f.reg.waiting = w;
  w.fire("statechange");
  assert.equal(n, 1);
});

test("Atualizar: manda a versão que espera assumir", async () => {
  const w = worker("installed");
  const f = fake({ waiting: w, controller: {} });
  const api = await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate() {} });
  api.apply();
  assert.deepEqual(w.messages, [{ type: "SKIP_WAITING" }]);
});

test("voltar para o app procura versão nova", async () => {
  const f = fake();
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate() {} });
  f.docListeners.visibilitychange();
  assert.equal(f.reg.updates, 1);
  f.doc.visibilityState = "hidden";
  f.docListeners.visibilitychange();
  assert.equal(f.reg.updates, 1);
});

test("armazenamento persistente: pede quando dá, não quebra quando não dá", async () => {
  assert.equal(await requestPersist({ storage: { persist: () => Promise.resolve(true) } }), true);
  assert.equal(await requestPersist({}), false);
  assert.equal(await requestPersist({ storage: { persist: () => Promise.reject(new Error("x")) } }), false);
});

test("outra aba trocou a versão (o worker novo assumiu esta aba): mostra o aviso", async () => {
  const f = fake({ controller: {} });
  let n = 0;
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate: () => n++ });
  f.nav.serviceWorker.swListeners.controllerchange();
  assert.equal(n, 1);
});

test("primeira instalação assumindo a aba não é 'versão nova'", async () => {
  const f = fake({ controller: null });
  let n = 0;
  await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate: () => n++ });
  f.nav.serviceWorker.swListeners.controllerchange();
  assert.equal(n, 0);
});

test("Atualizar sem versão esperando (já assumiu por outra aba): recarrega uma vez", async () => {
  const f = fake({ controller: {} });
  let reloads = 0;
  const api = await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate() {}, reload: () => reloads++ });
  api.apply();
  api.apply();
  assert.equal(reloads, 1);
});

test("Atualizar com versão esperando: recarrega quando ela assume", async () => {
  const w = worker("installed");
  const f = fake({ waiting: w, controller: {} });
  let reloads = 0;
  const api = await registerSw({ nav: f.nav, doc: f.doc, prod: true, onUpdate() {}, reload: () => reloads++ });
  api.apply();
  assert.equal(reloads, 0);
  f.nav.serviceWorker.swListeners.controllerchange();
  assert.equal(reloads, 1);
});
