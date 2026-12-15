import test from "node:test";
import assert from "node:assert/strict";
import { MEMBER_KINDS, areaAt, areaLabel, areaNamesOf, areaOfItem, itemPosition, itemsInArea, pointInPolygon, polygonArea } from "./areaMembers.js";

const sq = (x0, z0, x1, z1) => [{ x: x0, z: z0 }, { x: x1, z: z0 }, { x: x1, z: z1 }, { x: x0, z: z1 }];

test("ponto no polígono: quadrado, L côncavo e polígono incompleto", () => {
  assert.equal(pointInPolygon({ x: 5, z: 5 }, sq(0, 0, 10, 10)), true);
  assert.equal(pointInPolygon({ x: 11, z: 5 }, sq(0, 0, 10, 10)), false);
  const L = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 4 }, { x: 4, z: 4 }, { x: 4, z: 10 }, { x: 0, z: 10 }];
  assert.equal(pointInPolygon({ x: 7, z: 7 }, L), false); // no vão do L
  assert.equal(pointInPolygon({ x: 2, z: 7 }, L), true);
  assert.equal(pointInPolygon({ x: 1, z: 1 }, [{ x: 0, z: 0 }, { x: 5, z: 5 }]), false);
  assert.equal(pointInPolygon({ x: 1, z: 1 }, undefined), false);
});

test("área do polígono não depende do sentido", () => {
  assert.equal(polygonArea(sq(0, 0, 10, 10)), 100);
  assert.equal(polygonArea(sq(0, 0, 10, 10).reverse()), 100);
  assert.equal(polygonArea([]), 0);
});

const layout = {
  areas: [
    { id: "A", name: "Grande", type: "generic", points: sq(0, 0, 20, 20) },
    { id: "B", name: "Asa KC-390", type: "wing", points: sq(5, 5, 10, 10) },
  ],
  kanbans: [{ id: "K-01", name: "Rebites", x: 6, z: 6 }, { id: "K-02", name: "Fora", x: 40, z: 40 }],
  cabinets: [{ id: "G-01", name: "Ferramentas", x: 7, z: 7 }, { id: "Q-01", name: "Quadro", model: "quadro", x: 8, z: 8 }],
  pescadores: [{ id: "P-01", name: "Pescador", x: 9, z: 9 }],
  brocarios: [{ id: "B-01", name: "Brocas", x: 50, z: 50, on: "P-01" }],
};

test("áreas sobrepostas: vale a menor; fora de tudo: nenhuma", () => {
  assert.equal(areaAt(layout, { x: 6, z: 6 }).id, "B");
  assert.equal(areaAt(layout, { x: 15, z: 15 }).id, "A");
  assert.equal(areaAt(layout, { x: 30, z: 30 }), null);
  const tie = { areas: [{ id: "X", points: sq(0, 0, 4, 4) }, { id: "Y", points: sq(0, 0, 4, 4) }] };
  assert.equal(areaAt(tie, { x: 1, z: 1 }).id, "X");
});

test("brocário em cima do pescador fica na área do pescador", () => {
  assert.deepEqual(itemPosition(layout, "B-01"), { x: 9, z: 9 });
  assert.equal(areaOfItem(layout, "B-01").id, "B");
  assert.equal(areaOfItem(layout, "K-02"), null);
  assert.equal(areaOfItem(layout, "nao-existe"), null);
});

test("itens da área: por tipo e com rótulo", () => {
  const items = itemsInArea(layout, "B");
  assert.deepEqual(items.map((i) => i.id), ["K-01", "G-01", "Q-01", "B-01", "P-01"]);
  assert.deepEqual(items.map((i) => i.label), ["Kanban", "Gaveteiro", "Quadro", "Brocário", "Pescador"]);
  assert.deepEqual(Object.keys(MEMBER_KINDS), ["kanban", "cabinet", "board", "brocario", "pescador"]);
  assert.deepEqual(itemsInArea(layout, "A").map((i) => i.id), []); // tudo que está em A também está em B (menor)
  assert.deepEqual(itemsInArea(layout, "nada"), []);
});

test("texto da área no card do item", () => {
  assert.equal(areaLabel({ id: "B", name: "Asa KC-390" }), "Área: Asa KC-390");
  assert.equal(areaLabel({ id: "A-3", name: "  " }), "Área: A-3");
  assert.equal(areaLabel(null), "Sem área");
});

test("item exatamente na borda pertence à área, de qualquer lado", () => {
  const q = sq(0, 0, 10, 10);
  for (const p of [{ x: 0, z: 5 }, { x: 10, z: 5 }, { x: 5, z: 0 }, { x: 5, z: 10 }, { x: 10, z: 10 }]) assert.equal(pointInPolygon(p, q), true, JSON.stringify(p));
});

test("nomes de área de todos os itens de um hangar de uma vez (busca)", () => {
  const names = areaNamesOf(layout);
  assert.equal(names.get("K-01"), "Asa KC-390");
  assert.equal(names.get("B-01"), "Asa KC-390");
  assert.equal(names.get("K-02"), "");
  assert.equal(areaNamesOf(layout), names); // mesmo layout: não recalcula
  const semNome = { areas: [{ id: "A-9", name: " ", points: sq(0, 0, 4, 4) }], kanbans: [{ id: "K-1", x: 1, z: 1 }] };
  assert.equal(areaNamesOf(semNome).get("K-1"), "A-9"); // igual ao card: sem nome mostra o código
});
