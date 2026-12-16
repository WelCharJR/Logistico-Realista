import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { createIntro } from "./introAnimation.js";
import { INTRO } from "../motion/liftMotion.js";

const fakeStage = (reducedMotion = false) => {
  const area = new THREE.Group();
  area.add(new THREE.Mesh(new THREE.BoxGeometry(4, 1, 4)));
  const rack = new THREE.Group();
  return {
    area,
    rack,
    drawnById: new Map([["area:A-1", { root: area }]]),
    kanbanMeshes: new Map([["K-01", rack]]),
    kanbanList: [{ id: "K-01", x: 5, z: 0 }],
    lifts: new Set(),
    builder: { done: () => true },
    reducedMotion,
  };
};
const LATER = 60000;

test("replay: ao entrar no hangar a abertura toca de novo (área sobe, estante cai) e termina no lugar", () => {
  const first = fakeStage();
  const a = createIntro(first);
  a.update(0);
  a.update(LATER); // a abertura do carregamento da página terminou
  const stage = fakeStage();
  const intro = createIntro(stage);
  assert.equal(stage.area.position.y, 0, "sem replay não toca de novo");
  intro.replay();
  assert.equal(stage.area.position.y, INTRO.riseFrom, "área começa embaixo");
  assert.equal(stage.rack.visible, false, "estante escondida até cair");
  intro.update(1000);
  intro.update(1000 + LATER);
  assert.equal(stage.area.position.y, 0);
  assert.equal(stage.rack.visible, true);
  assert.equal(stage.rack.position.y, 0);
});

test("replay com reduzir movimento: não mexe em nada", () => {
  const stage = fakeStage(true);
  const intro = createIntro(stage);
  intro.replay();
  assert.equal(stage.area.position.y, 0);
  assert.equal(stage.rack.visible, true);
});

test("abertura espera a tela de carregamento sair: as peças ficam escondidas e o relógio só começa depois", async () => {
  const { setBooting } = await import("../core/loadTracker.js");
  const stage = fakeStage();
  const intro = createIntro(stage);
  intro.replay();
  setBooting(true);
  intro.update(1000);
  intro.update(1000 + LATER); // muito tempo atrás da tela
  assert.equal(stage.rack.visible, false, "não tocou escondida");
  assert.equal(stage.area.position.y, INTRO.riseFrom);
  setBooting(false);
  intro.update(2000 + LATER);
  assert.equal(stage.rack.visible, false, "começa agora, do início");
  intro.update(2000 + 2 * LATER);
  assert.equal(stage.rack.visible, true);
});
