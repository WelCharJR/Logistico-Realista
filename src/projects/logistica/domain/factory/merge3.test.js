import test from "node:test";
import assert from "node:assert/strict";
import { merge3 } from "./merge3.js";

const k = (id, x, extra = {}) => ({ id, name: id, x, z: 0, ...extra });
const hangar = (kanbans, more = {}) => ({ id: "H-01", hall: { width: 60, depth: 40 }, kanbans, areas: [], ...more });

test("merge3: cada um mexeu num kanban diferente — as duas mudanças ficam", () => {
  const base = hangar([k("K-01", 0), k("K-02", 10)]);
  const local = hangar([k("K-01", 5), k("K-02", 10)]);
  const remote = hangar([k("K-01", 0), k("K-02", 20)]);
  const { merged, conflicts } = merge3(base, local, remote);
  assert.deepEqual(merged.kanbans.map((x) => x.x), [5, 20]);
  assert.deepEqual(conflicts, []);
});

test("merge3: os dois mexeram no mesmo campo do mesmo kanban — fica a versão local e o conflito é contado", () => {
  const base = hangar([k("K-01", 0)]);
  const { merged, conflicts } = merge3(base, hangar([k("K-01", 5)]), hangar([k("K-01", 9)]));
  assert.equal(merged.kanbans[0].x, 5);
  assert.deepEqual(conflicts, ["kanbans K-01"]);
});

test("merge3: mesmo kanban, campos diferentes — junta os dois campos sem conflito", () => {
  const base = hangar([k("K-01", 0)]);
  const { merged, conflicts } = merge3(base, hangar([k("K-01", 5)]), hangar([{ ...k("K-01", 0), name: "Rebites" }]));
  assert.deepEqual([merged.kanbans[0].x, merged.kanbans[0].name], [5, "Rebites"]);
  assert.deepEqual(conflicts, []);
});

test("merge3: um criou, o outro apagou — criados dos dois lados ficam, apagado sai", () => {
  const base = hangar([k("K-01", 0), k("K-02", 10)]);
  const local = hangar([k("K-01", 0), k("K-02", 10), k("K-03", 30)]);
  const remote = hangar([k("K-01", 0), k("K-04", 40)]);
  const { merged, conflicts } = merge3(base, local, remote);
  assert.deepEqual(merged.kanbans.map((x) => x.id), ["K-01", "K-04", "K-03"], "o K-04 entra depois do K-01, como estava lá");
  assert.deepEqual(conflicts, []);
});

test("merge3: um apagou e o outro mudou o mesmo kanban — o mudado fica (não some trabalho) e conta conflito", () => {
  const base = hangar([k("K-01", 0)]);
  const { merged, conflicts } = merge3(base, hangar([]), hangar([k("K-01", 7)]));
  assert.deepEqual(merged.kanbans.map((x) => x.x), [7]);
  assert.deepEqual(conflicts, ["kanbans K-01"]);
});

test("merge3: caixas (slots) dentro do kanban também se juntam uma a uma", () => {
  const slots = (a, b) => [{ id: "A1", code: a }, { id: "A2", code: b }];
  const base = hangar([k("K-01", 0, { slots: slots("", "") })]);
  const local = hangar([k("K-01", 0, { slots: slots("PN-1", "") })]);
  const remote = hangar([k("K-01", 0, { slots: slots("", "PN-2") })]);
  assert.deepEqual(merge3(base, local, remote).merged.kanbans[0].slots.map((s) => s.code), ["PN-1", "PN-2"]);
});

test("merge3: listas sem id (pontos de um caminho) são um valor só; campo novo e campo apagado contam", () => {
  const base = { points: [{ x: 0 }], a: 1, b: 2 };
  const local = { points: [{ x: 1 }], a: 1, b: 2, novo: true };
  const remote = { points: [{ x: 0 }], a: 1 };
  assert.deepEqual(merge3(base, local, remote).merged, { points: [{ x: 1 }], a: 1, novo: true });
});

test("merge3: nada mudou de um lado — devolve o outro inteiro (a mesma referência)", () => {
  const base = hangar([k("K-01", 0)]);
  const remote = hangar([k("K-01", 3)]);
  assert.equal(merge3(base, structuredClone(base), remote).merged, remote);
});

test("merge3: prefer remote (mudança feita sem rede, mais antiga) — no mesmo campo fica a da nuvem", () => {
  const base = hangar([k("K-01", 0), k("K-02", 0)]);
  const local = hangar([k("K-01", 5), k("K-02", 1)]);
  const remote = hangar([k("K-01", 9), k("K-02", 0)]);
  const { merged, conflicts } = merge3(base, local, remote, { prefer: "remote" });
  assert.deepEqual(merged.kanbans.map((x) => x.x), [9, 1]);
  assert.deepEqual(conflicts, ["kanbans K-01"]);
});

test("merge3: lista com id repetido é tratada como um valor só (nenhum item some na junção)", () => {
  const dup = (x) => [{ id: "a", x }, { id: "a", x: x + 1 }];
  const { merged, conflicts } = merge3({ l: dup(0) }, { l: dup(5) }, { l: dup(9) });
  assert.deepEqual(merged.l, dup(5));
  assert.deepEqual(conflicts, ["l"]);
});

const ids = (list) => list.map((x) => x.id);

test("merge3: o outro reordenou e eu não — fica a ordem dele, sem conflito", () => {
  const base = hangar([k("K-01", 0), k("K-02", 0), k("K-03", 0)]);
  const local = hangar([k("K-01", 5), k("K-02", 0), k("K-03", 0)]);
  const remote = hangar([k("K-03", 0), k("K-01", 0), k("K-02", 0)]);
  const { merged, conflicts } = merge3(base, local, remote);
  assert.deepEqual(ids(merged.kanbans), ["K-03", "K-01", "K-02"]);
  assert.equal(merged.kanbans[1].x, 5);
  assert.deepEqual(conflicts, []);
});

test("merge3: os dois reordenaram diferente — fica a minha ordem e avisa", () => {
  const base = hangar([k("K-01", 0), k("K-02", 0), k("K-03", 0)]);
  const local = hangar([k("K-02", 0), k("K-01", 0), k("K-03", 0)]);
  const remote = hangar([k("K-03", 0), k("K-01", 0), k("K-02", 0)]);
  const { merged, conflicts } = merge3(base, local, remote);
  assert.deepEqual(ids(merged.kanbans), ["K-02", "K-01", "K-03"]);
  assert.deepEqual(conflicts, ["kanbans (ordem)"]);
});

test("merge3: item novo que o outro pôs no meio fica no meio (depois do mesmo vizinho)", () => {
  const base = hangar([k("K-01", 0), k("K-02", 0)]);
  const local = hangar([k("K-01", 1), k("K-02", 0)]);
  const remote = hangar([k("K-01", 0), k("K-09", 0), k("K-02", 0)]);
  assert.deepEqual(ids(merge3(base, local, remote).merged.kanbans), ["K-01", "K-09", "K-02"]);
});

test("merge3: os dois reordenaram e a local foi feita sem rede — fica a ordem da nuvem", () => {
  const base = hangar([k("K-01", 0), k("K-02", 0), k("K-03", 0)]);
  const local = hangar([k("K-02", 0), k("K-01", 0), k("K-03", 0)]);
  const remote = hangar([k("K-03", 0), k("K-01", 0), k("K-02", 0)]);
  assert.deepEqual(ids(merge3(base, local, remote, { prefer: "remote" }).merged.kanbans), ["K-03", "K-01", "K-02"]);
});
