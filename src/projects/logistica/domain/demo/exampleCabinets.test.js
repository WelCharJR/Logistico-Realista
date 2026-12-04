import test from "node:test";
import assert from "node:assert/strict";
import { exampleCabinets } from "./exampleCabinets.js";
import { gaviaoPeixotoFactory } from "./gaviaoPeixoto.js";
import { packDrawer } from "../tools/drawerLayout.js";
import { validCabinet } from "../tools/cabinet.js";
import { toolStatus } from "../tools/toolStatus.js";
import { collisionAt } from "../hangar/placement.js";

const NOW = Date.parse("2026-12-04T12:00:00.000Z");

test("gaveteiros de exemplo: são válidos e nenhuma gaveta transborda", () => {
  const cabinets = exampleCabinets(NOW);
  assert.deepEqual(cabinets.map(({ id, name }) => [id, name]), [["G-01", "Gaveteiro linha 3"], ["G-02", "Gaveteiro linha 5"]]);
  for (const cabinet of cabinets) {
    assert.ok(validCabinet(cabinet), cabinet.id);
    for (const drawer of cabinet.drawers) {
      const count = drawer.tools.length;
      assert.ok(drawer.depth === "rasa" ? count >= 10 && count <= 15 : count >= 4 && count <= 6, `${cabinet.id}/${drawer.id}: ${count}`);
      assert.equal(packDrawer(drawer).overflow.length, 0, `${cabinet.id}/${drawer.id}`);
    }
  }
});

test("gaveteiros de exemplo: datas relativas mantêm calibrações e saídas", () => {
  for (const now of [NOW, NOW + 30 * 864e5]) {
    const tools = exampleCabinets(now).flatMap((cabinet) => cabinet.drawers.flatMap((drawer) => drawer.tools));
    assert.ok(tools.filter((tool) => toolStatus(tool, now).out).length >= 2);
    assert.ok(tools.some((tool) => toolStatus(tool, now).calibration?.status === "due"));
    assert.ok(tools.some((tool) => toolStatus(tool, now).calibration?.status === "ok"));
  }
});

test("gaveteiros de exemplo: só o G-01 guarda torquímetros", () => {
  const cabinets = exampleCabinets(NOW);
  assert.ok(cabinets[0].drawers.flatMap((drawer) => drawer.tools).some((tool) => tool.type === "torquimetro"));
  assert.ok(cabinets[1].drawers.flatMap((drawer) => drawer.tools).every((tool) => tool.type !== "torquimetro"));
});

test("planta de Gavião Peixoto: gaveteiros acompanham os kanbans sem colisão", () => {
  const factory = gaviaoPeixotoFactory(NOW);
  const hangars = factory.buildings.filter((building) => building.type === "hangar" && building.content.kanbans.length);
  assert.ok(hangars.length > 0);
  for (const hangar of hangars) {
    assert.equal(hangar.content.cabinets.length, 2, hangar.name);
    const layout = { ...hangar.content, areas: [], paths: [] };
    for (const cabinet of hangar.content.cabinets) assert.equal(collisionAt(cabinet, layout, "cabinet"), null, `${hangar.name}/${cabinet.id}`);
  }
});
