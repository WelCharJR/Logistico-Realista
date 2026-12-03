// Detalhe de textura por cima das cores de hoje: a cor final é a cor atual × (texel ÷ média da
// textura), então a média continua a mesma e a textura só acrescenta grão, desgaste e relevo.
// A coordenada vem da posição no mundo (nada estica com o tamanho da peça).
// - patchGroundDetail: chão visto de cima (grama, plantações, terreno). Vários conjuntos, escolhidos
//   por vértice pelo atributo aTex (sem o atributo, conjunto 0). Cor, aspereza e normal.
// - patchWallDetail: prédios, projeção triplanar pela normal do mundo. Cor e aspereza.

export const TILE_M = { grama: 6, asfalto: 8, "asfalto-pista": 12, concreto: 4, terra: 10, telhado: 3, parede: 4, plantacao: 30 };
export const TERRAIN_TEX = { asfalto: 0, concreto: 1, terra: 2, pista: 3, pintura: 4 };
const AVG_LOD = "12.0"; // mip além do último = média da textura
const NORMAL_STRENGTH = "0.6";

const VERTEX_HEAD = `
varying vec3 vDetailWorld;
varying vec3 vDetailNormal;
`;
const VERTEX_BODY = `
#include <project_vertex>
{
  vec4 dw = vec4(transformed, 1.0);
  vec3 dn = objectNormal;
  #ifdef USE_INSTANCING
    dw = instanceMatrix * dw;
    dn = mat3(instanceMatrix) * dn;
  #endif
  vDetailWorld = (modelMatrix * dw).xyz;
  vDetailNormal = normalize(mat3(modelMatrix) * dn);
}
`;

const NOISE = `
float detailHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float detailNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(detailHash(i), detailHash(i + vec2(1.0, 0.0)), u.x), mix(detailHash(i + vec2(0.0, 1.0)), detailHash(i + vec2(1.0, 1.0)), u.x), u.y);
}
`;

const ratio = (sampler, uv) => `(texture(${sampler}, ${uv}).rgb / max(textureLod(${sampler}, ${uv}, ${AVG_LOD}).rgb, vec3(0.02)))`;
const ratio1 = (sampler, uv) => `(texture(${sampler}, ${uv}).g / max(textureLod(${sampler}, ${uv}, ${AVG_LOD}).g, 0.02))`;

function bindSet(uniforms, i, s, tile) {
  uniforms[`detailMap${i}`] = { value: s.map };
  uniforms[`detailTile${i}`] = { value: tile };
  if (s.roughnessMap) uniforms[`detailRough${i}`] = { value: s.roughnessMap };
  if (s.normalMap) uniforms[`detailNormal${i}`] = { value: s.normalMap };
}

function uniformDecls(sets) {
  return sets
    .map((s, i) => (s ? `uniform sampler2D detailMap${i}; uniform float detailTile${i};${s.roughnessMap ? ` uniform sampler2D detailRough${i};` : ""}${s.normalMap ? ` uniform sampler2D detailNormal${i};` : ""}` : ""))
    .join("\n");
}

export function patchGroundDetail(material, sets, tilesM, { antiTile = false } = {}) {
  const present = sets.map((s) => !!s?.map);
  if (!present.some(Boolean)) return;
  const live = sets.map((s, i) => (present[i] ? s : null));
  const key = `ground:${present.map(Number).join("")}:${antiTile ? 1 : 0}:${live.map((s) => (s ? `${s.roughnessMap ? "r" : ""}${s.normalMap ? "n" : ""}` : "-")).join(",")}`;
  const branches = live
    .map((s, i) => {
      if (!s) return "";
      let body = `vec2 uv = vDetailWorld.xz / detailTile${i};\n    detailColor = ${ratio(`detailMap${i}`, "uv")};`;
      if (antiTile) body += `\n    detailColor = mix(detailColor, ${ratio(`detailMap${i}`, "uv * 0.23")}, 0.5);`;
      if (s.roughnessMap) body += `\n    detailRough = clamp(${ratio1(`detailRough${i}`, "uv")}, 0.5, 1.6);`;
      if (s.normalMap) body += `\n    detailN = texture(detailNormal${i}, uv).xyz * 2.0 - 1.0; detailHasN = true;`;
      return `if (detailLayer == ${i}) {\n    ${body}\n  }`;
    })
    .filter(Boolean)
    .join(" else ");
  // grama: manchas em três escalas (tufos, canteiros, áreas), do verde mais fechado ao mais seco;
  // de longe a textura vira média e só essas manchas mostram que é gramado
  const noise = antiTile
    ? `float lawn = detailNoise(vDetailWorld.xz / 7.0) * 0.35 + detailNoise(vDetailWorld.xz / 23.0) * 0.4 + detailNoise(vDetailWorld.xz / 90.0) * 0.25;
  detailColor *= mix(vec3(0.74, 0.86, 0.7), vec3(1.2, 1.12, 0.96), lawn);`
    : "";

  material.onBeforeCompile = (shader) => {
    live.forEach((s, i) => s && bindSet(shader.uniforms, i, s, tilesM[i]));
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}attribute float aTex;\nflat varying float vDetailTex;`)
      .replace("#include <project_vertex>", `${VERTEX_BODY}\nvDetailTex = aTex;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}flat varying float vDetailTex;\n${uniformDecls(live)}\n${NOISE}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 detailColor = vec3(1.0);
  float detailRough = 1.0;
  vec3 detailN = vec3(0.0, 0.0, 1.0);
  bool detailHasN = false;
  int detailLayer = int(vDetailTex + 0.5);
  ${branches}
  ${noise}
  diffuseColor.rgb *= detailColor;`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * detailRough, 0.04, 1.0);")
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
  if (detailHasN) {
    vec3 dwn = normalize(mix(vec3(0.0, 1.0, 0.0), normalize(vec3(detailN.x, detailN.z, detailN.y)), ${NORMAL_STRENGTH}));
    normal = normalize((viewMatrix * vec4(dwn, 0.0)).xyz);
  }`,
      );
  };
  material.customProgramCacheKey = () => key;
  material.needsUpdate = true;
}

// opções: top (conjunto para as faces viradas para cima, ex.: telhado), skipColor (cor por vértice que
// fica lisa, ex.: a faixa azul; exige vertexColors).
export function patchWallDetail(material, set, tileM, { top = null, topTile = tileM, skipColor = null } = {}) {
  if (!set?.map) return;
  const rough = !!set.roughnessMap;
  const hasTop = !!top?.map;
  const skip = !!skipColor && material.vertexColors;
  // relevo (ex.: ondulação da telha metálica) só nas faces viradas para cima, do conjunto de cima
  const normalSet = hasTop ? top : set;
  const hasN = !!normalSet?.normalMap;
  const topPick = (pick) => (hasTop ? pick("wallTop", "vDetailWorld.xz / wallTopTile") : null);
  const tri = (sampler, pick, topTerm) =>
    `(w.x * ${pick(sampler, "vDetailWorld.zy / wallTile")} + w.y * ${topTerm ?? pick(sampler, "vDetailWorld.xz / wallTile")} + w.z * ${pick(sampler, "vDetailWorld.xy / wallTile")})`;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.wallMap = { value: set.map };
    shader.uniforms.wallTile = { value: tileM };
    if (rough) shader.uniforms.wallRough = { value: set.roughnessMap };
    if (hasTop) Object.assign(shader.uniforms, { wallTop: { value: top.map }, wallTopTile: { value: topTile } });
    if (skip) shader.uniforms.wallSkip = { value: skipColor.clone() };
    if (hasN) Object.assign(shader.uniforms, { wallNormal: { value: normalSet.normalMap }, wallNormalTile: { value: hasTop ? topTile : tileM } });
    const decls = `uniform sampler2D wallMap; uniform float wallTile;${rough ? " uniform sampler2D wallRough;" : ""}${hasTop ? " uniform sampler2D wallTop; uniform float wallTopTile;" : ""}${skip ? " uniform vec3 wallSkip;" : ""}${hasN ? " uniform sampler2D wallNormal; uniform float wallNormalTile;" : ""}`;
    shader.vertexShader = shader.vertexShader.replace("#include <common>", `#include <common>\n${VERTEX_HEAD}`).replace("#include <project_vertex>", VERTEX_BODY);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${VERTEX_HEAD}${decls}`)
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
  vec3 w = pow(abs(vDetailNormal), vec3(4.0));
  w /= max(w.x + w.y + w.z, 1e-5);
  float wallK = ${skip ? "step(0.06, distance(vColor.rgb, wallSkip))" : "1.0"};
  vec3 wallDetail = mix(vec3(1.0), ${tri("wallMap", ratio, topPick(ratio))}, wallK);
  diffuseColor.rgb *= wallDetail;
  float wallRoughK = mix(1.0, ${rough ? `clamp(${tri("wallRough", ratio1)}, 0.5, 1.6)` : "1.0"}, wallK);`,
      )
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n  roughnessFactor = clamp(roughnessFactor * wallRoughK, 0.04, 1.0);")
      .replace(
        "#include <normal_fragment_maps>",
        hasN
          ? `#include <normal_fragment_maps>
  if (vDetailNormal.y > 0.5 && wallK > 0.5) {
    vec3 wn0 = normalize(vDetailNormal);
    vec3 tn = texture(wallNormal, vDetailWorld.xz / wallNormalTile).xyz * 2.0 - 1.0;
    vec3 wn = normalize(wn0 + vec3(tn.x, 0.0, tn.y) * 0.8);
    normal = normalize((viewMatrix * vec4(wn, 0.0)).xyz);
  }`
          : "#include <normal_fragment_maps>",
      );
  };
  material.customProgramCacheKey = () => `wall:${rough ? 1 : 0}${hasTop ? 1 : 0}${skip ? 1 : 0}${hasN ? "n" : ""}`;
  material.needsUpdate = true;
}
