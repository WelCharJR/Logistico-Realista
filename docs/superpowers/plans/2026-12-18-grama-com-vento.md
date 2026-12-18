# Grama com vento — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ondas de vento no gramado do pátio (sempre) e um tapete de folhas de grama baixas perto da câmera (Alto/Ultra), no mesmo vento das árvores.

**Architecture:** Dois patches de shader sobre o que já existe. As ondas entram no material do gramado (`createSiteLayer`), encadeadas com `patchGroundDetail`. As folhas são uma `InstancedMesh` numa grade fixa que segue o alvo da câmera pelo vertex shader, recortada por uma máscara de gramado (DataTexture) calculada por uma função pura numa janela em volta do alvo.

**Tech Stack:** Three.js 0.187 (WebGL2), node:test.

**Spec:** `docs/superpowers/specs/2026-12-18-grama-com-vento-design.md`

## Global Constraints
- Código novo em `src/projects/logistica/scene/site/`; pode importar `domain/`, nunca `ui/` ou `app/`.
- Arquivo de produção ≤ 300 linhas (`architecture.test.js` confere).
- Comentários e textos em português.
- Vento único: uniforms de `createWind()` (`uTreeTime`, `uTreeWind`, `uTreeDir`) e `WIND.strength` de `scene/site/treeWind.js`.
- Rajada igual à das árvores: `gust = 0.55 + 0.45 * sin(dot(xz, dir) * 0.012 - t * 0.9)`.
- Movimento reduzido: `uTreeWind = 0` ⇒ ondas e folhas paradas.
- Nível Padrão: sem folhas. Folhas sem sombra.
- Edições: preservar CRLF/LF do arquivo. Testes: `node --test src/projects/logistica/scene/site` (rápido) e, no fim, `timeout 500 node --test --test-timeout=30000`; lint `npx.cmd eslint .`; build `npm.cmd run build`.

## Review Focus
1. Pátio sem peças de terreno nem prédios (fábrica "Vazio"): máscara toda gramado, nada quebra.
2. Fábrica muda (prédio arrastado, rua nova): a máscara é refeita e grama não fica em cima da peça nova.
3. Câmera longe (raio > ~150 m) ou nível Padrão: a malha de folhas fica invisível (sem custo de desenho).
4. `dispose()` do pátio libera geometria, material e textura da grama (trocar de dataset várias vezes não vaza).
5. Patch das ondas aplicado antes ou depois da textura do gramado chegar: os dois patches convivem (cadeia de `onBeforeCompile` e chave de cache com os dois).

---

### Task 1: Máscara do gramado

**Files:**
- Create: `src/projects/logistica/scene/site/lawnMask.js`
- Test: `src/projects/logistica/scene/site/lawnMask.test.js`

**Interfaces:**
- Produces: `lawnMask(factory, { cx, cz, size, cells }) -> Uint8Array` (cells × cells, linha = z, coluna = x, a partir de `(cx - size/2, cz - size/2)`; 255 = gramado, 0 = não). Célula é gramado se `surfaceAt(factory, centro)` é `null` e o centro não está a menos de 1 m do retângulo (girado) de nenhum prédio (`toLocal` de `domain/factory/pose.js`, como em `treeSpots.js`).

- [ ] **Step 1: testes que falham**
  - `"fábrica vazia: tudo gramado"` → `lawnMask({ buildings: [] }, { cx:0, cz:0, size:10, cells:4 })` tem todos 255 e length 16.
  - `"prédio e rua tiram o gramado"`: fábrica com um prédio 10×10 em (0,0) e uma rua (`kind:"road"`, largura 6) de (−50,20) a (50,20) — célula no centro = 0, célula em z≈20 = 0, célula em (30,−30) = 255. (Monte a fábrica no formato aceito por `surfacesOf`; veja `treeSpots.test.js` para um exemplo.)
- [ ] **Step 2:** `node --test src/projects/logistica/scene/site/lawnMask.test.js` → FAIL (módulo inexistente).
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** mesmo comando → PASS.
- [ ] **Step 5:** commit "Grama: máscara do gramado".

### Task 2: Ondas de vento no gramado

**Files:**
- Create: `src/projects/logistica/scene/site/grassWaves.js`
- Modify: `src/projects/logistica/scene/site/createSiteLayer.js` (aplicar no `grassMat` logo após criá-lo, com o `trees.wind`)
- Test: `src/projects/logistica/scene/site/grassWaves.test.js`

**Interfaces:**
- Consumes: objeto `wind` de `createWind()` (exposto em `createTrees(...).wind`).
- Produces: `patchGrassWaves(material, wind) -> void` (idempotente por material).

- [ ] **Step 1: testes que falham**
  - `"encadeia com o patch anterior e soma na chave de cache"`: material com `onBeforeCompile` prévio que marca uma flag e `customProgramCacheKey` devolvendo `"x"`; depois do patch, chamar `material.onBeforeCompile(shaderFalso)` com `vertexShader`/`fragmentShader` contendo `#include <common>`, `#include <begin_vertex>`, `#include <worldpos_vertex>`, `#include <color_fragment>` → a flag é marcada, `shader.uniforms.uTreeTime === wind.uniforms.uTreeTime`, o fragment contém `uTreeDir`, e a chave contém `"x"` e `"grass-waves"`.
  - `"aplicar duas vezes não duplica"`: o fragment depois de dois patches tem uma única ocorrência do bloco (conte uma string marcadora).
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar: varying de posição de mundo; no fragment, após `#include <color_fragment>`, `diffuseColor.rgb *= 1.0 + amp * (gust * faixa - 0.5)` com `amp ≈ 0.07 * uTreeWind / WIND.strength` e `faixa` = onda curta (comprimento ~6–10 m) andando na direção do vento. Ligar em `createSiteLayer`.
- [ ] **Step 4:** `node --test src/projects/logistica/scene/site` → PASS (inclui os testes existentes do pátio).
- [ ] **Step 5:** commit "Grama: ondas de vento no gramado".

### Task 3: Folhas de grama perto da câmera

**Files:**
- Create: `src/projects/logistica/scene/site/grassBlades.js`
- Test: `src/projects/logistica/scene/site/grassBlades.test.js`

**Interfaces:**
- Consumes: `lawnMask` (Task 1), `wind` de `createWind()`.
- Produces: `createGrassBlades(root, { wind, size = 90, spacing = 0.3, maxRadius = 150 }) -> { mesh, sync(factory), update(camera), setEnabled(on), dispose() }`.
  - `update(camera)`: acha o alvo (cruzamento do raio central da câmera com y = 0; sem cruzamento ⇒ esconde), põe o alvo em uniform, esconde se `distância câmera→alvo > maxRadius` ou desligado; refaz a máscara (`lawnMask` com janela centrada no alvo encaixado) quando o alvo andou mais que `size/4` desde a última, ou após `sync`.
  - Tufo: 3 folhas cruzadas (triângulos finos), altura base 1 (o shader escala para 0,18–0,30 m por instância); atributos por instância: deslocamento na grade, altura, giro, tom.
  - Shader: posição de mundo = alvo encaixado na grade + deslocamento com `mod` (grade infinita); amostra a máscara (escala 0 fora do gramado); encolhe para 0 de 70% a 100% de `size/2` do alvo; vento = dobra (h²) × rajada global × `uTreeWind`, mais tremor rápido.
  - Material sem sombra (`castShadow=false`), `frustumCulled = false`, `visible=false` enquanto desligado.

- [ ] **Step 1: testes que falham** (Node, sem WebGL; inspecionar objetos)
  - `"começa desligada e liga"`: `mesh.visible === false`; `setEnabled(true)` + `update(cameraPerto)` (PerspectiveCamera em (0,40,40) olhando (0,0,0)) ⇒ `visible === true`.
  - `"longe demais some"`: câmera em (0,400,400) ⇒ `visible === false`.
  - `"quantidade de tufos dentro do alvo"`: `mesh.count <= 100000` e `> 50000`.
  - `"máscara é refeita ao andar e no sync"`: espiar a versão da DataTexture (`texture.version`): sobe após `sync(fabrica)`+`update`; não sobe ao mover o alvo 5 m; sobe ao mover 40 m.
  - `"dispose libera"`: geometria, material e textura recebem `dispose` (espie com `addEventListener("dispose")`).
- [ ] **Step 2:** rodar → FAIL.
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** rodar → PASS.
- [ ] **Step 5:** commit "Grama: folhas de grama com vento perto da câmera".

### Task 4: Qualidade e ligação no pátio

**Files:**
- Modify: `scene/site/quality.js` (`grassBlades`: padrao false, alto true, ultra true), `scene/site/siteRender.js` (chamar `layer.setGrassBlades?.(q.grassBlades)` onde chama `setTreeShadows`), `scene/site/createSiteLayer.js` (criar as folhas com `trees.wind`; `sync` → `blades.sync(next)`; `update(camera, …)` → `blades.update(camera)`; `setGrassBlades: (on) => blades.setEnabled(on)`; `dispose` → `blades.dispose()`).
- Test: `quality.test.js`, `siteRender.test.js` (se já espiona `setTreeShadows`, espiar `setGrassBlades` igual), `createSiteLayer.test.js` (o layer expõe `setGrassBlades` e o dispose não quebra).

- [ ] **Step 1:** testes que falham: `QUALITY.padrao.grassBlades === false`, `QUALITY.alto.grassBlades === true`; o render liga/desliga ao trocar de nível.
- [ ] **Step 2:** rodar → FAIL. **Step 3:** implementar. **Step 4:** suíte completa, lint e build → verdes.
- [ ] **Step 5:** commit "Grama: liga as folhas nos níveis Alto e Ultra".

## Verificação final (no navegador)
`preview_start` "dev-local", dataset Fábrica: aproximar a câmera do gramado (raio ~30–60 m) e ver folhas balançando e ondas; folhas fora das ruas/prédios; afastar (> 150 m) some; sem erros no console. Parar o preview.
