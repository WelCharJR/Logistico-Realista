import { useEffect, useRef, useState } from "react";
import { canConfirm, cancelMove, commitMove, createdCancel, dragTo, revalidateMove, rotateMove, startMove } from "../domain/hangar/tapMove.js";

// Mover estilo Sims (celular, modo Editar): o móvel sobe, você arrasta com o dedo, gira e confirma.
// Liga a lógica pura (domain/hangar/tapMove) à cena: a prévia vai por previewRef; só o ✓ grava
// (um passo do desfazer, pelo setLayout guardado da nuvem). Móvel recém-criado pelo "+": ✕ apaga.
// tapMoveRef.current.resync(): a cena foi refeita no meio (kanban novo) e mostra a prévia de novo.
// enabled: Editar + tela ativa; se deixar de valer no meio, cancela.
export function useTapMove({ layout, setLayout, setNotice, enabled, previewRef, tapMoveRef }) {
  const [state, setState] = useState(null);
  const [pending, setPending] = useState(null); // { id, isNew }: espera o móvel aparecer no layout
  const layoutRef = useRef(layout);
  layoutRef.current = layout;
  const stateRef = useRef(state);
  stateRef.current = state;

  const update = (next) => {
    stateRef.current = next;
    setState(next);
    if (next) previewRef.current?.show({ ...next, pose: next.pose || { ...next.origin } });
  };
  const finish = (restore) => {
    previewRef.current?.clear(restore);
    stateRef.current = null;
    setState(null);
  };
  if (tapMoveRef) tapMoveRef.current = { resync: () => stateRef.current && update(stateRef.current) };
  const start = (id, opts = {}) => {
    const s = startMove(layoutRef.current, id, opts);
    if (s) update(s);
    else setPending({ id, ...opts }); // acabou de ser criado: o layout ainda não tem
  };
  useEffect(() => {
    if (!pending) return;
    const s = startMove(layout, pending.id, pending);
    if (!s) return;
    setPending(null);
    update(s);
  }, [layout, pending]); // eslint-disable-line react-hooks/exhaustive-deps

  // pegar: guarda a distância entre o dedo e o móvel, para ele andar junto sem pular para o dedo
  const grab = useRef({ dx: 0, dz: 0 });
  const dragStart = (point) => {
    const s = stateRef.current;
    const at = s && (s.pose || s.origin);
    grab.current = at && point ? { dx: at.x - point.x, dz: at.z - point.z } : { dx: 0, dz: 0 };
  };
  const drag = (point) => stateRef.current && update(dragTo(stateRef.current, { x: point.x + grab.current.dx, z: point.z + grab.current.dz }, layoutRef.current));
  const rotate = () => stateRef.current && update(rotateMove(stateRef.current, layoutRef.current));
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
  const cancel = () => {
    const s = stateRef.current;
    if (!s) return;
    finish(cancelMove(s, layoutRef.current));
    if (s.isNew) setLayout((l) => createdCancel(l, s));
  };

  // o layout mudou no meio (outro editor, kanban novo): recalcula; se o móvel sumiu, encerra
  useEffect(() => {
    if (!stateRef.current) return;
    const fresh = revalidateMove(stateRef.current, layout);
    if (!fresh) removed();
    else if (fresh !== stateRef.current) update(fresh);
  }, [layout]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!enabled && stateRef.current) cancel();
  }, [enabled]); // eslint-disable-line react-hooks/exhaustive-deps

  return { state, start, dragStart, drag, rotate, confirm, cancel };
}
