import * as THREE from "three";
import { RIVET_SETS, SET_SHANK, stampsOf } from "../../domain/tools/rivetSets.js";
import { stampModel } from "./stampModels.js";

// Maleta de estampos 250 × 50 × 170 mm fechada (unidade: m): fundo e abas de plástico escuro, espuma
// com as 7 posições (recorte escuro + estampo deitado, eixo em z) e tampa com pivô atrás.
// O conteúdo de cada posição é refeito por dressStampCase conforme tool.stamps.

const mm = (v) => v / 1000;
const LID_OPEN = -(100 * Math.PI) / 180; // levanta a frente (z+) para trás
const Z0 = -50; // início das hastes (o jogo fica no meio da espuma)
const AXIS_Y = 27.5; // eixo dos estampos: meio afundado na espuma (topo em 30)
const FOAM_TOP = 30;

const geos = new Map();
const mats = new Map();
const geo = (key, make) => {
  if (!geos.has(key)) {
    const g = make();
    g.userData.shared = true;
    geos.set(key, g);
  }
  return geos.get(key);
};
const mat = (color, roughness = 0.72, metalness = 0.12) => {
  const key = [color, roughness, metalness].join("|");
  if (!mats.has(key)) {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    m.userData.shared = true;
    mats.set(key, m);
  }
  return mats.get(key);
};

// cilindro com eixo em z (a ponta, raio rt, fica em +z)
const cyl = (rt, rb, len, radial) => geo(`c${rt}|${rb}|${len}|${radial}`, () => new THREE.CylinderGeometry(mm(rt), mm(rb), mm(len), radial).rotateX(Math.PI / 2));
const plane = (w, l) => geo(`p${w}|${l}`, () => new THREE.PlaneGeometry(mm(w), mm(l)).rotateX(-Math.PI / 2));
const box = (w, h, d) => geo(`b${w}|${h}|${d}`, () => new THREE.BoxGeometry(mm(w), mm(h), mm(d)));

function put(group, geometry, material, x, y, z) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(mm(x), mm(y), mm(z));
  group.add(mesh);
  return mesh;
}

// refaz o conteúdo de uma posição: sombra e estampo (ou nada, se vazia)
function fillSlot(group, stamp) {
  group.clear();
  if (!stamp.k) return;
  const set = RIVET_SETS[stamp.k];
  // recorte na espuma: só um pouco mais escuro que ela (sem cor); vazio, mostra o estampo que falta
  const shadow = mat(0x070809, 1, 0);
  const wide = set.kind === "plano" ? set.face : set.body;
  const fat = Math.max(SET_SHANK.d, set.body);
  put(group, plane(fat + 6, set.total + 6), shadow, 0, FOAM_TOP + 0.15, Z0 - 3 + (set.total + 6) / 2);
  if (set.kind === "plano") put(group, plane(wide + 6, 14), shadow, 0, FOAM_TOP + 0.25, Z0 + set.total - 4);
  if (stamp.s === "falta") return;
  // o estampo num grupo próprio: é ele que sobe da espuma quando a posição é escolhida no cartão
  const lift = new THREE.Group();
  lift.name = "stamp";
  group.add(lift);
  const broken = stamp.s === "quebrado";
  const real = stampModel(stamp.k); // modelo do Blender, se já carregou
  if (real) {
    // quebrado: o mesmo estampo, todo enferrujado
    if (broken) real.traverse((o) => { if (o.isMesh) o.material = mat(0x8a4a22, 0.9, 0.3); });
    real.position.set(0, mm(AXIS_Y), mm(Z0));
    lift.add(real);
    return;
  }
  const steel = broken ? mat(0xb8662e, 0.85, 0.3) : mat(0x9ba1a2, 0.4, 0.12);
  const shaft = broken ? steel : mat(0x80878a, 0.4, 0.12);
  const cut = broken ? 10 : 0; // ponta quebrada: mais curta
  const len = set.total - SET_SHANK.l - cut;
  put(lift, cyl(SET_SHANK.d / 2, SET_SHANK.d / 2, SET_SHANK.l, 6), shaft, 0, AXIS_Y, Z0 + SET_SHANK.l / 2);
  const bodyZ = Z0 + SET_SHANK.l + len / 2;
  if (set.kind === "plano") {
    const neck = len - 8;
    put(lift, cyl(6.35, 6.35, neck, 6), steel, 0, AXIS_Y, Z0 + SET_SHANK.l + neck / 2);
    if (!broken) put(lift, cyl(set.face / 2, set.face / 2, 8, 8), steel, 0, AXIS_Y, Z0 + SET_SHANK.l + neck + 4);
    return;
  }
  const tipR = set.body / 2 - 0.6; // corpo reto com a ponta só chanfrada; a concha fica na face
  put(lift, cyl(tipR, set.body / 2, len, 6), steel, 0, AXIS_Y, bodyZ);
  if (broken) return;
  // concha: disco escuro do tamanho da cabeça do rebite, virado para +z
  const disc = geo(`d${set.cup}`, () => new THREE.CircleGeometry(mm(set.cup / 2), 8));
  put(lift, disc, mat(0x101315, 0.9, 0), 0, AXIS_Y, Z0 + SET_SHANK.l + len + 0.1);
}

export function buildStampCase() {
  const group = new THREE.Group();
  const shell = mat(0x23282b), foam = mat(0x15181a, 0.95, 0);
  put(group, box(250, 3, 170), shell, 0, 1.5, 0);
  put(group, box(250, 37, 3), shell, 0, 21.5, -83.5);
  put(group, box(250, 37, 3), shell, 0, 21.5, 83.5);
  put(group, box(3, 37, 164), shell, -123.5, 21.5, 0);
  put(group, box(3, 37, 164), shell, 123.5, 21.5, 0);
  put(group, box(244, FOAM_TOP - 3, 164), foam, 0, (FOAM_TOP + 3) / 2, 0);
  const lid = new THREE.Group();
  lid.name = "lid";
  lid.position.set(0, mm(40), mm(-85));
  put(lid, box(250, 10, 170), shell, 0, 5, 85);
  put(lid, box(20, 6, 2), mat(0x9ba1a2, 0.4), 0, 5, 171);
  group.add(lid);
  stampsOf({}).forEach((stamp, i) => {
    const slot = new THREE.Group();
    slot.name = "slot-" + stamp.id;
    slot.userData.slot = stamp.id;
    slot.position.x = mm((i - 3) * 34);
    group.add(slot);
    fillSlot(slot, stamp);
  });
  return group;
}

// model: clone do modelo da caixa; devolve a tampa dele
export function dressStampCase(model, tool) {
  for (const stamp of stampsOf(tool)) {
    const slot = model.getObjectByName("slot-" + stamp.id);
    if (slot) fillSlot(slot, stamp);
  }
  return model.getObjectByName("lid");
}

// Marca da posição escolhida no cartão: moldura azul em volta do recorte na espuma e um pino
// apontando para o estampo (vazia: para o lugar dele), que balança devagar. O estampo dessa posição
// sobe da espuma, como quem o puxa para ver; ao trocar de posição, o de antes volta a deitar.
// Fica dentro do grupo da posição, então segue a caixa na gaveta ou no quadro, com a escala dela.
const MARK = { color: 0x1d7bf2, w: 30, l: 95, frame: 4, pin: 26, pinH: 40, pinY: 72 }; // pino grande: na gaveta a caixa inteira tem poucos cm na tela
export const STAMP_LIFT = 22; // mm que o estampo escolhido sobe (sai inteiro da espuma)
const RISE_S = 0.25; // segundos para subir ou descer
const BOB = { mm: 6, s: 1.1 }; // o pino sobe e desce 6 mm, uma volta a cada 1,1 s
function buildMark() {
  const look = new THREE.MeshBasicMaterial({ color: MARK.color, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  look.userData.shared = true;
  const mark = new THREE.Group();
  mark.name = "stamp-mark";
  const z = Z0 - 3 + MARK.l / 2;
  const { w, l, frame } = MARK;
  for (const [fw, fl, x, dz] of [[w, frame, 0, -l / 2], [w, frame, 0, l / 2], [frame, l, -w / 2, 0], [frame, l, w / 2, 0]]) {
    put(mark, plane(fw, fl), look, x, FOAM_TOP + 0.6, z + dz);
  }
  const pin = put(mark, geo("pin", () => new THREE.ConeGeometry(mm(MARK.pin / 2), mm(MARK.pinH), 20)), look, 0, MARK.pinY, z);
  pin.rotation.x = Math.PI; // ponta para baixo
  mark.userData.pin = pin;
  mark.traverse((o) => {
    o.raycast = () => {};
    o.renderOrder = 3;
  });
  return mark;
}

// Chamada a cada quadro pelo laço da gaveta e do quadro (dt em segundos; still = movimento reduzido:
// sobe de uma vez e o pino fica parado). slotId null tira a marca e deita o estampo de novo.
export function markStampSlot(root, slotId, dt = 0, still = false) {
  const was = root.userData.stampMark;
  if ((was?.parent?.userData.slot ?? null) !== (slotId ?? null)) {
    was?.removeFromParent();
    const slot = slotId ? root.getObjectByName("slot-" + slotId) : null;
    root.userData.stampMark = slot ? was || buildMark() : null;
    slot?.add(root.userData.stampMark);
  }
  const slots = (root.userData.stampSlots ??= []);
  if (!slots.length) root.traverse((o) => o.userData.slot && o.name.startsWith("slot-") && slots.push(o));
  let up = 0;
  for (const slot of slots) {
    const lift = slot.getObjectByName("stamp");
    if (!lift) continue;
    const to = slot.userData.slot === slotId ? 1 : 0;
    const k = still ? to : to > (lift.userData.k ?? 0) ? Math.min(1, (lift.userData.k ?? 0) + dt / RISE_S) : Math.max(0, (lift.userData.k ?? 0) - dt / RISE_S);
    lift.userData.k = k;
    lift.position.y = mm(STAMP_LIFT) * (1 - Math.pow(1 - k, 3)); // sai rápido e assenta devagar
    if (to) up = lift.position.y;
  }
  const mark = root.userData.stampMark;
  if (!mark) return;
  mark.userData.t = (mark.userData.t ?? 0) + dt;
  const bob = still ? 0 : mm(BOB.mm) * (0.5 + 0.5 * Math.sin((mark.userData.t / BOB.s) * Math.PI * 2));
  mark.userData.pin.position.y = mm(MARK.pinY) + up + bob; // acompanha o estampo que subiu
}

// aproxima a tampa do alvo (aberta ou fechada) com fator k (0..1)
export function stepLid(lid, open, k) {
  lid.rotation.x += ((open ? LID_OPEN : 0) - lid.rotation.x) * k;
}
