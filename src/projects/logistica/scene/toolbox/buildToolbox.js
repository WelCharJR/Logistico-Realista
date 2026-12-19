import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { BOX } from "../../domain/tools/toolbox.js";
import { COLORS } from "../core/theme.js";

// Caixa de ferramentas de mecânico (unidade: m): corpo de metal pintado de azul escuro, boca com
// aba, forro escuro, cantoneiras e plaquinha de aço, duas travas na frente e tampa com dobradiça atrás.
// group: origem no centro da base externa; content: origem no topo do fundo (onde entra a espuma).
// Vão livre: BOX + CLEAR de folga; setLid(t): 0 fechada, 1 aberta (225°: dobra até atrás da caixa, para não tapar a gaveta na tela).

const CLEAR = 0.004; // folga entre a bandeja e o forro
const LINER = 0.002; // forro escuro
const WALL = 0.012; // parede de metal
const FLOOR = 0.012; // chapa do fundo
const FLANGE = 0.008; // aba da boca, para fora
const RIM_H = 0.01; // altura da aba
const LID_OPEN = (225 * Math.PI) / 180;
const LATCH_OPEN = 3.05; // trava caída para a frente (rad)

const HX = BOX.w / 2 + CLEAR; // meio vão (forro)
const HZ = BOX.d / 2 + CLEAR;
const FLOOR_TOP = FLOOR + LINER; // topo do fundo de dentro
const RIM_TOP = FLOOR_TOP + BOX.h + CLEAR + 0.002; // topo da parede (aba inclusa), 98 mm
const OX = HX + LINER + WALL; // meio externo do corpo
const OZ = HZ + LINER + WALL;
const FX = OX + FLANGE; // meio externo da aba
const FZ = OZ + FLANGE;
const LID_T = 0.014; // chapa da tampa
const SKIRT = 0.006; // aba da tampa, por fora da aba da boca
const SKIRT_H = 0.03;
const LX = FX + 0.002 + SKIRT; // meio externo da tampa
const LZ = FZ + 0.002 + SKIRT;
const HINGE_Y = RIM_TOP + 0.001;

// retângulo arredondado de w × d (no plano XY da forma)
function rrect(w, d, r, path = new THREE.Shape()) {
  const x = w / 2, y = d / 2;
  path.moveTo(-x + r, -y);
  path.lineTo(x - r, -y);
  path.quadraticCurveTo(x, -y, x, -y + r);
  path.lineTo(x, y - r);
  path.quadraticCurveTo(x, y, x - r, y);
  path.lineTo(-x + r, y);
  path.quadraticCurveTo(-x, y, -x, y - r);
  path.lineTo(-x, -y + r);
  path.quadraticCurveTo(-x, -y, -x + r, -y);
  return path;
}

export function buildToolbox() {
  const geos = [];
  const mats = [];
  const material = (color, roughness, metalness) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    mats.push(m);
    return m;
  };
  const paint = material(COLORS.blueDark, 0.45, 0.35);
  const liner = material(COLORS.ink, 0.9, 0);
  const metal = material(COLORS.steel, 0.35, 0.85);

  const put = (parent, geometry, m, x, y, z) => {
    geos.push(geometry);
    const mesh = new THREE.Mesh(geometry, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const rbox = (w, h, d, r = 0.003, seg = 1) => new RoundedBoxGeometry(w, h, d, seg, r);
  // anel (ou chapa, sem furo) de rr externo/interno, subindo de y0 por depth
  const ring = (outer, inner, depth) => {
    const shape = rrect(...outer);
    if (inner) shape.holes.push(rrect(...inner, new THREE.Path()));
    return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 4 }).rotateX(-Math.PI / 2);
  };

  const group = new THREE.Group();
  group.name = "toolbox";
  const hole = [(HX + LINER) * 2, (HZ + LINER) * 2, 0.006];
  const clear = [HX * 2, HZ * 2, 0.004];
  // fundo, forro do fundo, parede, forro da parede e aba da boca
  put(group, ring(hole, null, FLOOR), paint, 0, 0, 0);
  put(group, ring(clear, null, LINER), liner, 0, FLOOR, 0);
  put(group, ring([OX * 2, OZ * 2, 0.02], hole, RIM_TOP - RIM_H), paint, 0, 0, 0);
  put(group, ring(hole, clear, RIM_TOP - RIM_H - FLOOR), liner, 0, FLOOR, 0);
  put(group, ring([FX * 2, FZ * 2, 0.028], clear, RIM_H), paint, 0, RIM_TOP - RIM_H, 0);

  // cantoneiras de metal claro nos 4 cantos de baixo
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) put(group, rbox(0.024, 0.066, 0.024, 0.008, 2), metal, sx * (OX + 0.002), 0.033, sz * (OZ + 0.002));
  // plaquinha de identificação (sem texto) e dobradiça de trás
  put(group, rbox(0.07, 0.026, 0.003, 0.003), metal, 0, 0.045, OZ + 0.0015);
  for (const sx of [-1, 1]) put(group, rbox(0.09, 0.04, 0.003, 0.0015), metal, sx * 0.2, 0.068, -OZ - 0.0015);

  // tampa: pivô no alto da parede de trás, a chapa vai para +z
  const lid = new THREE.Group();
  lid.name = "lid";
  lid.position.set(0, HINGE_Y, -LZ);
  group.add(lid);
  put(lid, rbox(LX * 2, LID_T, LZ * 2, 0.006, 2), paint, 0, LID_T / 2, LZ);
  put(lid, ring([LX * 2, LZ * 2, 0.036], [(LX - SKIRT) * 2, (LZ - SKIRT) * 2, 0.03], SKIRT_H + 0.002), paint, 0, -SKIRT_H, LZ);
  // alça: dois pés e uma barra, na frente da tampa
  for (const sx of [-1, 1]) {
    put(lid, new THREE.CylinderGeometry(0.005, 0.005, 0.024, 8), metal, sx * 0.07, LID_T + 0.01, LZ * 1.55);
    put(lid, new THREE.CylinderGeometry(0.0055, 0.0055, 0.06, 8).rotateZ(Math.PI / 2), metal, sx * 0.2, 0.0, -0.004);
    put(lid, rbox(0.09, 0.003, 0.04, 0.0015), metal, sx * 0.2, LID_T + 0.0015, 0.02);
  }
  put(lid, new THREE.CapsuleGeometry(0.006, 0.14, 3, 8).rotateZ(Math.PI / 2), metal, 0, LID_T + 0.024, LZ * 1.55);
  // olhais das travas na aba da frente da tampa
  const latchX = [-0.19, 0.19];
  for (const x of latchX) put(lid, rbox(0.026, 0.012, 0.006, 0.0015), metal, x, -0.0115 - SKIRT_H / 2 + 0.014, LZ * 2 + 0.003);

  // travas: base presa na frente do corpo, alça que gira em x (levanta e engata na tampa)
  const latches = latchX.map((x) => {
    put(group, rbox(0.05, 0.03, 0.018, 0.003), metal, x, 0.04, OZ + 0.009);
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.04, OZ + 0.018 + 0.002);
    group.add(pivot);
    put(pivot, rbox(0.03, 0.058, 0.004, 0.0015), metal, 0, 0.029, 0.002);
    put(pivot, rbox(0.03, 0.008, 0.012, 0.0015), metal, 0, 0.054, -0.004);
    return pivot;
  });

  // conteúdo (espuma e ferramentas entram aqui): centro do fundo de dentro
  const content = new THREE.Group();
  content.name = "content";
  content.position.y = FLOOR_TOP;
  group.add(content);

  function setLid(t) {
    const k = Math.min(1, Math.max(0, t));
    lid.rotation.x = -k * LID_OPEN;
    for (const l of latches) l.rotation.x = k * LATCH_OPEN;
  }
  setLid(1);

  function dispose() {
    for (const g of new Set(geos)) g.dispose();
    for (const m of mats) m.dispose();
  }
  return { group, content, setLid, dispose };
}
