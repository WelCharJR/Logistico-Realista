import * as THREE from "three";

// Moldes de rebite feitos no Sculta (public/models/rebites/): solido.glb (haste, cabeca) e cego.glb
// (luva, cabeca_universal, pino_cabo, pino_ponta) e pop.glb (rebite pop comercial: luva, cabeca em
// domo, pino_cabo liso, pino_ponta em bola). Em proporção: diâmetro do rebite = 1, eixo para
// cima (+Y; um molde com +Z para cima é girado). Haste/luva e cabeça vão de 0 a 1 e são esticadas
// para as medidas da norma; as partes do pino têm escala uniforme pelo diâmetro (pino_cabo começa
// no topo da cabeça, pino_ponta termina na ponta da luva). Sem molde: null (o desenho em código).

const TIMEOUT_MS = 6000;
const NEEDS = { solido: ["haste", "cabeca"], cego: ["luva", "cabeca_universal", "pino_cabo", "pino_ponta"], pop: ["luva", "cabeca", "pino_cabo", "pino_ponta"] };

function defaultLoad(url) {
  return import("three/examples/jsm/loaders/GLTFLoader.js").then(({ GLTFLoader }) => new GLTFLoader().loadAsync(url)).then((g) => g.scene);
}
const baseUrl = () => (import.meta.env?.BASE_URL ?? "/") + "models/rebites/";

// Qual molde a peça usa (null = não é rebite).
export function templateFor(spec) {
  if (spec?.kind === "rivet") return "solido";
  if (spec?.kind === "blindRivet") return spec.style === "pop" ? "pop" : "cego";
  return null;
}

// Baixa cada molde uma vez, só quando uma peça precisa dele; download parado desiste no prazo
// (o rebite sai com o desenho simples) e, se faltou, a próxima abertura tenta de novo.
export function createRivetLoader({ load = defaultLoad, base = baseUrl(), timeoutMs = TIMEOUT_MS } = {}) {
  const templates = {};
  const pending = {};
  const ready = (k) => Boolean(templates[k]);
  const fetchOne = (k) => {
    let timer;
    const late = new Promise((done) => (timer = setTimeout(done, timeoutMs)));
    const got = load(`${base}${k}.glb`).then((s) => s && (templates[k] = s), () => {});
    return Promise.race([got, late]).finally(() => {
      clearTimeout(timer);
      delete pending[k];
    });
  };
  return { templates, ready, load: (k) => (ready(k) ? Promise.resolve() : (pending[k] ??= fetchOne(k))) };
}
const shared = createRivetLoader();
export const loadRivetModels = (spec) => (templateFor(spec) ? shared.load(templateFor(spec)) : Promise.resolve());
export const rivetModelsReady = (spec) => !templateFor(spec) || shared.ready(templateFor(spec));

// geometrias de um molde, por nome, já em +Y para cima e em coordenadas do molde
function parts(scene, names) {
  if (!scene) return null;
  scene.updateMatrixWorld(true);
  const found = {};
  scene.traverse((o) => {
    const name = names.find((n) => o.name === n || o.parent?.name === n);
    if (o.isMesh && name && !found[name]) found[name] = { geometry: o.geometry.clone().applyMatrix4(o.matrixWorld), material: o.material };
  });
  if (!names.every((n) => found[n])) return null;
  // eixo de cima: o mais comprido do cabo do pino (no sólido, da haste e da cabeça juntas), Z vira Y
  const ref = found.pino_cabo ? [found.pino_cabo] : [found.haste, found.cabeca];
  const tall = ref.reduce((b, p) => b.union(new THREE.Box3().setFromBufferAttribute(p.geometry.attributes.position)), new THREE.Box3()).getSize(new THREE.Vector3());
  if (tall.z > tall.y) for (const p of Object.values(found)) p.geometry.rotateX(-Math.PI / 2);
  return found;
}

// Estica a geometria para caber em [diâmetro radial, y0..y1] (medida pela caixa do molde).
function fit(geometry, diameter, y0, y1) {
  geometry.computeBoundingBox();
  const b = geometry.boundingBox;
  const c = b.getCenter(new THREE.Vector3());
  geometry.translate(-c.x, -b.min.y, -c.z);
  geometry.scale(diameter / (b.max.x - b.min.x), (y1 - y0) / (b.max.y - b.min.y), diameter / (b.max.z - b.min.z));
  geometry.translate(0, y0, 0);
  return geometry;
}
const named = (geometry, material, name) => Object.assign(new THREE.Mesh(geometry, material), { name });
const steel = (color = "#6b7078") => new THREE.MeshStandardMaterial({ color, metalness: 0.9, roughness: 0.3 });

// spec da norma (mm) → partes; tpl = { solido, cego, pop } (cenas dos GLB)
export function rivetFromTemplates(spec, mat, tpl = shared.templates) {
  const { diameter: d, length, head, headHeight: hh } = spec.dims;
  const countersunk = spec.head === "countersunk";
  if (spec.kind === "rivet") {
    const p = !countersunk && parts(tpl.solido, NEEDS.solido);
    if (!p) return null;
    return [named(fit(p.haste.geometry, d, 0, length), mat, "haste"), named(fit(p.cabeca.geometry, head, length, length + hh), mat, "cabeca")];
  }
  const pop = spec.style === "pop";
  const p = pop ? parts(tpl.pop, NEEDS.pop) : parts(tpl.cego, NEEDS.cego);
  if (!p) return null;
  const sleeve = countersunk && spec.lengthIncludesHead ? length - hh : length;
  const top = sleeve + hh;
  const headMesh = countersunk
    ? named(new THREE.LatheGeometry([new THREE.Vector2(0, sleeve), new THREE.Vector2(d / 2, sleeve), new THREE.Vector2(head / 2, top), new THREE.Vector2(0, top)], 48), mat, "cabeca")
    : named(fit((p.cabeca_universal || p.cabeca).geometry, head, sleeve, top), mat, "cabeca");
  const pin = steel(spec.stemColor);
  const unit = (geometry, y) => geometry.scale(d, d, d).translate(0, y, 0);
  return [named(fit(p.luva.geometry, d, 0, sleeve), mat, "luva"), headMesh, named(unit(p.pino_cabo.geometry, top), pin, "pino_cabo"), named(unit(p.pino_ponta.geometry, 0), pin, "pino_ponta")];
}
