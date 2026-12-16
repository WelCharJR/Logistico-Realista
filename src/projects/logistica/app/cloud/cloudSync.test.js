import test from "node:test";
import assert from "node:assert/strict";
import { createCloudSync, PENDING_KEY } from "./cloudSync.js";

// Servidor falso com o contrato de supabaseApi: revisões, inserir sem sobrescrever, aviso a todos.
function fakeServer() {
  const server = { rows: new Map(), site: null, subs: new Set(), states: new Set(), calls: [], down: false, hang: false, denied: new Set() };
  const emit = (ev) => server.subs.forEach((fn) => fn(ev));
  server.api = (sessionId, email = sessionId + "@x") => {
    const guard = () => {
      if (server.down) throw new Error("sem rede");
    };
    return {
      async fetchAll() {
        if (server.hang) return new Promise(() => {});
        guard();
        return { site: server.site && { ...server.site }, rows: [...server.rows.values()].map((r) => ({ ...r })) };
      },
      async insertBuilding({ id, ord, data }) {
        guard();
        server.calls.push(["insert", sessionId, id]);
        if (server.rows.has(id)) return { taken: true };
        const r = { id, ord, rev: 1, data, updated_by: email, session_id: sessionId };
        server.rows.set(id, r);
        emit({ table: "building", type: "upsert", ...r });
        return { ok: true, rev: 1 };
      },
      async updateBuilding({ id, ord, data }, { expectRev = null } = {}) {
        guard();
        server.calls.push(["update", sessionId, id, expectRev]);
        await server.beforeUpdate?.();
        const cur = server.rows.get(id);
        if (server.denied.has(sessionId)) return cur ? { denied: true, remote: { ...cur } } : { gone: true };
        if (!cur) return { gone: true };
        if (expectRev != null && cur.rev !== expectRev) return { conflict: true, remote: { ...cur } };
        const r = { id, ord, rev: cur.rev + 1, data, updated_by: email, session_id: sessionId };
        server.rows.set(id, r);
        emit({ table: "building", type: "upsert", ...r });
        return { ok: true, rev: r.rev };
      },
      async deleteBuilding(id) {
        guard();
        server.calls.push(["delete", sessionId, id]);
        server.rows.delete(id);
        emit({ table: "building", type: "delete", id, updated_by: null, session_id: sessionId });
        return { ok: true };
      },
      async saveSite(data, { expectRev = null } = {}) {
        guard();
        server.calls.push(["site", sessionId, expectRev]);
        if (server.denied.has(sessionId)) return { denied: true, remote: { ...server.site } };
        if (expectRev != null && server.site && server.site.rev !== expectRev) return { conflict: true, remote: { ...server.site } };
        server.site = { rev: (server.site?.rev ?? 0) + 1, data, updated_by: email, session_id: sessionId };
        emit({ table: "site", type: "upsert", id: "@site", ...server.site });
        return { ok: true, rev: server.site.rev };
      },
      subscribe(fn, onState = () => {}) {
        server.subs.add(fn);
        server.states.add(onState);
        onState("SUBSCRIBED");
        return () => (server.subs.delete(fn), server.states.delete(onState));
      },
    };
  };
  return server;
}

const mem = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m };
};
const factory = (buildings) => ({ version: 2, site: { ground: "grass", surfaces: [] }, buildings });
const B = (id, extra = {}) => ({ id, type: "hangar", name: id, ...extra });
const tick = () => new Promise((r) => setTimeout(r, 0));

function client(server, sessionId, opts = {}) {
  const events = { remote: [], conflict: [], gone: [], taken: [], status: [], merged: [] };
  const storage = opts.storage ?? mem();
  const sync = createCloudSync({
    api: server.api(sessionId),
    storage,
    sessionId,
    delayMs: opts.delayMs ?? 0,
    onRemote: (ev) => events.remote.push(ev),
    onConflict: (id, local, remote) => events.conflict.push({ id, local, remote }),
    onMerged: (id, data, info) => events.merged.push({ id, data, ...info }),
    onGone: (id, by) => events.gone.push({ id, by }),
    onIdTaken: (id) => events.taken.push(id),
    onDenied: (id) => (events.denied ??= []).push(id),
    isBusy: opts.isBusy,
    loadTimeoutMs: opts.loadTimeoutMs,
    retryMs: opts.retryMs,
    onStatus: (s) => events.status.push(s),
  });
  return { sync, events, storage };
}

async function seeded() {
  const server = fakeServer();
  const a = client(server, "A");
  const f0 = factory([B("H-01"), B("H-02")]);
  await a.sync.load();
  a.sync.seed(f0); // nuvem vazia: sobe a fábrica inicial (dois inserts e o pátio)
  await a.sync.flush();
  server.calls.length = 0;
  return { server, a, f0 };
}

test("envia só o prédio alterado; mudanças seguidas viram um envio", async () => {
  const { server, a, f0 } = await seeded();
  const f1 = factory([B("H-01", { name: "x" }), B("H-02")]);
  const f2 = factory([B("H-01", { name: "xy" }), B("H-02")]);
  a.sync.change(f0, f1);
  a.sync.change(f1, f2);
  await a.sync.flush();
  assert.deepEqual(server.calls, [["update", "A", "H-01", 1]], "confere a revisão de que partiu (para juntar se outro gravou antes)");
  assert.equal(server.rows.get("H-01").data.name, "xy");
  assert.equal(a.sync.isPending("H-01"), false);
});

test("ao vivo vale a última mudança; prédio apagado por outro não volta", async () => {
  const { server, a, f0 } = await seeded();
  server.rows.get("H-01").rev = 7; // alguém mexeu
  a.sync.change(f0, factory([B("H-01", { name: "meu" }), B("H-02")]));
  await a.sync.flush();
  assert.equal(server.rows.get("H-01").data.name, "meu");
  server.rows.delete("H-02");
  a.sync.change(f0, factory([B("H-01", { name: "meu" }), B("H-02", { name: "z" })]));
  await a.sync.flush();
  assert.equal(server.rows.has("H-02"), false);
  assert.deepEqual(a.events.gone.map((g) => g.id), ["H-02"]);
});

test("mudança feita sem rede que encontra versão mais nova no mesmo campo: a nuvem vale, avisa e o resto junta", async () => {
  const { server, a, f0 } = await seeded();
  a.sync.setOnline(false);
  const local = factory([B("H-01", { name: "offline" }), B("H-02", { name: "só eu" })]);
  a.sync.change(f0, local);
  await a.sync.flush();
  assert.equal(server.calls.length, 0, "sem rede não envia");
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 9, data: B("H-01", { name: "colega" }), updated_by: "colega@x" });
  await a.sync.setOnline(true);
  assert.equal(server.rows.get("H-01").data.name, "colega", "a da nuvem fica (a feita sem rede é a mais velha)");
  assert.equal(server.rows.get("H-02").data.name, "só eu", "o que ninguém mexeu sobe");
  assert.equal(a.events.merged.length, 1);
  assert.equal(a.events.merged[0].id, "H-01");
  assert.equal(a.events.merged[0].lost, true, "a parte perdida vai para backup");
  assert.equal(a.events.merged[0].by, "colega@x");
  assert.equal(a.events.merged[0].data.name, "colega");
  assert.equal(a.sync.isPending("H-01"), false);
});

test("pendentes guardados no navegador sobem na próxima vez, com conferência de revisão", async () => {
  const { server } = await seeded();
  const storage = mem({ [PENDING_KEY]: JSON.stringify({ pending: { "H-02": { baseRev: 1, offline: false } }, revs: { "H-02": 1 } }) });
  const b = client(server, "B", { storage });
  await b.sync.load();
  b.sync.change(factory([B("H-01"), B("H-02")]), factory([B("H-01"), B("H-02", { name: "depois" })]));
  await b.sync.flush();
  assert.deepEqual(server.calls.at(-1), ["update", "B", "H-02", 1], "carregado do navegador conta como feito sem rede");
});

test("prédio novo é inserido; código já usado por outro avisa para trocar", async () => {
  const { server, a, f0 } = await seeded();
  const b = client(server, "B");
  await b.sync.load();
  b.sync.change(f0, factory([B("H-01"), B("H-02"), B("H-03")]));
  await b.sync.flush();
  assert.equal(server.rows.get("H-03").updated_by, "B@x");
  a.sync.change(f0, factory([B("H-01"), B("H-02"), B("H-03", { name: "do A" })]));
  await a.sync.flush();
  assert.deepEqual(a.events.taken, ["H-03"]);
  assert.equal(server.rows.get("H-03").data.name, "H-03", "não sobrescreveu o do B");
});

test("o próprio envio não volta como mudança remota; o outro recebe", async () => {
  const { server, a, f0 } = await seeded();
  const b = client(server, "B");
  await b.sync.load();
  b.sync.start();
  a.sync.start();
  a.events.remote.length = 0;
  a.sync.change(f0, factory([B("H-01", { name: "A" }), B("H-02")]));
  await a.sync.flush();
  assert.equal(a.events.remote.length, 0);
  assert.deepEqual(b.events.remote.map((e) => [e.id, e.data.name]), [["H-01", "A"]]);
});

test("mudança remota num prédio com envio local esperando fica segurada e é descartada", async () => {
  const { server, a, f0 } = await seeded();
  const b = client(server, "B", { delayMs: 60_000 }); // B digitando: o envio espera juntar as letras
  await b.sync.load();
  b.sync.start();
  b.sync.change(f0, factory([B("H-01", { name: "B digitando" }), B("H-02")]));
  a.sync.change(f0, factory([B("H-01", { name: "A" }), B("H-02")]));
  await a.sync.flush();
  assert.equal(b.events.remote.length, 0, "segurada");
  await b.sync.flush();
  await tick();
  assert.equal(b.events.remote.filter((e) => e.id === "H-01").length, 0, "o local era mais novo");
  assert.equal(b.events.conflict.length, 0, "ao vivo não vira backup");
  assert.equal(server.rows.get("H-01").data.name, "B digitando", "no mesmo campo vale a última");
  assert.deepEqual(b.events.merged.map((m) => [m.id, m.conflicts, m.lost]), [["H-01", ["name"], false]], "e avisa que os dois mexeram no mesmo");
  b.sync.dispose();
});

test("falha de rede: fica sem conexão, guarda o pendente e tenta de novo ao voltar", async () => {
  const { server, a, f0 } = await seeded();
  server.down = true;
  a.sync.change(f0, factory([B("H-01", { name: "x" }), B("H-02")]));
  await a.sync.flush();
  assert.equal(a.events.status.at(-1) ?? "offline", "offline"); // sem evento = continuou "offline"
  assert.equal(a.sync.isPending("H-01"), true);
  server.down = false;
  await a.sync.setOnline(true);
  assert.equal(server.rows.get("H-01").data.name, "x");
  assert.equal(a.events.status.at(-1), "synced");
  a.sync.dispose();
});

test("apagar prédio e mudar o pátio", async () => {
  const { server, a, f0 } = await seeded();
  const next = { ...factory([B("H-01")]), site: { ground: "dirt", surfaces: [] } };
  a.sync.change(f0, next);
  await a.sync.flush();
  assert.equal(server.rows.has("H-02"), false);
  assert.equal(server.site.data.site.ground, "dirt");
});

test("ao voltar a rede, busca o que mudou enquanto estava sem conexão", async () => {
  const { server, a } = await seeded();
  server.rows.set("H-03", { id: "H-03", ord: 2, rev: 1, data: B("H-03"), updated_by: "c@x", session_id: "C" });
  await a.sync.load(); // já conhece o H-03 do colega, sem mudança desde então
  a.sync.start();
  a.sync.setOnline(false);
  server.rows.set("H-02", { ...server.rows.get("H-02"), rev: 5, data: B("H-02", { name: "novo" }), updated_by: "c@x", session_id: "C" });
  server.rows.delete("H-01");
  a.events.remote.length = 0;
  await a.sync.setOnline(true);
  assert.deepEqual(a.events.remote.map((e) => [e.type, e.id]).sort(), [["delete", "H-01"], ["upsert", "H-02"]]);
});

// ---------- revisão final ----------
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("abriu sem rede e a rede voltou: atualiza (não insere de novo nem renomeia)", async () => {
  const { server, f0 } = await seeded();
  server.down = true;
  const b = client(server, "B");
  assert.equal(await b.sync.load(), null);
  b.sync.change(f0, factory([B("H-01", { name: "sem rede" }), B("H-02")]));
  await b.sync.flush();
  server.down = false;
  await b.sync.setOnline(true);
  assert.equal(server.rows.get("H-01").data.name, "sem rede");
  assert.equal(b.events.taken.length, 0);
  assert.ok(!server.calls.some((c) => c[0] === "insert" && c[1] === "B"));
  b.sync.dispose();
});

test("nuvem vazia: nada sobe até alguém enviar a fábrica inteira (seed)", async () => {
  const server = fakeServer();
  const a = client(server, "A");
  const res = await a.sync.load();
  assert.equal(res.empty, true);
  const f = factory([B("H-01"), B("H-02")]);
  a.sync.change(f, factory([B("H-01", { name: "x" }), B("H-02")]));
  await a.sync.flush();
  assert.equal(server.calls.length, 0, "sem fábrica na nuvem não sobe pedaço");
  a.sync.seed(factory([B("H-01", { name: "x" }), B("H-02")]));
  await a.sync.flush();
  assert.deepEqual([...server.rows.keys()].sort(), ["H-01", "H-02"]);
  assert.ok(server.site, "o pátio também");
});

test("nuvem que não responde: desiste no tempo e fica sem conexão", async () => {
  const server = fakeServer();
  server.hang = true;
  const a = client(server, "A", { loadTimeoutMs: 20 });
  assert.equal(await a.sync.load(), null);
  assert.equal(a.events.status.at(-1) ?? "offline", "offline"); // sem evento = continuou "offline"
  a.sync.dispose();
});

test("falha no envio: tenta de novo sozinho (sem esperar o navegador avisar)", async () => {
  const { server, a, f0 } = await seeded();
  a.sync.dispose();
  const b = client(server, "B", { retryMs: 10 });
  await b.sync.load();
  server.down = true;
  b.sync.change(f0, factory([B("H-01", { name: "tenta" }), B("H-02")]));
  await b.sync.flush();
  assert.equal(b.events.status.at(-1), "offline");
  server.down = false;
  await wait(80);
  assert.equal(server.rows.get("H-01").data.name, "tenta");
  assert.equal(b.events.status.at(-1), "synced");
  b.sync.dispose();
});

test("conexão do tempo real caiu e voltou: busca o que mudou nesse meio-tempo (inclusive o pátio)", async () => {
  const { server, a } = await seeded();
  a.sync.start();
  server.states.forEach((fn) => fn("CHANNEL_ERROR"));
  server.rows.set("H-02", { ...server.rows.get("H-02"), rev: 4, data: B("H-02", { name: "perdido" }), session_id: "C", updated_by: "c@x" });
  server.site = { ...server.site, rev: server.site.rev + 1, data: { version: 2, site: { ground: "dirt", surfaces: [] } }, session_id: "C" };
  a.events.remote.length = 0;
  server.states.forEach((fn) => fn("SUBSCRIBED"));
  await wait(10);
  assert.deepEqual(a.events.remote.map((e) => e.id).sort(), ["@site", "H-02"]);
});

test("mudança remota espera o gesto (arrastar, digitar) terminar", async () => {
  const { server, a, f0 } = await seeded();
  let busy = true;
  const b = client(server, "B", { isBusy: () => busy });
  await b.sync.load();
  b.sync.start();
  a.sync.change(f0, factory([B("H-01", { name: "A" }), B("H-02")]));
  await a.sync.flush();
  await wait(20);
  assert.equal(b.events.remote.length, 0, "segurada durante o gesto");
  busy = false;
  await wait(400);
  assert.deepEqual(b.events.remote.map((e) => e.id), ["H-01"]);
  b.sync.dispose();
});

test("editor tirado da lista: a mudança é recusada (não é 'apagado por outra pessoa')", async () => {
  const { server, f0 } = await seeded();
  const b = client(server, "B");
  await b.sync.load();
  server.denied.add("B");
  b.sync.change(f0, factory([B("H-01", { name: "x" }), B("H-02")]));
  await b.sync.flush();
  assert.deepEqual(b.events.denied, ["H-01"]);
  assert.equal(b.events.gone.length, 0);
  assert.equal(b.sync.isPending("H-01"), false);
});

test("conta as mudanças guardadas sem rede e zera depois do envio", async () => {
  const { server, a, f0 } = await seeded();
  server.down = true;
  await a.sync.setOnline(false);
  const f1 = factory([B("H-01", { name: "x" }), B("H-02")]);
  const f2 = factory([B("H-01", { name: "x" }), B("H-02", { name: "y" })]);
  a.sync.change(f0, f1);
  a.sync.change(f1, f2);
  assert.equal(a.sync.pendingCount(), 2);
  server.down = false;
  await a.sync.setOnline(true);
  assert.equal(a.sync.pendingCount(), 0);
});

test("Wi-Fi sem internet: com mudanças guardadas, tentar de novo nunca mostra 'synced'", async (t) => {
  const server = fakeServer();
  server.down = true;
  const a = client(server, "A", { retryMs: 60_000 });
  t.after(() => a.sync.dispose());
  const f0 = factory([B("H-01")]);
  a.sync.setLatest(f0);
  await a.sync.load(); // abriu sem rede
  a.sync.change(f0, factory([B("H-01", { name: "x" })]));
  a.events.status.length = 0;
  await a.sync.setOnline(true); // a busca periódica tenta; a rede continua caída
  assert.ok(!a.events.status.includes("synced"), a.events.status.join(","));
  assert.equal(a.events.status.at(-1) ?? "offline", "offline"); // sem evento = continuou "offline"
  a.sync.dispose();
});

test("já lido e sem nada pendente: tentar de novo sem rede não pisca 'synced'", async (t) => {
  const { server, a } = await seeded();
  t.after(() => a.sync.dispose());
  await a.sync.setOnline(false);
  server.down = true;
  a.events.status.length = 0;
  await a.sync.setOnline(true);
  assert.deepEqual(a.events.status, []); // continua "offline", sem pisca-pisca
  a.sync.dispose();
});

test("mudança feita durante o próprio envio não vira conflito consigo mesmo depois de cair a rede", async () => {
  const { server, a, f0 } = await seeded();
  const f1 = factory([B("H-01", { name: "a" }), B("H-02")]);
  const f2 = factory([B("H-01", { name: "ab" }), B("H-02")]);
  a.sync.change(f0, f1);
  const sending = a.sync.flush(); // o envio de "a" já saiu
  a.sync.change(f1, f2); // e a pessoa continua digitando
  await sending;
  server.down = true;
  await a.sync.flush(); // a rede caiu: "ab" fica guardado como sem conexão
  server.down = false;
  await a.sync.setOnline(true);
  assert.deepEqual(a.events.conflict, []);
  assert.equal(server.rows.get("H-01").data.name, "ab");
  a.sync.dispose();
});

test("pátio: mudança feita durante o próprio envio também não vira conflito consigo mesmo", async () => {
  const { server, a, f0 } = await seeded();
  const s1 = { ...f0, site: { ...f0.site, ground: "asphalt" } };
  const s2 = { ...f0, site: { ...f0.site, ground: "concrete" } };
  a.sync.change(f0, s1);
  const sending = a.sync.flush();
  a.sync.change(s1, s2);
  await sending;
  server.down = true;
  await a.sync.flush();
  server.down = false;
  await a.sync.setOnline(true);
  assert.deepEqual(a.events.conflict, []);
  assert.match(JSON.stringify(server.site.data), /concrete/);
  a.sync.dispose();
});

test("duas pessoas ao mesmo tempo em kanbans diferentes do mesmo hangar: as duas mudanças ficam", async () => {
  const k = (id, x) => ({ id, x });
  const { server } = await seeded();
  const base = factory([B("H-01", { kanbans: [k("K-01", 0), k("K-02", 0)] }), B("H-02")]);
  const a = client(server, "A");
  await a.sync.load();
  a.sync.change(factory([B("H-01"), B("H-02")]), base);
  await a.sync.flush();
  const b = client(server, "B", { delayMs: 60_000 });
  await b.sync.load();
  b.sync.start();
  b.sync.setLatest(base);
  b.sync.change(base, factory([B("H-01", { kanbans: [k("K-01", 0), k("K-02", 7)] }), B("H-02")])); // B mexe no K-02
  a.sync.change(base, factory([B("H-01", { kanbans: [k("K-01", 5), k("K-02", 0)] }), B("H-02")])); // A mexe no K-01
  await a.sync.flush();
  await b.sync.flush();
  assert.deepEqual(server.rows.get("H-01").data.kanbans, [k("K-01", 5), k("K-02", 7)], "nenhuma se perdeu");
  assert.deepEqual(b.events.merged.map((m) => [m.id, m.conflicts, m.data.kanbans]), [["H-01", [], [k("K-01", 5), k("K-02", 7)]]], "B recebe o juntado para a tela");
  assert.equal(b.sync.isPending("H-01"), false);
  b.sync.dispose();
});

test("pátio: duas pessoas mudando coisas diferentes ao mesmo tempo também se juntam", async () => {
  const { server, a, f0 } = await seeded();
  const b = client(server, "B", { delayMs: 60_000 });
  await b.sync.load();
  b.sync.setLatest(f0);
  b.sync.change(f0, { ...f0, site: { ...f0.site, ground: "terra" } });
  a.sync.change(f0, { ...f0, site: { ...f0.site, surfaces: [{ id: "s1" }] } });
  await a.sync.flush();
  await b.sync.flush();
  assert.deepEqual(server.site.data.site, { ground: "terra", surfaces: [{ id: "s1" }] });
  assert.deepEqual(b.events.merged.map((m) => m.id), ["@site"]);
});

test("mudança local feita enquanto o juntado subia: a tela recebe as duas e ela sobe depois", async () => {
  const { server, f0 } = await seeded();
  const b = client(server, "B");
  await b.sync.load();
  const mine = factory([B("H-01", { name: "B" }), B("H-02")]);
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 5, data: B("H-01", { tag: "do A" }) });
  b.sync.setLatest(f0);
  b.sync.change(f0, mine);
  const later = factory([B("H-01", { name: "B", nota: "depois" }), B("H-02")]);
  // durante o envio a pessoa segue editando
  const run = b.sync.flush();
  b.sync.change(mine, later);
  await run;
  await b.sync.flush();
  const got = b.events.merged[0].data;
  assert.equal(got.tag, "do A");
  assert.equal(got.nota, "depois", "o que foi feito durante o envio não some da tela");
  assert.equal(server.rows.get("H-01").data.nota, "depois");
  assert.equal(server.rows.get("H-01").data.tag, "do A");
});

test("prédio apagado aqui enquanto a junção subia: não volta para a tela e sai da nuvem", async () => {
  const { server, f0 } = await seeded();
  const b = client(server, "B");
  await b.sync.load();
  server.rows.set("H-02", { ...server.rows.get("H-02"), rev: 5, data: B("H-02", { tag: "do A" }) });
  const mine = factory([B("H-01"), B("H-02", { name: "B" })]);
  b.sync.setLatest(f0);
  b.sync.change(f0, mine);
  const run = b.sync.flush();
  b.sync.change(mine, factory([B("H-01")])); // apaga durante o envio
  await run;
  await b.sync.flush();
  assert.deepEqual(b.events.merged, [], "nada volta para a tela");
  assert.equal(server.rows.has("H-02"), false);
});

test("mudança feita antes da primeira leitura, com revisão guardada velha: confere e não apaga o trabalho do outro", async () => {
  const { server } = await seeded();
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 5, data: B("H-01", { colega: true }) });
  const b = client(server, "B", { storage: mem({ [PENDING_KEY]: JSON.stringify({ pending: {}, revs: { "H-01": 1 } }) }) });
  const old = factory([B("H-01"), B("H-02")]);
  b.sync.change(old, factory([B("H-01", { name: "B" }), B("H-02")])); // antes do load
  await b.sync.load();
  await b.sync.flush();
  assert.equal(server.calls.find((c) => c[0] === "update")[3], 1, "conferiu a revisão de partida");
  assert.equal(server.rows.get("H-01").data.colega, true, "o do colega não sumiu");
  assert.equal(b.events.conflict.length, 1, "sem a versão de partida: backup e aviso");
});

test("pendente que sobrou no navegador, com a nuvem ainda na mesma revisão: recupera a versão de partida e junta", async () => {
  const { server } = await seeded();
  const storage = mem({ [PENDING_KEY]: JSON.stringify({ pending: { "H-01": { baseRev: 1, offline: false } }, revs: { "H-01": 1 } }) });
  const b = client(server, "B", { storage });
  await b.sync.load();
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 2, data: B("H-01", { colega: true }) });
  b.sync.change(factory([B("H-01"), B("H-02")]), factory([B("H-01", { name: "B" }), B("H-02")]));
  await b.sync.flush();
  assert.deepEqual([server.rows.get("H-01").data.colega, server.rows.get("H-01").data.name], [true, "B"]);
  assert.equal(b.events.conflict.length, 0);
});

test("a versão de partida não é gravada no navegador (o espaço é pequeno)", async () => {
  const { a, f0 } = await seeded();
  a.sync.setOnline(false);
  a.sync.change(f0, factory([B("H-01", { name: "x" }), B("H-02")]));
  assert.ok(a.sync.pendingOf("H-01").base, "na memória tem");
  const saved = a.storage.getItem(PENDING_KEY);
  assert.ok(saved.includes("H-01"), "o pendente está lá");
  assert.ok(!saved.includes('"base"'), "no navegador não");
});

test("edição feita com rede durante o envio de uma feita sem rede não herda o 'sem rede'", async () => {
  const { a, f0 } = await seeded();
  a.sync.setOnline(false);
  const f1 = factory([B("H-01", { name: "sem rede" }), B("H-02")]);
  a.sync.change(f0, f1);
  const back = a.sync.setOnline(true);
  a.sync.change(f1, factory([B("H-01", { name: "com rede" }), B("H-02")]));
  await back;
  assert.equal(a.sync.pendingOf("H-01")?.offline, false);
});

test("evento remoto atrasado (revisão que já se conhece) é ignorado", async () => {
  const { server, a } = await seeded();
  a.sync.start();
  a.events.remote.length = 0;
  server.subs.forEach((fn) => fn({ table: "building", type: "upsert", id: "H-01", rev: 1, data: B("H-01", { velho: true }), session_id: "X" }));
  assert.equal(a.events.remote.length, 0);
});

test("pátio recusado (conta sem permissão) não vira conflito", async () => {
  const { server, a, f0 } = await seeded();
  server.denied.add("A");
  a.sync.change(f0, { ...f0, site: { ...f0.site, ground: "terra" } });
  await a.sync.flush();
  assert.deepEqual(a.events.denied, ["@site"]);
  assert.equal(a.events.conflict.length, 0);
});

test("o outro mudou a posição do prédio na lista e eu só editei: fica a posição dele", async () => {
  const { server, a, f0 } = await seeded();
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 4, ord: 1 });
  server.rows.set("H-02", { ...server.rows.get("H-02"), rev: 4, ord: 0 });
  a.sync.change(f0, factory([B("H-01", { name: "meu" }), B("H-02")]));
  await a.sync.flush();
  assert.equal(server.rows.get("H-01").ord, 1, "não desfez a mudança de posição do outro");
  assert.equal(server.rows.get("H-01").data.name, "meu");
  assert.deepEqual(a.events.merged.map((m) => [m.id, m.ord, m.conflicts]), [["H-01", 1, []]]);
});

test("os dois mudaram a posição do prédio: fica a minha e avisa", async () => {
  const { server, a, f0 } = await seeded();
  const three = factory([B("H-01"), B("H-02"), B("H-03")]);
  a.sync.change(f0, three);
  await a.sync.flush();
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 9, ord: 2 });
  a.sync.change(three, factory([B("H-02"), B("H-01"), B("H-03")]));
  await a.sync.flush();
  assert.equal(server.rows.get("H-01").ord, 1);
  assert.deepEqual(a.events.merged.find((m) => m.id === "H-01").conflicts, ["posição na lista"]);
});

test("gravam de novo a cada tentativa de juntar: não desiste nem diz 'sem conexão'; tenta outra vez depois", async () => {
  const { server, a, f0 } = await seeded();
  let busyRounds = 4;
  server.rows.set("H-01", { ...server.rows.get("H-01"), rev: 2, data: B("H-01", { tag: 0 }) });
  // um colega grava logo antes de cada tentativa (até cansar)
  const before = async () => {
    if (busyRounds-- <= 0) return;
    const cur = server.rows.get("H-01");
    server.rows.set("H-01", { ...cur, rev: cur.rev + 1, data: { ...cur.data, tag: (cur.data.tag ?? 0) + 1 } });
  };
  a.sync.change(f0, factory([B("H-01", { name: "meu" }), B("H-02")]));
  server.beforeUpdate = before;
  await a.sync.flush();
  assert.equal(a.events.conflict.length, 0, "não virou 'conflito sem rede'");
  assert.equal(a.sync.isPending("H-01"), true, "fica para a próxima");
  server.beforeUpdate = null;
  await a.sync.flush();
  assert.equal(server.rows.get("H-01").data.name, "meu");
  assert.ok(server.rows.get("H-01").data.tag >= 3, "e o do colega também ficou");
});
