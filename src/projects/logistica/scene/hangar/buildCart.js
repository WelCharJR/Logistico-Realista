import * as THREE from "three";
import { COLORS, addBox, mat } from "../core/theme.js";
import { dressProp } from "./propModels.js";
import { dressCartPerson } from "./operatorModel.js";

// Carrinho de reabastecimento: rebocador elétrico + reboque com caixas + operador.
// Origem no chão, centro do conjunto; frente = +z local (group.rotation.y = atan2(dx, dz)).
const SEAT = { x: 0, y: -0.23, z: 0.8 }; // pessoa sentada (origem do person = pé, quadril a 0,85 m)
const STAND = { x: 0.85, y: 0, z: -0.9 }; // em pé ao lado do reboque (lado +x)
const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;

// desenho em código num subgrupo "codigo", trocado pelo modelo do Blender quando ele carrega
function dressed(name, draw) {
  const holder = new THREE.Group();
  const g = new THREE.Group();
  g.name = "codigo";
  holder.add(g);
  draw(g);
  dressProp(holder, name);
  return holder;
}

function drawTugger(g) {
  const body = mat(COLORS.blue, { roughness: 0.45, metalness: 0.1 });
  const dark = mat("#2e3440", { roughness: 0.5, metalness: 0.4 });
  const seat = mat("#1f2530", { roughness: 0.8 });
  addBox(g, 0.9, 0.3, 1.4, 0, 0.3, 1.1, body, { radius: 0.1 }); // chassi
  addBox(g, 0.8, 0.42, 0.5, 0, 0.6, 1.5, body, { radius: 0.12 }); // capô
  addBox(g, 0.7, 0.1, 0.12, 0, 0.5, 1.8, dark, { radius: 0.04 }); // para-choque
  addBox(g, 0.5, 0.12, 0.45, 0, 0.5, 0.8, seat, { radius: 0.05 }); // assento
  addBox(g, 0.5, 0.45, 0.1, 0, 0.8, 0.55, seat, { radius: 0.05 }); // encosto
  addBox(g, 0.08, 0.6, 0.08, 0, 0.8, 1.2, dark, { radius: 0.03 }); // coluna de direção
  const wheel = addBox(g, 0.34, 0.06, 0.34, 0, 1.12, 1.15, dark, { radius: 0.03 }); // volante
  wheel.rotation.x = -0.5;
  addBox(g, 0.1, 0.08, 0.1, 0, 1.3, 0.5, mat(COLORS.yellow, { roughness: 0.3, emissive: COLORS.yellow, emissiveIntensity: 0.5 }), { radius: 0.03, cast: false }); // luz de aviso
  for (const x of [-0.42, 0.42]) for (const z of [0.7, 1.5]) addBox(g, 0.14, 0.3, 0.3, x, 0.15, z, dark, { radius: 0.06 });
}

function drawTrailer(g) {
  const deck = mat(COLORS.steel, { roughness: 0.5, metalness: 0.2 });
  const dark = mat("#2e3440", { roughness: 0.5, metalness: 0.4 });
  const tray = mat("#3c4a45", { roughness: 0.7 });
  const lid = mat("#566660", { roughness: 0.6 });
  addBox(g, 0.96, 0.08, 1.8, 0, 0.26, -0.9, deck, { radius: 0.03 });
  addBox(g, 0.12, 0.06, 0.45, 0, 0.24, 0.2, dark, { radius: 0.02 }); // engate
  for (const x of [-0.45, 0.45]) for (const z of [-0.4, -1.4]) addBox(g, 0.1, 0.24, 0.24, x, 0.12, z, dark, { radius: 0.05 });
  for (const x of [-0.23, 0.23]) {
    for (const z of [-0.5, -1.3]) {
      addBox(g, 0.4, 0.28, 0.7, x, 0.44, z, tray, { radius: 0.05 });
      addBox(g, 0.42, 0.04, 0.72, x, 0.6, z, lid, { radius: 0.02 });
    }
  }
}

function buildPerson() {
  const p = new THREE.Group();
  const skin = mat("#d8b49a", { roughness: 0.7 });
  const pants = mat("#2f3a52", { roughness: 0.8 });
  const shirt = mat(COLORS.blueSoft, { roughness: 0.8 });
  const vest = mat("#f28a1c", { roughness: 0.6 });
  const stripe = mat("#e8edf2", { roughness: 0.4, emissive: "#9aa4b0", emissiveIntensity: 0.2 });
  const parts = { arms: [], thighs: [], shins: [] };
  addBox(p, 0.36, 0.2, 0.22, 0, 0.9, 0, pants, { radius: 0.06 }); // quadril
  addBox(p, 0.36, 0.5, 0.22, 0, 1.17, 0, shirt, { radius: 0.08 }); // tronco
  addBox(p, 0.4, 0.4, 0.26, 0, 1.2, 0, vest, { radius: 0.07 }); // colete
  addBox(p, 0.41, 0.04, 0.27, 0, 1.12, 0, stripe, { radius: 0.01, cast: false });
  addBox(p, 0.41, 0.04, 0.27, 0, 1.28, 0, stripe, { radius: 0.01, cast: false });
  addBox(p, 0.1, 0.08, 0.1, 0, 1.46, 0, skin, { radius: 0.03 }); // pescoço
  addBox(p, 0.19, 0.22, 0.2, 0, 1.58, 0, skin, { radius: 0.09 }); // cabeça
  addBox(p, 0.22, 0.09, 0.23, 0, 1.67, 0, mat(COLORS.yellow, { roughness: 0.5 }), { radius: 0.04 }); // capacete
  for (const s of [-1, 1]) {
    const arm = new THREE.Group();
    arm.position.set(s * 0.25, 1.38, 0);
    addBox(arm, 0.09, 0.5, 0.09, 0, -0.25, 0, shirt, { radius: 0.035 });
    addBox(arm, 0.08, 0.08, 0.08, 0, -0.52, 0, skin, { radius: 0.03 });
    p.add(arm);
    parts.arms.push(arm);
    const thigh = new THREE.Group();
    thigh.position.set(s * 0.1, 0.85, 0);
    addBox(thigh, 0.14, 0.44, 0.15, 0, -0.22, 0, pants, { radius: 0.05 });
    const shin = new THREE.Group();
    shin.position.y = -0.43;
    addBox(shin, 0.12, 0.42, 0.13, 0, -0.21, 0, pants, { radius: 0.045 });
    addBox(shin, 0.13, 0.07, 0.24, 0, -0.4, 0.05, mat(COLORS.ink, { roughness: 0.8 }), { radius: 0.03 });
    thigh.add(shin);
    p.add(thigh);
    parts.thighs.push(thigh);
    parts.shins.push(shin);
  }
  const held = addBox(p, 0.32, 0.2, 0.3, 0, 1.0, 0.4, mat(COLORS.cardboard, { roughness: 0.85 }), { radius: 0.03 });
  held.visible = false;
  p.userData.parts = { ...parts, held };
  dressCartPerson(p, { vest: "#f28a1c", helmet: COLORS.yellow });
  return p;
}

export function buildCart() {
  const group = new THREE.Group();
  group.userData.cart = true;
  group.userData.decor = true;
  group.add(dressed("rebocador", drawTugger), dressed("reboque", drawTrailer));
  const person = buildPerson();
  group.add(person);
  const { arms, thighs, shins } = person.userData.parts; // a caixa (held) muda quando o modelo chega

  // Pose das pernas e braços: sit = 1 sentado, 0 em pé; reach = braços à frente (caixa).
  const pose = (sit, reach, bob = 0) => {
    for (let i = 0; i < 2; i++) {
      thighs[i].rotation.x = -1.5 * sit;
      shins[i].rotation.x = 1.5 * sit;
      arms[i].rotation.x = lerp(0, -0.9, sit) - reach * 1.35 + bob;
    }
    person.userData.parts.held.visible = reach > 0.99;
  };

  function setPhase(phase, f = 0) {
    const t = Math.min(1, Math.max(0, f));
    if (phase === "drive") {
      person.position.set(SEAT.x, SEAT.y, SEAT.z);
      person.rotation.y = 0;
      pose(1, 0);
    } else if (phase === "fill") {
      person.position.set(STAND.x, STAND.y, STAND.z);
      person.rotation.y = -Math.PI / 2;
      pose(0, 1, Math.sin(t * Math.PI * 6) * 0.06);
    } else {
      // "down" vai do assento ao chão; "up" é o inverso. Primeiro sai de lado, depois caminha.
      const s = smooth(phase === "up" ? 1 - t : t);
      const out = Math.min(1, s * 2);
      const walk = Math.max(0, s * 2 - 1);
      person.position.set(lerp(SEAT.x, STAND.x, out), lerp(SEAT.y, STAND.y, out), lerp(SEAT.z, STAND.z, walk));
      person.rotation.y = lerp(0, -Math.PI / 2, s);
      pose(1 - out, 0, Math.sin(walk * Math.PI * 4) * 0.35 * Math.sin(walk * Math.PI));
    }
  }
  setPhase("drive");
  return { group, person, setPhase };
}
