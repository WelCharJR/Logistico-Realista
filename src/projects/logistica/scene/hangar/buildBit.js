// Brocas 3D realistas para o brocário. A broca fica em pé com a HASTE para baixo (dentro do furo)
// e a ponta de corte para cima: origem no fundo da haste, cresce em +Y. Medidas em metros.
// Geometrias e materiais são compartilhados (cache), então 20 brocas iguais custam uma só.
import * as THREE from "three";

const RADIAL = 16; // segmentos ao redor
const MAX_HSEG = 40; // teto de anéis na canaleta (mantém a broca < 2,5k triângulos)
const TIP_RINGS = 6; // anéis do cone da ponta
const MIN_SHANK = 0.005;

// [cor, rugosidade, metalicidade]
const FINISH = {
  bright: [0xc9ced4, 0.25, 0.92],
  oxide: [0x22282f, 0.45, 0.88],
  straw: [0xc9b06a, 0.35, 0.9],
  bronze: [0xa5692a, 0.35, 0.9],
  gold: [0xd9a521, 0.3, 0.92],
  carbide: [0x6f7378, 0.5, 0.6],
};

const geoCache = new Map();
const matCache = new Map();

function material(finish) {
  const key = finish in FINISH ? finish : "bright";
  if (!matCache.has(key)) {
    const [color, roughness, metalness] = FINISH[key];
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  }
  return matCache.get(key);
}

// Ranhura escura (escareador): fundo da cavidade quase preto.
function slotMaterial() {
  if (!matCache.has("slot")) matCache.set("slot", new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.8, metalness: 0.3 }));
  return matCache.get("slot");
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

// Raio da seção de duas pás: lands (raio cheio) largas e ranhuras fundas até o núcleo.
const sectionRadius = (theta, radius, core) => core + (radius - core) * smooth(-0.15, 0.55, Math.cos(2 * theta));

// Canaleta helicoidal + cone da ponta, varrendo a seção de duas pás e girando com a altura.
function fluteGeometry(radius, flute, tipH, helix) {
  const core = radius * 0.35;
  const rate = Math.tan((helix * Math.PI) / 180) / radius; // rad por metro
  const hseg = Math.min(MAX_HSEG, Math.max(8, Math.ceil((flute * rate) / 0.15)));
  const pos = [];
  const idx = [];
  const ring = (y, scale) => {
    const phi = y * rate;
    for (let i = 0; i < RADIAL; i++) {
      const th = (i / RADIAL) * Math.PI * 2;
      const r = sectionRadius(th, radius, core) * scale;
      pos.push(r * Math.cos(th + phi), y, -r * Math.sin(th + phi));
    }
  };
  for (let j = 0; j <= hseg; j++) ring((j / hseg) * flute, 1);
  for (let k = 1; k < TIP_RINGS; k++) ring(flute + (k / TIP_RINGS) * tipH, 1 - k / TIP_RINGS);
  const rings = hseg + TIP_RINGS; // anéis completos: 0..rings-1
  for (let j = 0; j < rings - 1; j++) {
    for (let i = 0; i < RADIAL; i++) {
      const a = j * RADIAL + i;
      const b = j * RADIAL + ((i + 1) % RADIAL);
      idx.push(a, b, a + RADIAL, b, b + RADIAL, a + RADIAL); // anti-horário visto de fora: normal para fora
    }
  }
  const apex = pos.length / 3;
  pos.push(0, flute + tipH, 0);
  const last = (rings - 1) * RADIAL;
  for (let i = 0; i < RADIAL; i++) idx.push(last + i, last + ((i + 1) % RADIAL), apex);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

function shankGeometry(radius, height) {
  const g = new THREE.CylinderGeometry(radius, radius, height, RADIAL, 1);
  g.translate(0, height / 2, 0);
  return g;
}

function lathe(points) {
  return new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), RADIAL);
}

const tanDeg = (d) => Math.tan((d * Math.PI) / 180);

function buildTwist(s, total) {
  const tipH = s.radius / tanDeg(s.point / 2);
  const shank = Math.max(total - s.flute - tipH, MIN_SHANK);
  const flute = fluteGeometry(s.radius, s.flute, tipH, s.helix);
  flute.translate(0, shank, 0);
  return { geos: [shankGeometry(s.radius, shank), flute], tipH };
}

// Broca de centro DIN 333 A: corpo, transição em cone de 60°, piloto curto e ponta de 118°.
function buildCenter(s, total) {
  const R = s.body / 2;
  const r = s.radius;
  const pilot = 1.2 * 2 * r;
  const tipH = r / tanDeg(s.point / 2);
  const coneH = (R - r) / tanDeg(30);
  const yTop = total;
  const yPilot = Math.max(yTop - tipH - pilot, 0);
  const yBody = Math.max(yPilot - coneH, 0);
  const g = lathe([[0, 0], [R, 0], [R, yBody], [r, yPilot], [r, yTop - tipH], [0, yTop]]);
  return { geos: [g], tipH };
}

// Escareador 100°: haste, cabeça de corte com cone de meio-ângulo 50° e piloto na ponta.
function buildCountersink(s, total) {
  const R = s.body / 2;
  const r = s.radius;
  const rs = Math.max(s.body * 0.35, 0.003);
  const pilot = 4 * r;
  const coneH = (R - r) / tanDeg(s.point / 2);
  const band = 0.0015;
  const yPilot = total - pilot;
  const yCone = Math.max(yPilot - coneH, band);
  const head = lathe([[0, 0], [rs, 0], [rs, yCone - band], [R, yCone - band], [R, yCone], [r, yPilot], [r, total - r * 0.3], [r * 0.5, total], [0, total]]);
  const slot = new THREE.BoxGeometry(0.0009, Math.hypot(coneH, R - r) * 0.8, 0.0006);
  return { geos: [head], slot, yCone, coneH, R, r, tipH: pilot };
}

// Seção do alargador: 6 lands (raio cheio, ~0,6 mm de largura) e vãos côncavos até o núcleo (0,6 × raio).
const REAMER_RADIAL = 72; // 12 por canaleta: a land sai como faixa, não como quina
function reamerRadius(th, R) {
  const u = ((th * 6) / (Math.PI * 2)) % 1;
  const land = Math.min(0.35, 0.0006 / ((Math.PI * 2 * R) / 6));
  if (u < land) return R;
  return R - R * 0.4 * Math.sin((Math.PI * (u - land)) / (1 - land));
}

// Parte de corte com canaletas retas de y0 a y1, chanfro de 45° na ponta e tampas em cima e embaixo.
// Cada faixa tem os próprios anéis, então a quina do chanfro fica viva.
function reamerFlutes(R, y0, y1, ch) {
  const N = REAMER_RADIAL;
  const pos = [];
  const idx = [];
  const ring = (y, cap) => {
    for (let i = 0; i < N; i++) {
      const th = (i / N) * Math.PI * 2;
      const r = Math.min(reamerRadius(th, R), cap);
      pos.push(r * Math.cos(th), y, -r * Math.sin(th));
    }
  };
  const band = (ya, ca, yb, cb) => {
    const a = pos.length / 3;
    ring(ya, ca);
    ring(yb, cb);
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N;
      idx.push(a + i, a + j, a + N + i, a + j, a + N + j, a + N + i);
    }
  };
  const fan = (y, cap, top) => {
    const a = pos.length / 3;
    ring(y, cap);
    const c = a + N;
    pos.push(0, y, 0);
    for (let i = 0; i < N; i++) idx.push(...(top ? [a + i, a + ((i + 1) % N), c] : [a + i, c, a + ((i + 1) % N)]));
  };
  band(y0, R, y1 - ch, R);
  band(y1 - ch, R, y1, R - ch);
  fan(y1, R - ch, true);
  fan(y0, R, false);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Alargador DIN 212 D: haste com chanfro no pé, pescoço mais fino e a parte de corte em cima.
function buildReamer(s, total) {
  const r = s.radius;
  const rn = r * 0.87;
  const c = Math.min(0.0005, r * 0.2);
  const yF = total - Math.min(s.flute, total * 0.8);
  const yN = yF - Math.min(0.01, yF * 0.3);
  const ramp = Math.min(r - rn, (yF - yN) * 0.5); // peça curta (quebrada): a rampa do pescoço não passa do corte
  const body = lathe([[0, 0], [r - c, 0], [r, c], [r, yN], [rn, yN + ramp], [rn, yF], [0, yF]]);
  return { geos: [body, reamerFlutes(r, yF, total, c)], tipH: c };
}

const BUILDERS = { center: buildCenter, countersink: buildCountersink, reamer: buildReamer };

function geometryFor(s, total) {
  const key = [s.kind, Math.round(s.radius * 1e5), s.flute, total, s.point, s.helix, s.body ?? 0].join("|");
  if (!geoCache.has(key)) geoCache.set(key, (BUILDERS[s.kind] || buildTwist)(s, total));
  return geoCache.get(key);
}

function addMesh(group, geometry, mat) {
  geometry.userData.shared = true; // em cache: apagar um brocário não libera a dos outros
  mat.userData.shared = true;
  const m = new THREE.Mesh(geometry, mat);
  m.castShadow = false;
  m.receiveShadow = false;
  m.raycast = () => {};
  group.add(m);
  return m;
}

// Três ranhuras escuras sobre o cone do escareador.
function addSlots(group, c) {
  const half = Math.atan2(c.R - c.r, c.coneH); // inclinação da face do cone
  const rMid = (c.R + c.r) / 2 + 0.0002;
  for (let i = 0; i < 3; i++) {
    const pivot = new THREE.Group();
    pivot.rotation.y = (i / 3) * Math.PI * 2;
    const m = addMesh(pivot, c.slot, slotMaterial());
    m.position.set(rMid, c.yCone + c.coneH / 2, 0);
    m.rotation.z = -half; // acompanha a face do cone
    group.add(pivot);
  }
}

export function buildBit(shape, { maxHeight }) {
  const minTotal = shape.flute + shape.radius / tanDeg(shape.point / 2) + MIN_SHANK;
  const total = Math.max(Math.min(shape.length, maxHeight), shape.kind === "twist" ? minTotal : 0.01);
  const group = new THREE.Group();
  group.userData.bit = true;
  group.userData.height = total; // altura desenhada (o hover do brocário usa o eixo da broca)
  const entry = geometryFor(shape, total);
  const mat = material(shape.finish);
  for (const g of entry.geos) addMesh(group, g, mat);
  if (shape.kind === "countersink") addSlots(group, entry);
  return group;
}

export function disposeBitCache() {
  for (const e of geoCache.values()) {
    e.geos.forEach((g) => g.dispose());
    e.slot?.dispose();
  }
  geoCache.clear();
  for (const m of matCache.values()) m.dispose();
  matCache.clear();
}
