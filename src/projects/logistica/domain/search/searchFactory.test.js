import { test } from "node:test";
import assert from "node:assert/strict";
import { factoryMatches, factoryToolMatches, matchTools, parseHangarParam, searchFactory, spreadByHangar, withoutHangarParam } from "./searchFactory.js";
import { boxesByHangar, groupInventory } from "../stock/inventoryGroups.js";
import { groupResults } from "../stock/stock.js";

const building = (id, kanbans, cabinets = []) => ({ id, type: "hangar", name: "Hangar " + id, x: 0, z: 0, rotation: 0, width: 60, depth: 44, content: { kanbans, cabinets, areas: [], paths: [] } });
const factory = {
  version: 2,
  site: {},
  buildings: [
    building("H-02", [{ id: "K-02", slots: [{ id: "A-1", code: "NAS1097", name: "Rebite", qty: 4, unit: "un" }, { id: "A-2", code: "MS21042", name: "Porca", qty: 8, unit: "un" }] }], [
      { id: "G-02", drawers: [{ id: "1", tools: [{ id: "1-01", code: "FER-0188", name: "Furadeira pneumática", type: "furadeira" }] }] },
    ]),
    building("H-01", [{ id: "K-01", slots: [{ id: "B-3", code: "NAS1097", name: "Rebite", qty: 10, unit: "un" }, { id: "B-4" }] }], [
      { id: "G-01", drawers: [{ id: "1", tools: [
        { id: "1-01", code: "NAS1097", name: "Chave de mandril", type: "chave-mandril" },
        { id: "1-02", code: "FER-0187", name: "Furadeira compacta", type: "furadeira" },
      ] }] },
    ]),
  ],
};

test("busca acha o código em todos os hangares, agrupado por hangar", () => {
  const found = searchFactory(factory, "nas1097");
  const materials = found.filter((result) => result.kind === "material");
  assert.equal(materials.length, 2);
  assert.deepEqual(materials.map((r) => r.buildingId), ["H-01", "H-02"]);
  assert.deepEqual(materials[0], { kind: "material", buildingId: "H-01", buildingName: "Hangar H-01", kanbanId: "K-01", slotId: "B-3", code: "NAS1097", name: "Rebite", qty: 10, unit: "un" });
  // descrição também conta, como hoje
  assert.deepEqual(searchFactory(factory, "porca").map((r) => r.kanbanId), ["K-02"]);
  // dentro de um hangar, o próprio vem primeiro
  assert.deepEqual(factoryMatches(factory, "NAS", { firstId: "H-02" }).map((r) => r.buildingId), ["H-02", "H-01"]);
  // código escolhido: só ele, exato
  assert.equal(factoryMatches(factory, "NAS1097", { exactCode: "nas1097" }).length, 2);
});

test("busca vazia não devolve nada", () => {
  assert.deepEqual(searchFactory(factory, ""), []);
  assert.deepEqual(searchFactory(factory, "   "), []);
  assert.deepEqual(searchFactory(factory, "XYZ"), []);
});

test("parseHangarParam aceita minúsculas e recusa inexistente", () => {
  assert.equal(parseHangarParam("?hangar=h-02", factory), "H-02");
  assert.equal(parseHangarParam("?data=factory&hangar=H-01", factory), "H-01");
  assert.equal(parseHangarParam("?hangar=H-09", factory), null);
  assert.equal(parseHangarParam("", factory), null);
});

test("parseHangarParam não abre prédio que não é hangar", () => {
  const withOther = { ...factory, buildings: [...factory.buildings, { id: "P-01", type: "refeitorio", name: "Refeitório 1", x: 200, z: 0, rotation: 0, width: 40, depth: 30, height: 7, model: null }] };
  assert.equal(parseHangarParam("?hangar=p-01", withOther), null);
  assert.equal(parseHangarParam("?hangar=h-01", withOther), "H-01");
});

test("busca e gaveta ignoram prédio sem conteúdo", () => {
  const withOther = { ...factory, buildings: [...factory.buildings, { id: "P-01", type: "predio", name: "NAS1097", x: 200, z: 0, rotation: 0, width: 24, depth: 16, height: 8, model: null }] };
  const found = searchFactory(withOther, "NAS1097", { firstId: "P-01" });
  assert.deepEqual(found.filter((r) => r.kind === "material").map((r) => r.buildingId), ["H-01", "H-02"]);
  assert.ok(found.every((r) => r.buildingId !== "P-01"));
  const boxes = groupInventory(withOther).flatMap((g) => g.boxes);
  assert.ok(boxes.length > 0 && boxes.every((b) => b.buildingId !== "P-01"));
});

test("groupInventory com fábrica marca o hangar de cada caixa", () => {
  const groups = groupInventory(factory);
  const nas = groups.find((g) => g.code === "NAS1097");
  assert.equal(nas.qty, 14);
  assert.deepEqual(nas.boxes.map((b) => b.buildingId).sort(), ["H-01", "H-02"]);
  assert.deepEqual(nas.kanbans.sort(), ["H-01 K-01", "H-02 K-02"]);
  // lista de kanbans continua igual (sem hangar)
  assert.equal(groupInventory(factory.buildings[0].content.kanbans)[0].boxes[0].buildingId, undefined);
});

test("lista limitada mostra pelo menos um resultado de cada hangar", () => {
  const groups = [..."AAAAAAAAAAAA"].map((_, i) => ({ buildingId: "H-01", i })).concat([{ buildingId: "H-02", i: 99 }]);
  const shown = spreadByHangar(groups, 10);
  assert.equal(shown.length, 10);
  assert.deepEqual(shown.map((g) => g.i), [0, 1, 2, 3, 4, 5, 6, 7, 8, 99]);
  assert.equal(spreadByHangar(groups.slice(0, 3), 10).length, 3);
});

test("o mesmo kanban em dois hangares vira dois grupos na busca", () => {
  const twin = { ...factory, buildings: factory.buildings.map((b) => ({ ...b, content: { ...b.content, kanbans: [{ id: "K-01", slots: [{ id: "A-1", code: "NAS1097", qty: 1, unit: "un" }] }] } })) };
  const groups = groupResults(factoryMatches(twin, "NAS1097"));
  assert.equal(groups.length, 2);
  assert.deepEqual(groups.map((g) => g.buildingId).sort(), ["H-01", "H-02"]);
  assert.ok(groups.every((g) => g.kanban.id === "K-01"));
});

test("caixas de um material por hangar, o ativo primeiro", () => {
  const nas = groupInventory(factory).find((g) => g.code === "NAS1097");
  const hangars = boxesByHangar(nas.boxes, "H-02");
  assert.deepEqual(hangars.map((h) => [h.buildingId, h.buildingName, h.boxes.length, h.qty]), [["H-02", "Hangar H-02", 1, 4], ["H-01", "Hangar H-01", 1, 10]]);
  assert.deepEqual(boxesByHangar(nas.boxes).map((h) => h.buildingId), ["H-01", "H-02"]);
  // sem fábrica: um grupo só, sem hangar
  const plain = boxesByHangar(groupInventory(factory.buildings[0].content.kanbans)[0].boxes);
  assert.equal(plain.length, 1);
  assert.equal(plain[0].buildingId, null);
});

test("withoutHangarParam: tira só ?hangar= e mantém o resto", () => {
  assert.equal(withoutHangarParam("?hangar=h-02"), "");
  assert.equal(withoutHangarParam("?data=factory&hangar=H-02"), "?data=factory");
  assert.equal(withoutHangarParam("?hangar=x&data=many&foo=1"), "?data=many&foo=1");
  assert.equal(withoutHangarParam(""), "");
  assert.equal(withoutHangarParam("?data=one"), "?data=one");
});

test("busca exibe o mesmo código como material e ferramenta com kind distinto", () => {
  const found = searchFactory(factory, "NAS1097");
  assert.deepEqual(found.map((result) => result.kind), ["material", "material", "ferramenta"]);
  assert.equal(found[2].toolId, "1-01");
  assert.equal(found[2].type, "chave-mandril");
});

test("matchTools busca código e nome sem diferenciar maiúsculas", () => {
  const cabinets = factory.buildings[0].content.cabinets;
  assert.equal(matchTools(cabinets, "FURADEIRA").length, 1);
  assert.equal(matchTools(cabinets, "fer-0188").length, 1);
});

test("matchTools e factoryToolMatches respeitam exactCode e a ordem dos hangares", () => {
  const cabinets = factory.buildings[1].content.cabinets;
  assert.deepEqual(matchTools(cabinets, "não bate", "fer-0187").map(({ tool }) => tool.code), ["FER-0187"]);
  assert.deepEqual(factoryToolMatches(factory, "FER", { firstId: "H-02" }).map(({ buildingId }) => buildingId), ["H-02", "H-01"]);
  assert.deepEqual(factoryToolMatches(factory, "qualquer", { exactCode: "nas1097" }).map(({ buildingId }) => buildingId), ["H-01"]);
});

test("pescador: mesmo código acha o kanban e a caixinha; nome sozinho também acha; hangar atual primeiro", async () => {
  const { factoryPescadorMatches, matchPescador } = await import("./searchFactory.js");
  const cell = (id, name, code) => ({ id, name, code });
  const box = (id, cells) => ({ id, perSide: 5, cells });
  const pe = (id, boxes) => ({ id, name: id, x: 0, z: 0, rotation: 0, boxes });
  const h = (id, content) => ({ id, type: "hangar", name: "Hangar " + id, content: { kanbans: [], cabinets: [], pescadores: [], areas: [], paths: [], ...content } });
  const factory = {
    buildings: [
      h("H-01", { pescadores: [pe("PE-01", [box("1", [cell("A1", "Arruela lisa", ""), cell("A2", "Porca", "AN960-10")])])] }),
      h("H-02", { kanbans: [{ id: "K-1", slots: [{ id: "A-01", code: "AN960", name: "Arruela" }] }], pescadores: [pe("PE-01", [box("3", [cell("B2", "Arruela", "AN960")])])] }),
    ],
  };
  assert.equal(factoryMatches(factory, "AN960").length, 1);
  const both = factoryPescadorMatches(factory, "AN960", { firstId: "H-02" });
  assert.deepEqual(both.map((r) => [r.buildingId, r.pescador.id, r.box.id, r.cell.id]), [["H-02", "PE-01", "3", "B2"], ["H-01", "PE-01", "1", "A2"]]);
  assert.deepEqual(factoryPescadorMatches(factory, "arruela").map((r) => r.cell.id), ["A1", "B2"]);
  assert.deepEqual(factoryPescadorMatches(factory, "AN960", { exactCode: "an960" }).map((r) => r.cell.id), ["B2"]);
  assert.deepEqual(matchPescador([], "x"), []);
  assert.deepEqual(matchPescador(factory.buildings[0].content.pescadores, "  "), []);
  const flat = searchFactory(factory, "AN960", { firstId: "H-02" });
  assert.deepEqual(flat.at(-1), { kind: "pescador", buildingId: "H-01", buildingName: "Hangar H-01", pescadorId: "PE-01", boxId: "1", cellId: "A2", code: "AN960-10", name: "Porca" });
});

test("salas: busca pelo nome ou pelo tipo, sem acento nem maiúsculas", async () => {
  const { searchFactory: s } = await import("./searchFactory.js");
  const rooms = [
    { id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 0, length: 6, depth: 4, floor: 0 },
    { id: "SL-02", type: "supervisores", name: "Supervisão turno A", wall: "back", x: 10, length: 8, depth: 5, floor: 0 },
    { id: "SL-03", type: "maquinas", name: "Compressores", wall: "front", x: 10, length: 6, depth: 5, floor: 0 },
  ];
  const f = { buildings: [{ id: "H-01", type: "hangar", name: "Hangar 1", content: { kanbans: [], cabinets: [], pescadores: [], rooms } }] };
  const ids = (q) => s(f, q).filter((r) => r.kind === "sala").map((r) => r.roomId);
  assert.deepEqual(ids("COPA"), ["SL-01"]);
  assert.deepEqual(ids("supervisao"), ["SL-02"]);
  assert.deepEqual(ids("maquinas"), ["SL-03"]); // pelo tipo "Sala de máquinas"
  assert.deepEqual(s(f, "copa", { exactCode: "COPA" }).filter((r) => r.kind === "sala"), []);
  const hit = s(f, "copa").find((r) => r.kind === "sala");
  assert.deepEqual(hit, { kind: "sala", buildingId: "H-01", buildingName: "Hangar 1", roomId: "SL-01", name: "Copa", type: "copa" });
});

// Revisão do brocário: achar a broca pela medida ("broca 4,5", "ø4.5", "4,5 mm") ou as que faltam.
test("busca de broca pela medida e pelas que estão faltando", async () => {
  const { matchBits } = await import("./searchFactory.js");
  const { emptyBrocario } = await import("../tools/brocario.js");
  const b = emptyBrocario("BRO-01", "Linha 2");
  b.bits[5] = { ...b.bits[5], d: 4.5 }; // furo 6: 4,5 mm (só ela)
  b.bits[2] = { ...b.bits[2], s: "falta" }; // 3 mm
  const list = [b];
  for (const q of ["broca 4,5", "ø4.5", "4,5 mm", "Broca 4.5"]) {
    const r = matchBits(list, q);
    assert.equal(r.length, 1, q);
    assert.equal(r[0].tool.id, "6");
    assert.equal(r[0].cabinet.id, "BRO-01");
    assert.ok(r[0].tool.bit);
  }
  assert.deepEqual(matchBits(list, "4,5"), [], "número sozinho é código de material, não broca");
  assert.deepEqual(matchBits(list, "broca faltando").map((r) => r.tool.id), ["3"]);
  const f = { buildings: [{ id: "H-01", name: "H", content: { cabinets: [], brocarios: list } }] };
  assert.equal(factoryToolMatches(f, "broca 6")[0].tool.code, "Ø6");
});

test("busca de broca: 'mm' de outro material não vira broca; vale o número depois de 'broca'", async () => {
  const { matchBits } = await import("./searchFactory.js");
  const { emptyBrocario } = await import("../tools/brocario.js");
  const list = [emptyBrocario("BRO-01", "x")];
  list[0].bits[5] = { ...list[0].bits[5], d: 4.5 };
  list[0].bits[1] = { ...list[0].bits[1], d: 3 };
  assert.deepEqual(matchBits(list, "rebite 3 mm"), []);
  assert.equal(matchBits(list, "3 mm").length, 1);
  assert.equal(matchBits(list, "broca 135° 4,5").length, 0);
  assert.equal(matchBits(list, "broca 4,5 135°")[0].tool.id, "6");
});

test("busca de broca pelo número aeronáutico (#30) e o tipo no nome", async () => {
  const { matchBits } = await import("./searchFactory.js");
  const { emptyBrocario } = await import("../tools/brocario.js");
  const r = matchBits([emptyBrocario("BRO-01", "x")], "#30");
  assert.deepEqual(r.map((x) => x.tool.id), ["2", "4", "8", "11", "12"]); // 8 = longa 3,3 (etiqueta arredondada)
  assert.match(r[0].tool.name, /Extensão 6"/);
});

test("'#N' de parafuso/rebite não vira broca; só '#30' sozinho ou 'broca #30'", async () => {
  const { matchBits } = await import("./searchFactory.js");
  const { emptyBrocario } = await import("../tools/brocario.js");
  const l = [emptyBrocario("BRO-01", "x")];
  for (const q of ["parafuso #10-32", "NAS1149F0363P #10", "rebite #40"]) assert.deepEqual(matchBits(l, q), [], q);
  assert.equal(matchBits(l, "broca #40").length, 2);
  assert.equal(matchBits(l, "broca 3,3 #5").length, 5); // 3,26 e 3,3 (±0,05) // # que não é broca numerada: tolerância normal
});

test("ferramenta também é achada pelo nome do tipo", () => {
  const cabinets = [{ id: "G-01", drawers: [{ id: "1", tools: [{ id: "1-01", code: "FER-0001", name: "CP 3X", type: "martelete-rebite" }, { id: "1-02", code: "FER-0002", name: "", type: "furadeira" }] }] }];
  assert.deepEqual(matchTools(cabinets, "martelete de rebite").map((m) => m.tool.id), ["1-01"]);
  assert.deepEqual(matchTools(cabinets, "furadeira").map((m) => m.tool.id), ["1-02"]);
});

test("caixa de estampos é achada pelo estampo e pelo rebite que ele bate", () => {
  const cabinets = [{ id: "G-01", drawers: [{ id: "7", tools: [{ id: "7-01", code: "EST-0001", name: "", type: "caixa-estampos", stamps: [{ id: "1", k: "u4", s: "falta" }] }, { id: "7-02", code: "EST-0002", name: "", type: "caixa-estampos", stamps: [{ id: "1", k: "plano", s: null }] }] }] }];
  assert.deepEqual(matchTools(cabinets, "ms20470 dash 4").map((m) => m.tool.id), ["7-01"]);
  assert.deepEqual(matchTools(cabinets, "ms20426").map((m) => m.tool.id), ["7-02"]);
  assert.deepEqual(matchTools(cabinets, "faltando").map((m) => m.tool.id), ["7-01"]);
});

test("resultado da busca leva o nome da área onde o item está", () => {
  const sq = [{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 10 }, { x: 0, z: 10 }];
  const factory = {
    buildings: [
      {
        id: "H-01",
        name: "Estrutura",
        content: {
          areas: [{ id: "A-1", name: "Asa KC-390", type: "wing", points: sq }],
          kanbans: [
            { id: "K-01", x: 5, z: 5, slots: [{ id: "s1", code: "NAS1097AD4-4", name: "Rebite", qty: 10 }] },
            { id: "K-02", x: 50, z: 50, slots: [{ id: "s2", code: "NAS1097AD4-5", name: "Rebite", qty: 10 }] },
          ],
          cabinets: [{ id: "G-01", x: 2, z: 2, drawers: [{ id: "d1", tools: [{ id: "t1", code: "CHV-10", name: "Chave 10" }] }] }],
        },
      },
    ],
  };
  const r = factoryMatches(factory, "NAS1097");
  assert.deepEqual(r.map((m) => m.areaName), ["Asa KC-390", ""]);
  assert.deepEqual(groupResults(r).map((g) => g.areaName).sort(), ["", "Asa KC-390"]);
  assert.equal(factoryToolMatches(factory, "chave")[0].areaName, "Asa KC-390");
});
