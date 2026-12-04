import * as THREE from "three";

// Céu do pátio. Sem recurso: degradê feito em canvas e neblina linear (o visual leve de antes).
// Com o HDRI (public/recursos/ceu): ele ilumina a cena (environment), vira o fundo e é girado até o
// sol dele coincidir com o sol direcional da cena (o sol é a referência das sombras); a neblina passa
// a ser exponencial, na cor do horizonte do HDRI.
const SKY = { top: "#7fb0e0", horizon: "#e3ecf4" };
// Com o HDRI, a luz de ambiente vem dele: o céu, o preenchimento e o ambiente ficam fracos e o sol
// forte, senão (medido na RX 6750 XT) o sol dava só ~11% do brilho e as sombras sumiam.
const HEMI_WITH_HDRI = 0.25;
const FILL_WITH_HDRI = 0.15;
const SUN_WITH_HDRI = 5;
// o HDRI ilumina por igual de todos os lados; mais fraco, o sol direcional ainda marca as sombras
const ENV_INTENSITY = 0.3;

function gradientBackground() {
  if (typeof document === "undefined") return new THREE.Color(SKY.horizon);
  const c = document.createElement("canvas");
  c.width = 2;
  c.height = 256;
  const g = c.getContext("2d");
  const grad = g.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, SKY.top);
  grad.addColorStop(0.62, SKY.horizon);
  grad.addColorStop(1, SKY.horizon);
  g.fillStyle = grad;
  g.fillRect(0, 0, 2, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Ângulo (em y) que leva o sol do HDRI (azimute medido do centro da imagem, que no mapa
// equirretangular do Three aponta para +x) até o azimute do sol da cena.
export function hdriRotationY(sunDir, sunAzimuthDeg) {
  const hdri = (sunAzimuthDeg * Math.PI) / 180;
  const scene = Math.atan2(sunDir.z, sunDir.x);
  let a = hdri - scene;
  while (a <= -Math.PI) a += Math.PI * 2;
  while (a > Math.PI) a -= Math.PI * 2;
  return a;
}

export const fogDensityFor = (reach) => 1.2 / (reach * 4);

const channel = (data, i) => (data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat(data[i]) : data[i]);

// Média da linha do meio (o horizonte) do HDRI, limitada a 1 para o sol não estourar a cor.
export function horizonColor(image) {
  const { width, height, data } = image;
  const row = Math.floor(height / 2);
  const sum = [0, 0, 0];
  for (let x = 0; x < width; x++) for (let k = 0; k < 3; k++) sum[k] += Math.min(1, channel(data, (row * width + x) * 4 + k));
  return new THREE.Color(sum[0] / width, sum[1] / width, sum[2] / width);
}

export function createSiteSky(scene, { assets = null, sunDir, hemi = null, sun = null, fill = null, makeEnvironment = null } = {}) {
  const gradient = gradientBackground();
  scene.background = gradient;
  scene.fog = new THREE.Fog(SKY.horizon, 400, 900);
  let reach = null;
  let env = null;
  let disposed = false;

  const setReach = (r) => {
    reach = r;
    if (scene.fog.isFogExp2) scene.fog.density = fogDensityFor(r);
    else {
      scene.fog.near = r * 1.6;
      scene.fog.far = r * 4;
    }
  };

  const ready = (assets ? assets.sky() : Promise.resolve(null)).then((sky) => {
    if (!sky || disposed || !makeEnvironment) return false;
    env = makeEnvironment(sky.texture);
    const rot = hdriRotationY(sunDir, sky.sunAzimuthDeg);
    scene.environment = env;
    scene.environmentIntensity = ENV_INTENSITY;
    scene.background = sky.texture;
    scene.backgroundRotation.set(0, rot, 0);
    scene.environmentRotation.set(0, rot, 0);
    scene.fog = new THREE.FogExp2(horizonColor(sky.texture.image), fogDensityFor(reach ?? 300));
    if (hemi) hemi.intensity = HEMI_WITH_HDRI;
    if (fill) fill.intensity = FILL_WITH_HDRI;
    if (sun) sun.intensity = SUN_WITH_HDRI;
    gradient.dispose?.();
    return true;
  });

  return {
    ready,
    setReach,
    dispose() {
      disposed = true;
      gradient.dispose?.();
      if (env && env !== scene.background) env.dispose();
      // a textura do HDRI é da store (compartilhada): não é descartada aqui
    },
  };
}
