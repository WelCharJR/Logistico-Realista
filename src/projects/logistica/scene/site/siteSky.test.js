import test from "node:test";
import assert from "node:assert/strict";
import * as THREE from "three";
import { hdriRotationY, fogDensityFor, createSiteSky, horizonColor } from "./siteSky.js";

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} ≠ ${b}`);

test("céu: rotação que leva o sol do HDRI até o azimute do sol da cena", () => {
  close(hdriRotationY(new THREE.Vector3(1, 0.5, 0), 0), 0);
  close(hdriRotationY(new THREE.Vector3(1, 0.5, 0), 90), Math.PI / 2);
  close(hdriRotationY(new THREE.Vector3(0, 0.5, 1), 0), -Math.PI / 2);
  close(hdriRotationY(new THREE.Vector3(-1, 0.5, 0), 0), Math.PI); // normalizado em (−π, π]
});

test("céu: densidade da neblina pelo alcance", () => {
  assert.equal(fogDensityFor(100), 0.003);
});

test("céu: cor do horizonte é a média da linha do meio do HDRI", () => {
  const data = new Float32Array(4 * 3 * 4); // 4×3 RGBA
  for (let x = 0; x < 4; x++) data.set([0.2, 0.4, 0.6, 1], (1 * 4 + x) * 4);
  const c = horizonColor({ width: 4, height: 3, data });
  close(c.r, 0.2);
  close(c.b, 0.6);
});

const store = (sky) => ({ sky: () => Promise.resolve(sky) });

test("céu: sem HDRI, fica o degradê com neblina linear", async () => {
  const scene = new THREE.Scene();
  const sky = createSiteSky(scene, { assets: store(null), sunDir: new THREE.Vector3(1, 1, 0) });
  assert.equal(await sky.ready, false);
  assert.ok(scene.fog instanceof THREE.Fog);
  sky.setReach(100);
  assert.equal(scene.fog.near, 160);
  sky.dispose();
});

test("céu: com HDRI, vira ambiente e fundo, neblina exponencial e luz de céu mais fraca", async () => {
  const scene = new THREE.Scene();
  const data = new Float32Array(4 * 2 * 4).fill(0.5);
  const tex = new THREE.DataTexture(data, 4, 2, THREE.RGBAFormat, THREE.FloatType);
  const hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, 1.8);
  const sun = new THREE.DirectionalLight(0xffffff, 2.8);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6);
  const sky = createSiteSky(scene, {
    assets: store({ texture: tex, sunAzimuthDeg: 90 }),
    sunDir: new THREE.Vector3(1, 1, 0),
    hemi,
    sun,
    fill,
    makeEnvironment: (t) => t,
  });
  assert.equal(await sky.ready, true);
  assert.equal(scene.environment, tex);
  assert.equal(scene.background, tex);
  close(scene.backgroundRotation.y, Math.PI / 2);
  close(scene.environmentRotation.y, Math.PI / 2);
  assert.ok(scene.fog instanceof THREE.FogExp2);
  sky.setReach(100);
  assert.equal(scene.fog.density, 0.003);
  // medido na RX 6750 XT: com o ambiente forte, o sol dava só ~11% do brilho e as sombras sumiam
  assert.equal(hemi.intensity, 0.25);
  assert.equal(fill.intensity, 0.15);
  assert.equal(sun.intensity, 5);
  assert.equal(scene.environmentIntensity, 0.3, "o sol direcional manda nas sombras");
  sky.dispose();
});

test("céu: sol a ~34° de altura (sombras compridas o bastante para dar profundidade vista de cima)", async () => {
  const { SUN_DIR } = await import("./siteStage.js");
  const elev = (Math.asin(SUN_DIR.y) * 180) / Math.PI;
  assert.ok(elev > 32 && elev < 36, String(elev));
});
