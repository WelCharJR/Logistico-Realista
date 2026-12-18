import { WIND } from "./treeWind.js";

// Ondas de vento no gramado: faixas um pouco mais claras correm na direção do vento, no compasso
// da mesma rajada das árvores (uniforms de createWind). Só mexe no brilho da cor (±7%), no shader
// do chão; com movimento reduzido (uTreeWind = 0) o gramado fica parado e igual ao de antes.
const VERT_DECL = "varying vec3 vGrassWorld;";
const FRAG_DECL = `
varying vec3 vGrassWorld;
uniform float uTreeTime;
uniform float uTreeWind;
uniform vec2 uTreeDir;
`;
const FRAG_BODY = `#include <color_fragment>
{
  float grassAlong = dot(vGrassWorld.xz, uTreeDir);
  float grassAcross = dot(vGrassWorld.xz, vec2(-uTreeDir.y, uTreeDir.x));
  float grassGust = 0.55 + 0.45 * sin(grassAlong * 0.012 - uTreeTime * 0.9);
  // faixa curta (~8 m) andando com o vento, levemente ondulada de lado
  float grassWaveBand = 0.5 + 0.5 * sin(grassAlong * 0.75 - uTreeTime * 2.2 + sin(grassAcross * 0.11) * 1.5);
  float grassAmp = 0.14 * uTreeWind / ${WIND.strength.toFixed(2)};
  diffuseColor.rgb *= 1.0 + grassAmp * (grassGust * grassWaveBand - 0.5);
}`;

const estado = new WeakMap(); // material -> { hook, key } que instalamos

// Idempotente. O patch do gramado (patchGroundDetail) sobrescreve onBeforeCompile e a chave de
// cache; por isso, se os ganchos mudaram desde a última vez, encadeia de novo em cima do atual.
export function patchGrassWaves(material, wind) {
  const mine = estado.get(material);
  if (mine && material.onBeforeCompile === mine.hook && material.customProgramCacheKey === mine.key) return;
  const before = material.onBeforeCompile;
  const beforeKey = material.customProgramCacheKey.bind(material);
  const hook = (shader, renderer) => {
    before?.call(material, shader, renderer);
    Object.assign(shader.uniforms, wind.uniforms);
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERT_DECL}`)
      .replace("#include <worldpos_vertex>", "#include <worldpos_vertex>\n  vGrassWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>\n${FRAG_DECL}`).replace("#include <color_fragment>", FRAG_BODY);
  };
  const key = () => `${beforeKey()}|grass-waves`;
  material.onBeforeCompile = hook;
  material.customProgramCacheKey = key;
  estado.set(material, { hook, key });
  material.needsUpdate = true;
}
