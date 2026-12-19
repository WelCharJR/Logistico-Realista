import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { toolPose } from "./toolPose.js";
import { createDrawerView } from "../hangar/drawerView.js";
import { buildCabinet } from "../hangar/buildCabinet.js";
import { buildBoard } from "../hangar/buildBoard.js";
import { fillBoard } from "../hangar/boardTools.js";
import { emptyCabinet } from "../../domain/tools/cabinet.js";

const tool = (id, extra = {}) => ({ id, type: "chave-mandril", size: "unica", code: "FER-" + id, name: "Chave", out: null, ...extra });
const out = { who: "Ana", since: "2026-12-02T00:00:00Z" };
const geo = new THREE.BoxGeometry(1, 1, 1);
const models = { get: async () => new THREE.Mesh(geo, new THREE.MeshBasicMaterial()) };
const settle = () => new Promise((r) => setTimeout(r, 0));

async function drawerStage() {
  const cabinet = { ...emptyCabinet("G-01", "Linha", 4, 2), rotation: 90 };
  cabinet.drawers[0].tools = [tool("1-01"), tool("1-02", { out })];
  const group = buildCabinet(cabinet);
  const stage = { scene: new THREE.Scene().add(group), cabinetMeshes: new Map([["G-01", group]]) };
  const view = createDrawerView(stage, { models, reducedMotion: true });
  return { stage, view, group, cabinet };
}

test("gaveta aberta: lugar do modelo; com a ferramenta fora, o recorte dela", async () => {
  const { stage, view, group, cabinet } = await drawerStage();
  view.open(group, cabinet, "1");
  await settle();
  const here = toolPose(stage, { cabinetId: "G-01", toolId: "1-01" });
  assert.ok(here.exact && here.object?.userData.toolModel);
  assert.ok(here.position.distanceTo(here.object.getWorldPosition(new THREE.Vector3())) < 1e-9);
  const gone = toolPose(stage, { cabinetId: "G-01", toolId: "1-02" });
  assert.ok(gone.exact && gone.object === null);
  assert.ok(gone.position.distanceTo(here.position) < 0.3, "na mesma gaveta");
  assert.ok(gone.quaternion.angleTo(here.quaternion) < 1e-3, "deitada do mesmo jeito");
});

test("gaveta fechada: na direção do gaveteiro, pequena; sem gaveteiro: null", async () => {
  const { stage } = await drawerStage();
  const p = toolPose(stage, { cabinetId: "G-01", toolId: "1-01" });
  assert.equal(p.exact, false);
  assert.ok(Math.hypot(p.position.x - 4, p.position.z - 2) < 0.6);
  assert.ok(p.scale < 0.5);
  assert.equal(toolPose(stage, { cabinetId: "G-99", toolId: "1-01" }), null);
});

test("quadro: lugar do modelo mesmo com a área fechada; fora, a sombra com a mesma posição de pendurada", async () => {
  const board = emptyCabinet("Q-01", "Quadro", 1, 1, "quadro");
  board.drawers[0].tools = [tool("quadro-01"), tool("quadro-02", { out })];
  const group = buildBoard(board);
  await fillBoard(group, board, models);
  const stage = { cabinetMeshes: new Map([["Q-01", group]]) };
  const here = toolPose(stage, { cabinetId: "Q-01", toolId: "quadro-01" });
  const gone = toolPose(stage, { cabinetId: "Q-01", toolId: "quadro-02" });
  assert.ok(here.exact && here.object && gone.exact && !gone.object);
  assert.ok(gone.quaternion.angleTo(here.quaternion) < 1e-3);
});
