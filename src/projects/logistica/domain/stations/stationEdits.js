// Edições das estações dentro da área: criar num espaço livre, arrastar, girar, trocar dados, remover,
// e mover/girar a área levando as estações junto. Tudo puro; devolve { layout } ou { problem }.
import { clampCenter, orientedRect, moveArea, presetSize, rectPoints, rotateArea, turnDelta } from "../hangar/stationLayout.js";
import { pointInPolygon } from "../hangar/areaMembers.js";
import { corners, itemCollision, rectsOverlap } from "../hangar/placement.js";
import { stationDefaults } from "./stationStatus.js";
import { areaStations, findStation, materialize, stationArea, stationObstacles } from "./stations.js";
import { stationObstacle } from "../hangar/stationLayout.js";

const STEP = 0.5; // grade da busca de espaço livre (m)
const cm = (v) => Math.round(v * 100) / 100;
const deg = (rad) => (rad * 180) / Math.PI;
const turn360 = (d) => ((d % 360) + 360) % 360;

export function nextStationId(layout) {
  const used = new Set((layout.areas || []).flatMap((a) => areaStations(a).map((s) => s.id)));
  for (let n = 1; ; n++) {
    const id = "E-" + String(n).padStart(2, "0");
    if (!used.has(id)) return id;
  }
}

const withArea = (layout, area) => ({ ...layout, areas: layout.areas.map((a) => (a.id === area.id ? area : a)) });
const withStations = (area, fn) => ({ ...area, stations: fn(area.stations) });

// O que impede a estação de ficar ali, com os obstáculos das outras estações já calculados.
function problemWith(layout, area, station, others) {
  const ob = stationObstacle(stationArea(area, station));
  if (!ob) return null;
  const full = { ...ob, halfX: ob.halfX + 0.3, halfZ: ob.halfZ + 0.3 }; // o chão da estação, sem a folga
  if (!corners(full).every((c) => pointInPolygon(c, area.points))) return { kind: "outside" };
  const hit = others.find((o) => o.id !== station.id && rectsOverlap(ob, o));
  if (hit) return { kind: "station", id: hit.id };
  return itemCollision(ob, layout);
}

// null | { kind: "outside" } | { kind, id } (outra estação ou um item do hangar)
export function stationProblem(layout, areaId, station) {
  const area = layout.areas.find((a) => a.id === areaId);
  return area ? problemWith(layout, area, station, stationObstacles(layout)) : null;
}

export function addStation(layout, areaId, type, aircraft, now = Date.now()) {
  const raw = layout.areas.find((a) => a.id === areaId);
  if (!raw) return { problem: "Área não encontrada" };
  if (raw.type === "pickup") return { problem: "Ponto de recolha não recebe estação" };
  const area = materialize(raw);
  const next = withArea(layout, area);
  const others = stationObstacles(next);
  const base = { id: nextStationId(layout), type, aircraft, ...stationDefaults(type, aircraft, now) };
  const r = orientedRect(area.points);
  const c = Math.cos(r.angle),
    s = Math.sin(r.angle);
  const spots = [];
  for (let u = -r.length / 2; u <= r.length / 2 + 1e-9; u += STEP) for (let v = -r.width / 2; v <= r.width / 2 + 1e-9; v += STEP) spots.push([u, v]);
  spots.sort((a, b) => a[0] ** 2 + a[1] ** 2 - (b[0] ** 2 + b[1] ** 2));
  const along = -deg(r.angle);
  for (const [u, v] of spots)
    for (const rotation of [along, along - 90]) {
      const station = { ...base, x: cm(r.cx + u * c - v * s), z: cm(r.cz + u * s + v * c), rotation };
      if (!problemWith(next, area, station, others)) return { layout: withArea(next, withStations(area, (list) => [...list, station])), id: station.id };
    }
  return { problem: "Área sem espaço livre" };
}

// Edita uma estação (grava a área no formato novo, se ainda for antiga).
function changeStation(layout, id, fn) {
  const hit = findStation(layout, id);
  if (!hit) return layout;
  return withArea(layout, withStations(materialize(hit.area), (list) => list.map((s) => (s.id === id ? fn(s) : s))));
}

// Mesma regra do card de hoje: trocar tipo/aeronave completa com os valores típicos; trocar o tipo
// (ou não ter materiais) traz os materiais típicos.
export function updateStation(layout, id, patch) {
  return changeStation(layout, id, (s) => {
    const next = { ...s, ...patch };
    if (patch.type || patch.aircraft) {
      const d = stationDefaults(next.type, next.aircraft);
      for (const [key, value] of Object.entries(d)) if (next[key] === undefined) next[key] = value;
      if (patch.type || !(s.materials || []).length) next.materials = d.materials || next.materials;
    }
    return next;
  });
}

// Trocar a peça/aeronave muda o tamanho: o que a estação passaria a encostar (fora da área avisa no
// card, não impede). null se pode.
export function stationChangeProblem(layout, id, patch) {
  const hit = (patch.type || patch.aircraft) && findStation(layout, id);
  if (!hit) return null;
  const p = stationProblem(layout, hit.area.id, { ...hit.station, ...patch });
  return p && p.kind !== "outside" ? p : null;
}

// "Desfazer" do apagar estação: devolve a área como estava, se nenhum id dela foi reaproveitado
// noutra área nesse meio tempo (senão null: ficariam duas estações com o mesmo id).
export function restoreArea(layout, area) {
  const ids = new Set(areaStations(area).map((s) => s.id));
  const elsewhere = layout.areas.filter((a) => a.id !== area.id).flatMap((a) => areaStations(a).map((s) => s.id));
  if (elsewhere.some((id) => ids.has(id)) || !layout.areas.some((a) => a.id === area.id)) return null;
  return { ...layout, areas: layout.areas.map((a) => (a.id === area.id ? area : a)) };
}

// Ponto de recolha não recebe estação: com estações, a troca de tipo é recusada (texto) — null se pode.
export function areaTypeProblem(area, type) {
  return type === "pickup" && areaStations(area).length ? "Tire as estações antes de virar Ponto de recolha" : null;
}

// "Ajustar ao tamanho da estação" (só com uma): a área vira o retângulo pronto em volta dela, preso
// dentro do hangar; se precisar empurrar, a estação vai junto. null se não dá para ajustar.
export function fittedArea(area, bounds) {
  const list = areaStations(area), size = list.length === 1 && presetSize(list[0].type, list[0].aircraft);
  if (!size) return null;
  const [st] = list, angle = (-(st.rotation || 0) * Math.PI) / 180;
  const c = clampCenter(st.x, st.z, size[0], size[1], angle, bounds);
  return { ...area, points: rectPoints(c.x, c.z, size[0], size[1], angle), stations: [{ ...st, x: cm(c.x), z: cm(c.z) }] };
}

export function poseStation(layout, id, { x, z, rotation }) {
  const hit = findStation(layout, id);
  if (!hit) return { layout };
  const problem = stationProblem(layout, hit.area.id, { ...hit.station, x, z, rotation });
  return problem ? { problem } : { layout: changeStation(layout, id, (s) => ({ ...s, x: cm(x), z: cm(z), rotation: turn360(rotation) })) };
}

export function removeStation(layout, id) {
  const hit = findStation(layout, id);
  return hit ? withArea(layout, withStations(materialize(hit.area), (list) => list.filter((s) => s.id !== id))) : layout;
}

// A área anda com as estações; recusa se alguma estação cair em cima de item ou de outra estação.
function shiftArea(layout, areaId, points, moveStation) {
  const raw = layout.areas.find((a) => a.id === areaId);
  if (!raw) return { layout };
  const area = materialize(raw);
  const moved = { ...area, points, stations: area.stations.map(moveStation) };
  const next = withArea(layout, moved);
  const own = new Set(moved.stations.map((s) => s.id));
  const others = stationObstacles(next).filter((o) => !own.has(o.id)); // as vizinhas andam juntas
  for (const s of moved.stations) {
    const p = problemWith(next, moved, s, others);
    if (p && p.kind !== "outside") return { problem: p }; // fora já estava (vértices editados)
  }
  return { layout: next };
}

export const moveAreaBy = (layout, areaId, dx, dz) => {
  const area = layout.areas.find((a) => a.id === areaId);
  return area ? shiftArea(layout, areaId, moveArea(area.points, dx, dz), (s) => ({ ...s, x: cm(s.x + dx), z: cm(s.z + dz) })) : { layout };
};

// Gira no passo dos botões (turnArea): as estações giram em volta do mesmo centro e o mesmo tanto.
export function turnAreaBy(layout, areaId, step) {
  const area = layout.areas.find((a) => a.id === areaId);
  if (!area) return { layout };
  const d = turnDelta(area.points, step);
  const { cx, cz } = orientedRect(area.points);
  const a = (d * Math.PI) / 180,
    c = Math.cos(a),
    s = Math.sin(a);
  return shiftArea(layout, areaId, rotateArea(area.points, d), (st) => {
    const dx = st.x - cx,
      dz = st.z - cz;
    return { ...st, x: cm(cx + dx * c - dz * s), z: cm(cz + dx * s + dz * c), rotation: turn360((st.rotation || 0) - d) };
  });
}

// Aviso para quem tentou pôr a estação (ou a área com as estações) onde não cabe.
const WHERE = { station: "em cima da estação", room: "dentro da sala", path: "bloqueando o caminho" };
export function problemText(problem) {
  if (typeof problem === "string") return problem + ".";
  if (problem.kind === "outside") return "Não cabe aí: fora da área.";
  return `Não cabe aí: ${WHERE[problem.kind] || "em cima do"} ${problem.id}.`;
}
