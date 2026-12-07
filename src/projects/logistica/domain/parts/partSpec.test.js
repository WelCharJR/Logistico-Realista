import test from "node:test";
import assert from "node:assert/strict";
import { partSpec, NEUTRAL } from "./partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("AN960-10: arruela pela tabela, aço carbono cadmiado", () => {
  const s = partSpec("AN960-10");
  assert.equal(s.status, "ok");
  assert.equal(s.kind, "washer");
  near(s.dims.od, 0.438 * 25.4);
  near(s.dims.id, 0.203 * 25.4);
  near(s.dims.thickness, 0.063 * 25.4);
  assert.equal(s.finish.known, true);
  assert.match(s.finish.label, /cadmiado/i);
  assert.ok(s.dimLabels.od && s.dimLabels.id && s.dimLabels.thickness);
});

test("o código é reconhecido com espaço e minúsculas", () => {
  assert.equal(partSpec(" an960 -10 ").status, "ok");
});

test("AN960C10 é inox; AN960X10 tem acabamento desconhecido (cinza neutro)", () => {
  const c = partSpec("AN960C10");
  assert.equal(c.finish.known, true);
  assert.match(c.finish.label, /inox/i);
  const x = partSpec("AN960X10");
  assert.equal(x.finish.known, false);
  assert.equal(x.finish.color, NEUTRAL);
  assert.equal(NEUTRAL, "#9aa0a6");
});

test("AN960: menor e maior tamanho e série leve", () => {
  const s3 = partSpec("AN960-3");
  near(s3.dims.od, 0.25 * 25.4); near(s3.dims.id, 0.105 * 25.4); near(s3.dims.thickness, 0.032 * 25.4);
  const s12 = partSpec("AN960-1216");
  near(s12.dims.od, 1.312 * 25.4); near(s12.dims.id, 0.765 * 25.4); near(s12.dims.thickness, 0.09 * 25.4);
  const l = partSpec("AN960PD-10L");
  near(l.dims.thickness, 0.032 * 25.4);
  assert.match(l.finish.label, /anodizad/i);
});

test("tamanho fora da tabela não inventa medida", () => {
  const s = partSpec("AN960-999");
  assert.equal(s.status, "unknownSize");
  assert.equal(s.family, "AN960");
  assert.equal(partSpec("AN960-5L").status, "unknownSize");
});

test("código desconhecido", () => {
  assert.deepEqual(partSpec("XPTO-1"), { status: "unknown" });
  assert.deepEqual(partSpec(""), { status: "unknown" });
});

test("variantes: traço antes da letra de material e hífens de largura total", () => {
  assert.equal(partSpec("MS21042-L3").status, "ok");
  assert.equal(partSpec("AN365-C428").status, "ok");
  assert.equal(partSpec("AN310-C4").status, "ok");
  assert.equal(partSpec("AN960－10").status, "ok");
  assert.equal(partSpec("AN960﹣10").status, "ok");
});
