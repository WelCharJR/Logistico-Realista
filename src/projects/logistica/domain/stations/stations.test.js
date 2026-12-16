import test from "node:test";
import assert from "node:assert/strict";
import { rectPoints, stationFit } from "../hangar/stationLayout.js";
import { flowLinks } from "./stationStatus.js";
import { STATION_TYPES, allStations, areaStations, areaSummary, findStation, materialize, stationArea, stationObstacles, stationScale } from "./stations.js";

const close = (a, b, msg) => assert.ok(Math.abs(a - b) < 1e-6, `${msg}: ${a} != ${b}`);
const legacy = (extra = {}) => ({ id: "A-1", name: "Asa KC", type: "wing", aircraft: "kc390", progress: 40, status: "working", materials: ["RB-1"], jig: { code: "GAB-ASA-390-01" }, points: rectPoints(10, 5, 22, 10, 0), ...extra });

test("tipos de estação", () => {
  assert.deepEqual(STATION_TYPES, ["fuselage", "wing", "tail", "leading", "final", "jigs"]);
});

test("área antiga vira uma estação com os mesmos dados", () => {
  const [s] = areaStations(legacy());
  assert.equal(s.id, "E-A-1");
  assert.equal(s.type, "wing");
  assert.equal(s.aircraft, "kc390");
  assert.equal(s.progress, 40);
  assert.deepEqual(s.materials, ["RB-1"]);
  assert.deepEqual(s.jig, { code: "GAB-ASA-390-01" });
  close(s.x, 10, "x");
  close(s.z, 5, "z");
  assert.equal(areaStations({ id: "A-2", type: "generic", points: rectPoints(0, 0, 5, 5) }).length, 0);
  assert.equal(areaStations({ id: "A-3", type: "pickup", points: rectPoints(0, 0, 5, 5) }).length, 0);
});

for (const [name, area] of [
  ["reta", legacy()],
  ["girada 30°", legacy({ points: rectPoints(-4, 8, 22, 10, Math.PI / 6) })],
  ["cauda (mais larga que comprida)", legacy({ type: "tail", points: rectPoints(3, -2, 16, 12, -0.4) })],
  ["maquete (área pequena)", legacy({ type: "final", points: rectPoints(0, 0, 12, 9, 0.2) })],
]) {
  test("a estação virtual fica igual à de hoje: " + name, () => {
    const before = stationFit(area);
    const [s] = areaStations(area);
    const after = stationFit(stationArea(area, s));
    close(after.scale, before.scale, "escala");
    close(stationScale(area, s), before.scale, "stationScale");
    close(after.rect.cx, before.rect.cx, "cx");
    close(after.rect.cz, before.rect.cz, "cz");
    close(Math.cos(after.modelAngle), Math.cos(before.modelAngle), "cos ângulo");
    close(Math.sin(after.modelAngle), Math.sin(before.modelAngle), "sin ângulo");
  });
}

test("gravar no formato novo não muda nada da estação (ida e volta)", () => {
  const a = legacy({ points: rectPoints(-4, 8, 22, 10, Math.PI / 6) });
  const m = materialize(a);
  assert.deepEqual(areaStations(m), areaStations(a));
  for (const k of ["progress", "stage", "status", "materials", "jig"]) assert.equal(k in m, false, k);
  assert.equal(m.type, "wing");
  assert.equal(m.name, "Asa KC");
  assert.equal(materialize(m), m);
});

test("várias estações: busca, obstáculos e resumo (pior situação)", () => {
  const area = { id: "A-9", name: "Célula", type: "generic", points: rectPoints(0, 0, 40, 20), stations: [
    { id: "E-01", type: "wing", aircraft: "kc390", progress: 20, status: "working", x: -8, z: 0, rotation: 0 },
    { id: "E-02", type: "leading", aircraft: "tucano", progress: 60, status: "stopped", x: 10, z: 0, rotation: 0 },
  ] };
  const layout = { areas: [legacy(), area], kanbans: [] };
  assert.deepEqual(allStations(layout).map((s) => s.station.id), ["E-A-1", "E-01", "E-02"]);
  assert.equal(findStation(layout, "E-02").area.id, "A-9");
  assert.equal(findStation(layout, "E-99"), null);
  assert.deepEqual(stationObstacles(layout).map((o) => o.id), ["E-A-1", "E-01", "E-02"]);
  const sum = areaSummary(area, [], Date.now(), []);
  assert.equal(sum.count, 2);
  assert.equal(sum.status, "stopped");
  assert.equal(sum.andon, "red");
  assert.equal(sum.aircraft, null);
  assert.equal(sum.progress, null);
  const one = areaSummary(legacy(), [], Date.now(), []);
  assert.equal(one.count, 1);
  assert.equal(one.aircraft, "kc390");
  assert.equal(one.progress, 40);
  assert.deepEqual(areaSummary({ id: "A-0", type: "generic", points: rectPoints(0, 0, 5, 5) }), { count: 0, status: "idle", andon: "off", aircraft: null, progress: null });
});

test("fluxo entre estações: asa e fuselagem da mesma célula vão para a montagem final", () => {
  const layout = { areas: [
    { id: "A-1", type: "generic", points: rectPoints(0, 0, 60, 30), stations: [
      { id: "E-01", type: "wing", aircraft: "tucano", x: -15, z: 0, rotation: 0 },
      { id: "E-02", type: "fuselage", aircraft: "tucano", x: 10, z: 0, rotation: 0 },
    ] },
    { id: "A-2", type: "final", aircraft: "tucano", points: rectPoints(80, 0, 15, 15) },
  ] };
  assert.deepEqual(flowLinks(allStations(layout).map((s) => s.virtual)).map((l) => l.from + ">" + l.to), ["E-01>E-A-2", "E-02>E-A-2"]);
});

test("stationArea com tipo desconhecido ou posição estragada não quebra", () => {
  const area = { id: "A-1", name: "Célula", points: [{ x: -10, z: -10 }, { x: 10, z: -10 }, { x: 10, z: 10 }, { x: -10, z: 10 }] };
  const v = stationArea(area, { id: "E-1", type: "foguete", aircraft: "kc390", x: 0, z: 0 });
  assert.equal(v.points.length, 4);
  const bad = stationArea(area, { id: "E-2", type: "wing", aircraft: "kc390", x: "abc", z: null });
  assert.ok(bad.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z)));
  assert.doesNotThrow(() => stationObstacles({ areas: [{ ...area, stations: [{ id: "E-3", type: "xyz", x: 0, z: 0 }] }] }));
});
