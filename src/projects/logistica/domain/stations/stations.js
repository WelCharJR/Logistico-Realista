// Estações dentro das áreas: uma área (célula) guarda uma lista de estações, cada uma com posição e
// giro próprios. Para o resto do app (3D, situação, timelapse, fluxo, obstáculos) cada estação vira
// uma "área virtual": o retângulo do tamanho dela com os campos de estação. Sem Three.js.
//
//   areaStations(area)          -> estações da área (a área antiga, sem lista, vale como uma)
//   stationArea(area, station)  -> área virtual da estação (o que os construtores de hoje recebem)
import { FOOTPRINT, MARGIN, hasModel, sanitizeArea, stationFit, stationObstacle } from "../hangar/stationLayout.js";
import { STATION_STATUS, stationState } from "./stationStatus.js";

export const STATION_TYPES = ["fuselage", "wing", "tail", "leading", "final", "jigs"];
const DATA = ["stage", "progress", "status", "materials", "jig"]; // além de tipo e aeronave
const WORST = ["stopped", "waiting", "working", "idle"];
const deg = (rad) => (rad * 180) / Math.PI;
const rad = (degrees) => (degrees * Math.PI) / 180;

// Retângulo sem arredondar (o rectPoints arredonda em cm, o que torce o giro e encolhe a escala).
function exactRect(cx, cz, length, width, angle) {
  const c = Math.cos(angle),
    s = Math.sin(angle);
  return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => {
    const du = (u * length) / 2,
      dv = (v * width) / 2;
    return { x: cx + du * c - dv * s, z: cz + du * s + dv * c };
  });
}

// Área antiga (tipo de estação, sem lista): uma estação no lugar e na escala de hoje.
function legacyStation(rawArea) {
  const area = sanitizeArea(rawArea);
  const { rect } = stationFit(area);
  const station = { id: "E-" + rawArea.id, type: area.type, aircraft: area.aircraft, x: rect.cx, z: rect.cz, rotation: -deg(rect.angle) };
  for (const key of DATA) if (rawArea[key] !== undefined) station[key] = rawArea[key];
  return station;
}

export function areaStations(area) {
  if (Array.isArray(area?.stations)) return area.stations;
  if (!area || !hasModel(sanitizeArea(area).type) || !(area.points?.length >= 3)) return [];
  return [legacyStation(area)];
}

// Regra da maquete: tamanho real, ou encolhida se não couber na área nem sozinha.
export const stationScale = (area, station) => stationFit({ ...area, type: station.type, aircraft: station.aircraft }).scale;

export function stationArea(area, station) {
  const s = sanitizeArea({ ...station, points: [] });
  const scale = stationScale(area, s);
  const [l, w] = FOOTPRINT[s.aircraft][s.type] || [0, 0]; // tipo desconhecido (dado estragado ou de versão nova): só a margem
  const long = Math.max(l, w) * scale + 2 * MARGIN,
    short = Math.min(l, w) * scale + 2 * MARGIN;
  const num = (v) => (Number.isFinite(Number(v)) && v !== null && v !== "" ? Number(v) : 0);
  return { ...station, name: area.name, areaId: area.id, points: exactRect(num(station.x), num(station.z), long, short, -rad(num(station.rotation))) };
}

export const allStations = (layout) => (layout?.areas || []).flatMap((area) => areaStations(area).map((station) => ({ area, station, virtual: stationArea(area, station) })));

export function findStation(layout, id) {
  for (const area of layout?.areas || []) {
    const station = areaStations(area).find((s) => s.id === id);
    if (station) return { area, station };
  }
  return null;
}

export const stationObstacles = (layout) => allStations(layout).map(({ station, virtual }) => ({ ...stationObstacle(virtual), id: station.id })).filter((o) => o.halfX > 0);

// Resumo da célula: pior situação entre as estações; aeronave só se todas iguais; progresso só com uma.
export function areaSummary(area, kanbans = [], now = Date.now(), pescadores = []) {
  const stations = areaStations(area);
  if (!stations.length) return { count: 0, status: "idle", andon: "off", aircraft: null, progress: null };
  const states = stations.map((s) => stationState(stationArea(area, s), kanbans, now, pescadores).status);
  const status = WORST.find((w) => states.includes(w)) || "idle";
  const kinds = new Set(stations.map((s) => sanitizeArea({ ...s, points: [] }).aircraft));
  const one = stations.length === 1 ? sanitizeArea({ ...stations[0], points: [] }) : null;
  return { count: stations.length, status, andon: STATION_STATUS[status].andon, aircraft: kinds.size === 1 ? [...kinds][0] : null, progress: one && one.type !== "jigs" ? one.progress : null };
}

// Grava a área no formato novo (lista de estações) e tira dela os campos de estação antigos.
export function materialize(area) {
  if (Array.isArray(area.stations)) return area;
  const stations = areaStations(area);
  const next = { ...area, stations };
  for (const key of DATA) delete next[key];
  return next;
}
