import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("NAS1149F0363P: #10, 0,063\" de espessura, aço carbono cadmiado", () => {
  const s = partSpec("NAS1149F0363P");
  assert.equal(s.kind, "washer");
  near(s.dims.od, 0.438 * 25.4);
  near(s.dims.id, 0.203 * 25.4);
  near(s.dims.thickness, 0.063 * 25.4);
  assert.match(s.finish.label, /aço carbono/i);
  assert.match(s.finish.label, /cadmiado/i);
});

test("NAS1149FN432P: #4 com 0,032\"", () => {
  const s = partSpec("NAS1149FN432P");
  near(s.dims.od, 0.312 * 25.4);
  near(s.dims.thickness, 0.032 * 25.4);
});

test("NAS1149C0616R: 3/8 inox passivado, 0,016\"", () => {
  const s = partSpec("NAS1149-C0616R");
  near(s.dims.id, 0.39 * 25.4);
  near(s.dims.thickness, 0.016 * 25.4);
  assert.match(s.finish.label, /inox/i);
  assert.equal(s.finish.known, true);
});

test("NAS1149 de tamanho fora da tabela (1\") não inventa", () => {
  assert.equal(partSpec("NAS1149C1632R").status, "unknownSize");
});
