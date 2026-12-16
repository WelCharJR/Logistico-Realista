import test from "node:test";
import assert from "node:assert/strict";
import { orientedRect, rectPoints } from "../hangar/stationLayout.js";
import { areaStations, findStation } from "./stations.js";
import { addStation, moveAreaBy, nextStationId, poseStation, problemText, removeStation, restoreArea, areaTypeProblem, fittedArea, stationChangeProblem, stationProblem, turnAreaBy, updateStation } from "./stationEdits.js";

const NOW = Date.parse("2026-12-15T12:00:00Z");
const cell = (extra = {}) => ({ id: "A-1", name: "Célula", type: "generic", points: rectPoints(0, 0, 40, 20, 0), stations: [], ...extra });
const base = (areas, extra = {}) => ({ areas, kanbans: [], cabinets: [], brocarios: [], pescadores: [], rooms: [], paths: [], ...extra });
const kanban = (x, z) => ({ id: "K-01", x, z, rotation: 0, slots: [] });
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test("id novo: o menor número livre (os ids antigos E-A-… não contam)", () => {
  const l = base([cell({ stations: [{ id: "E-01" }, { id: "E-03" }] }), { id: "A-2", type: "wing", aircraft: "tucano", points: rectPoints(60, 0, 12, 8) }]);
  assert.equal(nextStationId(l), "E-02");
  assert.equal(nextStationId(base([])), "E-01");
});

test("+ Estação: no centro da área vazia, com os valores típicos", () => {
  const r = addStation(base([cell()]), "A-1", "leading", "tucano", NOW);
  assert.equal(r.id, "E-01");
  const s = findStation(r.layout, "E-01").station;
  assert.equal(s.type, "leading");
  assert.equal(s.aircraft, "tucano");
  assert.equal(s.progress, 0);
  assert.ok(s.materials.length > 0);
  assert.ok(Math.abs(s.x) < 1e-6 && Math.abs(s.z) < 1e-6);
});

test("+ Estação: a segunda não cai em cima da primeira", () => {
  let l = addStation(base([cell()]), "A-1", "wing", "tucano", NOW).layout;
  const r = addStation(l, "A-1", "leading", "tucano", NOW);
  assert.ok(r.layout, JSON.stringify(r.problem));
  const [a, b] = areaStations(r.layout.areas[0]);
  assert.equal(stationProblem(r.layout, "A-1", b), null);
  assert.ok(dist(a, b) > 3);
});

test("+ Estação: área sem espaço ou ponto de recolha recusam sem mudar nada", () => {
  // a primeira sempre cabe (vira maquete se precisar); a segunda não tem onde ficar
  const full = addStation(base([cell({ points: rectPoints(0, 0, 11, 7, 0) })]), "A-1", "wing", "tucano", NOW).layout;
  assert.deepEqual(addStation(full, "A-1", "wing", "tucano", NOW), { problem: "Área sem espaço livre" });
  const pickup = base([cell({ type: "pickup" })]);
  assert.deepEqual(addStation(pickup, "A-1", "wing", "tucano", NOW), { problem: "Ponto de recolha não recebe estação" });
});

test("arrastar: fora da área ou em cima de kanban recusa; dentro grava", () => {
  const l = addStation(base([cell()], { kanbans: [kanban(14, 0)] }), "A-1", "leading", "tucano", NOW).layout;
  assert.deepEqual(poseStation(l, "E-01", { x: 30, z: 0, rotation: 0 }).problem, { kind: "outside" });
  assert.deepEqual(poseStation(l, "E-01", { x: 14, z: 0, rotation: 0 }).problem, { kind: "kanban", id: "K-01" });
  const ok = poseStation(l, "E-01", { x: -12, z: 2, rotation: 90 });
  const s = findStation(ok.layout, "E-01").station;
  assert.deepEqual([s.x, s.z, s.rotation], [-12, 2, 90]);
});

test("área antiga: editar a estação grava a lista e tira os campos velhos da área", () => {
  const old = { id: "A-7", name: "Asa", type: "wing", aircraft: "tucano", progress: 30, materials: ["X"], points: rectPoints(0, 0, 12, 8, 0) };
  const l = updateStation(base([old]), "E-A-7", { progress: 50 });
  const area = l.areas[0];
  assert.equal(area.stations.length, 1);
  assert.equal(area.stations[0].progress, 50);
  assert.deepEqual(area.stations[0].materials, ["X"]);
  assert.equal("progress" in area, false);
});

test("trocar o tipo da estação troca os materiais; trocar só o progresso não", () => {
  const l = addStation(base([cell()]), "A-1", "wing", "kc390", NOW).layout;
  const before = findStation(l, "E-01").station.materials;
  const t = findStation(updateStation(l, "E-01", { type: "tail" }), "E-01").station;
  assert.notDeepEqual(t.materials, before);
  assert.deepEqual(findStation(updateStation(l, "E-01", { progress: 70 }), "E-01").station.materials, before);
});

test("remover tira só a estação escolhida", () => {
  let l = addStation(base([cell()]), "A-1", "wing", "tucano", NOW).layout;
  l = addStation(l, "A-1", "leading", "tucano", NOW).layout;
  assert.deepEqual(areaStations(removeStation(l, "E-01").areas[0]).map((s) => s.id), ["E-02"]);
});

test("girar e mover a área leva as estações junto (área girada 30°)", () => {
  let l = base([cell({ points: rectPoints(5, 5, 40, 20, Math.PI / 6) })]);
  l = addStation(l, "A-1", "wing", "tucano", NOW).layout;
  l = addStation(l, "A-1", "leading", "tucano", NOW).layout;
  const [a0, b0] = areaStations(l.areas[0]);
  const turned = turnAreaBy(l, "A-1", 15).layout;
  const [a1, b1] = areaStations(turned.areas[0]);
  assert.ok(Math.abs(dist(a1, b1) - dist(a0, b0)) < 0.05);
  for (const s of [a1, b1]) assert.equal(stationProblem(turned, "A-1", s), null);
  assert.notEqual(a1.rotation, a0.rotation);
  for (const s of [a1, b1]) assert.ok([s.x, s.z].every((v) => Math.abs(v * 100 - Math.round(v * 100)) < 1e-6), "centímetros: " + s.x + "," + s.z);
  const moved = moveAreaBy(turned, "A-1", 3, -2).layout;
  const [a2] = areaStations(moved.areas[0]);
  assert.ok(Math.abs(a2.x - a1.x - 3) < 1e-6 && Math.abs(a2.z - a1.z + 2) < 1e-6);
  const c0 = orientedRect(turned.areas[0].points),
    c1 = orientedRect(moved.areas[0].points);
  assert.ok(Math.abs(c1.cx - c0.cx - 3) < 0.02);
});

test("mover a área para cima de um kanban é recusado", () => {
  const l = addStation(base([cell()], { kanbans: [kanban(0, 30)] }), "A-1", "leading", "tucano", NOW).layout;
  assert.deepEqual(moveAreaBy(l, "A-1", 0, 30).problem, { kind: "kanban", id: "K-01" });
  assert.ok(moveAreaBy(l, "A-1", 0, -5).layout);
});

test("aviso de quando não cabe", () => {
  assert.equal(problemText({ kind: "outside" }), "Não cabe aí: fora da área.");
  assert.equal(problemText({ kind: "station", id: "E-02" }), "Não cabe aí: em cima da estação E-02.");
  assert.equal(problemText({ kind: "kanban", id: "K-01" }), "Não cabe aí: em cima do K-01.");
  assert.equal(problemText({ kind: "room", id: "SL-01" }), "Não cabe aí: dentro da sala SL-01.");
  assert.equal(problemText("Área sem espaço livre"), "Área sem espaço livre.");
});

test("trocar a peça de uma estação para uma maior que cai em cima da vizinha é recusado", () => {
  let l = addStation(base([cell()]), "A-1", "leading", "tucano", NOW).layout;
  l = poseStation(l, "E-01", { x: -6, z: 0, rotation: 0 }).layout;
  l = addStation(l, "A-1", "leading", "tucano", NOW).layout;
  l = poseStation(l, "E-02", { x: 2, z: 0, rotation: 0 }).layout; // 2,6 m de vão entre as duas
  assert.deepEqual(stationChangeProblem(l, "E-01", { type: "wing", aircraft: "kc390" }), { kind: "station", id: "E-02" });
  assert.equal(stationChangeProblem(l, "E-01", { progress: 50 }), null);
});

test("estações vizinhas encostadas não travam mover nem girar a área", () => {
  const area = cell({ stations: [
    { id: "E-01", type: "leading", aircraft: "tucano", x: 0, z: 0, rotation: 0 },
    { id: "E-02", type: "leading", aircraft: "tucano", x: 1, z: 0, rotation: 0 },
  ] });
  const l = base([area]);
  assert.ok(moveAreaBy(l, "A-1", 2, 0).layout);
  assert.ok(turnAreaBy(l, "A-1", 15).layout);
});

test("desfazer o apagar não duplica id de estação reaproveitado", () => {
  let l = addStation(base([cell(), cell({ id: "A-2", points: rectPoints(60, 0, 40, 20) })]), "A-1", "wing", "tucano", NOW).layout;
  const before = l.areas[0];
  l = removeStation(l, "E-01");
  assert.ok(restoreArea(l, before));
  const reused = addStation(l, "A-2", "wing", "tucano", NOW).layout; // o "+ Estação" reaproveita E-01
  assert.equal(restoreArea(reused, before), null);
});

test("arrastar grava a estação em centímetros e o giro entre 0 e 359", () => {
  const l = addStation(base([cell()]), "A-1", "leading", "tucano", NOW).layout;
  const s = findStation(poseStation(l, "E-01", { x: 1.23456, z: -2.98765, rotation: -15 }).layout, "E-01").station;
  assert.deepEqual([s.x, s.z, s.rotation], [1.23, -2.99, 345]);
  const t = findStation(turnAreaBy(l, "A-1", -15).layout, "E-01").station;
  assert.ok(t.rotation >= 0 && t.rotation < 360, String(t.rotation));
});

test("área com estações não vira Ponto de recolha", () => {
  const l = addStation(base([cell()]), "A-1", "leading", "tucano", NOW).layout;
  assert.equal(areaTypeProblem(l.areas[0], "pickup"), "Tire as estações antes de virar Ponto de recolha");
  assert.equal(areaTypeProblem(l.areas[0], "wing"), null);
  assert.equal(areaTypeProblem(cell(), "pickup"), null);
});

test("ajustar ao tamanho da estação: retângulo em volta dela, preso dentro do hangar", () => {
  const bounds = { minX: -20, maxX: 20, minZ: -10, maxZ: 10 };
  const area = cell({ points: rectPoints(0, 0, 40, 20), stations: [{ id: "E-01", type: "wing", aircraft: "kc390", x: 18, z: 0, rotation: 0 }] });
  const fit = fittedArea(area, bounds);
  for (const p of fit.points) assert.ok(p.x <= 19.5 + 1e-6 && p.x >= -19.5 - 1e-6, "dentro: " + p.x);
  const r = orientedRect(fit.points), [st] = fit.stations;
  assert.ok(Math.abs(r.cx - st.x) < 0.01 && Math.abs(r.cz - st.z) < 0.01, "a estação vai junto, no centro");
  assert.equal(fittedArea(cell(), bounds), null, "sem estação não ajusta");
});
