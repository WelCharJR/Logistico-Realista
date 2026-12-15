import { emptyCabinet } from "../tools/cabinet.js";
import { stampsOf } from "../tools/rivetSets.js";

const DAY = 864e5;
const ago = (now, days) => new Date(now - days * DAY).toISOString();
const pad = (n) => String(n).padStart(4, "0");

function fill(drawer, count, type, size, codePrefix, name, { now, outAt = -1, codeOffset = 0 } = {}) {
  drawer.tools = Array.from({ length: count }, (_, i) => ({
    id: `${drawer.id}-${String(i + 1).padStart(2, "0")}`,
    type,
    size,
    code: `${codePrefix}-${pad(codeOffset + Number(drawer.id) * 20 + i + 1)}`,
    name: `${name} ${i + 1}`,
    out: i === outAt ? { who: "J. Silva", since: ago(now, 2) } : null,
  }));
}

export function exampleCabinets(now = Date.now()) {
  return [
    emptyCabinet("G-01", "Gaveteiro linha 3", -0.65, 0),
    emptyCabinet("G-02", "Gaveteiro linha 5", 0.65, 0),
  ].map((cabinet) => {
    cabinet.drawers.forEach((drawer, index) => {
      if (drawer.depth === "rasa") {
        fill(drawer, 10, "parafusadeira", "compacta", "FER", "Parafusadeira compacta", { now, outAt: index === 0 ? 0 : -1, codeOffset: cabinet.id === "G-02" ? 1000 : 0 });
      } else if (cabinet.id === "G-01" && drawer.id === "6") {
        fill(drawer, 5, "furadeira", "grande", "FER", "Furadeira", { now, codeOffset: cabinet.id === "G-02" ? 1000 : 0 });
        drawer.tools[0] = {
          ...drawer.tools[0], type: "torquimetro", size: "unica", code: "TQ-0001", name: "Torquímetro 20–100 Nm",
          calibratedAt: ago(now, 170), calibrationDays: 180,
        };
        drawer.tools[1] = {
          ...drawer.tools[1], type: "torquimetro", size: "unica", code: "TQ-0002", name: "Torquímetro 10–60 Nm",
          calibratedAt: ago(now, 30), calibrationDays: 180,
        };
      } else if (cabinet.id === "G-02" && drawer.id === "6") {
        fill(drawer, 6, "martelete-rebite", "3x", "FER", "Martelete de rebite 3X", { now, codeOffset: 1000 });
      } else if (cabinet.id === "G-02" && drawer.id === "7") {
        fill(drawer, 4, "caixa-estampos", "unica", "EST", "Caixa de estampos .401", { now });
        // uma caixa incompleta: o recorte vazio na espuma mostra o estampo que falta
        drawer.tools[1].stamps = stampsOf({}).map((x) => (x.id === "3" ? { ...x, s: "falta" } : x.id === "5" ? { ...x, s: "quebrado" } : x));
      } else if (cabinet.id === "G-01" && drawer.id === "7") {
        // squeezers (rebitadeira de compressão) e as caixas de sets deles
        fill(drawer, 5, "squeezer", "unica", "SQZ", "Squeezer pneumático", { now });
        for (const i of [3, 4]) drawer.tools[i] = { ...drawer.tools[i], type: "caixa-squeezer", code: "SET-" + pad(140 + i), name: `Caixa de sets do squeezer ${i - 2}` };
      } else {
        fill(drawer, 6, "martelete", "grande", "FER", "Martelete", { now, codeOffset: cabinet.id === "G-02" ? 1000 : 0 });
      }
    });
    return cabinet;
  });
}
