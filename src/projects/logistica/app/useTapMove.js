import { useEffect, useRef, useState } from "react";
import { canConfirm, cancelMove, commitMove, nudgeMove, placeAt, revalidateMove, rotateMove, startMove } from "../domain/hangar/tapMove.js";

// Mover por toque (celular, modo Editar): liga a lógica pura (domain/hangar/tapMove) à cena.
// A cena manda o toque no chão por tapMoveRef e mostra a prévia por movePreviewRef; só o
// "Pronto" grava no layout (um passo do desfazer, pelo setLayout guardado da nuvem).
// enabled: celular + Editar + tela ativa; se deixar de valer no meio, cancela.
export function useTapMove({ layout, setLayout, setNotice, enabled }) {
  const [state, setState] = useState(null);
  const tapMoveRef = useRef({ active: false });
  const movePreviewRef = useRef(null);
  const cameraAngleRef = useRef(() => 0.63);
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const stateRef = useRef(state);
  stateRef.current = state;

  const update = (next) => {
    stateRef.current = next;
    setState(next);
    if (next?.pose) movePreviewRef.current?.show(next);
  };
  const finish = (restore) => {
    movePreviewRef.current?.clear(restore);
    tapMoveRef.current = { active: false };
    stateRef.current = null;
    setState(null);
  };
  const start = (id) => {
    const s = startMove(layoutRef.current, id);
    if (!s) return;
    tapMoveRef.current = {
      active: true,
      onFloor: (point) => stateRef.current && update(placeAt(stateRef.current, point, layoutRef.current)),
      resync: () => stateRef.current && update(stateRef.current), // cena refeita no meio: mostra a prévia de novo
    };
    update(s);
  };
  const rotate = () => stateRef.current && update(rotateMove(stateRef.current, layoutRef.current));
  const nudge = (dir) => stateRef.current && update(nudgeMove(stateRef.current, dir, cameraAngleRef.current(), layoutRef.current));
  const removed = () => {
    finish(null);
    setNotice("Outro editor removeu este móvel.");
  };
  const confirm = () => {
    const s = stateRef.current && revalidateMove(stateRef.current, layoutRef.current);
    if (stateRef.current && !s) return removed();
    if (!canConfirm(s)) return s && update(s);
    finish({ id: s.id, kind: s.kind, ...s.pose });
    // de novo contra o layout da hora da gravação: não grava em cima de algo que chegou agora
    setLayout((prev) => {
      const fresh = revalidateMove(s, prev);
      return fresh && canConfirm(fresh) ? commitMove(prev, fresh) : prev;
    });
    setNotice("Posição salva.");
  };
  const cancel = () => stateRef.current && finish(cancelMove(stateRef.current, layoutRef.current));

  // o layout mudou no meio (outro editor, kanban novo, hangar redimensionado): recalcula o
  // vermelho/verde; se o móvel sumiu, encerra avisando
  useEffect(() => {
    if (!stateRef.current) return;
    const fresh = revalidateMove(stateRef.current, layout);
    if (!fresh) removed();
    else if (fresh !== stateRef.current) update(fresh);
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps

  // trocou para Ver, saiu do hangar ou a tela virou PC no meio: cancela sem deixar fantasma
  useEffect(() => {
    if (!enabled && stateRef.current) cancel();
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, start, rotate, nudge, confirm, cancel, refs: { tapMoveRef, movePreviewRef, cameraAngleRef } };
}
