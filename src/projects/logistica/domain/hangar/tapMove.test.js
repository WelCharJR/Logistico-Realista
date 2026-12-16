import test from "node:test";
import assert from "node:assert/strict";
import { canConfirm, cancelMove, commitMove, createdCancel, dragTo, placeAt, placeProblem, revalidateMove, rotateMove, startMove } from "./tapMove.js";

const layout = {
  hall: { width: 60, depth: 44, height: 8.5 },
  kanbans: [{ id: "K-1", x: 0, z: 0, rotation: 0, name: "K-1" }, { id: "K-2", x: 10, z: 0, rotation: 0 }],
  cabinets: [{ id: "G-1", x: -10, z: 5, rotation: 0 }],
  areas: [],
  paths: [],
};
const started = () => startMove(layout, "K-1");
const placed = () => placeAt(started(), { x: 5, z: 10 }, layout);

test("começar a mover: kanban, gaveteiro ou nada", () => {
  assert.deepEqual(started(), { phase: "aim", id: "K-1", kind: "kanban", origin: { x: 0, z: 0, rotation: 0 }, pose: null, problem: null });
  assert.equal(startMove(layout, "X"), null);
  assert.equal(startMove(layout, "G-1").kind, "cabinet");
});

test("tocar no chão leva o móvel até lá, alinhado aos outros", () => {
  const s = placeAt(started(), { x: 5, z: 10.2 }, layout);
  assert.equal(s.phase, "adjust");
  assert.deepEqual(s.pose, { x: 5, z: 10.2, rotation: 0 });
  assert.equal(s.problem, null);
  assert.equal(canConfirm(s), true);
  assert.equal(placeAt(started(), { x: 10.2, z: 6 }, layout).pose.x, 10);
});

test("em cima de outro móvel: vermelho e não confirma", () => {
  const s = placeAt(started(), { x: 10, z: 0 }, layout);
  assert.deepEqual(s.problem, { kind: "kanban", id: "K-2" });
  assert.equal(canConfirm(s), false);
});

test("fora das paredes do hangar: problema de parede", () => {
  assert.deepEqual(placeAt(started(), { x: 29.5, z: 0 }, layout).problem, { kind: "wall" });
  assert.deepEqual(placeProblem({ id: "G-1", x: 0, z: 21.9, rotation: 0 }, "cabinet", layout), { kind: "wall" });
});


test("girar 90° de cada vez; antes de tocar no chão gira no lugar original", () => {
  assert.equal(rotateMove(rotateMove(placed(), layout), layout).pose.rotation, 180);
  const s = rotateMove(started(), layout);
  assert.equal(s.phase, "adjust");
  assert.deepEqual(s.pose, { x: 0, z: 0, rotation: 90 });
});

test("Pronto grava só o móvel movido", () => {
  const next = commitMove(layout, placed());
  assert.deepEqual(next.kanbans[0], { id: "K-1", x: 5, z: 10, rotation: 0, name: "K-1" });
  assert.equal(next.kanbans[1], layout.kanbans[1]);
  assert.equal(next.cabinets, layout.cabinets);
});

test("Pronto não ressuscita um móvel que outro editor apagou", () => {
  const gone = { ...layout, kanbans: layout.kanbans.filter((k) => k.id !== "K-1") };
  assert.equal(commitMove(gone, placed()), gone);
});

test("Cancelar devolve a posição original depois de girar e arrastar", () => {
  const s = dragTo(rotateMove(placed(), layout), { x: 3, z: 12 }, layout);
  assert.deepEqual(cancelMove(s), { id: "K-1", kind: "kanban", x: 0, z: 0, rotation: 0 });
});

test("layout mudou no meio (kanban novo em cima da pose): o problema é recalculado", () => {
  const s = placed();
  const crowded = { ...layout, kanbans: [...layout.kanbans, { id: "K-9", x: 5, z: 10, rotation: 0 }] };
  assert.deepEqual(revalidateMove(s, crowded).problem, { kind: "kanban", id: "K-9" });
  assert.equal(canConfirm(revalidateMove(s, crowded)), false);
});

test("outro editor apagou o móvel no meio: revalidateMove devolve null", () => {
  const gone = { ...layout, kanbans: layout.kanbans.filter((k) => k.id !== "K-1") };
  assert.equal(revalidateMove(placed(), gone), null);
});

test("Cancelar depois que outro editor moveu: volta para onde o layout diz agora", () => {
  const moved = { ...layout, kanbans: layout.kanbans.map((k) => (k.id === "K-1" ? { ...k, x: -5, z: 3, rotation: 90 } : k)) };
  assert.deepEqual(cancelMove(placed(), moved), { id: "K-1", kind: "kanban", x: -5, z: 3, rotation: 90 });
});

test("em cima de um caminho ou de uma estação: problema", () => {
  const withPath = { ...layout, paths: [{ id: "P-1", points: [{ x: 0, z: 15 }, { x: 20, z: 15 }], width: 2.4 }] };
  assert.equal(placeAt(started(), { x: 5, z: 15 }, withPath).problem.kind, "path");
});

test("móvel novo: guarda isNew; cancelar tira ele do layout", () => {
  const s = startMove(layout, "K-1", { isNew: true });
  assert.equal(s.isNew, true);
  assert.equal(createdCancel(layout, s).kanbans.some((k) => k.id === "K-1"), false);
  assert.equal(createdCancel(layout, startMove(layout, "K-1")), layout);
});

test("arrastar com o dedo = mesmo posicionamento do toque", () => {
  assert.deepEqual(dragTo(started(), { x: 10.2, z: 6 }, layout).pose, placeAt(started(), { x: 10.2, z: 6 }, layout).pose);
});

test("móvel novo já começa ajustável: dá para confirmar no lugar se ele cabe", () => {
  const s = startMove(layout, "K-1", { isNew: true });
  assert.equal(s.phase, "adjust");
  assert.deepEqual(s.pose, { x: 0, z: 0, rotation: 0 });
  assert.equal(canConfirm(s), true);
});

const withArea = { ...layout, areas: [{ id: "A-1", points: [{ x: -4, z: 8 }, { x: 4, z: 8 }, { x: 4, z: 12 }, { x: -4, z: 12 }] }] };
test("área: mover arrastando leva a área inteira; não sai do hangar; não gira", () => {
  const s = startMove(withArea, "A-1");
  assert.equal(s.kind, "area");
  assert.deepEqual(s.origin, { x: 0, z: 10, rotation: 0 });
  const moved = dragTo(s, { x: 5.2, z: 3.9 }, withArea);
  assert.deepEqual(moved.pose, { x: 5, z: 4, rotation: 0 });
  assert.equal(moved.problem, null);
  assert.deepEqual(commitMove(withArea, moved).areas[0].points, [{ x: 1, z: 2 }, { x: 9, z: 2 }, { x: 9, z: 6 }, { x: 1, z: 6 }]);
  assert.deepEqual(dragTo(s, { x: 28, z: 0 }, withArea).problem, { kind: "wall" });
  assert.equal(rotateMove(moved, withArea), moved);
  assert.deepEqual(cancelMove(moved, withArea), { id: "A-1", kind: "area", x: 0, z: 10, rotation: 0 });
});

test("pescador: mover por toque usa a medida dele e confere colisão", () => {
  const layout = { hall: { width: 60, depth: 44 }, kanbans: [{ id: "K-1", x: 0, z: 0, rotation: 0 }], cabinets: [], pescadores: [{ id: "PE-01", name: "Pescador A", x: 10, z: 10, rotation: 0, boxes: Array.from({ length: 10 }, (_, i) => ({ id: String(i + 1), perSide: 5, cells: [] })) }], areas: [], paths: [] };
  const s = startMove(layout, "PE-01");
  assert.equal(s.kind, "pescador");
  assert.deepEqual(placeAt(s, { x: 0, z: 0 }, layout).problem, { kind: "kanban", id: "K-1" });
  assert.equal(placeAt(s, { x: 5, z: 5 }, layout).problem, null);
});

test("sala: mover só ao longo da parede (a metade do hangar escolhe a parede)", () => {
  const room = { id: "SL-01", type: "copa", name: "Copa", wall: "back", x: 5, length: 6, depth: 4, floor: 0 };
  const lay = { hall: { width: 60, depth: 44, height: 8.5 }, gates: { start: true, end: true }, docks: 2, kanbans: [], cabinets: [], pescadores: [], areas: [], paths: [], rooms: [room] };
  const s0 = startMove(lay, "SL-01");
  assert.equal(s0.kind, "room");
  assert.deepEqual(s0.origin, { x: 5, z: -20, rotation: 0, wall: "back" });
  const s1 = placeAt(s0, { x: 12.2, z: -3 }, lay);
  assert.deepEqual(s1.pose, { x: 12, z: -20, rotation: 0, wall: "back" });
  assert.equal(s1.problem, null);
  const s2 = placeAt(s0, { x: 0.3, z: 6 }, lay); // frente, em cima da porta de pessoas
  assert.equal(s2.pose.wall, "front");
  assert.deepEqual(s2.problem, { kind: "door" });
  assert.equal(rotateMove(s1, lay), s1);
  const done = commitMove(lay, placeAt(s0, { x: 12, z: 8 }, lay));
  assert.deepEqual([done.rooms[0].x, done.rooms[0].wall], [12, "front"]);
});

test("✕ numa entrada recém-criada a tira mesmo sendo a única (hangar antigo sem entradas)", async () => {
  const { createdCancel: cancel } = await import("./tapMove.js");
  const e = { id: "SL-01", type: "entrada", name: "Entrada", wall: "front", x: 0, length: 3, depth: 5, floor: 0 };
  const l = { kanbans: [], areas: [], paths: [], rooms: [e] };
  assert.deepEqual(cancel(l, { id: "SL-01", isNew: true }).rooms, []);
  assert.equal(cancel(l, { id: "SL-01", isNew: false }), l);
});

test("mover no celular um brocário que estava em cima do pescador: ele desce para o chão", async () => {
  const { emptyBrocario } = await import("../tools/brocario.js");
  const layout = { kanbans: [], areas: [], paths: [], brocarios: [{ ...emptyBrocario("BRO-01", "B", 5, 5), on: "PE-01" }], pescadores: [{ id: "PE-01", x: 5, z: 5, rotation: 0, boxes: [] }] };
  const out = commitMove(layout, { kind: "brocario", id: "BRO-01", pose: { x: 1, z: 2, rotation: 0 } });
  assert.equal(out.brocarios[0].on, null);
  assert.equal(out.brocarios[0].x, 1);
});

// ---------- estações dentro da área ----------
import { rectPoints as rp } from "./stationLayout.js";
import { findStation as fs } from "../stations/stations.js";
import { actionsFor as af } from "../mobile/bubbles.js";
const cellLayout = () => ({
  hall: { width: 120, depth: 80 },
  kanbans: [], cabinets: [], brocarios: [], pescadores: [], rooms: [], paths: [],
  areas: [{ id: "A-1", name: "Célula", type: "generic", points: rp(0, 0, 40, 20, 0), stations: [
    { id: "E-01", type: "leading", aircraft: "tucano", x: -10, z: 0, rotation: 0 },
    { id: "E-02", type: "leading", aircraft: "tucano", x: 10, z: 0, rotation: 0 },
  ] }],
});

test("mover estação por toque: começa na pose dela, fora da área dá problema, Pronto grava", () => {
  const l = cellLayout();
  const s = startMove(l, "E-01");
  assert.equal(s.kind, "station");
  assert.deepEqual(s.origin, { x: -10, z: 0, rotation: 0 });
  assert.equal(placeAt(s, { x: 40, z: 0 }, l).problem.kind, "outside");
  assert.deepEqual(placeAt(s, { x: 10, z: 0 }, l).problem, { kind: "station", id: "E-02" });
  const ok = rotateMove(placeAt(s, { x: -6, z: 1 }, l), l);
  assert.equal(ok.problem, null);
  assert.equal(ok.pose.rotation, 15);
  const st = fs(commitMove(l, ok), "E-01").station;
  assert.deepEqual([st.x, st.z, st.rotation], [-6, 1, 15]);
  assert.deepEqual(cancelMove(ok, l), { id: "E-01", kind: "station", x: -10, z: 0, rotation: 0 });
  assert.equal(revalidateMove(ok, { ...l, areas: [] }), null);
});

test("mover a área por toque leva as estações", () => {
  const l = cellLayout();
  const s = placeAt(startMove(l, "A-1"), { x: 5, z: 3 }, l);
  const next = commitMove(l, s);
  assert.equal(fs(next, "E-02").station.x, 15);
  assert.equal(fs(next, "E-02").station.z, 3);
});

test("bolhas da estação", () => {
  assert.deepEqual(af("station", false), ["Ver estação", "Ir até"]);
  assert.deepEqual(af("station", true), ["Ver estação", "Ir até", "Mover", "Apagar"]);
});
