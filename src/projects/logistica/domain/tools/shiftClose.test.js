import test from "node:test";
import assert from "node:assert/strict";
import { closingRow, closingFromRow, closingText, NOTE_MAX } from "./shiftClose.js";

const group = (name, items) => ({ name, items, overdue: items.filter((i) => i.overdue).length });
const item = (label, by, hours, overdue = false) => ({ checkout: { toolLabel: label, takenByName: by }, hours, overdue });

test("closingRow: guarda o que estava fora naquela hora, com a área, e a observação aparada", () => {
  const groups = [group("Furação", [item("F-12 Furadeira", "Bia", 3), item("T-02 Torquímetro", "Leo", 14, true)]), group("Rebitagem", [])];
  const row = closingRow({ buildingId: "H-02", buildingName: "Estrutura", groups, note: "  broca quebrou  " });
  assert.deepEqual(row, {
    building_id: "H-02",
    building_name: "Estrutura",
    out_count: 2,
    overdue_count: 1,
    items: [
      { tool: "F-12 Furadeira", area: "Furação", by: "Bia", hours: 3 },
      { tool: "T-02 Torquímetro", area: "Furação", by: "Leo", hours: 14 },
    ],
    note: "broca quebrou",
  });
});

test("closingRow: tudo no lugar, sem observação", () => {
  const row = closingRow({ buildingId: "H-01", buildingName: "", groups: [group("A", [])], note: "" });
  assert.equal(row.out_count, 0);
  assert.deepEqual(row.items, []);
  assert.equal(row.note, null);
});

test("closingRow: observação longa é cortada no limite da nuvem", () => {
  const row = closingRow({ buildingId: "H-01", groups: [], note: "x".repeat(NOTE_MAX + 50) });
  assert.equal(row.note.length, NOTE_MAX);
});

test("closingFromRow e closingText: tudo no lugar e com ferramentas fora", () => {
  const ok = closingFromRow({ id: "1", building_id: "H-01", closed_by_name: "Bia", closed_at: "2026-12-16T10:00:00Z", out_count: 0, overdue_count: 0, items: [], note: null });
  assert.equal(ok.clean, true);
  assert.equal(closingText(ok), "Tudo no lugar");
  const out = closingFromRow({ id: "2", building_id: "H-01", closed_by_name: "Leo", closed_at: "2026-12-16T11:00:00Z", out_count: 2, overdue_count: 1, items: null, note: "x" });
  assert.equal(out.clean, false);
  assert.deepEqual(out.items, []);
  assert.equal(closingText(out), "2 ferramentas fora · 1 atrasada");
  assert.equal(closingText({ ...out, outCount: 1, overdueCount: 0 }), "1 ferramenta fora");
});
