import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const inch = (v) => v * 25.4;

test("MS21042L3: porca 10-32 de perfil baixo, entre faces 1/4\", altura 0,188\"", () => {
  const s = partSpec("MS21042L3");
  assert.equal(s.status, "ok");
  assert.equal(s.kind, "nut");
  assert.equal(s.thread, "10-32");
  near(s.dims.thread, inch(0.19));
  near(s.dims.across, inch(0.25));
  near(s.dims.height, inch(0.188));
  assert.match(s.finish.label, /cadmiado/i);
});

test("MS21042: menor (-04) e maior (L6) tamanho; L e sem letra são o mesmo aço", () => {
  const a = partSpec("MS21042-04");
  near(a.dims.across, inch(0.154));
  near(a.dims.height, inch(0.114));
  const b = partSpec("ms21042l6");
  near(b.dims.across, inch(0.4375));
  near(b.dims.height, inch(0.282));
  assert.equal(partSpec("MS21042L99").status, "unknownSize");
});

test("AN365: porca com anel de nylon", () => {
  const a = partSpec("AN365-1032A");
  assert.equal(a.thread, "10-32");
  near(a.dims.across, inch(0.375));
  near(a.dims.height, inch(0.25));
  const c = partSpec("AN365C428");
  near(c.dims.across, inch(0.4375));
  near(c.dims.height, inch(0.328));
  assert.match(c.finish.label, /inox/i);
  near(partSpec("AN365-440").dims.height, inch(0.157));
  assert.equal(partSpec("AN365-1024").status, "unknownSize");
});

test("AN310: porca castelo", () => {
  const a = partSpec("AN310-3");
  near(a.dims.across, inch(0.375));
  near(a.dims.height, inch(0.25));
  const b = partSpec("AN310C12");
  assert.equal(b.thread, "3/4-16");
  near(b.dims.across, inch(1.125));
  near(b.dims.height, inch(0.813));
  assert.equal(partSpec("AN310-10").status, "unknownSize");
});

test("HL70: colar Hi-Lok de alumínio anodizado vermelho", () => {
  const a = partSpec("HL70-6");
  assert.equal(a.kind, "collar");
  near(a.dims.od, inch(0.305));
  near(a.dims.height, inch(0.447));
  near(a.dims.id, inch(0.188));
  assert.match(a.finish.label, /vermelho/i);
  near(partSpec("HL70-8").dims.height, inch(0.542));
  assert.equal(partSpec("HL70-12").status, "unknownSize");
});
