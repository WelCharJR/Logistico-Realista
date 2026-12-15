import * as THREE from "three";
import { FINS, KC390, WINGS, aircraftFuselage } from "./aircraft.js";
import { bench, cradle, frameJig, platform, portal, toolCart } from "./jigs.js";
import { M, X, Y, Z, beam, box, put, spot, tube, v3 } from "./kit.js";
import { lifting } from "./shapes.js";
import { leadingEdgeStation } from "./leadingEdge.js";

// Estação de montagem: o conjunto de cada tipo (fuselagem, asa, cauda, final, gabaritos).
// ---------------- estações por tipo ----------------

function fuselageStation(g, aircraft, stage) {
  if (aircraft === "kc390") {
    const len = 8,
      R = KC390.R,
      axisY = R + 0.9;
    aircraftFuselage(g, aircraft, stage, {
      x0: -len / 2,
      len,
      axisY,
      section: true,
    });
    for (const x of [-len / 2 + 0.8, 0, len / 2 - 0.8]) cradle(g, x, axisY, R);
    for (const x of [-len / 2 - 0.6, len / 2 + 0.6])
      portal(g, x, R + 0.55, axisY + R + 0.7, 0.32, axisY + R);
    platform(g, -len / 2 + 0.3, len / 2 - 1.2, R + 1.4, 1.2, axisY - 0.4);
    bench(g, -1.5, -(R + 1.6), Math.PI);
    toolCart(g, 2.2, -(R + 1.5));
    return;
  }
  const len = 9.6,
    axisY = 1.35;
  aircraftFuselage(g, aircraft, stage, { x0: -len / 2, len, axisY });
  for (const x of [-len / 2 + 1.2, -0.4, len / 2 - 2])
    cradle(g, x, axisY, 0.55, 0.25);
  portal(g, -len / 2 + 2.6, 1.0, 2.6, 0.25, axisY + 0.6);
  platform(g, -len / 2 + 0.6, 1.4, 1.5, 0.9, 0.7);
  toolCart(g, 2.8, -1.5);
}

function wingStation(g, aircraft, stage) {
  const w = WINGS[aircraft];
  const base = aircraft === "kc390" ? 1.0 : 0.8;
  // asa de pé: envergadura em x, corda subindo (bordo de ataque embaixo), espessura em z
  lifting(
    g,
    {
      origin: v3(-w.span / 2, base, 0),
      span: v3(w.span, 0, 0),
      chordDir: Y.clone(),
      thickDir: Z.clone(),
      root: { chord: w.root, lead: 0 },
      tip: { chord: w.tip, lead: w.sweep },
      t: w.t,
    },
    stage,
  );
  const zOff = w.root * w.t * 0.75 + 0.45;
  frameJig(
    g,
    -w.span / 2 - 0.4,
    w.span / 2 + 0.4,
    base - 0.1,
    base + w.root + 0.15,
    zOff,
    aircraft === "kc390" ? 5 : 3,
  );
  platform(
    g,
    -w.span / 2 + 0.5,
    w.span / 2 - 2.2,
    zOff + 1.2,
    1.1,
    aircraft === "kc390" ? base + w.root * 0.45 : 0.8,
  );
  bench(g, 0, -(zOff + 1.4), Math.PI);
  toolCart(g, w.span / 2 - 1, -(zOff + 1.3));
}

function tailStation(g, aircraft, stage) {
  const f = FINS[aircraft];
  const base = aircraft === "kc390" ? 0.9 : 0.6;
  // deriva de pé: altura em y, corda em x (bordo de ataque para -x), espessura em z
  const fin = lifting(
    g,
    {
      origin: v3(-f.root / 2, base, 0),
      span: v3(0, f.height, 0),
      chordDir: X.clone(),
      thickDir: Z.clone(),
      root: { chord: f.root, lead: 0 },
      tip: { chord: f.tip, lead: f.sweep },
      t: f.t,
    },
    stage,
  );
  if (stage === "complete") {
    // estabilizador horizontal: no topo (T) no KC-390, na base no Super Tucano
    const s = f.stab;
    const top = aircraft === "kc390";
    const y = top ? base + f.height : base + 0.05;
    const lead = top ? f.sweep + 0.3 : 0.25;
    for (const side of [-1, 1])
      lifting(
        g,
        {
          origin: v3(-f.root / 2 + lead, y, 0),
          span: v3(0, 0, side * s.span),
          chordDir: X.clone(),
          thickDir: Y.clone(),
          root: { chord: s.root, lead: 0 },
          tip: { chord: s.tip, lead: s.sweep },
          t: 0.1,
          ribs: 4,
        },
        stage,
      );
  }
  const zOff = f.root * f.t * 0.7 + 0.4;
  frameJig(
    g,
    -f.root / 2 - 0.4,
    f.root / 2 + f.sweep + 0.3,
    base - 0.1,
    base + f.height * 0.92,
    zOff,
    2,
  );
  box(g, f.root + 0.6, base, 0.9, 0, base / 2, 0, M.jigDark); // berço da raiz
  platform(
    g,
    -f.root / 2,
    f.root / 2,
    zOff + 1.1,
    1.0,
    Math.max(0.6, base + f.height * 0.35),
  );
  toolCart(g, f.root / 2 + 0.6, -(zOff + 1.2));
  return fin;
}

function finalStation(g, aircraft, stage) {
  const kc = aircraft === "kc390";
  const len = kc ? 33 : 11.4;
  const axisY = kc ? 3.3 : 1.45;
  const x0 = -len / 2;
  // nariz em -x (x0); fuselagem completa
  const f = aircraftFuselage(g, aircraft, stage, { x0, len, axisY });
  const w = WINGS[aircraft];
  // asa: alta no KC-390, baixa no Super Tucano; bordo de ataque para o nariz (-x), corda para trás (+x)
  const wingY = kc ? axisY + KC390.R * 0.82 : axisY - 0.42;
  const wingX = kc ? x0 + len * 0.36 : x0 + len * 0.27;
  for (const side of [-1, 1]) {
    const halfFuse = kc ? KC390.R * 0.6 : 0.4;
    lifting(
      g,
      {
        origin: v3(wingX, wingY, side * halfFuse),
        span: v3(0, kc ? -0.4 : 0.35, side * w.span),
        chordDir: X.clone(),
        thickDir: Y.clone(),
        root: { chord: w.root, lead: 0 },
        tip: { chord: w.tip, lead: w.sweep },
        t: w.t,
        ribs: kc ? 14 : 7,
      },
      stage,
    );
    if (kc) {
      // motores sob a asa
      const nacelle = new THREE.CylinderGeometry(0.95, 0.85, 4.6, 18, 1, false);
      nacelle.rotateZ(Math.PI / 2);
      nacelle.translate(wingX - 1.2, wingY - 1.25, side * 6.6);
      put(g, nacelle, stage === "complete" ? M.paint : M.alu);
      beam(
        g,
        v3(wingX + 0.4, wingY - 0.4, side * 6.6),
        v3(wingX + 0.4, wingY - 0.15, side * 6.6),
        0.3,
        1.4,
        M.dark,
      );
    }
  }
  // empenagem na cauda
  const fin = FINS[aircraft];
  const tailX = x0 + len - fin.root - (kc ? 0.6 : 0.2);
  const tail = f.ring(tailX + fin.root * 0.4, 0);
  lifting(
    g,
    {
      origin: v3(tailX, tail.y - 0.2, 0),
      span: v3(0, fin.height, 0),
      chordDir: X.clone(),
      thickDir: Z.clone(),
      root: { chord: fin.root, lead: 0 },
      tip: { chord: fin.tip, lead: fin.sweep },
      t: fin.t,
    },
    stage,
  );
  const s = fin.stab;
  const stabY = kc ? tail.y - 0.2 + fin.height : tail.y - 0.35;
  const stabX = kc ? tailX + fin.sweep + 0.3 : tailX + 0.1;
  for (const side of [-1, 1])
    lifting(
      g,
      {
        origin: v3(stabX, stabY, 0),
        span: v3(0, 0, side * s.span),
        chordDir: X.clone(),
        thickDir: Y.clone(),
        root: { chord: s.root, lead: 0 },
        tip: { chord: s.tip, lead: s.sweep },
        t: 0.1,
        ribs: 5,
      },
      stage,
    );
  // trem de pouso (rodas) e macacos de apoio
  const wheel = (x, z, r) =>
    put(g, new THREE.CylinderGeometry(r, r, r * 0.6, 16), M.rubber, {
      position: v3(x, r, z),
      quaternion: new THREE.Quaternion().setFromAxisAngle(X, Math.PI / 2),
    });
  if (kc) {
    for (const side of [-1, 1])
      for (const dx of [-0.8, 0.8]) wheel(wingX + 2 + dx, side * 1.9, 0.55);
    wheel(x0 + 3.2, 0, 0.45);
    for (const side of [-1, 1])
      box(g, 4.2, 1.2, 0.9, wingX + 2, 1.2, side * 2.0, M.paint); // carenagem do trem
  } else {
    for (const side of [-1, 1]) {
      wheel(wingX + 0.8, side * 1.6, 0.3);
      tube(
        g,
        v3(wingX + 0.8, 0.3, side * 1.6),
        v3(wingX + 0.8, wingY, side * 1.2),
        0.05,
        M.steel,
      );
    }
    wheel(x0 + 1.4, 0, 0.2);
  }
  // macacos amarelos sob as asas (aeronave em montagem)
  for (const side of [-1, 1]) {
    const jx = wingX + w.root * 0.4,
      jz = side * w.span * 0.55;
    tube(g, v3(jx, 0, jz), v3(jx, wingY - 0.15, jz), kc ? 0.12 : 0.05, M.pad);
    box(g, kc ? 1 : 0.5, 0.15, kc ? 1 : 0.5, jx, 0.07, jz, M.pad);
  }
  // plataformas nas laterais da fuselagem
  const pH = kc ? axisY + 0.4 : 0.6;
  platform(
    g,
    x0 + len * 0.55,
    x0 + len * 0.72,
    (kc ? KC390.R : 0.6) + 1.3,
    1.2,
    pH,
  );
  bench(g, x0 + len * 0.12, kc ? 6 : 2.6, 0);
  toolCart(g, x0 + len * 0.2, kc ? 6.2 : 2.8);
}

function jigsStation(g, aircraft) {
  // depósito: gabaritos vazios guardados em fila (dimensões do KC-390; o Super Tucano usa 0,6x)
  const k = aircraft === "kc390" ? 1 : 0.6;
  const holder = new THREE.Group();
  frameJig(holder, -4.5, 0.5, 0.8, 4.2, 0.55, 3);
  for (const x of [2.4, 3.4, 4.4]) cradle(holder, x, 2.6, 1.7, 0.35);
  portal(holder, 1.2, 1.4, 3.6, 0.3);
  // pilha de travessas e sapatas
  for (let i = 0; i < 4; i++)
    box(
      holder,
      3.2,
      0.22,
      0.26,
      -2,
      0.12 + i * 0.24,
      -2.6 + (i % 2) * 0.05,
      M.jig,
    );
  for (let i = 0; i < 6; i++)
    box(holder, 0.3, 0.1, 0.3, -0.4 + i * 0.4, 0.05, -2.6, M.pad);
  bench(holder, 3.3, -2.6, 0);
  holder.scale.setScalar(k);
  g.add(holder);
  for (const sp of holder.userData.spots || [])
    spot(g, sp.x * k, sp.y * k, sp.z * k, sp.dx, sp.dz, sp.kind);
}

export const BUILDERS = {
  fuselage: fuselageStation,
  wing: wingStation,
  tail: tailStation,
  final: finalStation,
  jigs: jigsStation,
  leading: leadingEdgeStation,
};
