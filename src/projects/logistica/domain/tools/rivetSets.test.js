import test from "node:test";
import assert from "node:assert/strict";
import { HEADS } from "../parts/families/rivets.js";
import { RIVET_SETS, clearStamp, setStamp, setStampState, stampWords, stampsOf } from "./rivetSets.js";

test("estampos: o universal encaixa na cabeça do MS20470 do mesmo dash", () => {
  for (const dash of [2, 3, 4, 5, 8]) {
    const set = RIVET_SETS["u" + dash];
    assert.ok(Math.abs(set.cup - HEADS.MS20470[dash][0] * 25.4) < 0.06, "dash " + dash);
    assert.ok(set.body > set.cup, "corpo envolve a concha " + dash);
  }
  assert.match(RIVET_SETS.plano.fits, /MS20426/);
});

test("estampos: caixa nova vem com o jogo padrão; dados ruins são limpos", () => {
  assert.deepEqual(stampsOf({}).map((x) => x.k), ["u2", "u3", "u4", "u5", "u8", "plano", "plano"]);
  const t = { stamps: [{ id: "1", k: "u4", s: "falta" }, { id: "2", k: "x9", s: "falta" }, { id: "3", k: "u3", s: "sumiu" }] };
  const got = stampsOf(t);
  assert.equal(got.length, 7);
  assert.deepEqual(got[0], { id: "1", k: "u4", s: "falta" });
  assert.deepEqual(got[1], { id: "2", k: null, s: null });
  assert.deepEqual(got[2], { id: "3", k: "u3", s: null });
  assert.equal(got[6].k, null);
});

test("estampos: trocar, marcar situação e tirar", () => {
  let tool = { stamps: stampsOf({}) };
  tool = { stamps: setStampState(tool, "3", "quebrado") };
  assert.equal(tool.stamps[2].s, "quebrado");
  tool = { stamps: setStamp(tool, "3", "u8") };
  assert.deepEqual(tool.stamps[2], { id: "3", k: "u8", s: "quebrado" });
  assert.equal(setStamp(tool, "3", "nada")[2].k, "u8");
  tool = { stamps: clearStamp(tool, "3") };
  assert.deepEqual(tool.stamps[2], { id: "3", k: null, s: null });
  assert.equal(setStampState(tool, "3", "falta")[2].s, null); // posição vazia não tem situação
});

test("estampos: palavras da busca dizem o rebite que encaixa", () => {
  const words = stampWords({ stamps: [{ id: "1", k: "u4", s: "falta" }] });
  assert.match(words, /estampo Universal 1\/8" MS20470 dash 4/);
  assert.match(words, /Faltando/);
});
