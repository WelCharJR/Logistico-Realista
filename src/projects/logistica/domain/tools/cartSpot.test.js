import test from "node:test";
import assert from "node:assert/strict";
import { emptyCabinet } from "./cabinet.js";
import { cartSpot } from "./cartSpot.js";

const layoutOf = (...cabinets) => ({ hall: { width: 40, depth: 40 }, kanbans: [], cabinets, areas: [], paths: [], rooms: [] });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} != ${b}`);

test("o carrinho para à direita do móvel, virado como ele; a câmera mostra os dois", () => {
  const c = emptyCabinet("Q-01", "Quadro", 2, 3, "quadro");
  const s = cartSpot(layoutOf(c), c);
  near(s.x, 2 + 0.7 + 0.15 + 0.37);
  near(s.pair.w, 1.4 + 0.15 + 0.74);
  near(s.pair.x - s.pair.w / 2, 2 - 0.7); // da ponta do quadro…
  near(s.pair.x + s.pair.w / 2, s.x + 0.37); // …à ponta do carrinho
  const turned = cartSpot(layoutOf({ ...c, rotation: 90 }), { ...c, rotation: 90 });
  near(turned.z, 3 - 1.22);
  assert.equal(turned.rotation, 90);
});

test("lado ocupado ou parede: vai para o outro lado; os dois ocupados: na frente, sem bater em nada", () => {
  const c = emptyCabinet("G-01", "a", 0, 0);
  const right = emptyCabinet("G-02", "b", 1.3, 0);
  const left = emptyCabinet("G-03", "c", -1.3, 0);
  const s = cartSpot(layoutOf(c, right), c);
  assert.ok(s.x < 0);
  near(s.pair.x - s.pair.w / 2, s.x - 0.37);
  assert.ok(cartSpot(layoutOf(c, right, left), c).z > 0.6);
  const wall = { ...c, x: 19 };
  assert.ok(cartSpot(layoutOf(wall), wall).x < 19);
});
