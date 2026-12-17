import test from "node:test";
import assert from "node:assert/strict";
import { partSpec } from "../partSpec.js";

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);
const inch = (v) => v * 25.4;

test("MS20470AD4-5: cabeça universal, 1/8\" × 5/16\" de haste, 2117-T4", () => {
  const s = partSpec("MS20470AD4-5");
  assert.equal(s.kind, "rivet");
  assert.equal(s.head, "universal");
  near(s.dims.diameter, 3.175);
  near(s.dims.length, 7.9375);
  near(s.dims.head, inch(0.262));
  near(s.dims.headHeight, inch(0.064));
  assert.match(s.finish.label, /2117/);
});

test("MS20470: menor e maior tamanho da tabela, meio comprimento e dash fora", () => {
  near(partSpec("MS20470AD2-4").dims.head, inch(0.131));
  near(partSpec("MS20470DD8-8").dims.headHeight, inch(0.117));
  near(partSpec("MS20470AD4-4.5").dims.length, inch(4.5 / 16));
  assert.equal(partSpec("MS20470AD7-5").status, "unknownSize");
});

test("MS20426AD3-4: escareada 100°, comprimento total inclui a cabeça", () => {
  const s = partSpec("MS20426AD3-4");
  assert.equal(s.head, "countersunk");
  near(s.dims.head, inch(0.183));
  near(s.dims.headHeight, inch(0.036));
  near(s.dims.length, inch(0.25));
  assert.ok(s.lengthIncludesHead);
});

test("NAS1097: escareada reduzida", () => {
  const s = partSpec("NAS1097AD5-5");
  assert.equal(s.head, "countersunk");
  near(s.dims.head, inch(0.24325));
  near(s.dims.headHeight, inch(0.0372));
  near(partSpec("NAS1097AD4-4.5").dims.head, inch(0.192));
});

test("CR3213: rebite cego Cherry, cabeça universal, comprimento aproximado", () => {
  const a = partSpec("CR3213-4-03");
  assert.equal(a.kind, "blindRivet");
  near(a.dims.diameter, 3.175);
  near(a.dims.grip, inch(3 / 16));
  near(a.dims.head, inch(0.25));
  near(a.dims.headHeight, inch(0.059));
  assert.ok(a.approx.includes("length"));
  near(partSpec("CR3213-5-04").dims.head, inch(0.312));
  assert.equal(partSpec("CR3213-9-04").status, "unknownSize");
});

test("letra de material desconhecida → acabamento não identificado", () => {
  const s = partSpec("MS20470ZZ4-5");
  assert.equal(s.status, "ok");
  assert.equal(s.finish.known, false);
});

test("MS20615-4M6: sólido de monel, cabeça universal, 1/8\" × 3/8\" (ficha Military-Fasteners)", () => {
  const s = partSpec("MS20615-4M6");
  assert.equal(s.status, "ok");
  assert.equal(s.kind, "rivet");
  assert.equal(s.head, "universal");
  near(s.dims.diameter, inch(4 / 32));
  near(s.dims.length, inch(6 / 16));
  near(s.dims.head, inch(0.262));
  near(s.dims.headHeight, inch(0.064));
  assert.match(s.finish.label, /[Mm]onel/);
  assert.equal(partSpec("MS20615-4X6").finish.known, false);
});

test("MS20613: sólido de aço, letra C (carbono) e P (inox); 3/16\" com altura aproximada", () => {
  const c = partSpec("MS20613-6C5");
  assert.equal(c.kind, "rivet");
  near(c.dims.head, inch(0.394));
  assert.ok(c.approx.includes("headHeight"));
  assert.match(c.finish.label, /carbono/);
  assert.match(partSpec("MS20613-4P6").finish.label, /inox/i);
  assert.deepEqual(partSpec("MS20613-4P6").approx, []);
  assert.equal(partSpec("MS20613-7P6").status, "unknownSize");
});

test("MS20600 e MS20601: cegos Cherry autotravantes, cabeça universal e escareada, pega em 1/16\"", () => {
  const u = partSpec("MS20600AD4W2");
  assert.equal(u.kind, "blindRivet");
  assert.equal(u.head, "universal");
  near(u.dims.diameter, inch(4 / 32));
  near(u.dims.grip, inch(2 / 16));
  assert.ok(u.approx.includes("head") && u.approx.includes("length"));
  assert.match(u.label, /serrilhada/);
  const f = partSpec("MS20601M6K6");
  assert.equal(f.head, "countersunk");
  assert.equal(f.lengthIncludesHead, false);
  assert.match(f.finish.label, /[Mm]onel/);
  assert.match(f.label, /botão/);
  near(f.dims.head, inch(0.357));
  assert.equal(partSpec("MS20600AD9W2").status, "unknownSize");
  assert.equal(partSpec("MS20600AD4-2").status, "unknown", "sem a letra da haste não é este código");
});

test("rebite pop comercial (IFI-114): corpo, diâmetro em 1/32\", pega em 1/16\", mandril; cabeça domo; desenho pop", () => {
  const a = partSpec("AD42ABS");
  assert.equal(a.kind, "blindRivet");
  assert.equal(a.style, "pop");
  assert.equal(a.head, "universal");
  near(a.dims.diameter, inch(4 / 32));
  near(a.dims.grip, inch(2 / 16));
  assert.match(a.finish.label, /alumínio.*mandril de alumínio/i);
  assert.ok(a.approx.includes("head") && a.approx.includes("length"));
  assert.match(partSpec("SSD44SSBS").finish.label, /inox.*mandril de inox/i);
  assert.match(partSpec("POPAD45BS").finish.label, /mandril de aço/);
  assert.equal(partSpec("AD52").status, "ok", "sem o sufixo do mandril também vale");
  assert.equal(partSpec("AD82BS").status, "unknownSize");
});

test("MS20604: cego não estrutural de cabeça universal (pop militar), 1/8\" com a cabeça da ficha", () => {
  const m = partSpec("MS20604B4W2");
  assert.equal(m.kind, "blindRivet");
  assert.equal(m.style, "pop");
  near(m.dims.head, inch(0.25));
  near(m.dims.length, inch(0.25));
  assert.ok(!m.approx.includes("head"));
  assert.ok(partSpec("MS20604B6W4").approx.includes("head"));
  assert.match(m.finish.label, /5056/);
});

test("pop: cor do mandril pelo sufixo (ABS alumínio, SSBS inox, BS ou sem sufixo aço)", () => {
  assert.equal(partSpec("AD42ABS").stemColor, "#cfd2d6");
  assert.equal(partSpec("SSD44SSBS").stemColor, "#b8bcc2");
  assert.equal(partSpec("AD42BS").stemColor, undefined);
});

test("pop: pega 0 e códigos que não são rebite (SD12, CD9) ficam fora da família", () => {
  assert.equal(partSpec("AD40").status, "unknown");
  assert.equal(partSpec("SD12").status, "unknown");
  assert.equal(partSpec("CD9").status, "unknown");
  assert.equal(partSpec("AD410BS").status, "ok", "pega de 2 dígitos");
});
