import test from "node:test";
import assert from "node:assert/strict";
import { buildGrid } from "./route.js";
import { cartPose, logisticsStart, planCartRound } from "./cartRoute.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const k = (id, x, z) => ({ id, x, z, rotation: 0, boxes: 1 });

test("sai 1 m para dentro da entrada da logística; sem entradas, do portão", () => {
  const s = logisticsStart(B);
  assert.equal(s.x, B.minX + 1);
  assert.equal(s.z, B.logisticsDoors[0].z);
  assert.deepEqual(logisticsStart(hallBounds({ width: 60, depth: 44, height: 8.5 }, { docks: 0 })), { x: B.minX + 1, z: 0 });
});

test("visita as paradas na ordem mais curta e volta à entrada", () => {
  const stops = [k("K-far", 20, 0), k("K-near", -20, -8), k("K-mid", 0, 5)];
  const grid = buildGrid(B, stops);
  const plan = planCartRound(grid, B, stops);
  assert.deepEqual(plan.order, ["K-near", "K-mid", "K-far"]);
  const s = logisticsStart(B), last = plan.points.at(-1);
  assert.ok(Math.hypot(last.x - s.x, last.z - s.z) < 1.2);
  assert.ok(plan.stopsAt[0].at < plan.stopsAt[1].at && plan.stopsAt[1].at < plan.stopsAt[2].at);
  assert.ok(plan.length > 2 * 40);
});

test("parada sem caminho entra em linha reta", () => {
  const grid = buildGrid(B, []);
  for (let i = 0; i < grid.blocked.length; i++) {
    const x = grid.minX + (i % grid.cols) * grid.cell, z = grid.minZ + Math.floor(i / grid.cols) * grid.cell;
    const r = Math.hypot(x - 10, z);
    if (r > 1.5 && r < 2.5) grid.blocked[i] = 1; // anel fechado em volta da parada
  }
  const plan = planCartRound(grid, B, [{ id: "K-in", x: 10, z: 0, access: [{ x: 10, z: 0 }], boxes: 1 }]);
  assert.deepEqual(plan.order, ["K-in"]);
  assert.ok(plan.points.some((p) => Math.hypot(p.x - 10, p.z) < 0.01));
});

test("pose: para na parada pelo tempo da caixa, pessoa desce, enche e sobe", () => {
  const stops = [k("K-1", -10, -8)];
  const plan = planCartRound(buildGrid(B, stops), B, stops);
  const arrive = plan.stopsAt[0].at / 1.5;
  assert.equal(cartPose(plan, arrive / 2).phase, "drive");
  assert.equal(cartPose(plan, arrive + 2).phase, "down");
  assert.deepEqual([cartPose(plan, arrive + 20).phase, cartPose(plan, arrive + 20).stopId], ["fill", "K-1"]);
  assert.equal(cartPose(plan, arrive + 43).phase, "up");
  const after = cartPose(plan, arrive + 46);
  assert.equal(after.phase, "drive");
  assert.ok(cartPose(plan, 1e6).done);
});

test("sem entradas e só o portão da direita: sai pela direita; com duas entradas, a volta mais curta", () => {
  const right = hallBounds({ width: 60, depth: 44, height: 8.5 }, { docks: 0, gates: { start: false, end: true } });
  assert.deepEqual(logisticsStart(right), { x: right.maxX - 1, z: 0 });
  const both = hallBounds({ width: 60, depth: 44, height: 8.5 });
  const stops = [k("K-r", 25, 8)];
  const plan = planCartRound(buildGrid(both, stops), both, stops);
  assert.ok(plan.points[0].x > 0, "saiu pela entrada do lado direito, mais perto");
});
