import { useEffect, useRef, useState } from "react";
import { canConfirm, cancelMove, commitMove, nudgeMove, placeAt, rotateMove, startMove } from "../domain/hangar/tapMove.js";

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
    tapMoveRef.current = { active: true, onFloor: (point) => stateRef.current && update(placeAt(stateRef.current, point, layoutRef.current)) };
    update(s);
  };
  const rotate = () => stateRef.current && update(rotateMove(stateRef.current, layoutRef.current));
  const nudge = (dir) => stateRef.current && update(nudgeMove(stateRef.current, dir, cameraAngleRef.current(), layoutRef.current));
  const confirm = () => {
    const s = stateRef.current;
    if (!canConfirm(s)) return;
    finish({ id: s.id, kind: s.kind, ...s.pose });
    setLayout((prev) => commitMove(prev, s));
    setNotice("Posição salva.");
  };
  const cancel = () => stateRef.current && finish(cancelMove(stateRef.current));

  // trocou para Ver, saiu do hangar ou a tela virou PC no meio: cancela sem deixar fantasma
  useEffect(() => {
    if (!enabled && stateRef.current) cancel();
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, start, rotate, nudge, confirm, cancel, refs: { tapMoveRef, movePreviewRef, cameraAngleRef } };
}
