import * as THREE from "three";
import { addBox, mat, textTexture } from "../core/theme.js";
import { BROCARIO, LABEL_AHEAD, depthOf, holeSpot, labelSpot, mm, widthOf } from "../../domain/tools/brocario.js";
import { bitShape, wireOf } from "../../domain/tools/bitTypes.js";
import { buildBit } from "./buildBit.js";

// Brocário: caixa de brocas com 2 a 5 fileiras de furos num forro em degraus (a de trás mais alta,
// para as brocas da frente não taparem as etiquetas dela). Cada broca fica em pé no furo, a etiqueta
// logo à frente mostra "diâmetro × comprimento" e a tampa (dobradiça no fundo, vidro no topo) abre
// para trás. A frente fica para +z local, como o gaveteiro. userData.lid é o grupo que gira.

const COLOR = { case: "#2f6f9e", trim: "#26313c", insert: "#e9edf1", hole: "#0f151b", bit: "#c8ced6", plate: "#f6f7f9", ink: "#1a222b", glass: "#d8ecfb" };

// Camadas empilhadas com folga: faces no mesmo plano "brigam" na tela (tremido azul no forro).
export const INSERT_TOP = BROCARIO.h + 0.002; // forro, um pouco acima da borda da caixa
const TOP = INSERT_TOP;
const HOLE = { y: TOP + 0.0008, h: 0.0008 }; // disco escuro do furo, acima do forro
const LABEL_Y = TOP + 0.0025; // etiqueta acima do furo
const LID_DEG = 112;
export const BIT_SINK = 0.008; // a broca entra 8 mm no forro
const BIT_MAX = BROCARIO.lidH - 0.025 + BIT_SINK; // a mais alta ainda cabe com a tampa fechada
// Etiqueta: o maior que cabe entre dois furos, inclinada para quem olha de frente (como num trilho).
const LABEL = { w: 0.042, h: 0.0135, tilt: 0.35, maxAhead: 0.022, maxAheadInside: 0.03 }; // a da frente para na borda
const PLATE = { falta: { bg: "#fde2e1", fg: "#b42318" }, quebrada: { bg: "#fff1d6", fg: "#9a5b00" } };

function addBit(group, bit, cols, rows) {
  const s = holeSpot(bit.id, cols, rows);
  // furo escuro no forro, do tamanho da broca (um pouco maior); vazio, um furo pequeno
  const size = bit.d ? bitShape(bit) : null;
  const hr = size ? Math.min(BROCARIO.hole, Math.max(0.0015, (size.body ? size.body / 2 : size.radius) * 1.25)) : 0.002;
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(hr, hr, HOLE.h, 20), mat(COLOR.hole, { roughness: 1 }));
  hole.position.set(s.x, HOLE.y + s.y, s.z);
  hole.userData.hole = bit.id;
  hole.raycast = () => {}; // o clique fica na caixa
  group.add(hole);
  if (!bit.d || bit.s === "falta") return null; // faltando: o furo fica vazio
  // broca de verdade (tipo, canaleta, ponta), assentada no furo; quebrada = um toco
  const shape = bitShape(bit.s === "quebrada" ? { ...bit, l: Math.min(40, bit.l * 0.4) } : bit);
  const g = buildBit(shape, { maxHeight: BIT_MAX - s.y });
  g.position.set(s.x, TOP + s.y - BIT_SINK, s.z);
  g.rotation.y = (Number(bit.id) * 2.39996) % (Math.PI * 2); // cada uma girada de um jeito, como na vida real
  g.userData.holeId = bit.id;
  group.add(g);
  return g;
}

// Etiqueta colada no forro, logo à frente do furo e no mesmo x dele ("embaixo" da broca, para quem
// olha de frente). Sem broca, a placa fica com um traço, para o furo não parecer sem lugar. Cabeça
// larga (escareador, broca de centro): a etiqueta vai um pouco mais para a frente, fora da sombra dela.
function addLabel(group, bit, cols, rows) {
  const shape = bit.d ? bitShape(bit) : null;
  const head = shape ? (shape.body ? shape.body / 2 : shape.radius) : 0;
  const spot = holeSpot(bit.id, cols, rows);
  const ahead = Math.min(spot.row ? LABEL.maxAheadInside : LABEL.maxAhead, Math.max(LABEL_AHEAD, head + 0.003 + LABEL.h / 2));
  const s = labelSpot(bit.id, cols, rows, ahead);
  const y = spot.y;
  const tone = PLATE[bit.s] || { bg: COLOR.plate, fg: COLOR.ink };
  const size = bit.d ? wireOf(bit.d) || mm(bit.d) : "";
  const text = !bit.d ? "—" : bit.s === "falta" ? "falta " + size : size + " × " + mm(bit.l); // #30 × 152
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(LABEL.w, LABEL.h), // cabe entre dois furos (4,5 cm)
    new THREE.MeshBasicMaterial({ map: textTexture(text.trim(), { width: 512, height: 164, bg: tone.bg, fg: tone.fg, radius: 16, font: "800 96px Inter, system-ui, sans-serif" }) }),
  );
  plane.rotation.x = -Math.PI / 2 + LABEL.tilt; // a borda de trás levanta: a face olha para a frente
  plane.position.set(s.x, LABEL_Y + y + (LABEL.h / 2) * Math.sin(LABEL.tilt), s.z);
  plane.renderOrder = 2;
  plane.raycast = () => {};
  group.add(plane);
  return plane;
}

// Tampa: paredes em volta e vidro no topo. O grupo fica na dobradiça (fundo da caixa) para girar.
function addLid(group, W, D) {
  const lid = new THREE.Group();
  lid.position.set(0, BROCARIO.h, -D / 2);
  const shell = mat(COLOR.case, { roughness: 0.45, metalness: 0.35 });
  const t = BROCARIO.wall;
  const H = BROCARIO.lidH;
  addBox(lid, W, H, t, 0, H / 2, D - t / 2, shell, { radius: 0.0025 }); // frente
  addBox(lid, W, H, t, 0, H / 2, t / 2, shell, { radius: 0.0025 }); // fundo
  addBox(lid, t, H, D, -W / 2 + t / 2, H / 2, D / 2, shell, { radius: 0.0025 }); // esquerda
  addBox(lid, t, H, D, W / 2 - t / 2, H / 2, D / 2, shell, { radius: 0.0025 }); // direita
  const frame = mat(COLOR.trim, { roughness: 0.5, metalness: 0.4 });
  const f = 0.012;
  addBox(lid, W, t, f, 0, H - t / 2, D - f / 2, frame, { radius: 0.002 }); // moldura da frente
  addBox(lid, W, t, f, 0, H - t / 2, f / 2, frame, { radius: 0.002 }); // moldura do fundo
  addBox(lid, f, t, D, -W / 2 + f / 2, H - t / 2, D / 2, frame, { radius: 0.002 });
  addBox(lid, f, t, D, W / 2 - f / 2, H - t / 2, D / 2, frame, { radius: 0.002 });
  // vidro: deixa ver as brocas e as etiquetas sem abrir
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(W - 2 * f, 0.004, D - 2 * f),
    new THREE.MeshStandardMaterial({ color: COLOR.glass, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.26 }),
  );
  glass.position.set(0, H - t / 2, D / 2);
  glass.castShadow = false;
  lid.add(glass);
  // puxador na frente da tampa
  addBox(lid, 0.07, 0.009, 0.007, 0, H * 0.55, D + 0.003, mat(COLOR.trim, { roughness: 0.4, metalness: 0.6 }), { radius: 0.005 });
  lid.userData.glass = glass;
  group.add(lid);
  return lid;
}

export function buildBrocario(brocario) {
  const g = new THREE.Group();
  const cols = brocario.cols;
  const rows = brocario.rows ?? BROCARIO.rows;
  const W = widthOf(cols);
  const D = depthOf(rows);
  addBox(g, W, BROCARIO.h, D, 0, BROCARIO.h / 2, 0, mat(COLOR.case, { roughness: 0.45, metalness: 0.35 }), { radius: 0.005 });
  // forro em degraus: uma faixa por fileira, cada uma `rise` acima da da frente
  const insert = mat(COLOR.insert, { roughness: 0.92 });
  const inner = D / 2 - 0.006;
  for (let r = 0; r < rows; r++) {
    const s = holeSpot(String(r * cols + 1), cols, rows);
    const front = r === 0 ? inner : s.z + BROCARIO.rowStep / 2;
    const back = r === rows - 1 ? -inner : s.z - BROCARIO.rowStep / 2;
    const h = 0.012 + s.y;
    addBox(g, W - 0.012, h, front - back, 0, TOP + s.y - h / 2, (front + back) / 2, insert, { radius: 0.003 });
  }
  const bits = new Map();
  const labels = new Map();
  for (const bit of brocario.bits || []) {
    const mesh = addBit(g, bit, cols, rows);
    if (mesh) bits.set(bit.id, mesh);
    labels.set(bit.id, addLabel(g, bit, cols, rows));
  }
  const lid = addLid(g, W, D);
  // placa com o código na frente da caixa
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.02),
    new THREE.MeshBasicMaterial({ map: textTexture(brocario.id, { width: 256, height: 64, font: "700 40px Inter, system-ui, sans-serif" }) }),
  );
  plate.position.set(-W / 2 + 0.055, BROCARIO.h * 0.5, D / 2 + 0.001);
  g.add(plate);
  g.position.set(brocario.x, 0, brocario.z);
  g.rotation.y = THREE.MathUtils.degToRad(brocario.rotation || 0);
  g.userData = { id: brocario.id, kind: "brocario", cols, rows, lid, bits, labels, lidK: 0, closedLid: LID_DEG };
  return g;
}
