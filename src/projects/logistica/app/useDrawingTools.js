import { useRef, useState } from "react";
import { pathTypes } from "../domain/constants.js";
import { createCursorStore } from "./cursorStore.js";
import { AIRCRAFT, AREA_TYPES, orientedRect, presetSize, rectPoints } from "../domain/hangar/stationLayout.js";
import { stationDefaults } from "../domain/stations/stationStatus.js";
import { areaTypeProblem, nextStationId } from "../domain/stations/stationEdits.js";
import { areaStations, findStation, materialize, stationArea } from "../domain/stations/stations.js";
import { useStationEdits } from "./useStationEdits.js";

// Ferramentas de desenho (áreas e caminhos), estações prontas, ajustes de área, malha e timelapse.
export function useDrawingTools({ layout, setLayout, setNotice, viewOnly, selected, setSelected, focusRef }) {
  const [tool, setTool] = useState("select");
  const [pathType, setPathType] = useState("pedestrian");
  const pathTypeRef = useRef("pedestrian");
  const [draft, setDraft] = useState([]);
  const cursorWorld = useRef(null);
  cursorWorld.current ??= createCursorStore(); // o ponto no chão sob o mouse: também só a mira lê
  const setCursorWorld = cursorWorld.current.set;
  const cursorScreen = useRef(null);
  cursorScreen.current ??= createCursorStore(); // a mira assina; a tela não re-renderiza a cada movimento
  const setCursorScreen = cursorScreen.current.set;
  const [snapToGrid, setSnapToGrid] = useState(false);
  const snapRef = useRef(false);
  const clearPreviewRef = useRef(() => {});
  const toolRef = useRef("select");
  const draftRef = useRef([]);
  // Estação pronta escolhida na ferramenta de área: { type, aircraft, angle } (null = desenhar livre).
  const [areaPreset, setAreaPreset] = useState({ type: "fuselage", aircraft: "kc390", angle: 0 });
  const presetRef = useRef(null);
  const timelapseRef = useRef(null);
  const [timelapse, setTimelapse] = useState(null); // { id, progress }
  const stations = useStationEdits({ layout, setLayout, setNotice, viewOnly, setSelected });

  // Área: nome e tipo (o tipo muda a cor, o nome no chão e a sugestão do "+ Estação"; não cria nem
  // apaga estações — a área antiga é gravada com a lista de estações antes de mudar).
  const updateArea = (id, patch) => {
    if (viewOnly) return;
    const area = layout.areas.find((a) => a.id === id);
    const refused = area && patch.type && areaTypeProblem(area, patch.type);
    if (refused) return setNotice(refused + ".");
    setLayout((p) => ({
      ...p,
      areas: p.areas.map((a) => {
        if (a.id !== id) return a;
        return { ...(patch.type || patch.aircraft ? materialize(a) : a), ...patch };
      }),
    }));
  };
  // ---------- áreas: estação pronta, mover, girar, ajustar ----------
  const placeArea = (center) => {
    if (viewOnly || !areaPreset) return;
    const [length, width] = presetSize(areaPreset.type, areaPreset.aircraft);
    const angle = (areaPreset.angle * Math.PI) / 180;
    const id = "A-" + String(Date.now()).slice(-5);
    const { type, aircraft } = areaPreset;
    const name = AREA_TYPES[type].label + " " + AIRCRAFT[aircraft].label;
    const points = rectPoints(center.x, center.z, length, width, angle);
    // a estação nasce no meio da área, como uma área antiga lida no formato novo
    const [pose] = areaStations({ id, type, aircraft, points });
    setLayout((p) => {
      const station = { ...pose, id: nextStationId(p), ...stationDefaults(type, aircraft) };
      return { ...p, areas: [...p.areas, { id, name, type, aircraft, points, stations: [station] }] };
    });
    chooseTool("select");
    setSelected(id);
    setNotice("Estação colocada. Para mover, arraste a área (já selecionada) ou use WASD; R gira. \"+ Estação\" no card põe outra.");
  };
  const rotatePreset = (delta) => setAreaPreset((p) => (p ? { ...p, angle: (((p.angle + delta) % 360) + 360) % 360 } : p));
  presetRef.current =
    tool === "area" && areaPreset && !viewOnly
      ? (() => {
          const [length, width] = presetSize(areaPreset.type, areaPreset.aircraft);
          return { length, width, angle: (areaPreset.angle * Math.PI) / 180, color: AREA_TYPES[areaPreset.type].color, onPlace: placeArea };
        })()
      : null;

  const chooseTool = (next) => {
    toolRef.current = next;
    setTool(next);
    draftRef.current = [];
    setDraft([]);
    setCursorWorld(null);
    setCursorScreen(null);
    clearPreviewRef.current();
    setNotice(
      next === "area"
        ? areaPreset
          ? "Escolha a estação no card e clique no chão para colocar. R gira."
          : "Clique no piso para marcar os vértices da área."
        : "Clique no piso para traçar o caminho.",
    );
  };
  const choosePathType = (next) => {
    pathTypeRef.current = next;
    setPathType(next);
    clearPreviewRef.current();
  };
  const finishDrawing = () => {
    if (viewOnly) return;
    const points = draftRef.current;
    if (toolRef.current === "area" && points.length >= 3) {
      const id = "A-" + String(Date.now()).slice(-4);
      setLayout((p) => ({
        ...p,
        areas: [...p.areas, { id, name: "Área " + (p.areas.length + 1), points }],
      }));
      setSelected(id);
      setNotice("Área adicionada: escolha a estação (fuselagem, asa, cauda…) no card ao lado.");
    } else if (toolRef.current === "path" && points.length >= 2) {
      const id = "R-" + String(Date.now()).slice(-4);
      const config = pathTypes[pathTypeRef.current];
      setLayout((p) => ({
        ...p,
        paths: [
          ...p.paths,
          {
            id,
            name:
              (pathTypeRef.current === "pedestrian" ? "Estrada " : "Rota logística ") +
              (p.paths.length + 1),
            type: pathTypeRef.current,
            points,
            width: config.width,
          },
        ],
      }));
      setSelected(id);
      setNotice("Caminho adicionado ao layout.");
    }
    draftRef.current = [];
    setDraft([]);
    setCursorWorld(null);
    setCursorScreen(null);
    clearPreviewRef.current();
    toolRef.current = "select";
    setTool("select");
  };
  const cancelDrawing = () => {
    draftRef.current = [];
    setDraft([]);
    setCursorWorld(null);
    setCursorScreen(null);
    clearPreviewRef.current();
    toolRef.current = "select";
    setTool("select");
  };
  const removeSelected = () => {
    if (viewOnly) return;
    if (findStation(layout, selected)) return stations.removeStation(selected);
    setLayout((p) => ({
      ...p,
      areas: p.areas.filter((x) => x.id !== selected),
      paths: p.paths.filter((x) => x.id !== selected),
    }));
    setSelected(null);
  };
  const setPathWidth = (id, width) => {
    if (viewOnly) return;
    setLayout((p) => ({ ...p, paths: p.paths.map((x) => (x.id === id ? { ...x, width } : x)) }));
  };
  const toggleSnap = () => {
    snapRef.current = !snapRef.current;
    setSnapToGrid(snapRef.current);
  };
  // Timelapse: a câmera vai até a estação e a peça é montada de 0 a 100% em alguns segundos.
  const stopTimelapse = () => {
    timelapseRef.current = null;
    setTimelapse(null);
  };
  const startTimelapse = (id) => {
    const hit = findStation(layout, id);
    if (!hit) return;
    const { area, station } = hit;
    const r = orientedRect(stationArea(area, station).points);
    focusRef.current(r.cx, r.cz, Math.max(16, r.length * 1.3), 0.63);
    const request = {
      id,
      ms: 14000,
      onTick: (progress) => setTimelapse((t) => (t && t.id === id ? { id, progress } : t)),
      onDone: () => {
        if (timelapseRef.current === request) timelapseRef.current = null;
        setTimelapse((t) => (t && t.id === id ? null : t));
      },
    };
    timelapseRef.current = request;
    setTimelapse({ id, progress: 0 });
    setNotice("Timelapse da montagem · " + (area.name || area.id));
  };

  return {
    // estado e setters que a cena e o modo visualização também usam
    tool,
    setTool,
    toolRef,
    pathType,
    pathTypeRef,
    draft,
    setDraft,
    draftRef,
    cursorWorld: cursorWorld.current,
    setCursorWorld,
    cursorScreen: cursorScreen.current,
    setCursorScreen,
    snapToGrid,
    snapRef,
    clearPreviewRef,
    areaPreset,
    setAreaPreset,
    presetRef,
    timelapse,
    timelapseRef,
    // ações
    chooseTool,
    choosePathType,
    finishDrawing,
    cancelDrawing,
    placeArea,
    rotatePreset,
    ...stations,
    rotateAreaBy: stations.turnArea,
    updateArea,
    removeSelected,
    setPathWidth,
    toggleSnap,
    startTimelapse,
    stopTimelapse,
  };
}
