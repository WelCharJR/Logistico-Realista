import * as THREE from "three";
import { M, beam, box, put, tube, v3 } from "./kit.js";

// Estação de montagem: superfícies sustentadoras (perfil NACA) e fuselagem com cavernas.

// ---------------- superfícies sustentadoras (asa, deriva, estabilizador) ----------------

// Perfil simétrico NACA 00xx: meia espessura em função da corda (0..1).
const naca = (u, t) =>
  5 *
  t *
  (0.2969 * Math.sqrt(u) -
    0.126 * u -
    0.3516 * u * u +
    0.2843 * u ** 3 -
    0.1036 * u ** 4);
const U = Array.from(
  { length: 15 },
  (_, i) => 0.5 - 0.5 * Math.cos((Math.PI * i) / 14),
); // mais pontos no bordo de ataque

// spec: { origin, span (vetor da raiz à ponta, com comprimento), chordDir, thickDir,
//         root: { chord, lead }, tip: { chord, lead }, t (espessura relativa), ribs }
export function lifting(g, spec, stage) {
  const { origin, span, chordDir, thickDir, root, tip, t } = spec;
  const spanLen = span.length();
  const spanDir = span.clone().normalize();
  const at = (s) => ({
    chord: root.chord + (tip.chord - root.chord) * s,
    lead: root.lead + (tip.lead - root.lead) * s,
  });
  const point = (s, u, v) => {
    const { chord, lead } = at(s);
    return origin
      .clone()
      .addScaledVector(spanDir, s * spanLen)
      .addScaledVector(chordDir, lead + u * chord)
      .addScaledVector(thickDir, v * chord);
  };
  const ribCount = spec.ribs || Math.max(4, Math.round(spanLen / 0.75));
  if (stage !== "complete") {
    // Nervuras: contorno do perfil extrudado fininho, a cada ~75 cm.
    for (let i = 0; i <= ribCount; i++) {
      const s = i / ribCount;
      const { chord } = at(s);
      const shape = new THREE.Shape();
      U.forEach((u, k) =>
        k ? shape.lineTo(u * chord, naca(u, t) * chord) : shape.moveTo(0, 0),
      );
      [...U]
        .reverse()
        .forEach((u) => shape.lineTo(u * chord, -naca(u, t) * chord));
      const geo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.035,
        bevelEnabled: false,
        curveSegments: 1,
      });
      const basis = new THREE.Matrix4()
        .makeBasis(chordDir, thickDir, spanDir)
        .setPosition(point(s, 0, 0));
      geo.applyMatrix4(basis);
      put(g, geo, M.primer);
    }
    // Longarinas dianteira e traseira + bordos.
    for (const u of [0.18, 0.68]) {
      const h = naca(u, t) * 1.7;
      const a = point(0, u, 0),
        b = point(1, u, 0);
      beam(g, a, b, 0.05, h * root.chord * 0.9, M.primer, thickDir);
    }
    tube(g, point(0, 0, 0), point(1, 0, 0), 0.03, M.primer);
    tube(g, point(0, 1, 0), point(1, 1, 0), 0.02, M.primer);
  }
  // Revestimento: superfície em grade (spanwise x chordwise).
  const skin = (side, sFrom, sTo, material) => {
    const ns = Math.max(2, Math.round((sTo - sFrom) * 12)),
      positions = [],
      index = [];
    for (let i = 0; i <= ns; i++) {
      const s = sFrom + ((sTo - sFrom) * i) / ns;
      U.forEach((u) => {
        const p = point(s, u, side * naca(u, t));
        positions.push(p.x, p.y, p.z);
      });
    }
    const nu = U.length;
    for (let i = 0; i < ns; i++)
      for (let k = 0; k < nu - 1; k++) {
        const a = i * nu + k,
          b = a + 1,
          c = a + nu,
          d = c + 1;
        index.push(a, c, b, b, c, d);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setIndex(index);
    geo.computeVertexNormals();
    put(g, geo, material);
  };
  if (stage === "skin") {
    // painéis já fixados na metade perto da raiz, dos dois lados (visível de qualquer ângulo)
    skin(-1, 0, 0.55, M.alu);
    skin(1, 0, 0.55, M.alu);
  } else if (stage === "complete") {
    skin(-1, 0, 1, M.paint);
    skin(1, 0, 1, M.paint);
  }
  return { point, at };
}

// ---------------- fuselagem ----------------

// profile(x) -> { r, y } (raio e deslocamento vertical do eixo) para x em [x0, x1]; eixo da fuselagem = +x.
export function fuselage(
  g,
  {
    x0,
    x1,
    axisY,
    profile,
    frameEvery = 0.55,
    stringers = 14,
    floor = false,
    windows = 0,
  },
  stage,
) {
  const frames = Math.max(2, Math.round((x1 - x0) / frameEvery));
  const xs = Array.from(
    { length: frames + 1 },
    (_, i) => x0 + ((x1 - x0) * i) / frames,
  );
  const ring = (x, theta) => {
    const { r, y } = profile(x);
    return v3(x, axisY + y + r * Math.cos(theta), r * Math.sin(theta));
  };
  if (stage !== "complete") {
    // Cavernas (anéis) e longarinas (ao longo do comprimento).
    xs.forEach((x) => {
      const { r, y } = profile(x);
      if (r < 0.05) return;
      const torus = new THREE.TorusGeometry(
        r,
        Math.max(0.025, r * 0.022),
        5,
        28,
      );
      torus.rotateY(Math.PI / 2);
      torus.translate(x, axisY + y, 0);
      put(g, torus, M.primer);
    });
    for (let k = 0; k < stringers; k++) {
      const theta = (Math.PI * 2 * k) / stringers;
      for (let i = 1; i < xs.length; i++)
        tube(g, ring(xs[i - 1], theta), ring(xs[i], theta), 0.02, M.primer, 4);
    }
  }
  if (floor) {
    // Piso de carga do KC-390 (aparece em todas as etapas: dá leitura de "fuselagem de transporte").
    const { r } = profile((x0 + x1) / 2);
    box(
      g,
      x1 - x0 - 0.2,
      0.07,
      r * 1.55,
      (x0 + x1) / 2,
      axisY - r * 0.48,
      0,
      M.dark,
    );
  }
  // Revestimento: superfície de revolução (ou parte dela).
  const skin = (thetaFrom, thetaTo, xFrom, xTo, material) => {
    const nx = Math.max(2, Math.round((xTo - xFrom) / 0.35)),
      nt = Math.max(
        3,
        Math.round(((thetaTo - thetaFrom) / (Math.PI * 2)) * 36),
      );
    const positions = [],
      index = [];
    for (let i = 0; i <= nx; i++) {
      const x = xFrom + ((xTo - xFrom) * i) / nx;
      for (let j = 0; j <= nt; j++) {
        const p = ring(x, thetaFrom + ((thetaTo - thetaFrom) * j) / nt);
        positions.push(p.x, p.y, p.z);
      }
    }
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nt; j++) {
        const a = i * (nt + 1) + j,
          b = a + 1,
          c = a + nt + 1,
          d = c + 1;
        index.push(a, b, c, b, d, c);
      }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(positions, 3),
    );
    geo.setIndex(index);
    geo.computeVertexNormals();
    put(g, geo, material);
  };
  if (stage === "skin") {
    // painéis de baixo e das laterais já fixados (dos dois lados); em cima ainda é estrutura
    skin(Math.PI * 0.42, Math.PI * 1.58, x0, x0 + (x1 - x0) * 0.85, M.alu);
  } else if (stage === "complete") {
    skin(0, Math.PI * 2, x0, x1, M.paint);
    for (let i = 0; i < windows; i++) {
      const x = x0 + ((x1 - x0) * (i + 1)) / (windows + 1);
      const { r, y } = profile(x);
      for (const side of [-1, 1])
        box(
          g,
          0.32,
          0.36,
          0.06,
          x,
          axisY + y + r * 0.25,
          side * r * 0.97,
          M.dark,
        );
    }
  }
  return { ring };
}
