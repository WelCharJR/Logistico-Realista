import { useState } from "react";
import { CARD, pxPerMmFromCard } from "../../domain/parts/calibration.js";

// Encoste um cartão de crédito na tela e ajuste o retângulo até ter o mesmo tamanho.
export default function CalibrationCard({ initial = 6, onSave, onCancel }) {
  const [width, setWidth] = useState(Math.round(CARD.w * initial));
  const height = (width * CARD.h) / CARD.w;
  const ppm = pxPerMmFromCard(width);
  return (
    <div className="log-part-calib">
      <p>
        Encoste um cartão de crédito (ou outro cartão do mesmo tamanho) na tela e ajuste até o retângulo ficar
        exatamente do tamanho dele.
      </p>
      <div className="log-part-card" style={{ width, height }} aria-hidden="true">
        <span>85,60 × 53,98 mm</span>
      </div>
      <div className="log-part-calib-row">
        <button type="button" onClick={() => setWidth((w) => w - 1)} aria-label="Diminuir">−</button>
        <input type="range" min={CARD.w * 2} max={Math.min(CARD.w * 30, 1400)} step={1} value={width} onChange={(e) => setWidth(Number(e.target.value))} aria-label="Largura do cartão na tela" />
        <button type="button" onClick={() => setWidth((w) => w + 1)} aria-label="Aumentar">+</button>
      </div>
      <div className="log-part-calib-row">
        {onCancel && <button type="button" onClick={onCancel}>Cancelar</button>}
        <button type="button" className="primary" disabled={!ppm} onClick={() => onSave(ppm)}>Salvar calibração</button>
      </div>
    </div>
  );
}
