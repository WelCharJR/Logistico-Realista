import * as THREE from "three";
import { buildRuler, sizeMm } from "./partGeometry.js";

// Cena pequena e própria da janela "Conferir peça": uma peça, uma régua e duas câmeras.
// - órbita: perspectiva que enquadra a peça; arrastar gira, roda/pinça aproxima;
// - tamanho real: ortográfica em que 1 mm vale pxPerMm px CSS (vista de frente ou de cima).
// Desenha só quando algo muda. dispose() libera tudo (a janela abre e fecha muitas vezes).

const defaultRenderer = (canvas) => new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
const GAP = 0.004; // régua 4 mm afastada da peça

function disposeTree(root) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.dispose();
    for (const m of [].concat(o.material)) {
      for (const v of Object.values(m)) if (v?.isTexture) v.dispose();
      m.dispose();
    }
  });
}

export function createPartStage(canvas, { pixelRatio = 1, makeRenderer = defaultRenderer, raf = globalThis.requestAnimationFrame?.bind(globalThis) } = {}) {
  const renderer = makeRenderer(canvas);
  renderer.setPixelRatio(pixelRatio);
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a93a3, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(2, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xdfe7ff, 0.8);
  rim.position.set(-3, 1, -2);
  scene.add(rim);

  const persp = new THREE.PerspectiveCamera(35, 1.5, 0.0005, 10);
  const ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, -10, 10);
  let width = canvas.clientWidth || 1;
  let height = canvas.clientHeight || 1;
  let part = null;
  let ruler = null;
  let size = [10, 10, 10]; // mm
  let mode = "orbit";
  const orbit = { theta: 0.6, phi: 1.05, dist: 0.05, min: 0.005, max: 1 };
  let queued = false;

  const draw = () => {
    queued = false;
    renderer.render(scene, mode === "orbit" ? persp : ortho);
  };
  const request = () => {
    if (queued) return;
    queued = true;
    if (raf) raf(draw);
    else draw();
  };

  function placeOrbit() {
    const { theta, phi, dist } = orbit;
    persp.position.set(dist * Math.sin(phi) * Math.sin(theta), dist * Math.cos(phi), dist * Math.sin(phi) * Math.cos(theta));
    persp.lookAt(0, 0, 0);
  }

  function placeRuler() {
    if (!ruler) return;
    const top = mode !== "orbit" && mode.view === "side";
    ruler.rotation.set(top ? -Math.PI / 2 : 0, 0, 0);
    ruler.position.set(-ruler.userData.lengthMm / 2000, top ? 0 : -size[1] / 2000 - GAP, top ? size[2] / 2000 + GAP : 0);
  }

  function frame() {
    persp.aspect = width / height;
    persp.updateProjectionMatrix();
    // Distância para a peça (com a régua) caber com folga na abertura vertical e horizontal.
    const radius = (Math.hypot(...size) / 2 + 6) / 1000;
    const vFov = (persp.fov * Math.PI) / 180;
    const fit = radius / Math.sin(Math.min(vFov, 2 * Math.atan(Math.tan(vFov / 2) * persp.aspect)) / 2);
    orbit.dist = fit * 1.15;
    orbit.min = fit * 0.25;
    orbit.max = fit * 4;
    placeOrbit();
  }

  function placeOrtho() {
    const ww = width / mode.real / 1000;
    const wh = height / mode.real / 1000;
    Object.assign(ortho, { left: -ww / 2, right: ww / 2, top: wh / 2, bottom: -wh / 2 });
    ortho.updateProjectionMatrix();
    if (mode.view === "side") {
      ortho.position.set(0, 1, 0);
      ortho.up.set(0, 0, -1);
    } else {
      ortho.position.set(0, 0, 1);
      ortho.up.set(0, 1, 0);
    }
    if (mode.upright) ortho.up.set(1, 0, 0); // em pé: o comprimento da peça na vertical da tela
    ortho.lookAt(0, 0, 0);
  }

  // Arrastar para girar; roda e pinça para aproximar (só na órbita).
  const pointers = new Map();
  let pinch = 0;
  const onDown = (e) => {
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    canvas.setPointerCapture?.(e.pointerId);
    if (pointers.size === 2) pinch = spread();
  };
  const spread = () => {
    const [a, b] = [...pointers.values()];
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  };
  const zoom = (factor) => {
    orbit.dist = Math.min(orbit.max, Math.max(orbit.min, orbit.dist * factor));
    placeOrbit();
    request();
  };
  const onMove = (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev || mode !== "orbit") return;
    pointers.set(e.pointerId, [e.clientX, e.clientY]);
    if (pointers.size === 2) {
      const s = spread();
      if (pinch > 0) zoom(pinch / s);
      pinch = s;
      return;
    }
    orbit.theta -= (e.clientX - prev[0]) * 0.008;
    orbit.phi = Math.min(Math.PI - 0.05, Math.max(0.05, orbit.phi - (e.clientY - prev[1]) * 0.008));
    placeOrbit();
    request();
  };
  const onUp = (e) => {
    pointers.delete(e.pointerId);
    pinch = 0;
  };
  const onWheel = (e) => {
    if (mode !== "orbit") return;
    e.preventDefault();
    zoom(Math.exp(e.deltaY * 0.001));
  };
  const events = { pointerdown: onDown, pointermove: onMove, pointerup: onUp, pointercancel: onUp, wheel: onWheel };
  for (const [t, f] of Object.entries(events)) canvas.addEventListener(t, f, t === "wheel" ? { passive: false } : undefined);
  canvas.style.touchAction = "none";

  const stage = {
    scene,
    get camera() {
      return mode === "orbit" ? persp : ortho;
    },
    // Tira a peça e a régua (um estado sem peça nunca mostra a anterior).
    clear() {
      for (const o of [part, ruler]) {
        if (!o) continue;
        scene.remove(o);
        disposeTree(o);
      }
      part = ruler = null;
      request();
    },
    show(group) {
      stage.clear();
      part = group;
      size = sizeMm(group);
      ruler = buildRuler(size[0]);
      scene.add(part, ruler);
      placeRuler();
      frame();
      if (mode !== "orbit") placeOrtho();
      request();
    },
    setMode(next) {
      mode = next;
      placeRuler();
      if (mode === "orbit") frame();
      else placeOrtho();
      request();
    },
    resize(w, h) {
      width = Math.max(1, w);
      height = Math.max(1, h);
      renderer.setSize(width, height, false);
      if (mode === "orbit") frame();
      else placeOrtho();
      request();
    },
    dispose() {
      for (const [t, f] of Object.entries(events)) canvas.removeEventListener(t, f);
      if (part) disposeTree(part);
      if (ruler) disposeTree(ruler);
      part = ruler = null;
      renderer.dispose();
      renderer.forceContextLoss?.(); // libera o contexto já (o navegador tem poucos; o do hangar não pode cair)
    },
  };
  return stage;
}
