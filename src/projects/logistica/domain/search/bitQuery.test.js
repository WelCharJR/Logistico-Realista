import test from "node:test";
import assert from "node:assert/strict";
import { bitQuery } from "./bitQuery.js";
import { matchBits } from "./searchFactory.js";
import { emptyBrocario } from "../tools/brocario.js";

const types = (q) => [...(bitQuery(q)?.types || [])].sort();

test("tipo pelo nome: palavra própria sozinha, comum só com 'broca'", () => {
  assert.deepEqual(types("alargador"), ["reamer"]);
  assert.deepEqual(types("Escareadores"), ["countersink"]);
  assert.deepEqual(types("broca de centro"), ["center"]);
  assert.deepEqual(types("cobalto"), ["cobalt"]);
  assert.deepEqual(types("metal duro"), ["carbide"]);
  assert.deepEqual(types("extensão 12"), ["ext12"]);
  assert.deepEqual(types("broca extensão"), ["ext12", "ext6"]);
  assert.deepEqual(types("broca longa"), ["long"]);
  assert.deepEqual(types("broca titânio"), ["tin"]);
  assert.equal(bitQuery("longa"), null); // "luva longa" é material, não broca
  assert.equal(bitQuery("curta"), null);
});

test("tipo com medida, fio ou situação", () => {
  assert.deepEqual(bitQuery("alargador #30"), { types: new Set(["reamer"]), d: 3.26, wire: true, state: null });
  assert.equal(bitQuery("cobalto 3,26").d, 3.26);
  assert.equal(bitQuery("extensão 12").d, null); // o 12 é o comprimento (12"), não o diâmetro
  assert.equal(bitQuery("alargador quebrado").state, "quebrada");
  assert.equal(bitQuery("escareador #7"), null); // #7 não é fio da tabela
});

test("fio com letra (#F, #P) também é achado", () => {
  assert.equal(bitQuery("#F").d, 6.53);
  assert.equal(bitQuery("broca #p").d, 8.2);
  assert.equal(bitQuery("parafuso #10-32"), null);
});

test("matchBits pelo tipo: alargador da caixa nova", () => {
  const list = [emptyBrocario("BRO-01", "x")];
  const r = matchBits(list, "alargador");
  assert.equal(r.length, 1);
  assert.match(r[0].tool.name, /^Alargador H7 3,26/);
  assert.equal(matchBits(list, "escareador #30").length, 1);
  assert.equal(matchBits(list, "broca extensão").length, 3); // 6" (#40 e #30) e 12" (#30)
  assert.equal(matchBits(list, "alargador #40").length, 0);
});

test("número da busca com tipo: decimal depois de extensão, ângulo e número do fio sem #", () => {
  assert.deepEqual([...bitQuery("broca extensão 6,5").types], ["ext6", "ext12"]);
  assert.equal(bitQuery("broca extensão 6,5").d, 6.5);
  assert.equal(bitQuery("broca extensão 12,7").d, 12.7); // 12,7 é o diâmetro, não o 12"
  assert.equal(bitQuery("escareador 100°").d, null); // ângulo, não diâmetro
  assert.equal(bitQuery("alargador 30").d, 3.26); // número do fio sem "#"
  assert.equal(bitQuery("alargador 99").d, null);
});

test("'broca' sozinha (ou 'brocas', 'brocário') lista todas as brocas dos brocários", () => {
  const list = [emptyBrocario("BRO-01", "x")];
  for (const q of ["broca", "Brocas", "brocário", "BROCARIOS"]) assert.equal(matchBits(list, q).length, 12, q);
  assert.equal(matchBits(list, "broca nova").length, 0); // outra coisa junto: segue as regras de sempre
});

test("busca de fio acha a etiqueta antiga arredondada (#30 gravada como 3,3)", () => {
  const b = emptyBrocario("BRO-01", "x");
  const old = [{ ...b, bits: b.bits.map((x) => (x.id === "1" ? { ...x, d: 3.3, t: "jobber" } : { ...x, d: null })) }];
  assert.equal(matchBits(old, "#30").length, 1);
  assert.equal(matchBits(old, "#31").length, 0); // 3,048 mm arredonda para 3,0, não 3,3
  assert.equal(matchBits(old, "broca 3,26").length, 1); // medida digitada: ±0,05
});

test("tipo sozinho com outra palavra é material, não broca; H7 não é medida", () => {
  assert.equal(bitQuery("pastilha metal duro"), null);
  assert.equal(bitQuery("alargador pneumático"), null);
  assert.deepEqual(types("broca metal duro 6"), ["carbide"]);
  assert.equal(bitQuery("alargador H7 6 mm").d, 6);
  assert.equal(bitQuery("escareador 100° #30").d, 3.26);
});

test("tipo com medida no formato da etiqueta, fração ou 'para' continua sendo broca", () => {
  for (const q of ["escareador 6 x 100", "cobalto 5 × 86", "alargador 1/4", "escareador 1/4 pol", "alargador para 6", "escareador 6 ok"]) assert.ok(bitQuery(q), q);
  assert.equal(bitQuery("alargador 1/4").d, 6.35);
});
