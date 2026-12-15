import * as THREE from "three";
import { ALL_SETS, stampsOf } from "../../domain/tools/rivetSets.js";
import { stampModel } from "./stampModels.js";

// Maleta de estampos fechada (unidade: m): fundo e abas de plástico escuro, espuma com as posições
// (recorte escuro + estampo deitado, eixo em z) e tampa com pivô atrás. Duas medidas (CASE):
// - caixa-estampos: 250 × 50 × 170 mm, 7 estampos do martelete (haste .401", até 89 mm);
// - caixa-squeezer: 170 × 38 × 90 mm, 8 sets do squeezer (haste 3/16", 20 mm).
// O conteúdo de cada posição é refeito por dressStampCase conforme tool.stamps.

const mm = (v) => v / 1000;
const LID_OPEN = -(100 * Math.PI) / 180; // levanta a frente (z+) para trás
// w × d: caixa; wallH: abas; foamTop: topo da espuma; axisY: eixo dos estampos, meio afundado na
// espuma; z0: início das hastes (o jogo fica no meio); step: distância entre posições; lidY/lidH:
// tampa; mark: moldura (w × l) e pino (pin × pinH, a pinY) da posição escolhida; lift: quanto o
// estampo escolhido sobe (sai inteiro da espuma). Pino grande: na gaveta a caixa tem poucos cm na tela.
const CASE = {
  "caixa-estampos": { w: 250, d: 170, wallH: 37, foamTop: 30, axisY: 27.5, z0: -50, step: 34, lidY: 40, lidH: 10, mark: { w: 30, l: 95, frame: 4, pin: 26, pinH: 40, pinY: 72 }, lift: 22 },
  "caixa-squeezer": { w: 170, d: 90, wallH: 27, foamTop: 22, axisY: 19, z0: -10, step: 19, lidY: 30, lidH: 8, mark: { w: 17, l: 27, frame: 2.5, pin: 14, pinH: 22, pinY: 46 }, lift: 12 },
};
const caseGeom = (type) => CASE[type] || CASE["caixa-estampos"];
export const STAMP_LIFT = CASE["caixa-estampos"].lift; // mm (caixa do martelete)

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

// refaz o conteúdo de uma posição: sombra e estampo (ou nada, se vazia); g = medidas da caixa
function fillSlot(group, stamp) {
  group.clear();
  const set = stamp.k && ALL_SETS[stamp.k];
  if (!set) return;
  const g = group.userData.geom;
  const { shank } = set;
  // recorte na espuma: só um pouco mais escuro que ela (sem cor); vazio, mostra o estampo que falta
  const shadow = mat(0x070809, 1, 0);
  const necked = set.kind === "plano" && set.face > set.body; // plano do martelete: pescoço e face larga
  const fat = Math.max(shank.d, set.body);
  const pad = g.step > 25 ? 6 : 3;
  put(group, plane(fat + pad, set.total + pad), shadow, 0, g.foamTop + 0.15, g.z0 - pad / 2 + (set.total + pad) / 2);
  if (necked) put(group, plane(set.face + 6, 14), shadow, 0, g.foamTop + 0.25, g.z0 + set.total - 4);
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
    real.position.set(0, mm(g.axisY), mm(g.z0));
    lift.add(real);
    return;
  }
  const steel = broken ? mat(0xb8662e, 0.85, 0.3) : mat(0x9ba1a2, 0.4, 0.12);
  const shaft = broken ? steel : mat(0x80878a, 0.4, 0.12);
  const cut = broken ? Math.min(10, (set.total - shank.l) / 2) : 0; // ponta quebrada: mais curta
  const len = set.total - shank.l - cut;
  put(lift, cyl(shank.d / 2, shank.d / 2, shank.l, 6), shaft, 0, g.axisY, g.z0 + shank.l / 2);
  const bodyZ = g.z0 + shank.l + len / 2;
  if (necked) {
    const neck = len - 8;
    put(lift, cyl(6.35, 6.35, neck, 6), steel, 0, g.axisY, g.z0 + shank.l + neck / 2);
    if (!broken) put(lift, cyl(set.face / 2, set.face / 2, 8, 8), steel, 0, g.axisY, g.z0 + shank.l + neck + 4);
    return;
  }
  const tipR = set.body / 2 - 0.6; // corpo reto com a ponta só chanfrada; a concha fica na face
  put(lift, cyl(tipR, set.body / 2, len, 6), steel, 0, g.axisY, bodyZ);
  if (broken || !set.cup) return;
  // concha: disco escuro do tamanho da cabeça do rebite, virado para +z
  const disc = geo(`d${set.cup}`, () => new THREE.CircleGeometry(mm(set.cup / 2), 8));
  put(lift, disc, mat(0x101315, 0.9, 0), 0, g.axisY, g.z0 + shank.l + len + 0.1);
}

// type: "caixa-estampos" (padrão) ou "caixa-squeezer"
export function buildStampCase(type = "caixa-estampos") {
  const g = caseGeom(type);
  const group = new THREE.Group();
  const shell = mat(0x23282b), foam = mat(0x15181a, 0.95, 0);
  const { w, d, wallH } = g;
  put(group, box(w, 3, d), shell, 0, 1.5, 0);
  put(group, box(w, wallH, 3), shell, 0, 3 + wallH / 2, -d / 2 + 1.5);
  put(group, box(w, wallH, 3), shell, 0, 3 + wallH / 2, d / 2 - 1.5);
  put(group, box(3, wallH, d - 6), shell, -w / 2 + 1.5, 3 + wallH / 2, 0);
  put(group, box(3, wallH, d - 6), shell, w / 2 - 1.5, 3 + wallH / 2, 0);
  put(group, box(w - 6, g.foamTop - 3, d - 6), foam, 0, (g.foamTop + 3) / 2, 0);
  const lid = new THREE.Group();
  lid.name = "lid";
  lid.position.set(0, mm(g.lidY), mm(-d / 2));
  put(lid, box(w, g.lidH, d), shell, 0, g.lidH / 2, d / 2);
  put(lid, box(20, 6, 2), mat(0x9ba1a2, 0.4), 0, g.lidH / 2, d + 1);
  group.add(lid);
  const stamps = stampsOf({ type });
  stamps.forEach((stamp, i) => {
    const slot = new THREE.Group();
    slot.name = "slot-" + stamp.id;
    slot.userData.slot = stamp.id;
    slot.userData.geom = g;
    slot.position.x = mm((i - (stamps.length - 1) / 2) * g.step);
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
const MARK_COLOR = 0x1d7bf2;
const RISE_S = 0.25; // segundos para subir ou descer
const BOB_S = 1.1; // o pino sobe e desce um quarto da altura dele, uma volta a cada 1,1 s
function buildMark(g) {
  const look = new THREE.MeshBasicMaterial({ color: MARK_COLOR, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide });
  look.userData.shared = true;
  const mark = new THREE.Group();
  mark.name = "stamp-mark";
  const { w, l, frame, pin, pinH, pinY } = g.mark;
  const z = g.z0 - 3 + l / 2;
  for (const [fw, fl, x, dz] of [[w, frame, 0, -l / 2], [w, frame, 0, l / 2], [frame, l, -w / 2, 0], [frame, l, w / 2, 0]]) {
    put(mark, plane(fw, fl), look, x, g.foamTop + 0.6, z + dz);
  }
  const cone = put(mark, geo(`pin${pin}|${pinH}`, () => new THREE.ConeGeometry(mm(pin / 2), mm(pinH), 20)), look, 0, pinY, z);
  cone.rotation.x = Math.PI; // ponta para baixo
  mark.userData.pin = cone;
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
    root.userData.stampMark = slot ? was || buildMark(slot.userData.geom) : null;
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
    lift.position.y = mm(slot.userData.geom.lift) * (1 - Math.pow(1 - k, 3)); // sai rápido e assenta devagar
    if (to) up = lift.position.y;
  }
  const mark = root.userData.stampMark;
  if (!mark) return;
  const m = mark.parent.userData.geom.mark;
  mark.userData.t = (mark.userData.t ?? 0) + dt;
  const bob = still ? 0 : mm(m.pinH / 6) * (0.5 + 0.5 * Math.sin((mark.userData.t / BOB_S) * Math.PI * 2));
  mark.userData.pin.position.y = mm(m.pinY) + up + bob; // acompanha o estampo que subiu
}

// aproxima a tampa do alvo (aberta ou fechada) com fator k (0..1)
export function stepLid(lid, open, k) {
  lid.rotation.x += ((open ? LID_OPEN : 0) - lid.rotation.x) * k;
}
