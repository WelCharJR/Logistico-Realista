import { useLayoutEffect, useRef, useState } from "react";
import { CARD, calibrationEdge, clampCardPx, pxPerMmFromCard } from "../../domain/parts/calibration.js";

const fmt = (v) => v.toLocaleString("pt-BR", { minimumFractionDigits: 2 });

// Encoste um cartão de crédito na tela e ajuste o retângulo até a borda bater com a do cartão.
// Em tela estreita (celular) o cartão não cabe deitado: alinha-se a borda menor.
export default function CalibrationCard({ initial = 6, onSave, onCancel }) {
  const ref = useRef(null);
  const [edge, setEdge] = useState(CARD.w);
  const [width, setWidth] = useState(Math.round(CARD.w * initial));
  useLayoutEffect(() => {
    const e = calibrationEdge(ref.current?.clientWidth ?? 1000, initial);
    setEdge(e);
    setWidth(clampCardPx(Math.round(e * initial), e));
  }, [initial]);
  const ppm = pxPerMmFromCard(width, edge);
  const short = edge === CARD.h;
  return (
    <div className="log-part-calib" ref={ref}>
      <p>
        Encoste um cartão de crédito (ou outro do mesmo tamanho) na tela e ajuste até a largura do retângulo ficar igual à
        {short ? " borda menor do cartão (cartão em pé)." : " do cartão deitado."}
      </p>
      <div className="log-part-card" style={{ width, height: Math.min(160, (width * (short ? CARD.w : CARD.h)) / edge) }} aria-hidden="true">
        <span>{fmt(edge)} mm</span>
      </div>
      <div className="log-part-calib-row">
        <button type="button" onClick={() => setWidth((w) => clampCardPx(w - 1, edge))} aria-label="Diminuir">−</button>
        <input type="range" min={Math.round(edge * 2)} max={Math.round(edge * 30)} step={1} value={width} onChange={(e) => setWidth(Number(e.target.value))} aria-label="Largura do cartão na tela" />
        <button type="button" onClick={() => setWidth((w) => clampCardPx(w + 1, edge))} aria-label="Aumentar">+</button>
      </div>
      <div className="log-part-calib-row">
        {onCancel && <button type="button" onClick={onCancel}>Cancelar</button>}
        <button type="button" className="primary" disabled={!ppm} onClick={() => onSave(ppm)}>Salvar calibração</button>
      </div>
    </div>
  );
}
