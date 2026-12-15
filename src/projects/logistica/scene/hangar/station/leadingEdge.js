import * as THREE from "three";
import { M, box, put, spot } from "./kit.js";
import { bench, platform, toolCart } from "./jigs.js";

// Estação de montagem: bordo de ataque (segmento de asa em "D" sobre gabarito horizontal).

// Medidas por aeronave: comprimento (x), corda (z), espessura (y), altura do eixo e espaçamento das nervuras.
const PECA = {
  kc390: { len: 7, corda: 1.1, esp: 0.45, h: 1.2, passo: 0.5, deck: 0.7 },
  tucano: { len: 4.5, corda: 0.6, esp: 0.25, h: 0.95, passo: 0.4, deck: 0.5 },
};

// Contorno em "D" no plano (a = corda a partir do nariz, b = espessura): da longarina (cima) ao nariz e de volta (baixo).
function contornoD(corda, esp, passos = 12) {
  const c = new THREE.Path();
  c.moveTo(corda, esp / 2);
  c.bezierCurveTo(corda * 0.5, esp / 2, 0, esp * 0.55, 0, 0);
  c.bezierCurveTo(0, -esp * 0.55, corda * 0.5, -esp / 2, corda, -esp / 2);
  return c.getPoints(passos);
}

// Nervura em "D" (chapa fechada pela longarina) de pequena espessura em x.
function nervura(g, xc, pts, corda, mat) {
  const s = new THREE.Shape(pts);
  const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false });
  geo.translate(-corda / 2, 0, -0.015); // centraliza a corda em a = 0
  geo.rotateY(Math.PI / 2); // extrusão -> x, corda -> -z
  put(g, geo, mat, { position: new THREE.Vector3(xc, 0, 0) });
}

// Painel curvo (faixa ao longo do contorno) entre x0 e x1.
function painel(g, pts, corda, x0, x1, mat) {
  const pos = [];
  const idx = [];
  pts.forEach((p) => {
    for (const x of [x0, x1]) pos.push(x, p.y, -(p.x - corda / 2));
  });
  for (let i = 0; i < pts.length - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  put(g, geo, mat);
}

export function leadingEdgeStation(g, aircraft, stage) {
  const { len, corda, esp, h, passo, deck } = PECA[aircraft];
  const kc = aircraft === "kc390";
  const pts = contornoD(corda, esp);
  const peca = new THREE.Group();
  peca.position.y = h;
  g.add(peca);

  // nervuras em "D" espaçadas + longarina traseira (alma reta no bordo de fuga da peça)
  const n = Math.round(len / passo);
  for (let i = 0; i <= n; i++) nervura(peca, -len / 2 + (len * i) / n, pts, corda, M.primer);
  box(peca, len, esp, 0.05, 0, 0, -corda / 2, M.primer);
  // revestimento: metade do comprimento fixando; peça inteira pintada na etapa final
  if (stage === "skin") painel(peca, pts, corda, -len / 2, 0, M.alu);
  else if (stage === "complete") painel(peca, pts, corda, -len / 2, len / 2, M.paint);

  // gabarito horizontal: longarinas de base, pernas e berços com presilhas
  const zb = corda / 2 + 0.12;
  const yb = h - esp / 2 - 0.14;
  for (const s of [-1, 1]) {
    box(g, len + 0.4, 0.1, 0.1, 0, 0.12, s * zb, M.jig);
    box(g, len + 0.2, 0.08, 0.1, 0, yb, s * zb, M.jig);
  }
  const berços = kc ? 4 : 3;
  for (let i = 0; i < berços; i++) {
    const x = -len / 2 + 0.4 + ((len - 0.8) * i) / (berços - 1);
    for (const s of [-1, 1]) {
      box(g, 0.14, yb, 0.1, x, yb / 2, s * zb, M.jig);
      box(g, 0.2, 0.06, 0.2, x, yb + 0.07, s * zb * 0.82, M.pad); // sapata
      box(g, 0.2, esp * 0.5, 0.05, x, h + esp * 0.1, s * (corda / 2 + 0.05), M.pad); // presilha
    }
    box(g, 0.12, 0.1, zb * 2, x, 0.12, 0, M.jigDark); // travessa de base
  }

  // plataforma de um lado; bancada e carrinho do outro
  const zp = corda / 2 + (kc ? 1.2 : 0.65);
  const x1 = len / 2 - (kc ? 0.6 : 0.9);
  platform(g, -len / 2 + 0.3, x1, zp, kc ? 1.0 : 0.7, deck);
  const zbn = -(corda / 2 + (kc ? 1.0 : 0.65));
  bench(g, -len * 0.15, zbn, Math.PI);
  toolCart(g, len * 0.3, zbn);
  // operador na ponta da peça (lado da asa), do lado de fora, olhando para ela
  spot(g, len / 2 + 0.5, 0, 0, -1, 0, "bench");
}
