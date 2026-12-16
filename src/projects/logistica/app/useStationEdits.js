import { useRef } from "react";
import { hallBounds } from "../domain/hangar/hallSize.js";
import { clampCenter, orientedRect, presetSize, rectPoints } from "../domain/hangar/stationLayout.js";
import { addStation, moveAreaBy, poseStation, problemText, removeStation, stationChangeProblem, turnAreaBy, updateStation } from "../domain/stations/stationEdits.js";
import { areaStations, findStation } from "../domain/stations/stations.js";

// Ações das estações dentro da área e da área com as estações (mover/girar leva tudo junto).
// Quando não cabe, avisa e não grava. opsRef: o que a cena 3D chama no fim de um arrasto.
export function useStationEdits({ layout, setLayout, setNotice, viewOnly, setSelected }) {
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  // grava { layout } ou avisa o { problem }; devolve se gravou
  const apply = (result, done) => {
    if (result.problem) {
      setNotice(problemText(result.problem));
      return false;
    }
    setLayout(result.layout);
    if (done) setNotice(done);
    return true;
  };
  // Área: o deslocamento é cortado para ela não sair do hangar.
  const moveArea = (id, dx, dz, done) => {
    const l = layoutRef.current;
    const area = !viewOnly && l.areas.find((a) => a.id === id);
    if (!area) return false;
    const r = orientedRect(area.points);
    const c = clampCenter(r.cx + dx, r.cz + dz, r.length, r.width, r.angle, hallBounds(l.hall));
    if (Math.abs(c.x - r.cx) < 0.005 && Math.abs(c.z - r.cz) < 0.005) return false; // encostada na parede
    return apply(moveAreaBy(l, id, c.x - r.cx, c.z - r.cz), done);
  };
  const turnArea = (id, step) => {
    const l = layoutRef.current;
    if (viewOnly || !l.areas.some((a) => a.id === id)) return false;
    const turned = turnAreaBy(l, id, step);
    if (turned.problem) return apply(turned);
    const r = orientedRect(turned.layout.areas.find((a) => a.id === id).points);
    const c = clampCenter(r.cx, r.cz, r.length, r.width, r.angle, hallBounds(l.hall));
    return apply(c.x === r.cx && c.z === r.cz ? turned : moveAreaBy(turned.layout, id, c.x - r.cx, c.z - r.cz));
  };
  // Refaz a área no tamanho pronto da estação (só com uma estação), em volta dela.
  const fitArea = (id) => {
    const l = layoutRef.current;
    const area = !viewOnly && l.areas.find((a) => a.id === id);
    const list = area ? areaStations(area) : [];
    if (list.length !== 1) return;
    const [st] = list;
    const size = presetSize(st.type, st.aircraft);
    if (!size) return;
    const points = rectPoints(st.x, st.z, size[0], size[1], (-(st.rotation || 0) * Math.PI) / 180);
    setLayout({ ...l, areas: l.areas.map((a) => (a.id === id ? { ...a, points } : a)) });
    setNotice("Área ajustada ao tamanho da estação.");
  };
  const station = (id) => findStation(layoutRef.current, id)?.station;
  const poseBy = (id, dx, dz, turn = 0, done) => {
    const st = !viewOnly && station(id);
    if (!st) return false;
    return apply(poseStation(layoutRef.current, id, { x: st.x + dx, z: st.z + dz, rotation: (((st.rotation || 0) + turn) % 360 + 360) % 360 }), done);
  };
  const add = (areaId, type, aircraft) => {
    if (viewOnly) return;
    const r = addStation(layoutRef.current, areaId, type, aircraft);
    if (apply(r, "Estação adicionada. Arraste a peça para mudar de lugar; R gira.")) setSelected(r.id);
  };
  // trocar a peça/aeronave muda o tamanho: se passar a encostar em algo, avisa e não troca
  const update = (id, patch) => {
    if (viewOnly) return;
    const problem = stationChangeProblem(layoutRef.current, id, patch);
    if (problem) return setNotice(problemText(problem));
    setLayout((p) => updateStation(p, id, patch));
  };
  const remove = (id) => {
    if (viewOnly) return;
    setLayout((p) => removeStation(p, id));
    setSelected(null);
    setNotice("Estação removida. A área continua.");
  };
  const opsRef = useRef(null);
  opsRef.current = { moveArea: (id, dx, dz) => moveArea(id, dx, dz, "Área movida."), poseBy: (id, dx, dz) => poseBy(id, dx, dz, 0, "Estação movida.") };
  return { moveArea, turnArea, fitArea, poseBy, rotateStationBy: (id, deg) => poseBy(id, 0, 0, deg), addStation: add, updateStation: update, removeStation: remove, stationOpsRef: opsRef };
}
