import test from "node:test";
import assert from "node:assert/strict";
import { ROOF_LIFT, ROOF_RISE, ROOF_VIEW_FACTOR, SITE_FLIGHT_MS, flyIn, flyOut, roofFade, roofLift, roofView } from "./flyIn.js";
import { overviewFor } from "../hangar/overviewView.js";
import { toWorld } from "../../domain/factory/pose.js";

const vec = (x = 0, y = 0, z = 0) => ({ x, y, z, set(a, b, c) { Object.assign(this, { x: a, y: b, z: c }); return this; }, copy(o) { return this.set(o.x, o.y, o.z); } });
const fakeStage = (view, camera) => ({
  controls: { angle: view.angle, angleGoal: view.angle, radius: view.radius, radiusGoal: view.radius, target: vec(view.x, 0, view.z), targetGoal: vec(view.x, 0, view.z) },
  camera: { position: camera },
  flight: null,
});
const fakeLayer = () => {
  const roofs = [];
  return { roofs, setRoofOpacity: (id, a) => roofs.push([id, a]) };
};
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≈ ${b}`);

const hangar = { id: "H-01", x: 0, z: 0, rotation: 0, width: 60, depth: 44, gates: { start: true, end: true }, docks: 2 };

const hallOf = (b) => ({ width: b.width, depth: b.depth, height: b.height });

test("roofView: centro da vista padrão do hangar, mesmo ângulo, um pouco mais longe", () => {
  const o = overviewFor(hallOf(hangar));
  const v = roofView(hangar, 2);
  assert.equal(v.angle, 2);
  near(v.radius, o.radius * ROOF_VIEW_FACTOR);
  near(v.x, o.x);
  near(v.z, o.z);
});

test("roofView: prédio girado leva o centro junto", () => {
  const b = { ...hangar, x: 100, z: 50, rotation: 90 };
  const p = toWorld(b, overviewFor(hallOf(b)));
  const v = roofView(b, 0.4);
  near(v.x, p.x);
  near(v.z, p.z);
});

test("flyIn: 900 ms até em cima do teto, sem girar, telhado de 1 a 0", () => {
  const stage = fakeStage({ angle: 0.63, radius: 120, x: 10, z: 10 }, { x: 80, y: 60, z: 90 });
  const layer = fakeLayer();
  let done = null;
  flyIn(stage, layer, hangar, { onDone: (v) => (done = v) });
  const end = roofView(hangar, 0.63);
  stage.flight.update(1000);
  near(stage.controls.radius, 120);
  assert.deepEqual(layer.roofs.at(-1), ["H-01", 1]);
  stage.flight.update(1000 + SITE_FLIGHT_MS / 2);
  assert.equal(done, null);
  const mid = layer.roofs.at(-1)[1];
  assert.ok(mid > 0 && mid < 1);
  stage.flight.update(1000 + SITE_FLIGHT_MS);
  assert.equal(stage.flight, null);
  near(stage.controls.radius, end.radius);
  near(stage.controls.angle, 0.63);
  near(stage.controls.radiusGoal, end.radius); // meta igual ao valor: sem amortecer depois
  assert.deepEqual(layer.roofs.at(-1), ["H-01", 0]);
  near(done.radius, end.radius);
});

test("telhado: primeiro sobe inteiro (sem sumir), só depois some lá em cima", () => {
  // a = quanto do telhado ainda está lá (1 = no lugar, 0 = sumido); a subida usa o começo do caminho
  assert.equal(roofLift(1), 0);
  assert.equal(roofFade(1), 1);
  near(roofLift(1 - ROOF_RISE / 2), ROOF_LIFT / 2); // no meio da subida: meio caminho, ainda sólido
  assert.equal(roofFade(1 - ROOF_RISE / 2), 1);
  assert.equal(roofLift(1 - ROOF_RISE), ROOF_LIFT); // fim da subida: lá em cima, sólido
  assert.equal(roofFade(1 - ROOF_RISE), 1);
  assert.ok(roofFade(0.1) > 0 && roofFade(0.1) < 1); // sumindo lá em cima
  assert.equal(roofLift(0.1), ROOF_LIFT);
  assert.equal(roofFade(0), 0);
  assert.equal(roofLift(-1), ROOF_LIFT);
  assert.equal(roofFade(1.5), 1);
});

test("voo novo noutro prédio no meio de um voo: o telhado do anterior volta ao lugar", () => {
  const stage = fakeStage({ angle: 0.63, radius: 120, x: 0, z: 0 }, { x: 0, y: 60, z: 0 });
  const layer = fakeLayer();
  flyOut(stage, layer, hangar, { angle: 0, radius: 60, x: 0, z: 0 }, { angle: 0.63, radius: 120, x: 0, z: 0 });
  stage.flight.update(0);
  stage.flight.update(SITE_FLIGHT_MS / 3); // telhado do H-01 ainda meio sumido
  flyIn(stage, layer, { ...hangar, id: "H-02", x: 200 });
  assert.ok(layer.roofs.some(([id, a]) => id === "H-01" && a === 1), "H-01 de volta a 1");
});
