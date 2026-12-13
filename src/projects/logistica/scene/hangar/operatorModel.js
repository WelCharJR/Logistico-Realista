import * as THREE from "three";
import { disposeTree } from "../core/theme.js";
import { loadPropModels, propLoaded, propPart } from "./propModels.js";

// Operador do Blender (operador.glb): peças soltas, cada uma com a origem na junta e em pé, de frente
// para +z: "tronco" e "capacete" (origem no quadril), "braco" (no ombro), "coxa" (no quadril),
// "canela" (no joelho), "rebitadeira" (no punho) e "caixa" (no centro). Os bonecos de código (operador
// da estação e o do carrinho) continuam com os mesmos pivôs; só as malhas trocam por essas peças.
// As cores do colete e do capacete mudam por pessoa (materiais "colete" e "capacete").

const tinted = new Map();
function tint(part, colors) {
  part.traverse((o) => {
    if (!o.isMesh) return;
    const list = [o.material].flat().map((m) => {
      const color = colors[m.name];
      if (!color) return m;
      const key = `${m.uuid}|${color}`;
      if (!tinted.has(key)) {
        const copy = m.clone();
        copy.color.set(color);
        copy.userData.shared = true;
        tinted.set(key, copy);
      }
      return tinted.get(key);
    });
    o.material = Array.isArray(o.material) ? list : list[0];
  });
  return part;
}

// tira as malhas (não os pivôs nem o que estiver em `keep`) de `node`
function strip(node, keep = []) {
  for (const child of [...node.children]) {
    if (!child.isMesh || keep.includes(child)) continue;
    node.remove(child);
    disposeTree(child);
  }
}

const part = (node, colors) => tint(propPart("operador", node) ?? new THREE.Group(), colors);

function whenLoaded(fn) {
  if (propLoaded("operador")) fn();
  else loadPropModels().then(() => propLoaded("operador") && fn());
}

// Operador da estação (buildWorkers): pernas no grupo, tronco/cabeça no body (quadril), braços nos
// pivôs dos ombros; a rebitadeira vai na mão direita, apontando para onde o braço aponta.
export function dressWorker(worker, { vest, helmet }) {
  whenLoaded(() => {
    const w = worker.userData.worker;
    if (!w || w.dressed) return;
    const colors = { colete: vest, capacete: helmet };
    w.dressed = true;
    strip(worker);
    for (const x of [-0.1, 0.1]) {
      const thigh = part("coxa", colors);
      thigh.position.set(x, 0.86, 0);
      const shin = part("canela", colors);
      shin.position.y = -0.43;
      thigh.add(shin);
      worker.add(thigh);
    }
    strip(w.body);
    w.body.add(part("tronco", colors), part("capacete", colors));
    for (const arm of [w.armL, w.armR]) {
      strip(arm, [w.spark]);
      arm.add(part("braco", colors));
    }
    const gun = part("rebitadeira", colors);
    gun.rotation.x = Math.PI / 2; // cano (+z) na direção do braço (−y)
    gun.position.set(0, -0.55, 0);
    w.armR.add(gun);
    w.spark.position.set(0, -0.8, 0);
  });
}

// Operador do carrinho (buildCart): mesmos pivôs (braços, coxas, canelas) e a caixa carregada.
export function dressCartPerson(person, { vest, helmet }) {
  whenLoaded(() => {
    const parts = person.userData.parts;
    if (!parts || parts.dressed) return;
    const colors = { colete: vest, capacete: helmet };
    parts.dressed = true;
    const old = parts.held;
    strip(person);
    const hip = part("tronco", colors);
    hip.position.y = 0.85;
    const hat = part("capacete", colors);
    hat.position.y = 0.85;
    person.add(hip, hat);
    parts.arms.forEach((arm) => (strip(arm), arm.add(part("braco", colors))));
    parts.thighs.forEach((thigh) => (strip(thigh), thigh.add(part("coxa", colors))));
    parts.shins.forEach((shin) => (strip(shin), shin.add(part("canela", colors))));
    const box = part("caixa", colors);
    box.position.copy(old.position);
    box.visible = old.visible;
    person.add(box);
    parts.held = box;
  });
}
