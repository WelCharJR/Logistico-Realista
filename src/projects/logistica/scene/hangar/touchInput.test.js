import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { attachTouchInput } from "./touchInput.js";

// elemento de mentira: guarda os ouvintes e deixa disparar eventos de dedo
function fakeEl() {
  const on = {};
  return {
    on,
    clientHeight: 800,
    addEventListener: (type, fn) => (on[type] = fn),
    removeEventListener: (type) => delete on[type],
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 800 }),
    setPointerCapture() {},
    hasPointerCapture: () => false,
  };
}
const ev = (id, x, y, t = 0) => ({ pointerId: id, clientX: x, clientY: y, timeStamp: t });

function setup({ grab = true, viewOnly = false } = {}) {
  const el = fakeEl();
  const calls = [];
  const drawer = {
    pick: () => null,
    grab: () => (calls.push("grab"), grab),
    dragTo: () => calls.push("drag"),
    release: () => (calls.push("release"), { toolId: "quadro-01", at: { x: 0, z: 0 }, ok: true }),
    cancel: () => calls.push("cancel"),
  };
  const placed = [];
  const taps = [];
  const stage = { camera: new THREE.PerspectiveCamera(), renderer: { domElement: el }, cabinetMeshes: new Map(), pescadorMeshes: new Map(), drawnMeshes: [], maxRadius: 100, raycaster: new THREE.Raycaster(), state: { drawerOpen: true } };
  const rig = { controls: { angle: 0, radius: 10, radiusGoal: 10, angleGoal: 0 }, stop() {}, pan() {}, tiltBy() {} };
  const picking = { pickableRacks: () => [], snapPoint: (x, z) => ({ x, z }), hoverFx: { open() {}, opened: () => null } };
  const deps = { layoutRef: { current: { hall: null } }, viewOnlyRef: { current: viewOnly }, onPlaceToolRef: { current: (p) => placed.push(p) }, touchRef: { current: { mode: "camera", onTap: (h) => taps.push(h) } } };
  attachTouchInput(stage, { rig, picking, drawer }, deps);
  return { el, calls, placed, taps, stage, deps };
}

test("celular: com o quadro aberto, o dedo arrasta a ferramenta e ao soltar guarda o lugar", () => {
  const { el, calls, placed } = setup();
  el.on.pointerdown(ev(1, 100, 100));
  el.on.pointermove(ev(1, 140, 180));
  el.on.pointerup(ev(1, 140, 180, 300));
  assert.deepEqual(calls, ["grab", "drag", "release"]);
  assert.equal(placed.length, 1);
});

test("celular: segundo dedo no meio do arrasto devolve a ferramenta (vira pinça)", () => {
  const { el, calls, placed } = setup();
  el.on.pointerdown(ev(1, 100, 100));
  el.on.pointermove(ev(1, 120, 130));
  el.on.pointerdown(ev(2, 300, 300));
  el.on.pointerup(ev(2, 300, 300));
  el.on.pointerup(ev(1, 120, 130));
  assert.ok(calls.includes("cancel"));
  assert.equal(placed.length, 0);
});

test("celular: no modo só ver não pega a ferramenta (o dedo desliza a câmera)", () => {
  const { el, calls } = setup({ viewOnly: true });
  el.on.pointerdown(ev(1, 100, 100));
  el.on.pointermove(ev(1, 160, 200));
  el.on.pointerup(ev(1, 160, 200, 300));
  assert.deepEqual(calls, []);
});

test("celular: dois toques rápidos aproximam o objeto; sem onDoubleTap (caixa de ferramentas aberta) são dois toques", () => {
  const run = (onDoubleTap) => {
    const { el, taps, stage, deps } = setup({ grab: false });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(50, 50), new THREE.MeshBasicMaterial());
    Object.assign(wall.userData, { id: "G-01", kind: "cabinet" });
    wall.position.z = -5;
    wall.updateMatrixWorld();
    stage.cabinetMeshes.set("G-01", wall);
    deps.touchRef.current.onDoubleTap = onDoubleTap;
    for (const t of [0, 150]) {
      el.on.pointerdown(ev(1, 200, 400, t));
      el.on.pointerup(ev(1, 203, 400, t + 60));
    }
    return taps.length;
  };
  let doubles = 0;
  assert.equal(run(() => doubles++), 1);
  assert.equal(doubles, 1);
  assert.equal(run(null), 2);
});
