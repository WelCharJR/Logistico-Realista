import * as THREE from "three";

// Medidas da caixa com gavetas (m), as mesmas do modelo do Blender (public/models/caixa/caixa.glb).
// Origem no centro da base do corpo, frente em +z.

export const W = 0.68, D = 0.41, HZ = D / 2; // corpo
export const WALL = 0.014; // lateral: camada de fora (0,010, com alívios) + chapa de dentro
export const OUT = 0.01;
export const IN_X = W / 2 - WALL; // meio vão interno
export const BASE = 0.014;
export const PITCH = 0.068, FRONT_H = 0.064, PANEL_H = 0.08;
export const FRONT_Z = HZ + 0.004; // face da frente fechada
// gaveta (origem no centro do topo do fundo): bandeja de 0,624 × 0,39, frente de 0,014
export const TRAY_X = 0.312, TRAY_BACK = -0.192, FRONT_FACE = 0.198, WALL_UP = 0.048, FRONT_LOW = -0.016;
export const UNLATCHED = -0.75; // alavanca da trava solta (rad)
export const CHEST_TILT = THREE.MathUtils.degToRad(12);
export const DRAWER_TILT = THREE.MathUtils.degToRad(44);
export const panelBase = (n) => BASE + PITCH * n; // base do painel, com n gavetas
