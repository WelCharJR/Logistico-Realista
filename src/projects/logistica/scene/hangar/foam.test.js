import test from "node:test";
import assert from "node:assert/strict";
import { buildFoam } from "./foam.js";

const spots = [{ toolId: "a", x: -0.1, z: 0, w: 0.1, d: 0.05, h: 0.02 }, { toolId: "b", x: 0.1, z: 0, w: 0.1, d: 0.05, h: 0.02 }];
const opts = { w: 0.4, d: 0.2, thickness: 0.05, spots, cutDepth: (s) => s.h * 0.7 };
const colors = (foam) => foam.floors.map((f) => "#" + f.material.color.getHexString());

test("floorColor pinta só o recorte pedido; sem ele, o amarelo de sempre", () => {
  const [plain] = colors(buildFoam(opts));
  assert.deepEqual(colors(buildFoam(opts)), [plain, plain]);
  const foam = buildFoam({ ...opts, floorColor: (s) => (s.toolId === "b" ? "#ff0000" : null) });
  assert.deepEqual(colors(foam), [plain, "#ff0000"]);
  let freed = 0;
  foam.floors[1].material.addEventListener("dispose", () => freed++);
  foam.dispose();
  assert.equal(freed, 1);
});
