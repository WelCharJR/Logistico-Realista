import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { BOX_VIEW, frameBox } from "./boxFrame.js";

const SIZE = { w: 0.68, tall: 0.95, low: 0.4 };
// cantos da caixa na tela (px), pela câmera de verdade
function corners({ w, h, barPx, reveal = 1 }) {
  const f = frameBox({ w, h, barPx, reveal, size: SIZE });
  const camera = new THREE.PerspectiveCamera(BOX_VIEW.fov, w / h, 0.1, 50);
  camera.updateMatrixWorld();
  const g = new THREE.Group();
  g.position.set(f.x, f.y, f.z);
  g.scale.setScalar(f.scale);
  g.updateMatrixWorld();
  const px = [];
  for (const x of [-1, 1]) for (const y of [-SIZE.low, SIZE.tall - SIZE.low]) {
    const p = g.localToWorld(new THREE.Vector3((x * SIZE.w) / 2, y, 0)).project(camera);
    px.push([((p.x + 1) / 2) * w, ((1 - p.y) / 2) * h]);
  }
  const xs = px.map((p) => p[0]), ys = px.map((p) => p[1]);
  return { f, left: Math.min(...xs), right: Math.max(...xs), top: Math.min(...ys), bottom: Math.max(...ys) };
}

test("a caixa cabe na largura, fica acima da barra e não toma mais que a parte dela da tela", () => {
  for (const [w, h, barPx] of [[1280, 800, 64], [1920, 1080, 64], [375, 812, 120], [812, 375, 56], [320, 568, 120]]) {
    const c = corners({ w, h, barPx });
    const at = `${w}×${h}`;
    assert.ok(c.left >= 0 && c.right <= w, at + " largura");
    assert.ok(c.right - c.left <= 600, at + " tamanho máximo");
    assert.ok(c.bottom <= h - barPx, at + " acima da barra");
    assert.ok(c.f.topPx <= h * (h < 480 ? 0.8 : 0.62) + 8, at + " parte de baixo: " + c.f.topPx);
    assert.ok(Math.abs(h - c.top - c.f.topPx) < 16, at + " topPx confere com o que a câmera vê");
    assert.ok(c.right - c.left > 120, at + " não some");
  }
  const wide = (w, h, barPx) => { const c = corners({ w, h, barPx }); return c.right - c.left; };
  assert.ok(wide(1280, 800, 64) >= 280 && wide(375, 812, 120) >= 240, "a gaveta não fica pequena demais");
});

test("recolhida (reveal 0): inteira abaixo da tela", () => {
  for (const [w, h] of [[1280, 800], [375, 812]]) assert.ok(corners({ w, h, barPx: 64, reveal: 0 }).top >= h);
});

test("com os cards à direita, a caixa fica de frente, deslocada (shiftPx) para o meio da barra, e cabe na largura dela", () => {
  const base = { w: 1280, h: 800, barPx: 76, size: SIZE };
  const perPx = (2 * BOX_VIEW.distance * Math.tan(THREE.MathUtils.degToRad(BOX_VIEW.fov / 2))) / 800;
  const f = frameBox({ ...base, area: { x: 450, w: 400 } });
  assert.equal(f.x, 0);
  assert.equal(f.shiftPx, 450 - 640);
  assert.ok((f.scale * SIZE.w) / perPx <= 400.01);
  assert.equal(frameBox(base).shiftPx, 0);
});

test("tela larga: a caixa vai para a direita da barra e sobra um vão à esquerda para o quadro ou a gaveta", () => {
  for (const [w, h, area] of [[1280, 800, { x: 454, w: 860 }], [1920, 1080, { x: 774, w: 860 }], [1024, 768, { x: 326, w: 624 }]]) {
    const at = `${w}×${h}`;
    const f = frameBox({ w, h, barPx: 76, size: SIZE, area });
    const perPx = (2 * BOX_VIEW.distance * Math.tan(THREE.MathUtils.degToRad(BOX_VIEW.fov / 2))) / h;
    const width = (f.scale * SIZE.w) / perPx;
    const center = w / 2 + f.shiftPx;
    assert.ok(Math.abs(center + width / 2 - (area.x + area.w / 2)) < 1, at + " encosta na direita da barra");
    assert.ok(width >= 200, at + " caixa legível");
    assert.ok(f.spot.w >= 330, at + " vão: " + f.spot.w);
    assert.ok(f.spot.x + f.spot.w / 2 <= center - width / 2, at + " o vão termina antes da caixa");
    assert.ok(f.spot.x - f.spot.w / 2 >= 0, at);
  }
  for (const [w, h, area] of [[375, 812, { x: 187, w: 375 }], [812, 375, { x: 406, w: 812 }]]) assert.equal(frameBox({ w, h, barPx: 76, size: SIZE, area }).spot, null, "celular: em cima da barra, como antes");
});
