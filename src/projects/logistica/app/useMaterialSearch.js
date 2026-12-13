import { useEffect, useMemo, useRef, useState } from "react";
import { areaName } from "../domain/tools/cabinet.js";
import { COLS, ROWS } from "../domain/constants.js";
import { factoryMatches, factoryPescadorMatches, factoryRoomMatches, factoryToolMatches } from "../domain/search/searchFactory.js";
import { focusView } from "../domain/mobile/focus.js";
import { loadMemory, pushRecent, saveMemory, toggleFav as toggleFavCode } from "../domain/search/searchMemory.js";
import { groupResults, slotStatus } from "../domain/stock/stock.js";

// Busca de material na fábrica inteira: resultados, código escolhido, raio-X da cena, recentes e favoritos.
// activeId: hangar onde você está (os resultados dele vêm primeiro; null = pátio). Resultado de
// outro hangar chama onOtherHangar({ buildingId, kanbanId, slotId, code }) (entrar e achar a caixa).
// Pinos, raio-X e rota usam só os do hangar atual (localResults/localGroups).
// pickRef/arriveRef/active: caixa pedida antes de entrar (achada quando a tela aparece, depois da chegada).
// pickTick: muda quando a caixa pedida é deste mesmo hangar (fila de reposição): acha na hora.
// onToolHere({ cabinetId, drawerId, toolId }): ferramenta escolhida neste hangar (abre a gaveta).
// onPescadorHere({ pescadorId, boxId, cellId }): caixinha de armário pescador neste hangar (abre a caixa).
// onRoomHere({ roomId }): sala deste hangar (seleciona e leva a câmera até ela).
// onBitHere({ brocarioId, holeId }): broca de um brocário deste hangar (seleciona e marca o furo).
export function useMaterialSearch({ factory, activeId = null, onOtherHangar, active = false, pickRef, pickTick = 0, openKanbanRef = null, arriveRef, layout, setSelected, setSelectedSlotId, setFocusedSlotId, setNotice, focusRef, openSlotRef, onToolHere, onPescadorHere, onRoomHere, onBitHere }) {
  const bitHere = onBitHere || ((pick) => setSelected?.(pick.brocarioId)); // broca: o brocário, com o furo marcado
  const [query, setQuery] = useState("");
  // Material escolhido na lista da busca: a busca passa a ser exata (só esse código), e não as
  // sugestões parecidas que apareciam enquanto digitava.
  const [pickedCode, setPickedCode] = useState(null);
  const changeQuery = (value) => {
    setQuery(value);
    setPickedCode(null);
  };
  const exact = pickedCode && query.trim().toUpperCase() === pickedCode.toUpperCase();
  // Busca agrupada por kanban, com a situação do estoque (cheio, acabando, acabou, sem informação),
  // e por hangar na ordem dos resultados (o atual primeiro). Só recalcula quando algo muda.
  const exactCode = exact ? pickedCode : null;
  const { searchResults, localResults, searchGroups, localGroups } = useMemo(() => {
    const results = factoryMatches(factory, query, { exactCode, firstId: activeId });
    const rank = new Map();
    results.forEach((r) => rank.has(r.buildingId) || rank.set(r.buildingId, rank.size));
    const groups = groupResults(results).sort((a, b) => rank.get(a.buildingId) - rank.get(b.buildingId));
    const here = (r) => r.buildingId === activeId;
    return { searchResults: results, localResults: results.filter(here), searchGroups: groups, localGroups: groups.filter(here) };
  }, [factory, query, exactCode, activeId]);
  // Ferramentas dos gaveteiros (mesmas regras; o hangar atual primeiro).
  const toolResults = useMemo(() => factoryToolMatches(factory, query, { exactCode, firstId: activeId }), [factory, query, exactCode, activeId]);
  // Caixinhas dos armários pescador (mesmas regras; caixinha só com nome entra na busca por texto).
  const pescadorResults = useMemo(() => factoryPescadorMatches(factory, query, { exactCode, firstId: activeId }), [factory, query, exactCode, activeId]);
  const roomResults = useMemo(() => factoryRoomMatches(factory, query, { exactCode, firstId: activeId }), [factory, query, exactCode, activeId]);
  // Raio-X da busca: kanbans e caixas com o material (a cena deixa o resto translúcido).
  const xrayKey = localResults.map((r) => r.kanban.id + "|" + r.slot.id + ":" + slotStatus(r.slot).status).sort().join(",");
  const xrayRef = useRef(null);
  if ((xrayRef.current?.key || "") !== xrayKey)
    xrayRef.current = xrayKey
      ? { key: xrayKey, kanbans: new Set(localResults.map((r) => r.kanban.id)), slots: new Map(localResults.map((r) => [r.kanban.id + "|" + r.slot.id, slotStatus(r.slot).status])) }
      : null;
  // Buscas recentes e favoritos (no navegador).
  const [searchMemory, setSearchMemory] = useState(loadMemory);
  useEffect(() => saveMemory(searchMemory), [searchMemory]);
  const toggleFav = (code) => setSearchMemory((m) => ({ ...m, favs: toggleFavCode(m.favs, code) }));

  const pickResult = (kanban, slot, buildingId = activeId) => {
    document.activeElement?.blur?.();
    if (query.trim()) setSearchMemory((m) => ({ ...m, recent: pushRecent(m.recent, slot.code || query) }));
    // noutro hangar (ou no pátio): entra nele; a caixa é achada lá dentro
    if (buildingId !== activeId || !activeId) return onOtherHangar?.({ buildingId, kanbanId: kanban.id, slotId: slot.id, code: slot.code });
    // a busca fica só com o material escolhido (raio-X e pinos param de marcar os parecidos)
    if (slot.code) {
      setQuery(slot.code);
      setPickedCode(slot.code);
    }
    // Voa até a estante e abre a caixa no 3D; a janela do kanban fica no botão "Ampliar e ver caixas".
    setSelected(kanban.id);
    setSelectedSlotId(slot.id);
    setFocusedSlotId(slot.id);
    openSlotRef.current = { kanbanId: kanban.id, slotId: slot.id };
    // Mira na prateleira da caixa e chega perto, olhando de cima para dentro dela.
    const row = Math.max(0, ROWS.indexOf(slot.id.split("-")[0]));
    const shelfY = 0.51 + (ROWS.length - 1 - row) * 0.52;
    // Centraliza na coluna da caixa (a estante tem 5,4 m de largura).
    const rotation = (kanban.rotation || 0) * Math.PI / 180;
    const column = Number(slot.id.split("-")[1]) || 1;
    const offset = (column - 1 - (COLS - 1) / 2) * 0.5;
    focusRef.current(kanban.x + offset * Math.cos(rotation), kanban.z - offset * Math.sin(rotation), 5.5, rotation, shelfY);
    setNotice(slot.code + " · " + kanban.id + " · caixa " + slot.id);
  };
  const pickTool = ({ buildingId, cabinet, drawer, tool }) => {
    document.activeElement?.blur?.();
    // broca do brocário: seleciona o brocário (a câmera chega perto e a tampa abre) com o furo marcado
    const pick = tool.bit ? { buildingId, brocarioId: cabinet.id, holeId: tool.id, code: tool.code } : { buildingId, cabinetId: cabinet.id, drawerId: drawer.id, toolId: tool.id, code: tool.code };
    if (query.trim()) setSearchMemory((m) => ({ ...m, recent: pushRecent(m.recent, tool.bit ? query.trim() : tool.code || query) }));
    if (buildingId !== activeId || !activeId) return onOtherHangar?.(pick);
    (tool.bit ? bitHere : onToolHere)?.(pick);
    setNotice((tool.code || tool.id) + " · " + cabinet.id + (tool.bit ? " · furo " + drawer.id : " · " + areaName(drawer.id).toLowerCase()));
  };
  const pickPescador = ({ buildingId, pescador, box, cell }) => {
    document.activeElement?.blur?.();
    const pick = { buildingId, pescadorId: pescador.id, boxId: box.id, cellId: cell.id, code: cell.code };
    if (query.trim()) setSearchMemory((m) => ({ ...m, recent: pushRecent(m.recent, cell.code || cell.name || query) }));
    if (buildingId !== activeId || !activeId) return onOtherHangar?.(pick);
    onPescadorHere?.(pick);
    setNotice((cell.code || cell.name) + " · " + pescador.id + " · Caixa " + box.id + " · " + cell.id);
  };
  const pickRoom = ({ buildingId, room }) => {
    document.activeElement?.blur?.();
    const pick = { buildingId, roomId: room.id };
    if (buildingId !== activeId || !activeId) return onOtherHangar?.(pick);
    onRoomHere?.(pick);
    setNotice(room.name + " · " + room.id);
  };
  // Caixa pedida antes de entrar neste hangar (busca no pátio, noutro hangar ou na gaveta): quando a
  // tela aparece, voa até ela. Com a chegada pelo portão ainda pendente, voa no lugar da vista padrão.
  useEffect(() => {
    const pick = pickRef?.current;
    if (!active || !pick || pick.buildingId !== activeId) return;
    pickRef.current = null;
    if (pick.cabinetId || pick.pescadorId || pick.roomId || pick.brocarioId) {
      const go = () => (pick.roomId ? onRoomHere : pick.pescadorId ? onPescadorHere : pick.brocarioId ? bitHere : onToolHere)?.(pick);
      if (arriveRef?.current) arriveRef.current = { ...arriveRef.current, onArrive: go };
      else go();
      return;
    }
    const kanban = layout.kanbans.find((k) => k.id === pick.kanbanId);
    const slot = kanban?.slots.find((s) => s.id === pick.slotId);
    if (!slot) return;
    // da fila de reposição (pick.open): além de achar, abre a janela do kanban na caixa
    const go = () => (pickResult(kanban, slot), pick.open && openKanbanRef?.current?.(kanban.id, slot.id));
    if (arriveRef?.current) arriveRef.current = { ...arriveRef.current, onArrive: go };
    else go();
  }, [active, pickTick]); // eslint-disable-line react-hooks/exhaustive-deps
  // Seleciona pela lista e leva a câmera até o item.
  const pickFromList = (id) => {
    setSelected(id);
    const kanban = layout.kanbans.find((k) => k.id === id);
    const furniture = !kanban && [...(layout.pescadores || []), ...(layout.cabinets || []), ...(layout.brocarios || []), ...(layout.rooms || [])].some((p) => p.id === id) && focusView(layout, id);
    if (furniture) return focusRef.current(furniture.x, furniture.z, furniture.radius, furniture.angle, furniture.y);
    const shape = layout.areas.find((a) => a.id === id) || layout.paths.find((p) => p.id === id);
    if (kanban) {
      setSelectedSlotId(kanban.slots.find((s) => s.code)?.id || null);
      focusRef.current(kanban.x, kanban.z, 24, 0.63);
      setNotice(kanban.name + " · dois cliques na estante para aproximar");
    } else if (shape?.points.length) {
      const cx = shape.points.reduce((sum, p) => sum + p.x, 0) / shape.points.length;
      const cz = shape.points.reduce((sum, p) => sum + p.z, 0) / shape.points.length;
      focusRef.current(cx, cz, 30, 0.63);
    }
  };

  return { toolResults, pickTool, pescadorResults, pickPescador, roomResults, pickRoom, query, changeQuery, pickedCode, searchResults, searchGroups, localResults, localGroups, xrayRef, searchMemory, toggleFav, pickResult, pickFromList };
}
