import * as THREE from "three";
import { disposeTree, textTexture } from "../core/theme.js";
import { ribbonGeometry } from "../nav/buildNavigator.js";
import { cartPose } from "../nav/cartRoute.js";
import { pointAlong } from "../nav/route.js";
import { buildCart } from "./buildCart.js";

// Carrinho de reposição na cena: a rota da volta (faixa laranja com as paradas numeradas) e o
// rebocador andando por ela, com a pessoa descendo para repor as caixas.
// sync(state, nowMs): state = { key, plan, departAt (ms), mode: "route" | "replay" | "live", startedAt? } ou null.
//   route: só a rota (o carrinho parado na saída); live: na hora real; replay: a volta 20× mais rápida.
const REPLAY = 20;
const ORANGE = "#f08c1a";

export function createCartLayer(scene) {
  const root = new THREE.Group();
  root.name = "cart-layer";
  scene.add(root);
  let shownKey = null;
  let cart = null;
  const clear = () => {
    for (const c of [...root.children]) {
      root.remove(c);
      disposeTree(c);
    }
    cart = null;
    shownKey = null;
  };
  const build = (state) => {
    clear();
    shownKey = state.key;
    const route = new THREE.Mesh(ribbonGeometry(state.plan.points, 0.5), new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0.55, depthWrite: false }));
    route.name = "cart-route";
    root.add(route);
    const stops = new THREE.Group();
    stops.name = "cart-stops";
    state.plan.stopsAt.forEach((s, i) => {
      const p = pointAlong(state.plan.points, s.at);
      const plate = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTexture(String(i + 1), { width: 96, height: 96, bg: ORANGE, radius: 48, font: "800 56px Inter, system-ui, sans-serif" }), depthWrite: false }));
      plate.scale.set(0.5, 0.5, 1);
      plate.position.set(p.x, 2.4, p.z);
      stops.add(plate);
    });
    root.add(stops);
    const c = buildCart();
    c.group.name = "cart-vehicle";
    c.group.userData.person = c.person;
    c.group.userData.setPhase = c.setPhase;
    root.add(c.group);
    cart = c.group;
  };
  return {
    sync(state, nowMs) {
      if (!state) return shownKey !== null && clear();
      if (state.key !== shownKey) build(state);
      const t = state.mode === "replay" ? ((nowMs - state.startedAt) / 1000) * REPLAY : state.mode === "route" ? 0 : (nowMs - state.departAt) / 1000;
      const pose = cartPose(state.plan, Math.max(0, t));
      cart.visible = !(pose.done && state.mode !== "route");
      cart.position.set(pose.x, 0, pose.z);
      cart.rotation.y = pose.angle;
      cart.userData.setPhase(pose.phase, pose.f || 0);
      return pose.done;
    },
    dispose() {
      clear();
      scene.remove(root);
    },
  };
}
