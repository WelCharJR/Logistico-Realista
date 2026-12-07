import * as THREE from "three";
import { M, X, beam, put, v3 } from "./kit.js";
import { fuselage } from "./shapes.js";

// Estação de montagem: perfis das aeronaves (KC-390, Super Tucano), asas e derivas.

// ---------------- aeronaves ----------------

// Perfis de fuselagem (x = 0 no nariz, crescendo para trás; depois centralizamos).
export const KC390 = {
  R: 2.35,
  // fuselagem inteira: nariz arredondado, corpo constante e cauda subindo (rampa de carga)
  full: (len) => (x) => {
    const t = x / len;
    if (t < 0.12)
      return {
        r: 2.35 * Math.sqrt(Math.max(0.02, t / 0.12)) * 0.98 + 0.05,
        y: -0.35 * (1 - t / 0.12),
      };
    if (t < 0.7) return { r: 2.35, y: 0 };
    const k = (t - 0.7) / 0.3;
    return { r: 2.35 * (1 - 0.72 * k), y: 1.25 * k };
  },
};
const TUCANO = {
  // fuselagem fina: capô do motor, cabine (mais larga) e cone de cauda
  full: (len) => (x) => {
    const t = x / len;
    if (t < 0.08) return { r: 0.32 + 0.25 * (t / 0.08), y: 0 };
    if (t < 0.45)
      return {
        r: 0.57 + 0.06 * Math.sin(((t - 0.08) / 0.37) * Math.PI),
        y: 0.02,
      };
    const k = (t - 0.45) / 0.55;
    return { r: 0.57 * (1 - 0.72 * k), y: 0.1 * k };
  },
};

export function aircraftFuselage(
  g,
  aircraft,
  stage,
  { x0, len, axisY, section = false },
) {
  if (aircraft === "kc390") {
    // seção de fuselagem (cilindro) ou fuselagem inteira
    const prof = section
      ? () => ({ r: KC390.R, y: 0 })
      : (x) => KC390.full(len)(x - x0);
    return fuselage(
      g,
      {
        x0,
        x1: x0 + len,
        axisY,
        profile: prof,
        frameEvery: section ? 0.5 : 0.75,
        stringers: section ? 16 : 12,
        floor: true,
        windows: section ? 3 : 8,
      },
      stage,
    );
  }
  const prof = (x) => TUCANO.full(len)(x - x0);
  const f = fuselage(
    g,
    { x0, x1: x0 + len, axisY, profile: prof, frameEvery: 0.4, stringers: 10 },
    stage,
  );
  if (stage === "complete") {
    // cabine em tandem (bolha) + hélice de 5 pás no nariz (x0 = nariz)
    const canopy = new THREE.SphereGeometry(
      1,
      20,
      10,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2,
    );
    canopy.scale(len * 0.17, 0.48, 0.42);
    canopy.translate(x0 + len * 0.3, axisY + 0.48, 0);
    put(g, canopy, M.glass);
    const spinner = new THREE.ConeGeometry(0.22, 0.55, 14);
    spinner.rotateZ(Math.PI / 2);
    spinner.translate(x0 - 0.25, axisY, 0);
    put(g, spinner, M.dark);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const tip = v3(x0 - 0.15, axisY + Math.cos(a) * 1.2, Math.sin(a) * 1.2);
      beam(g, v3(x0 - 0.15, axisY, 0), tip, 0.04, 0.16, M.dark, X);
    }
  }
  return f;
}

// Asa: orientação genérica via vetores. root na raiz, span até a ponta.
export const WINGS = {
  kc390: { span: 15.2, root: 5.4, tip: 2.0, sweep: 1.9, t: 0.13 },
  tucano: { span: 5.3, root: 2.3, tip: 1.25, sweep: 0.35, t: 0.15 },
};
export const FINS = {
  kc390: {
    height: 6.0,
    root: 5.2,
    tip: 3.3,
    sweep: 2.3,
    t: 0.11,
    stab: { span: 6.2, root: 3.2, tip: 1.6, sweep: 1.2 },
  },
  tucano: {
    height: 1.9,
    root: 1.8,
    tip: 0.9,
    sweep: 0.8,
    t: 0.12,
    stab: { span: 2.3, root: 1.2, tip: 0.7, sweep: 0.3 },
  },
};
