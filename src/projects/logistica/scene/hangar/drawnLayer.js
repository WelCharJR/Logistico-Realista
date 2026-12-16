import * as THREE from "three";
import { disposeTree } from "../core/theme.js";
import { buildAreaMesh, buildPath } from "./buildDrawn.js";
import { buildAreaDecor } from "./buildAreaDecor.js";
import { buildStationModel, createTimelapse } from "./buildStation.js";
import { applyPose, buildWorkers, workerPose } from "./buildWorkers.js";
import { buildSupply } from "./buildSupply.js";
import { buildFlow } from "./buildFlow.js";
import { buildAreaMarks } from "./areaMarks.js";
import { itemsInArea } from "../../domain/hangar/areaMembers.js";
import { halfOf } from "../../domain/hangar/placement.js";
import { stageChangePhases, sweepProgress, timelapsePhases } from "../motion/stageSweep.js";
import { AREA_TYPES, sanitizeArea } from "../../domain/hangar/stationLayout.js";
import { flowLinks, stationState, supplyLinks } from "../../domain/stations/stationStatus.js";
import { areaStations, areaSummary, findStation, stationArea } from "../../domain/stations/stations.js";

// Estação pedida pelo id dela ou, se vier o id de uma área, a primeira estação da área.
function stationFor(layout, id) {
  const hit = findStation(layout, id);
  if (hit) return hit;
  const area = layout.areas.find((a) => a.id === id);
  const station = area && areaStations(area)[0];
  return station ? { area, station } : null;
}

// Áreas e caminhos desenhados, varreduras de etapa, setas do fluxo e linhas de abastecimento.
// initial: false não desenha nada na criação (quem cria chama sync depois, por partes).
export function createDrawnLayer(stage, { layoutRef, timelapseRef, selectedRef }, { initial = true } = {}) {
  const { scene, kanbanMeshes, reducedMotion, drawnById, drawnMeshes } = stage;
  // Áreas e caminhos: cada um é refeito só quando os próprios dados mudam.
  // Área = piso colorido + faixa zebrada/nome/andon ("area:<id>"); cada estação dela (gabarito,
  // peça e operadores) é um grupo à parte ("station:<id>"): clicar no piso seleciona a área e
  // clicar na peça seleciona a estação.
  const blinking = new Set(); // luzes do andon que piscam (amarela/vermelha)
  const workers = new Set(); // operadores nas estações (animados no draw)
  let flow = null,
    flowKey = "";
  const removeDrawn = (id) => {
    const entry = drawnById.get(id);
    if (!entry) return;
    entry.root.traverse((o) => {
      blinking.delete(o);
      workers.delete(o);
    });
    scene.remove(entry.root);
    disposeTree(entry.root);
    drawnMeshes.splice(drawnMeshes.indexOf(entry.root), 1);
    drawnById.delete(id);
  };
  const putDrawn = (id, key, build) => {
    const current = drawnById.get(id);
    if (current && current.key === key) return;
    removeDrawn(id);
    const root = build();
    if (!root) return;
    root.traverse((o) => {
      if (o.userData.blink) blinking.add(o);
      if (o.userData.worker) workers.add(o);
    });
    scene.add(root);
    drawnMeshes.push(root);
    drawnById.set(id, { key, root });
  };
  // Varreduras da peça (plano de corte): o timelapse pedido pelo app (timelapseRef: { id, ms,
  // onTick, onDone }) e a troca curta de etapa quando o progresso cruza 34% ou 80%. Enquanto
  // varre, o modelo de verdade some e entra o modelo cortado; no fim, volta o de verdade.
  const sweeps = new Map(); // id da estação -> { model, phases, start, request?, lastTick }
  const stationRoot = (id) => drawnById.get("station:" + id)?.root;
  const stationOf = (root) => root?.children.find((c) => c.userData.station);
  const endSweep = (id, finished) => {
    const sweep = sweeps.get(id);
    if (!sweep) return;
    scene.remove(sweep.model.group);
    sweep.model.dispose();
    const station = stationOf(stationRoot(id));
    if (station) station.visible = true;
    sweeps.delete(id);
    if (finished) sweep.request?.onDone?.();
  };
  const startSweep = (area, phases, request = null) => {
    endSweep(area.id, false);
    const model = phases.length ? createTimelapse(area) : null;
    if (!model) return false;
    scene.add(model.group);
    sweeps.set(area.id, { model, phases, start: performance.now(), request, lastTick: 0 });
    return true;
  };
  let timelapseRequest = null,
    timelapseId = null; // estação do timelapse
  const updateSweeps = (time) => {
    const request = timelapseRef?.current || null;
    if (request !== timelapseRequest) {
      if (timelapseRequest && sweeps.get(timelapseId)?.request === timelapseRequest) endSweep(timelapseId, false);
      timelapseRequest = request;
      const hit = request && stationFor(layoutRef.current, request.id);
      const virtual = hit && stationArea(hit.area, hit.station);
      timelapseId = hit ? hit.station.id : null;
      if (request && !(virtual && startSweep(virtual, timelapsePhases(sanitizeArea(virtual).stage, { ms: request.ms, reducedMotion }), request))) {
        timelapseRef.current = timelapseRequest = null;
        request.onDone?.();
      }
    }
    sweeps.forEach((sweep, id) => {
      const station = stationOf(stationRoot(id)); // a estação pode ter sido refeita no meio
      if (station) station.visible = false;
      const { progress, done } = sweepProgress(sweep.phases, time - sweep.start);
      sweep.model.setProgress(progress);
      sweep.model.update(time, { reducedMotion });
      if (sweep.request && (time - sweep.lastTick > 100 || done)) {
        sweep.lastTick = time;
        sweep.request.onTick?.(progress);
      }
      if (done) endSweep(id, true);
    });
  };
  const syncDrawn = (areas, paths) => {
    const seen = new Set();
    const { kanbans, pescadores = [] } = layoutRef.current;
    const now = Date.now();
    const virtuals = [];
    areas.forEach((area) => {
      const id = "area:" + area.id;
      seen.add(id);
      const a = sanitizeArea(area);
      const summary = areaSummary(area, kanbans, now, pescadores);
      // refaz a área só se mudar algo que aparece: forma, tipo, nome ou o resumo das estações
      putDrawn(id, JSON.stringify([a.points, a.type, a.name, summary]), () => {
        const root = new THREE.Group();
        root.userData.id = area.id;
        root.userData.kind = "area";
        root.add(buildAreaMesh(area), buildAreaDecor(area, summary));
        return root;
      });
      for (const station of areaStations(area)) {
        const virtual = stationArea(area, station);
        virtuals.push(virtual);
        const sid = "station:" + station.id;
        seen.add(sid);
        const s = sanitizeArea(virtual);
        const state = stationState(virtual, kanbans, now, pescadores);
        const before = stationOf(drawnById.get(sid)?.root)?.userData.station;
        // refaz a estação só se mudar algo que aparece: lugar, peça, etapa, progresso ou andon
        putDrawn(sid, JSON.stringify([s.points, s.type, s.aircraft, s.stage, Math.round(s.progress), state.status]), () => {
          const model = buildStationModel(virtual);
          if (!model) return null;
          const root = new THREE.Group();
          root.userData.id = station.id;
          root.userData.kind = "station";
          root.userData.areaId = area.id;
          root.add(model, buildWorkers(virtual, state.status));
          return root;
        });
        // cruzou de etapa (ex.: esqueleto -> revestimento): varredura curta em vez de trocar seco
        const sameModel = before && before.type === s.type && before.aircraft === s.aircraft;
        if (!reducedMotion && sameModel && before.stage !== s.stage && !sweeps.get(station.id)?.request) startSweep(virtual, stageChangePhases(before.stage, s.stage));
      }
    });
    paths.forEach((path) => {
      if (path.points.length < 2) return;
      const id = "path:" + path.id;
      seen.add(id);
      putDrawn(id, JSON.stringify(path), () => buildPath(path));
    });
    [...drawnById.keys()].filter((id) => !seen.has(id)).forEach(removeDrawn);
    // setas do fluxo da linha (fuselagem/asa/cauda -> montagem final)
    const links = flowLinks(virtuals);
    const key = JSON.stringify([links, links.flatMap((l) => [l.from, l.to]).map((lid) => virtuals.find((x) => x.id === lid)?.points)]);
    if (key !== flowKey) {
      flowKey = key;
      if (flow) {
        scene.remove(flow.group);
        flow.dispose();
      }
      flow = links.length ? buildFlow(virtuals, links, { reducedMotion }) : null;
      if (flow) scene.add(flow.group);
    }
  };
  if (initial) syncDrawn(layoutRef.current.areas, layoutRef.current.paths);
  const drawnRoot = (id) => drawnById.get("area:" + id)?.root;
  // Estação selecionada: linhas de abastecimento dos kanbans até ela. Área selecionada: anéis no
  // chão dos itens dela e as linhas de todas as estações dela.
  let supplies = [];
  let marks = null;
  const showSupply = (id) => {
    supplies.forEach((s) => (scene.remove(s.group), s.dispose()));
    supplies = [];
    if (marks) {
      scene.remove(marks.group);
      marks.dispose();
      marks = null;
    }
    const l = layoutRef.current;
    const hit = id && findStation(l, id);
    if (hit) return lines(hit.area, [hit.station]);
    const area = id && l.areas.find((a) => a.id === id);
    if (!area) return;
    const objOf = (itemId) => [...l.kanbans, ...(l.cabinets || []), ...(l.brocarios || []), ...(l.pescadores || [])].find((o) => o.id === itemId);
    const items = itemsInArea(l, id).map((it) => ({ ...it, ...halfOf(it.kind === "board" ? "cabinet" : it.kind, objOf(it.id)) }));
    if (items.length) {
      marks = buildAreaMarks(items, (AREA_TYPES[area.type] || AREA_TYPES.generic).color);
      scene.add(marks.group);
    }
    lines(area, areaStations(area));
  };
  const lines = (area, stations) => {
    for (const station of stations) {
      const links = supplyLinks(stationArea(area, station), layoutRef.current.kanbans);
      if (!links.length) continue;
      const supply = buildSupply(links, { from: (kid) => kanbanMeshes.get(kid)?.position, to: { x: station.x, z: station.z }, reducedMotion });
      scene.add(supply.group);
      supplies.push(supply);
    }
  };
  showSupply(selectedRef?.current);

  return {
    sync: syncDrawn,
    rootOf: drawnRoot,
    stationOf,
    startSweep,
    // varreduras da peça (timelapse e troca de etapa)
    update: updateSweeps,
    // setas do fluxo e linhas de abastecimento
    updateLines: (time) => {
      flow?.update(time);
      supplies.forEach((s) => s.update(time));
    },
    // operadores trabalhando e andon piscando
    animateStations: (time) => {
      if (workers.size) {
        const t = time / 1000;
        workers.forEach((w) => {
          const data = w.userData.worker;
          const busy = timelapseRequest && sweeps.get(timelapseId)?.request && w.parent?.parent === stationRoot(timelapseId);
          w.visible = busy || data.staffed;
          if (w.visible) applyPose(w, workerPose(busy ? "work" : data.mode, t, data.seed, { reducedMotion }));
        });
      }
      if (blinking.size) {
        // andon piscando devagar (aceso/meio apagado), sem piscar se "reduzir movimento"
        const k = reducedMotion ? 1 : 0.35 + 0.65 * (0.5 + 0.5 * Math.sin((time / 1000) * Math.PI * 1.6));
        blinking.forEach((lamp) => (lamp.material.emissiveIntensity = 1.5 * k));
      }
    },
    showSupply,
    dispose: () => {
      if (flow) flow.dispose();
      supplies.forEach((s) => s.dispose());
      if (marks) marks.dispose();
      [...sweeps.keys()].forEach((id) => endSweep(id, false));
    },
  };
}
