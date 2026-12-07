import * as THREE from "three";
import { M, X, beam, box, put, spot, tube, v3 } from "./kit.js";

// Estação de montagem: gabaritos e entorno (berço, pórtico, moldura, plataforma, bancada, carrinho).

// ---------------- gabaritos e entorno ----------------

// Berço: base + duas sapatas inclinadas que abraçam a fuselagem.
export function cradle(g, x, axisY, r, width = 0.35) {
  const baseY = Math.max(0.25, axisY - r - 0.35);
  box(g, width, baseY, r * 2.1, x, baseY / 2, 0, M.jig);
  for (const side of [-1, 1]) {
    const a = v3(x, baseY, side * r * 0.95),
      b = v3(x, axisY - r * 0.55, side * r * 0.85);
    beam(g, a, b, width * 0.8, 0.14, M.jig, X);
    box(g, width * 0.9, 0.08, 0.3, x, axisY - r * 0.9, side * r * 0.42, M.pad);
  }
}
// Pórtico: duas colunas e uma travessa por cima, com sapatas amarelas tocando a peça.
export function portal(g, x, halfWidth, height, depth = 0.3, touchY = null) {
  for (const side of [-1, 1])
    box(g, depth, height, 0.3, x, height / 2, side * halfWidth, M.jig);
  box(g, depth + 0.05, 0.32, halfWidth * 2 + 0.3, x, height + 0.16, 0, M.jig);
  if (touchY !== null) {
    tube(g, v3(x, height, 0), v3(x, touchY + 0.12, 0), 0.06, M.steel);
    box(g, 0.3, 0.08, 0.3, x, touchY + 0.08, 0, M.pad);
  }
}
// Moldura vertical (gabarito de asa/deriva): colunas, vigas de cima e de baixo, garras.
export function frameJig(g, x0, x1, yLow, yHigh, zOffset, columns = 4) {
  for (let i = 0; i <= columns; i++) {
    const x = x0 + ((x1 - x0) * i) / columns;
    for (const side of [-1, 1])
      box(
        g,
        0.28,
        yHigh + 0.4,
        0.28,
        x,
        (yHigh + 0.4) / 2,
        side * zOffset,
        M.jig,
      );
    // garras no bordo de ataque (embaixo) e no de fuga (em cima)
    for (const y of [yLow, yHigh])
      for (const side of [-1, 1])
        box(g, 0.18, 0.18, zOffset * 0.6, x, y, side * zOffset * 0.55, M.pad);
  }
  for (const side of [-1, 1]) {
    box(
      g,
      x1 - x0 + 0.3,
      0.26,
      0.26,
      (x0 + x1) / 2,
      yHigh + 0.4,
      side * zOffset,
      M.jig,
    );
    box(
      g,
      x1 - x0 + 0.3,
      0.22,
      0.26,
      (x0 + x1) / 2,
      0.11,
      side * zOffset,
      M.jig,
    );
  }
}
// Plataforma de trabalho com guarda-corpo e escada numa ponta.
export function platform(g, x0, x1, z, depth, height) {
  const len = x1 - x0,
    cx = (x0 + x1) / 2,
    zOut = z + (Math.sign(z || 1) * depth) / 2;
  box(g, len, 0.08, depth, cx, height, z, M.deck);
  // lugares de trabalho no deck, voltados para a peça (z = 0)
  const inward = -Math.sign(z || 1);
  for (const t of [0.3, 0.7])
    spot(g, x0 + len * t, height + 0.04, z + inward * depth * 0.12, 0, inward);
  for (const x of [x0 + 0.1, x1 - 0.1])
    for (const dz of [-depth / 2 + 0.08, depth / 2 - 0.08])
      box(g, 0.08, height, 0.08, x, height / 2, z + dz, M.steel);
  // guarda-corpo do lado de fora
  box(g, len, 0.05, 0.05, cx, height + 1.0, zOut, M.pad);
  box(g, len, 0.04, 0.04, cx, height + 0.55, zOut, M.pad);
  for (let x = x0 + 0.1; x <= x1; x += 1.2)
    box(g, 0.05, 1.0, 0.05, x, height + 0.5, zOut, M.pad);
  // escada
  const steps = Math.max(2, Math.round(height / 0.22));
  for (let i = 0; i < steps; i++) {
    const y = (height * (i + 1)) / (steps + 1);
    box(
      g,
      0.28,
      0.05,
      depth * 0.8,
      x1 + 0.2 + (steps - i) * 0.26,
      y,
      z,
      M.steel,
    );
  }
  box(
    g,
    steps * 0.26 + 0.3,
    0.06,
    0.06,
    x1 + 0.2 + (steps * 0.26) / 2,
    height / 2 + 0.5,
    z + depth * 0.42,
    M.pad,
  );
}
export function bench(g, x, z, rotation = 0) {
  const b = new THREE.Group();
  box(b, 1.8, 0.06, 0.7, 0, 0.9, 0, M.deck);
  for (const dx of [-0.82, 0.82])
    for (const dz of [-0.28, 0.28])
      box(b, 0.06, 0.9, 0.06, dx, 0.45, dz, M.steel);
  box(b, 1.7, 0.04, 0.6, 0, 0.25, 0, M.steel);
  box(b, 0.35, 0.18, 0.25, -0.5, 1.02, 0, M.red); // maleta
  b.position.set(x, 0, z);
  b.rotation.y = rotation;
  g.add(b);
  // operador do lado de fora da bancada, olhando para ela (e para a peça)
  const out = Math.sign(z || 1);
  spot(g, x, 0, z + out * 0.75, 0, -out, "bench");
}
export function toolCart(g, x, z) {
  const c = new THREE.Group();
  box(c, 0.8, 0.85, 0.5, 0, 0.55, 0, M.red);
  for (let i = 0; i < 4; i++)
    box(c, 0.74, 0.02, 0.46, 0, 0.3 + i * 0.2, 0.26, M.dark); // gavetas
  for (const dx of [-0.32, 0.32])
    for (const dz of [-0.18, 0.18])
      put(c, new THREE.CylinderGeometry(0.06, 0.06, 0.05, 10), M.rubber, {
        position: v3(dx, 0.06, dz),
        quaternion: new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2),
      });
  c.position.set(x, 0, z);
  g.add(c);
}
