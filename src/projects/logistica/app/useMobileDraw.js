import { useEffect, useRef, useState } from "react";

// Desenhar no celular (modo Editar): estação pronta (o contorno segue o centro da tela; ✓ coloca)
// ou desenho livre (cada toque no chão é um ponto) de área ou caminho.
// stage: null | "choose" (folha das estações) | "preset" | "free". kind: "area" | "path".
export function useMobileDraw(h) {
  const { drawing, refs } = h;
  const [draw, setDraw] = useState(null); // { kind, stage }
  const lastGhost = useRef(null);
  const start = (kind) => {
    drawing.chooseTool(kind);
    setDraw({ kind, stage: kind === "area" ? "choose" : "free" });
  };
  const choose = (preset) => {
    drawing.setAreaPreset(preset ? { angle: drawing.areaPreset?.angle || 0, ...preset } : null);
    drawing.draftRef.current = [];
    drawing.setDraft([]);
    setDraw({ kind: "area", stage: preset ? "preset" : "free" });
  };
  const end = () => {
    refs.drawRef.current?.hideGhost();
    drawing.setAreaPreset(null);
    drawing.chooseTool("select");
    setDraw(null);
  };
  const finish = () => {
    drawing.finishDrawing();
    end();
  };
  const place = () => {
    if (lastGhost.current) drawing.presetRef.current?.onPlace?.(lastGhost.current);
    end();
  };
  // estação pronta: o contorno acompanha o centro da tela (arrastar a cena posiciona)
  useEffect(() => {
    if (draw?.stage !== "preset") return;
    let raf = 0;
    const tick = () => {
      const t = refs.rigRef.current?.controls.target;
      if (t) lastGhost.current = refs.drawRef.current?.ghostAt({ x: t.x, z: t.z }) || null;
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [draw?.stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const onTap = (hit) => draw?.stage === "free" && hit?.floor && refs.drawRef.current?.addPoint(hit.floor);
  const points = drawing.draft.length;
  const canFinish = draw?.kind === "path" ? points >= 2 : points >= 3;
  return { draw, start, choose, end, finish, place, onTap, canFinish, points };
}
