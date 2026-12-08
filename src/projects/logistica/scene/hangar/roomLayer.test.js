import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createRoomLayer } from "./roomLayer.js";
import { hallBounds } from "../../domain/hangar/hallSize.js";

const B = hallBounds({ width: 60, depth: 44, height: 8.5 });
const room = (o) => ({ id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 5, length: 6, depth: 4, floor: 0, ...o });
const stage = () => ({ scene: new THREE.Scene(), roomMeshes: new Map() });

test("sync refaz só a sala que mudou", () => {
  const s = stage();
  const layer = createRoomLayer(s);
  const a = room(), b = room({ id: "SL-02", x: -10 });
  layer.sync([a, b], { bounds: B });
  const ga = s.roomMeshes.get("SL-01"), gb = s.roomMeshes.get("SL-02");
  layer.sync([{ ...a, length: 8 }, b], { bounds: B });
  assert.notEqual(s.roomMeshes.get("SL-01"), ga);
  assert.equal(s.roomMeshes.get("SL-02"), gb);
  layer.sync([b], { bounds: B });
  assert.equal(s.roomMeshes.size, 1);
});

test("dispose libera a geometria própria da placa e não os materiais compartilhados", () => {
  const s = stage();
  const layer = createRoomLayer(s);
  layer.sync([room()], { bounds: B });
  let own = 0, shared = 0;
  s.roomMeshes.get("SL-01").traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.userData.shared) o.geometry.addEventListener("dispose", () => own++);
    if (o.material.userData.shared) o.material.addEventListener("dispose", () => shared++);
  });
  layer.dispose();
  assert.ok(own >= 1);
  assert.equal(shared, 0);
  assert.equal(s.scene.children.length, 0);
});

test("fachada (porta e placa) sempre à vista: olhando da nave do hangar ela fica de frente", () => {
  const s = stage();
  const layer = createRoomLayer(s);
  layer.sync([room()], { bounds: B });
  assert.equal(s.roomMeshes.get("SL-01").userData.cut.visible, true);
  assert.equal(layer.setCut, undefined);
});

test("passarela aparece com entrada e sala de cima na mesma parede e some sem elas", () => {
  const s = stage();
  const layer = createRoomLayer(s);
  const e = room({ id: "SL-05", type: "entrada", name: "Entrada", x: -20, length: 3, depth: 5 });
  const up = room({ id: "SL-02", type: "auditorio", x: 5, length: 14, depth: 6, floor: 1, ownStair: false });
  const count = () => s.scene.children.filter((o) => o.children.some((c) => c.name === "corridor")).length;
  layer.sync([e, up], { bounds: B });
  assert.equal(count(), 1);
  const ge = s.roomMeshes.get("SL-05");
  layer.sync([e, { ...up, x: 6 }], { bounds: B });
  assert.equal(s.roomMeshes.get("SL-05"), ge, "a entrada só muda se a parede ganha ou perde sala de cima");
  layer.sync([e], { bounds: B });
  assert.equal(count(), 0);
  assert.notEqual(s.roomMeshes.get("SL-05"), ge, "sem sala de cima, a entrada perde a escada");
});
