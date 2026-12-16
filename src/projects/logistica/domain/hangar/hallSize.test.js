import { test } from "node:test";
import assert from "node:assert/strict";
import { HALL_DEFAULT, HALL_LIMITS, hallBounds, hangarDoorWidth, minHallFor, sanitizeHall, wallCutaway } from "./hallSize.js";

test("bordas do hangar padrão", () => {
  const b = hallBounds(HALL_DEFAULT);
  assert.deepEqual([b.minX, b.maxX, b.minZ, b.maxZ], [-30, 30, -22, 22]);
});

test("entradas da logística: nas pontas, ao lado do portão, 0-2 por portão ligado", () => {
  const two = hallBounds(HALL_DEFAULT, { docks: 2 });
  assert.equal(two.docks, 2);
  assert.deepEqual(two.logisticsDoors, [
    { wall: "left", z: -18, w: 3, h: 3 },
    { wall: "left", z: 18, w: 3, h: 3 },
    { wall: "right", z: -18, w: 3, h: 3 },
    { wall: "right", z: 18, w: 3, h: 3 },
  ]);
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 1 }).logisticsDoors.map((d) => d.z), [-18, -18]);
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 0 }).logisticsDoors, []);
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 2, gates: { end: false } }).logisticsDoors.map((d) => d.wall), ["left", "left"]);
  assert.deepEqual(hallBounds(HALL_DEFAULT, { docks: 2, gates: { start: false, end: false } }).logisticsDoors, []);
  // hangar mínimo (portão de 18 m): ainda cabem, em |z| = 12
  assert.deepEqual(hallBounds({ width: 40, depth: 30 }, { docks: 2 }).logisticsDoors.map((d) => d.z), [-12, 12, -12, 12]);
});

test("faixas livres: 5 m a partir da ponta, vão + 1 m de cada lado", async () => {
  const { entranceZones } = await import("./hallSize.js");
  const zones = entranceZones(hallBounds(HALL_DEFAULT, { docks: 2 }));
  assert.equal(zones.length, 6);
  assert.deepEqual(zones[0], { minX: -30, maxX: -25, minZ: -16, maxZ: 16 }); // portão esquerdo
  assert.ok(zones.some((z) => z.minX === -30 && z.minZ === -20.5 && z.maxZ === -15.5)); // entrada esquerda de baixo
  assert.ok(zones.every((z) => z.maxX - z.minX === 5));
  assert.equal(entranceZones(hallBounds(HALL_DEFAULT, { docks: 0, gates: { start: false, end: false } })).length, 0);
});

test("portão do hangar nas pontas: proporcional à profundidade, deixando 6 m de cada lado", () => {
  assert.equal(hangarDoorWidth(44), 30);
  assert.equal(hangarDoorWidth(30), 18);
  for (const depth of [30, 44, 56, 90, 120]) assert.ok(hangarDoorWidth(depth) <= depth - 12, "profundidade " + depth);
  assert.equal(hallBounds(HALL_DEFAULT).hangarDoor.width, 30);
});

test("corte das paredes: some a que fica entre a câmera e o interior", () => {
  // câmera na frente-direita olhando para o fundo-esquerda
  const d = [-0.5, -0.85];
  assert.equal(wallCutaway("front", ...d), 0);
  assert.equal(wallCutaway("right", ...d), 0);
  assert.equal(wallCutaway("back", ...d), 1);
  assert.equal(wallCutaway("left", ...d), 1);
  // olhando reto para o fundo: as laterais ficam de pé
  assert.equal(wallCutaway("left", 0, -1), 1);
  assert.equal(wallCutaway("right", 0, -1), 1);
  assert.equal(wallCutaway("front", 0, -1), 0);
  // vista de cima (sem direção horizontal): tudo de pé
  assert.equal(wallCutaway("front", 0.05, 0.05), 1);
});

test("sanitizeHall e minHallFor", () => {
  // sanitizeHall aceita só números dentro dos limites e arredonda para par
  {
    assert.deepEqual(sanitizeHall(undefined), HALL_DEFAULT);
    assert.deepEqual(sanitizeHall({ width: "abc", depth: 9999 }), { width: HALL_DEFAULT.width, depth: 200, height: 8.5 });
    assert.deepEqual(sanitizeHall({ width: 81, depth: 10 }), { width: 82, depth: 30, height: 8.5 });
  }
  // minHallFor cobre kanbans, áreas e caminhos
  {
    const layout = {
      kanbans: [{ x: 35, z: -4 }],
      areas: [{ points: [{ x: 0, z: 0 }, { x: 2, z: 27 }] }],
      paths: [],
    };
    const min = minHallFor(layout);
    assert.ok(min.width >= 2 * 38);
    assert.ok(min.depth >= 2 * 28);
    assert.equal(min.width % 2, 0);
  }
});

test("portões configuráveis", () => {
  assert.deepEqual(hallBounds(HALL_DEFAULT).gates, { start: true, end: true });
  assert.deepEqual(hallBounds(HALL_DEFAULT, { gates: { start: false, end: true } }).gates, { start: false, end: true });
  assert.deepEqual(hallBounds(HALL_DEFAULT, { gates: { end: false } }).gates, { start: true, end: false });
});

test("HALL_LIMITS 300×200: sanitizeHall prende em 300 e 200", () => {
  assert.deepEqual(HALL_LIMITS, { width: [40, 300], depth: [30, 200], height: [6, 30] });
  assert.deepEqual(sanitizeHall({ width: 9999, depth: 9999 }), { width: 300, depth: 200, height: 8.5 });
});

test("altura do hangar: padrão 8,5 m, limite 6–30 m em passos de 0,5; portão cresce junto até 14 m", () => {
  assert.equal(HALL_DEFAULT.height, 8.5);
  assert.deepEqual(HALL_LIMITS.height, [6, 30]);
  assert.equal(sanitizeHall({ width: 60, depth: 44 }).height, 8.5);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: "x" }).height, 8.5);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: 2 }).height, 6);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: 99 }).height, 30);
  assert.equal(sanitizeHall({ width: 60, depth: 44, height: 12.3 }).height, 12.5);
  // portão: 6,2 m no hangar de 8,5 m (como antes), mais alto no hangar alto, sem passar de 14 m
  assert.equal(hallBounds({ width: 60, depth: 44 }).hangarDoor.height, 6.2);
  assert.equal(hallBounds({ width: 60, depth: 44 }).height, 8.5);
  assert.equal(hallBounds({ width: 60, depth: 44, height: 20 }).hangarDoor.height, 14);
  assert.equal(hallBounds({ width: 60, depth: 44, height: 12 }).hangarDoor.height, 9.7);
  for (const h of [6, 8.5, 12, 20, 30]) assert.ok(hallBounds({ width: 60, depth: 44, height: h }).hangarDoor.height <= h - 2, "altura " + h);
});

test("minHallFor: sala de cima guarda o lado da escada", async () => {
  const { minHallFor } = await import("./hallSize.js");
  const base = { kanbans: [], areas: [], paths: [] };
  const room = { id: "SL-01", wall: "back", x: 23, length: 10, depth: 4 };
  const ground = minHallFor({ ...base, rooms: [{ ...room, floor: 0 }] }).width;
  const upper = minHallFor({ ...base, rooms: [{ ...room, floor: 1 }] }).width;
  assert.ok(upper >= 2 * (23 + 5 + 1.2 + 0.5), `largura ${upper}`);
  assert.ok(upper > ground);
});

test("minHallFor cobre gaveteiros, brocários no chão e pescadores (encolher não deixa móvel fora)", () => {
  const base = { kanbans: [], areas: [], paths: [] };
  assert.ok(minHallFor({ ...base, cabinets: [{ id: "G-01", x: 45, z: 0 }] }).width > 90);
  assert.ok(minHallFor({ ...base, pescadores: [{ id: "P-01", x: 0, z: 30 }] }).depth > 60);
  assert.ok(minHallFor({ ...base, brocarios: [{ id: "B-01", x: 40, z: 0 }] }).width > 80);
  assert.equal(minHallFor({ ...base, brocarios: [{ id: "B-01", x: 40, z: 0, on: "P-01" }] }).width, 40, "em cima do pescador não ocupa chão");
});

test("minHallFor aguenta área ou caminho sem pontos", () => {
  assert.doesNotThrow(() => minHallFor({ kanbans: [], areas: [{ id: "A-1" }], paths: [{ id: "C-1" }] }));
});

test("minHallFor: móvel encostado na parede ainda cabe no galpão atual (a conta usa os cantos de verdade)", () => {
  const base = { kanbans: [], areas: [], paths: [] };
  assert.equal(minHallFor({ ...base, kanbans: [{ id: "K-01", x: 27, z: 0 }] }).width, 60, "kanban continua com 3 m de folga");
  assert.equal(minHallFor({ ...base, cabinets: [{ id: "G-01", x: 29.4, z: 0, rotation: 0 }] }).width, 60);
  assert.ok(minHallFor({ ...base, cabinets: [{ id: "G-01", x: 29.4, z: 0, rotation: 45 }] }).width > 60, "girado ocupa mais");
});
