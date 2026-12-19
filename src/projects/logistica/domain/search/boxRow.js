import { COLS, ROWS } from "../constants.js";

// Para onde a câmera olha ao achar uma caixa na estante: a coluna e a prateleira dela (x, y, z no
// hangar). row: até onde vão, para os lados, as caixas da mesma estante com o mesmo material (metros
// a partir da escolhida, no sentido das colunas) e a altura do meio delas; numa tela larga cabem todas.
const PITCH = { col: 0.5, row: 0.52, y0: 0.51 }; // estante de 5,4 m de largura
const same = (a, b) => (a || "").trim().toUpperCase() === (b || "").trim().toUpperCase();

const place = (slot) => {
  const [r, c] = slot.id.split("-");
  return { col: ((Number(c) || 1) - 1 - (COLS - 1) / 2) * PITCH.col, y: PITCH.y0 + (ROWS.length - 1 - Math.max(0, ROWS.indexOf(r))) * PITCH.row };
};

export function boxAim(kanban, slot) {
  const at = place(slot);
  const others = kanban.slots.filter((s) => s.id === slot.id || (slot.code && same(s.code, slot.code))).map(place);
  const cols = others.map((o) => o.col - at.col);
  const ys = others.map((o) => o.y);
  const angle = ((kanban.rotation || 0) * Math.PI) / 180;
  return {
    x: kanban.x + at.col * Math.cos(angle),
    z: kanban.z - at.col * Math.sin(angle),
    y: at.y,
    angle,
    row: { from: Math.min(...cols), to: Math.max(...cols), y: (Math.min(...ys) + Math.max(...ys)) / 2 },
  };
}
