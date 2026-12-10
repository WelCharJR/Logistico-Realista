import * as THREE from "three";
import { addBox, mat, textTexture } from "../core/theme.js";
import { BROCARIO, bitLabel, holeSpot, labelSpot, widthOf } from "../../domain/tools/brocario.js";

// Brocário: caixa de brocas com duas fileiras de furos. Cada broca fica em pé no furo, a etiqueta
// logo à frente mostra "diâmetro × comprimento" e a tampa (dobradiça no fundo, vidro no topo) abre
// para trás. A frente fica para +z local, como o gaveteiro. userData.lid é o grupo que gira.

const COLOR = { case: "#2f6f9e", trim: "#26313c", insert: "#e9edf1", hole: "#0f151b", bit: "#c8ced6", plate: "#f6f7f9", ink: "#1a222b", glass: "#d8ecfb" };

// Camadas empilhadas com folga: faces no mesmo plano "brigam" na tela (tremido azul no forro).
export const INSERT_TOP = BROCARIO.h + 0.002; // forro, um pouco acima da borda da caixa
const TOP = INSERT_TOP;
const HOLE = { y: TOP + 0.0008, h: 0.0008 }; // disco escuro do furo, acima do forro
const LABEL_Y = TOP + 0.0025; // etiqueta acima do furo
const LID_DEG = 112;
const PLATE = { falta: { bg: "#fde2e1", fg: "#b42318" }, quebrada: { bg: "#fff1d6", fg: "#9a5b00" } };

function addBit(group, bit, cols) {
  const s = holeSpot(bit.id, cols);
  // furo escuro no forro
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(BROCARIO.hole, BROCARIO.hole, HOLE.h, 20), mat(COLOR.hole, { roughness: 1 }));
  hole.position.set(s.x, HOLE.y, s.z);
  hole.userData.hole = bit.id;
  hole.raycast = () => {}; // o clique fica na caixa
  group.add(hole);
  if (!bit.d || bit.s === "falta") return null; // faltando: o furo fica vazio
  // broca em pé: raio pelo diâmetro, altura pelo comprimento (sempre dentro da tampa); quebrada = um toco
  const r = Math.min(BROCARIO.hole * 0.86, Math.max(0.0016, bit.d / 2000));
  const full = Math.min(BROCARIO.lidH - 0.025, Math.max(0.05, (bit.l || BROCARIO.defaultL) / 1000));
  const h = bit.s === "quebrada" ? Math.min(0.04, full * 0.4) : full;
  const shank = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 12), mat(COLOR.bit, { roughness: 0.25, metalness: 0.85 }));
  shank.position.set(s.x, TOP + h / 2, s.z);
  shank.castShadow = true;
  shank.userData.holeId = bit.id;
  group.add(shank);
  return shank;
}

// Etiqueta colada no forro, logo à frente do furo e no mesmo x dele ("embaixo" da broca, para quem
// olha de frente). Sem broca, a placa fica com um traço, para o furo não parecer sem lugar.
function addLabel(group, bit, cols) {
  const s = labelSpot(bit.id, cols);
  const tone = PLATE[bit.s] || { bg: COLOR.plate, fg: COLOR.ink };
  const text = bit.s === "falta" ? "falta " + (bitLabel(bit.d, bit.l).split(" ×")[0] || "") : bitLabel(bit.d, bit.l) || "—";
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.08, 0.023),
    new THREE.MeshBasicMaterial({ map: textTexture(text.trim(), { width: 512, height: 144, bg: tone.bg, fg: tone.fg, radius: 14, font: "700 74px Inter, system-ui, sans-serif" }) }),
  );
  plane.rotation.x = -Math.PI / 2;
  plane.position.set(s.x, LABEL_Y, s.z);
  plane.renderOrder = 2;
  plane.raycast = () => {};
  group.add(plane);
  return plane;
}

// Tampa: paredes em volta e vidro no topo. O grupo fica na dobradiça (fundo da caixa) para girar.
function addLid(group, W) {
  const lid = new THREE.Group();
  lid.position.set(0, BROCARIO.h, -BROCARIO.d / 2);
  const shell = mat(COLOR.case, { roughness: 0.45, metalness: 0.35 });
  const t = BROCARIO.wall;
  const H = BROCARIO.lidH;
  addBox(lid, W, H, t, 0, H / 2, BROCARIO.d - t / 2, shell, { radius: 0.006 }); // frente
  addBox(lid, W, H, t, 0, H / 2, t / 2, shell, { radius: 0.006 }); // fundo
  addBox(lid, t, H, BROCARIO.d, -W / 2 + t / 2, H / 2, BROCARIO.d / 2, shell, { radius: 0.006 }); // esquerda
  addBox(lid, t, H, BROCARIO.d, W / 2 - t / 2, H / 2, BROCARIO.d / 2, shell, { radius: 0.006 }); // direita
  const frame = mat(COLOR.trim, { roughness: 0.5, metalness: 0.4 });
  const f = 0.028;
  addBox(lid, W, t, f, 0, H - t / 2, BROCARIO.d - f / 2, frame, { radius: 0.004 }); // moldura da frente
  addBox(lid, W, t, f, 0, H - t / 2, f / 2, frame, { radius: 0.004 }); // moldura do fundo
  addBox(lid, f, t, BROCARIO.d, -W / 2 + f / 2, H - t / 2, BROCARIO.d / 2, frame, { radius: 0.004 });
  addBox(lid, f, t, BROCARIO.d, W / 2 - f / 2, H - t / 2, BROCARIO.d / 2, frame, { radius: 0.004 });
  // vidro: deixa ver as brocas e as etiquetas sem abrir
  const glass = new THREE.Mesh(
    new THREE.BoxGeometry(W - 2 * f, 0.004, BROCARIO.d - 2 * f),
    new THREE.MeshStandardMaterial({ color: COLOR.glass, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.26 }),
  );
  glass.position.set(0, H - t / 2, BROCARIO.d / 2);
  glass.castShadow = false;
  lid.add(glass);
  // puxador na frente da tampa
  addBox(lid, 0.16, 0.018, 0.014, 0, H * 0.55, BROCARIO.d + 0.004, mat(COLOR.trim, { roughness: 0.4, metalness: 0.6 }), { radius: 0.005 });
  lid.userData.glass = glass;
  group.add(lid);
  return lid;
}

export function buildBrocario(brocario) {
  const g = new THREE.Group();
  const cols = brocario.cols;
  const W = widthOf(cols);
  addBox(g, W, BROCARIO.h, BROCARIO.d, 0, BROCARIO.h / 2, 0, mat(COLOR.case, { roughness: 0.45, metalness: 0.35 }), { radius: 0.012 });
  addBox(g, W - 0.024, 0.012, BROCARIO.d - 0.024, 0, TOP - 0.006, 0, mat(COLOR.insert, { roughness: 0.92 }), { radius: 0.004 }); // forro: um fio acima da borda
  const bits = new Map();
  const labels = new Map();
  for (const bit of brocario.bits || []) {
    const mesh = addBit(g, bit, cols);
    if (mesh) bits.set(bit.id, mesh);
    labels.set(bit.id, addLabel(g, bit, cols));
  }
  const lid = addLid(g, W);
  // placa com o código na frente da caixa
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.05),
    new THREE.MeshBasicMaterial({ map: textTexture(brocario.id, { width: 256, height: 64, font: "700 40px Inter, system-ui, sans-serif" }) }),
  );
  plate.position.set(-W / 2 + 0.13, BROCARIO.h * 0.55, BROCARIO.d / 2 + 0.001);
  g.add(plate);
  g.position.set(brocario.x, 0, brocario.z);
  g.rotation.y = THREE.MathUtils.degToRad(brocario.rotation || 0);
  g.userData = { id: brocario.id, kind: "brocario", cols, lid, bits, labels, lidK: 0, closedLid: LID_DEG };
  return g;
}
