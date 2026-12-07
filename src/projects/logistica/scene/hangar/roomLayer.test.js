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

test("corte: fachada some quando a câmera olha para a parede da sala", () => {
  const s = stage();
  const layer = createRoomLayer(s);
  layer.sync([room()], { bounds: B });
  layer.setCut(0, -1); // olhando para o fundo (−z): a fachada da sala do fundo fica entre câmera e interior
  assert.equal(s.roomMeshes.get("SL-01").userData.cut.visible, false);
  layer.setCut(0, 1);
  assert.equal(s.roomMeshes.get("SL-01").userData.cut.visible, true);
});
