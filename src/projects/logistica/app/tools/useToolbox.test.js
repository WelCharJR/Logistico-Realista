import test from "node:test";
import assert from "node:assert/strict";

// A caixa de verdade (useToolbox + useToolCheckouts no React) com um servidor de mentira e uma
// página mínima: os hooks não desenham nada, só precisam de um lugar para montar.
process.env.NODE_ENV = "production";
const saved = new Map();
globalThis.localStorage = { getItem: (k) => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, String(v)), removeItem: (k) => saved.delete(k) };
globalThis.window = globalThis;
globalThis.HTMLIFrameElement = class {};
const listens = { addEventListener() {}, removeEventListener() {} };
const React = (await import("react")).default;
const { createRoot } = (await import("react-dom/client")).default;
const { useToolbox } = await import("./useToolbox.js");
const { useToolCheckouts } = await import("./useToolCheckouts.js");
const { CheckoutContext } = await import("../../ui/tools/checkoutContext.js");
const { dialogs } = await import("../../ui/common/dialogs.js");

const KEY = "logistico:caixa:u1:H-02";
const wait = (ms = 15) => new Promise((r) => setTimeout(r, ms));
const T = (toolId) => ({ cabinetId: "G-01", toolId });
const layout = { kanbans: [], areas: [{ id: "A-1", name: "Asa" }, { id: "A-2", name: "Porta" }], cabinets: [{ id: "G-01", drawers: [{ id: "1", tools: ["T1", "T2", "T3"].map((id) => ({ id, type: "martelo", name: id })) }] }] };
const draftIds = () => JSON.parse(saved.get(KEY) || "[]").map((r) => r.toolId);

function fakeServer() {
  const s = { rows: [], fails: () => false, insertMs: 1, updateMs: 1, updates: 0, listMs: 1, echo: true };
  const send = (row) => s.onRow?.({ new: { ...row } });
  s.giveBackAs = (toolId) => {
    const row = s.rows.find((r) => r.tool_id === toolId && !r.returned_at);
    Object.assign(row, { returned_at: new Date().toISOString(), returned_by: "u2", returned_by_name: "Ana" });
    send(row);
  };
  s.reconnect = () => s.ready("SUBSCRIBED");
  const run = async (q) => {
    if (q.op === "insert") {
      await wait(s.insertMs);
      if (s.fails(q.row.tool_id)) throw new Error("sem rede");
      const row = { id: "r" + s.rows.length, ...q.row, taken_by: "u1", taken_by_name: "Eu", taken_at: new Date().toISOString(), returned_at: null };
      s.rows.push(row);
      if (s.echo) send(row);
      return { data: { ...row } };
    }
    if (q.op === "update") {
      s.updates++;
      await wait(s.updateMs);
      const row = s.rows.find((r) => r.id === q.id && !r.returned_at);
      if (s.fails(row?.tool_id)) throw new Error("sem rede");
      if (row) Object.assign(row, { returned_at: new Date().toISOString(), returned_by: "u1", returned_by_name: "Eu" });
      return { data: row ? [{ ...row }] : [] };
    }
    const data = s.rows.filter((r) => (q.past ? r.returned_at : !r.returned_at)).map((r) => ({ ...r }));
    await wait(s.listMs);
    return { data };
  };
  const query = () => {
    const q = { op: "list" };
    const p = { insert: (row) => (Object.assign(q, { op: "insert", row }), p), update: () => ((q.op = "update"), p), eq: (k, v) => (k === "id" && (q.id = v), p), not: () => ((q.past = true), p), then: (a, b) => run(q).then(a, b) };
    for (const k of ["select", "is", "gte", "order", "limit", "abortSignal", "single"]) p[k] = () => p;
    return p;
  };
  const channel = { on: (_a, _b, fn) => ((s.onRow = fn), channel), subscribe: (fn) => ((s.ready = fn), fn("SUBSCRIBED"), channel) };
  s.client = { from: query, channel: () => channel, removeChannel() {} };
  return s;
}

async function open(t, { draft = [], first = layout, loaded = true } = {}) {
  saved.clear();
  if (draft.length) saved.set(KEY, JSON.stringify(draft.map(T)));
  const server = fakeServer();
  const app = { server, notices: [] };
  const say = (text) => text && app.notices.push(text);
  const store = { updateBuildings() {} };
  const h = React.createElement;
  function Hangar({ id, plant, ready }) {
    app.box = useToolbox({ layout: plant, buildingId: id, viewOnly: true, setNotice: say, loaded: ready });
    return null;
  }
  function App() {
    const [s, set] = React.useState({ id: "H-02", plant: first, ready: loaded });
    app.set = (change) => set((old) => ({ ...old, ...change }));
    const co = useToolCheckouts({ client: server.client, state: "editor", uid: "u1", onCloud: true, store, setNotice: say });
    return h(CheckoutContext.Provider, { value: co }, h(Hangar, { key: s.id, ...s }));
  }
  const root = createRoot({ nodeType: 1, nodeName: "DIV", tagName: "DIV", namespaceURI: "http://www.w3.org/1999/xhtml", textContent: "", ownerDocument: { nodeType: 9, ...listens }, ...listens, appendChild() {}, removeChild() {}, insertBefore() {} });
  root.render(h(App));
  t.after(() => root.unmount());
  await wait(40);
  app.leave = async (answer) => {
    app.box.leaving(() => app.set({ id: "H-03" }));
    await wait(5);
    dialogs.answer(answer);
    await wait(40);
  };
  return app;
}

test("sair com 'Esvaziar': as separadas não voltam no próximo acesso, mesmo depois de mexer na área", async (t) => {
  const app = await open(t, { draft: ["T1", "T2"] });
  app.box.setAreaId("A-2");
  await wait();
  await app.leave("esvaziar");
  assert.deepEqual(draftIds(), []);
});

test("sair com 'Levar agora': registradas no servidor, saem das guardadas no aparelho", async (t) => {
  const app = await open(t, { draft: ["T1", "T2"] });
  await app.leave("levar");
  assert.equal(app.server.rows.length, 2);
  assert.deepEqual(draftIds(), []);
});

test("rede caiu no meio do Levar: a nova tentativa vai para a mesma área; depois volta a sugerida", async (t) => {
  const app = await open(t, { draft: ["T1", "T2"] });
  app.box.setAreaId("A-2");
  app.server.fails = (id) => id === "T2";
  await wait();
  await app.box.take();
  await wait();
  assert.equal(app.box.areaId, "A-2");
  app.server.fails = () => false;
  await app.box.take();
  await wait();
  assert.deepEqual(app.server.rows.map((r) => r.area_id), ["A-2", "A-2"]);
  app.box.tap(T("T3"));
  await wait();
  assert.equal(app.box.areaId, "");
});

test("a fábrica da nuvem ainda não chegou: as separadas ficam guardadas, sem aviso de 'não existe mais'", async (t) => {
  const app = await open(t, { draft: ["T1", "T2"], first: { ...layout, cabinets: [] }, loaded: false });
  assert.deepEqual([draftIds(), app.notices], [["T1", "T2"], []]);
  app.set({ plant: layout, ready: true });
  await wait();
  assert.equal(app.box.summary.drafts, 2);
  app.set({ plant: { ...layout, cabinets: [] } });
  await wait();
  assert.deepEqual(draftIds(), []);
  assert.match(app.notices.join(" "), /não existe mais/);
});

test("ferramenta tocada durante o Levar: a caixa não fecha com ela por registrar; a que está indo não sai", async (t) => {
  const app = await open(t, { draft: ["T1"] });
  app.box.open("aberta");
  app.server.insertMs = 40;
  await wait();
  const sent = app.box.take();
  await wait(5);
  app.box.tap(T("T1"));
  app.box.tap(T("T2"));
  await sent;
  await wait();
  assert.deepEqual([app.box.lid, app.box.summary.drafts, app.box.summary.mine], ["aberta", 1, 1]);
  assert.deepEqual(draftIds(), ["T2"]);
});

test("marcada que outra pessoa devolveu: se eu pegar de novo, não volta já marcada para devolver", async (t) => {
  const app = await open(t, { draft: ["T1"] });
  app.box.open("aberta");
  await app.box.take();
  app.box.open("aberta");
  await wait();
  app.box.setMode("devolver");
  await wait();
  app.box.tapInBox("G-01|T1");
  await wait();
  assert.equal(app.box.summary.checked, 1);
  app.server.giveBackAs("T1");
  await wait();
  app.box.tap(T("T1"));
  await wait();
  await app.box.take();
  await wait();
  assert.deepEqual([app.box.mode, app.box.summary.mine, app.box.summary.checked], ["pegar", 1, 0]);
});

test("lista pedida antes do Levar e entregue depois não apaga o que acabou de ser registrado", async (t) => {
  const app = await open(t, { draft: ["T1"] });
  Object.assign(app.server, { listMs: 60, echo: false });
  app.server.reconnect();
  await wait(5);
  await app.box.take();
  await wait(100);
  assert.equal(app.box.summary.mine, 1);
});

const stateOf = (app, id) => app.box.items.find((i) => i.key === "G-01|" + id)?.state;
async function returning(t) {
  const app = await open(t, { draft: ["T1", "T2", "T3"] });
  app.box.open("aberta");
  await app.box.take();
  await wait();
  app.box.open("aberta");
  await wait();
  app.box.setMode("devolver");
  await wait();
  return app;
}
const mark = async (app, id) => (app.box.tapInBox("G-01|" + id), wait());

test("devolver uma de três: as outras seguem 'com você', sem virar falta", async (t) => {
  const app = await returning(t);
  await mark(app, "T1");
  await app.box.giveBack();
  await wait();
  assert.deepEqual(app.box.items.map((i) => i.state), ["comigo", "comigo"]);
  assert.deepEqual([app.box.mode, app.box.lid], ["devolver", "aberta"]);
});

test("servidor lento: a devolvida parte na hora e dá para devolver outra sem esperar; a última fecha a caixa", async (t) => {
  const app = await returning(t);
  app.server.updateMs = 60;
  await mark(app, "T1");
  const first = app.box.giveBack();
  app.box.giveBack(); // dois cliques: uma gravação só
  await wait();
  assert.deepEqual([stateOf(app, "T1"), app.server.updates, app.box.summary.mine], ["devolvendo", 1, 3]);
  await mark(app, "T2");
  await mark(app, "T3");
  assert.equal(stateOf(app, "T2"), "marcada");
  await Promise.all([first, app.box.giveBack()]);
  await wait();
  assert.deepEqual([app.box.items.length, app.box.lid, app.server.updates], [0, "fechada", 3]);
});

test("a devolução não gravou: a ferramenta continua com você, ainda marcada", async (t) => {
  const app = await returning(t);
  app.server.fails = (id) => id === "T1";
  await mark(app, "T1");
  await mark(app, "T2");
  await app.box.giveBack();
  await wait();
  assert.deepEqual([stateOf(app, "T1"), stateOf(app, "T2"), stateOf(app, "T3")], ["marcada", undefined, "comigo"]);
  assert.match(app.notices.at(-1), /1 não registrada/);
});
