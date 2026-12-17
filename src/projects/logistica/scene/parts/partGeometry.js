import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { rivetFromTemplates } from "./rivetModels.js";

// Uma unidade da peça padrão a partir da especificação (medidas em mm). Cada forma é montada em mm,
// em pé no eixo y; no fim a peça é deitada com o maior lado em x, centrada na origem e reduzida a
// metros (1 mm = 0,001), a mesma escala da cena da janela "Conferir peça".

const SEG = 48;
const metal = (color, shade = 1) =>
  new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(shade), metalness: 0.8, roughness: 0.38 });
const rubber = (color) => new THREE.MeshStandardMaterial({ color, metalness: 0, roughness: 0.65 });

const lathe = (points) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), SEG);
const mesh = (geometry, material, y = 0) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.y = y;
  return m;
};

// Prisma (hexágono ou arcos) extrudado em y, de y=0 até y=height, com furo central opcional.
function prism(shape, height) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 32 });
  g.rotateX(-Math.PI / 2);
  return g;
}
function hexShape(across, holeR) {
  const R = across / Math.sqrt(3);
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (Math.PI / 3) * i + Math.PI / 6;
    s[i ? "lineTo" : "moveTo"](R * Math.cos(a), R * Math.sin(a));
  }
  s.closePath();
  if (holeR > 0) s.holes.push(new THREE.Path().absarc(0, 0, holeR, 0, Math.PI * 2, true));
  return s;
}
const ring = (outer, inner) => {
  const s = new THREE.Shape().absarc(0, 0, outer, 0, Math.PI * 2, false);
  s.holes.push(new THREE.Path().absarc(0, 0, inner, 0, Math.PI * 2, true));
  return s;
};

function washer({ dims: { od, id, thickness } }, mat) {
  return [mesh(lathe([[id / 2, 0], [od / 2, 0], [od / 2, thickness], [id / 2, thickness], [id / 2, 0]]), mat)];
}

function oring({ dims: { id, section } }, mat) {
  const g = new THREE.TorusGeometry(id / 2 + section / 2, section / 2, 24, 64);
  g.rotateX(Math.PI / 2);
  return [mesh(g, mat, section / 2)];
}

function nut(spec, mat) {
  const { across, height, thread } = spec.dims;
  if (spec.family !== "AN310") return [mesh(prism(hexShape(across, thread / 2), height), mat)];
  // Porca castelo: sextavado embaixo e coroa com seis fendas em cima (proporção aproximada).
  const base = height * 0.6;
  const crown = new THREE.Group();
  const outer = (across / 2) * 0.92;
  for (let i = 0; i < 6; i++) {
    const a0 = (Math.PI / 3) * i + 0.18;
    const a1 = (Math.PI / 3) * (i + 1) - 0.18;
    const s = new THREE.Shape().absarc(0, 0, outer, a0, a1, false);
    s.absarc(0, 0, thread / 2, a1, a0, true);
    crown.add(mesh(prism(s, height - base), mat, base));
  }
  return [mesh(prism(hexShape(across, thread / 2), base), mat), crown];
}

function collar({ dims: { od, id, height } }, mat) {
  // Colar Hi-Lok: corpo redondo e o sextavado de quebra em cima (proporção aproximada).
  const body = height * 0.6;
  return [mesh(prism(ring(od / 2, id / 2), body), mat), mesh(prism(hexShape(od * 0.8, id / 2), height - body), mat, body)];
}

// Haste + cabeça girando um perfil. Cabeça no topo (y maior).
function rivet(spec, mat) {
  const { diameter: d, length, head, headHeight: hh } = spec.dims;
  const r = d / 2;
  if (spec.head === "countersunk") {
    const shank = spec.lengthIncludesHead ? length - hh : length;
    return [mesh(lathe([[0, 0], [r, 0], [r, shank], [head / 2, shank + hh], [0, shank + hh]]), mat)];
  }
  const pts = [[0, 0], [r, 0], [r, length], [head / 2, length]];
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * (Math.PI / 2);
    pts.push([(head / 2) * Math.cos(a), length + hh * Math.sin(a)]);
  }
  return [mesh(lathe(pts), mat)];
}

function bolt(spec, mat) {
  const { diameter: d, length, grip, head, headHeight: hh } = spec.dims;
  const threadLen = Math.max(0, length - grip);
  const threads = new THREE.CylinderGeometry(d / 2, d / 2, threadLen, SEG);
  const smooth = new THREE.CylinderGeometry(d / 2, d / 2, grip, SEG);
  return [
    mesh(threads, metal(spec.finish.color, 0.78), threadLen / 2),
    mesh(smooth, mat, threadLen + grip / 2),
    mesh(prism(hexShape(head, 0), hh), mat, length),
  ];
}

function screw(spec, mat) {
  const { diameter: d, length, head, headHeight: hh } = spec.dims;
  const shank = length - hh;
  return [
    mesh(new THREE.CylinderGeometry(d / 2, d / 2, shank, SEG), metal(spec.finish.color, 0.78), shank / 2),
    mesh(lathe([[0, shank], [d / 2, shank], [head / 2, length], [0, length]]), mat),
  ];
}

function drill(spec, mat) {
  const { diameter: d, length, flute } = spec.dims;
  const tip = d / 2 / Math.tan((59 * Math.PI) / 180); // ponta de 118°
  const fluteBody = flute - tip;
  const shank = length - flute;
  return [
    mesh(lathe([[0, 0], [d / 2, tip], [0, tip]]), metal(spec.finish.color, 0.7)),
    mesh(new THREE.CylinderGeometry(d / 2, d / 2, fluteBody, SEG), metal(spec.finish.color, 0.7), tip + fluteBody / 2),
    mesh(new THREE.CylinderGeometry(d / 2, d / 2, shank, SEG), mat, flute + shank / 2),
  ];
}

const SHAPES = { washer, oring, nut, collar, rivet, blindRivet: rivet, bolt, screw, drill };

// Deita o maior lado em x, centra na origem e passa para metros.
export function layDown(inner) {
  const outer = new THREE.Group();
  outer.add(inner);
  inner.updateMatrixWorld(true);
  const size = new THREE.Box3().setFromObject(inner).getSize(new THREE.Vector3());
  if (size.y > size.x && size.y >= size.z) inner.rotation.z = -Math.PI / 2;
  else if (size.z > size.x && size.z >= size.y) inner.rotation.y = Math.PI / 2;
  inner.updateMatrixWorld(true);
  const center = new THREE.Box3().setFromObject(inner).getCenter(new THREE.Vector3());
  inner.position.sub(center);
  outer.scale.setScalar(0.001);
  outer.updateMatrixWorld(true);
  return outer;
}

export function buildPart(spec) {
  const make = SHAPES[spec.kind];
  if (!make) throw new Error(`Sem desenho para ${spec.kind}`);
  const mat = spec.kind === "oring" ? rubber(spec.finish.color) : metal(spec.finish.color);
  const inner = new THREE.Group();
  // rebites: os moldes do Sculta (rivetModels.js) quando já carregados; senão o desenho daqui
  const modeled = (spec.kind === "rivet" || spec.kind === "blindRivet") && rivetFromTemplates(spec, mat);
  for (const part of modeled || make(spec, mat)) inner.add(part);
  const g = layDown(inner);
  g.name = spec.label;
  return g;
}

// Tamanho da caixa envolvente em mm [x, y, z].
export function sizeMm(object) {
  object.updateMatrixWorld(true);
  const s = new THREE.Box3().setFromObject(object).getSize(new THREE.Vector3());
  return [s.x * 1000, s.y * 1000, s.z * 1000];
}

// Régua no plano xy: marcas a cada 1 mm, maiores a cada 5 e 10 mm. Começa em x=0, em metros.
export function buildRuler(lengthMm) {
  const L = Math.max(10, Math.ceil(lengthMm / 10) * 10);
  const ticks = [];
  for (let i = 0; i <= L; i++) {
    const h = i % 10 === 0 ? 4 : i % 5 === 0 ? 2.6 : 1.5;
    const g = new THREE.BoxGeometry(0.18, h, 0.2);
    g.translate(i, -h / 2, 0.15);
    ticks.push(g);
  }
  const plate = new THREE.BoxGeometry(L + 2, 6, 0.2);
  plate.translate(L / 2, -3, 0);
  const group = new THREE.Group();
  group.add(new THREE.Mesh(plate, new THREE.MeshBasicMaterial({ color: "#eceef2" })));
  group.add(new THREE.Mesh(mergeGeometries(ticks), new THREE.MeshBasicMaterial({ color: "#30353d" })));
  ticks.forEach((t) => t.dispose());
  group.scale.setScalar(0.001);
  group.userData.lengthMm = L;
  return group;
}
