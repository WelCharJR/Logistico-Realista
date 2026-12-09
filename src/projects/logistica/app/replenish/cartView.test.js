import test from "node:test";
import assert from "node:assert/strict";
import { cartState } from "./cartView.js";

const round = { departAt: new Date(1000), endAt: new Date(5000), items: [{ key: "a" }] };
const rep = (view) => ({ available: true, cartView: view, cartOf: () => ({ rounds: [round], planOf: () => ({ id: "plan" }) }) });

test("ao vivo só durante a volta; com o painel pedindo, a próxima volta", () => {
  assert.equal(cartState(rep(null), "H", 500), null);
  assert.equal(cartState(rep(null), "H", 2000).mode, "live");
  assert.equal(cartState(rep({ mode: "replay", at: 9 }), "H", 500).mode, "replay");
  assert.equal(cartState(rep({ mode: "route", at: 9 }), "H", 6000), null);
  assert.equal(cartState({ available: false }, "H", 2000), null);
});
