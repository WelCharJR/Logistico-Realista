import test from "node:test";
import assert from "node:assert/strict";
import { BADGES, badgeNames, badgeText, badgeUse, borrowedOf } from "./badges.js";
import { fromRow, legacyCheckouts } from "./checkouts.js";
import { checkOut } from "./cabinetEdits.js";
import { normalizeCabinet } from "./cabinet.js";
import { closingRow } from "./shiftClose.js";
import { boxSummary } from "./toolbox.js";

const own = (n) => Array.from({ length: n }, () => ({ badgeOwner: null }));

test("conta: a própria ocupa, a emprestada não, a separada reserva", () => {
  assert.equal(BADGES, 15);
  assert.deepEqual(badgeUse([...own(7), { badgeOwner: "Ana" }], 2), { own: 7, used: 9, free: 6, over: 0 });
  assert.deepEqual(badgeUse(own(14), 3), { own: 14, used: 15, free: 0, over: 2 });
  assert.deepEqual(badgeUse(own(17), 1), { own: 17, used: 15, free: 0, over: 1 }, "retiradas de antes da conta");
  assert.deepEqual(badgeUse([], 0), { own: 0, used: 0, free: 15, over: 0 });
});

test("devolver uma própria libera; a emprestada continua emprestada", () => {
  assert.equal(badgeUse([...own(14), { badgeOwner: "" }], 0).free, 1);
});

test("emprestadas são as últimas separadas", () => {
  assert.deepEqual(borrowedOf(["a", "b", "c"], 2), ["b", "c"]);
  assert.deepEqual(borrowedOf(["a", "b"], 0), []);
});

test("linha ou marcação sem o dado novo é chapinha própria", () => {
  assert.equal(fromRow({ id: "1" }).badgeOwner, null);
  assert.equal(fromRow({ id: "1", badge_owner_name: null }).badgeOwner, null);
  assert.equal(fromRow({ id: "1", badge_owner_name: "" }).badgeOwner, "");
  assert.equal(fromRow({ id: "1", badge_owner_name: "Ana" }).badgeOwner, "Ana");
});

test("badgeText: só a emprestada diz alguma coisa", () => {
  assert.equal(badgeText({ badgeOwner: null }), "");
  assert.equal(badgeText({}), "");
  assert.equal(badgeText({ badgeOwner: "" }), "chapinha emprestada, sem nome");
  assert.equal(badgeText({ badgeOwner: "Ana" }), "chapinha de Ana");
});

test("badgeNames: quem já pegou e donos, sem repetir nem o próprio, em ordem", () => {
  const list = [{ takenByName: "Wel", badgeOwner: "bia" }, { takenByName: "Édson", badgeOwner: null }, { takenByName: "Bia" }, { takenByName: "Ana", badgeOwner: "" }];
  assert.deepEqual(badgeNames(list, "wel"), ["Ana", "bia", "Édson"]);
});

test("app local: o dono vai em `out` e volta igual da planta salva", () => {
  const cabinet = { id: "G-01", name: "L", x: 1, z: 1, drawers: [{ id: "1", tools: ["1-01", "1-02"].map((id) => ({ id, type: "chave-mandril", code: id, name: "Chave", out: null })) }] };
  let layout = checkOut({ cabinets: [cabinet] }, "G-01", "1-01", "Wel", 0, "Ana");
  layout = checkOut(layout, "G-01", "1-02", "Wel", 0);
  const back = { areas: [], cabinets: [normalizeCabinet(layout.cabinets[0])] };
  assert.deepEqual(legacyCheckouts(back, "H-01").map((c) => c.badgeOwner), ["Ana", null]);
  assert.equal("badge" in back.cabinets[0].drawers[0].tools[1].out, false);
});

test("fechamento de turno guarda a chapinha emprestada", () => {
  const item = (badgeOwner) => ({ checkout: { toolLabel: "F", takenByName: "Wel", badgeOwner }, hours: 1 });
  const { items } = closingRow({ buildingId: "H", groups: [{ name: "A", overdue: 0, items: [item("Ana"), item(null)] }] });
  assert.equal(items[0].badge, "chapinha de Ana");
  assert.equal("badge" in items[1], false);
});

test("boxSummary: quantas das 15, e quantas passaram", () => {
  assert.equal(boxSummary({ items: [], mode: "pegar", badges: badgeUse(own(7), 2) }).badges, "9 de 15 chapinhas");
  assert.equal(boxSummary({ items: [], mode: "pegar", badges: badgeUse(own(14), 3) }).badges, "15 de 15 chapinhas · faltam 2");
  assert.equal(boxSummary({ items: [], mode: "pegar", badges: badgeUse(own(14), 2) }).badges, "15 de 15 chapinhas · falta 1");
  assert.equal(boxSummary({ items: [], mode: "pegar" }).badges, null);
});
