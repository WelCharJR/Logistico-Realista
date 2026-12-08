import * as THREE from "three";
import { ROOM } from "../../domain/rooms/room.js";
import { BLOCK } from "../../domain/rooms/block.js";
import { upperCorridors } from "../../domain/rooms/corridor.js";
import { isEntrance } from "../../domain/rooms/entrances.js";
import { addBox } from "../core/theme.js";
import { T, blockMats, wallRun } from "./blockKit.js";

// O resto do bloco de uma parede (o que não é de nenhuma peça): parede de dentro nos vãos fechados
// do térreo, laje entre os andares (com o vão da escada das entradas), teto, paredes das pontas,
// faixa de janelas do andar de cima e o piso dos trechos de corredor. Grupo preso à parede como as
// salas (a da frente gira 180°); x local = x do mundo no fundo e −x na frente.
const H = ROOM.storey;

export function buildAnnex(block, rooms, bounds) {
  const m = blockMats();
  const g = new THREE.Group();
  g.name = "annex";
  const back = block.wall === "back";
  g.position.set(0, 0, back ? bounds.minZ : bounds.maxZ);
  if (!back) g.rotation.y = Math.PI;
  const lx = (x) => (back ? x : -x);
  const span = (a, b) => [Math.min(lx(a), lx(b)), Math.max(lx(a), lx(b))];
  const named = (mesh, name) => ((mesh.name = name), mesh);
  const on = rooms.filter((r) => r.wall === block.wall);
  const D = block.depth,
    top = block.storeys * H;
  const [x0, x1] = span(block.minX, block.maxX);

  // térreo: parede de dentro nos vãos entre as peças (fechados, sem passagem)
  const ground = on.filter((r) => r.floor === 0).map((r) => span(r.x - r.length / 2, r.x + r.length / 2)).sort((a, b) => a[0] - b[0]);
  let c = x0;
  for (const [a, b] of [...ground, [x1, x1]]) {
    if (a - c > 0.05) {
      named(addBox(g, a - c, H, T, (c + a) / 2, H / 2, D - T / 2, m.wall, { radius: 0.02 }), "annex-gap-wall");
      addBox(g, a - c, 0.06, D, (c + a) / 2, 0.13, D / 2, m.trim, { radius: 0.01, cast: false }); // chão do vão
    }
    c = Math.max(c, b);
  }
  // pontas do bloco, da parede de fora à de dentro, até o teto
  [x0, x1].forEach((x) => named(addBox(g, T, top, D, x, top / 2, D / 2, m.wall, { radius: 0.02 }), "annex-end"));

  if (block.storeys === 2) {
    // laje a 3,5 m, com o vão da escada (1,2 m, lado de menor x de cada entrada)
    // a escada fica no lado de x local menor da entrada (na frente, o grupo gira: é o lado de x maior)
    const holes = on.filter(isEntrance).map((e) => [lx(e.x) - e.length / 2, lx(e.x) - e.length / 2 + ROOM.stairWidth]).sort((a, b) => a[0] - b[0]);
    let s = x0;
    for (const [a, b] of [...holes, [x1, x1]]) {
      if (a - s > 0.05) named(addBox(g, a - s, 0.25, D, (s + a) / 2, H - 0.125, D / 2, m.slab, { radius: 0.02 }), "annex-slab");
      s = Math.max(s, b);
    }
    // andar de cima: parede de dentro com faixa de janelas para o hangar
    const glass = named(new THREE.Group(), "annex-glass");
    wallRun(glass, m, { x0, x1, z: D - T / 2, y0: H, h: H, openings: [{ a: x0 + 0.3, b: x1 - 0.3, top: 2.6, sill: 1, kind: "glass" }] });
    g.add(glass);
    // piso dos trechos de corredor, junto da parede de dentro
    for (const cor of upperCorridors(rooms).filter((o) => o.wall === block.wall)) {
      const [a, b] = span(cor.minX, cor.maxX);
      named(addBox(g, b - a, 0.04, BLOCK.corridor, (a + b) / 2, H + 0.02, D - BLOCK.corridor / 2, m.corridor, { radius: 0.01, cast: false }), "corridor-floor");
    }
  }
  named(addBox(g, x1 - x0 + 0.2, 0.3, D + 0.1, (x0 + x1) / 2, top + 0.15 - 0.3, D / 2, m.slab, { radius: 0.03 }), "annex-roof");
  Object.assign(g.userData, { wall: block.wall });
  return g;
}
