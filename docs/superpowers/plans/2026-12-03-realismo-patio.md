# Versão realista do pátio — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O pátio da fábrica, visto do ângulo de câmera atual, passa a parecer uma foto aérea viva: chão e prédios com textura, céu HDRI, neblina, sombra de contato, tom AgX e árvores em modelo real. O editor continua intacto.

**Architecture:** Os recursos CC0 são baixados no PC do Wel (`npm run recursos`) para `public/recursos/`, que fica fora do git. Um repositório de recursos em `scene/assets/` carrega tudo com cache. Cada material começa com o visual de hoje e é "promovido" quando a textura chega. Se o arquivo falta, nada quebra. As texturas entram por um remendo de shader (`onBeforeCompile`) que multiplica a cor atual por um detalhe normalizado, o que preserva as cores e a ordem de desenho de hoje. Um `EffectComposer` (GTAO, SMAA, Output AgX) substitui o `renderer.render` do pátio, com três níveis de qualidade e escolha automática.

**Tech Stack:** React 18, Vite 5, Three.js 0.187 (só `three/examples/jsm`: `EffectComposer`, `RenderPass`, `GTAOPass`, `SMAAPass`, `OutputPass`, `HDRLoader`, `GLTFLoader`), `node:test`, Playwright Python para as capturas.

**Spec:** `docs/superpowers/specs/2026-12-03-realismo-patio-design.md`

Todos os caminhos de código abaixo são relativos a `src/projects/logistica/`, exceto quando começam por `scripts/`, `public/` ou pela raiz (`package.json`, `recursos.json`).

## Global Constraints

- Three.js 0.187. **Nenhuma dependência nova** em `package.json`.
- Camadas app → ui → scene → domain. `domain` não importa React, Three nem lucide.
- No máximo 300 linhas por arquivo que não seja teste (`architecture.test.js`).
- `npm test` e `npm run build` passam ao fim de cada tarefa.
- Recursos baixados em `public/recursos/`, que está no `.gitignore`. Nunca vão para o git.
- Só recursos CC0 (ambientCG, Poly Haven). Nenhuma imagem ou marca da Embraer.
- Câmera, ângulo e controles do pátio **não mudam**. O pátio não tem noite.
- A faixa azul das fachadas continua lisa, sem textura.
- O interior dos hangares não muda, a não ser pelo tom de cor e pela exposição compartilhados (Task 5).
- Sem recurso nenhum, o pátio fica com o mesmo visual de hoje e um único `console.warn` lista o que faltou.
- Meta: no máximo 16,7 ms por quadro no nível "alto". O GTAO pausa durante o arrasto.
- Commits: o executor faz commit na branch dele. Push e merge são do Wel.
- Tarefas marcadas **[OUTRA IA]** são de outra IA no PC do Wel, numa branch própria, e mexem só nos
  arquivos listados nelas. As outras tarefas nunca mexem nesses arquivos.

## Contrato da pasta de recursos (fixado aqui; Tasks 1 e 2 dependem dele)

```
public/recursos/
  <id-textura>/cor.jpg  normal.jpg  aspereza.jpg  [ao.jpg]     (ids: grama, asfalto, asfalto-pista,
                                                                 concreto, terra, telhado, parede, plantacao)
  ceu/ceu.hdr
  arvore-1/arvore.gltf (+ .bin e texturas relativas)   arvore-2/...   [arvore-3/...]
  recursos-instalados.json   { "<id>": { "fonte": "<url>", "licenca": "CC0", "sunAzimuthDeg"?: n } }
```

`normal.jpg` está em convenção OpenGL (+Y). `sunAzimuthDeg` só existe em `ceu` e informa o azimute do sol
no HDRI, em graus, medido no sentido do mapa equirretangular, com 0 no centro da imagem.

## Review Focus

1. Clone novo, sem `public/recursos/`: o pátio abre igual ao de hoje, sem erro e com um só aviso. Teste na Task 2 e captura na Task 10.
2. Textura parcial, por exemplo com `cor.jpg` mas sem `normal.jpg`: o material usa o que existe e não fica preto. Teste na Task 2.
3. Entrar e sair de hangares várias vezes: não sobra contexto WebGL, composer nem textura do céu. Os recursos ficam em cache e não recarregam. Teste na Task 7 e captura na Task 10.
4. Valor estranho em `localStorage["logistico:qualidade"]`, como texto solto ou um nível que não existe: o seletor cai no automático. Teste na Task 6.
5. Arrasto cancelado com Esc ou terminado fora da tela: o GTAO volta. Teste na Task 7.

---

### Task 1 [OUTRA IA]: Lista de recursos e `npm run recursos`

**Files:**
- Create: `recursos.json` (raiz), `scripts/baixar-recursos.mjs`, `scripts/zipMinimo.mjs`, `scripts/baixar-recursos.test.mjs`
- Modify: `package.json` (só o script `"recursos": "node scripts/baixar-recursos.mjs"`)

**Interfaces:**
- Produces: a pasta do contrato acima. Nenhum código do app importa estes arquivos.

Formato de cada entrada de `recursos.json`:
`{ "id": "grama", "tipo": "ambientcg" | "hdri" | "polyhaven-modelo", "fonte": "<id no site>", "licenca": "CC0", "sunAzimuthDeg"?: n }`.
- `ambientcg`: baixa `https://ambientcg.com/get?file=<fonte>_2K-JPG.zip` e grava `*_Color.jpg` → `cor.jpg`, `*_NormalGL.jpg` → `normal.jpg`, `*_Roughness.jpg` → `aspereza.jpg` e `*_AmbientOcclusion.jpg` → `ao.jpg`, se existir.
- `hdri`: baixa o `.hdr` em 4K do Poly Haven (`https://api.polyhaven.com/files/<fonte>` → `hdri["4k"].hdr.url`) e grava como `ceu/ceu.hdr`.
- `polyhaven-modelo`: lê `https://api.polyhaven.com/files/<fonte>` → `gltf["2k"].gltf`, baixa o `.gltf` e todos os arquivos de `include`, mantendo os caminhos relativos, e grava como `arvore-N/arvore.gltf`.

A escolha dos ids exatos é desta tarefa: 8 texturas, 1 céu de dia limpo com sol a meia altura e 2 ou 3 árvores de copa larga. Todos têm de ser CC0. `sunAzimuthDeg` é medido olhando o HDRI.

- [ ] **Step 1: Escrever os testes** em `scripts/baixar-recursos.test.mjs`. O `fetch` é injetado e nenhum teste acessa a rede.
  - `validarLista(lista)` rejeita id repetido, `tipo` desconhecido, `licenca` diferente de `"CC0"` e `ceu` sem `sunAzimuthDeg`. Também confere que o `recursos.json` real passa.
  - `nomeDestino("Grass001_2K-JPG_NormalGL.jpg")` → `"normal.jpg"`. O mesmo vale para `_Color` → `cor.jpg`, `_Roughness` → `aspereza.jpg`, `_AmbientOcclusion` → `ao.jpg`. Arquivos que não interessam devolvem `null`.
  - `lerZip(buffer)` devolve `[{ nome, dados }]` para um ZIP montado no teste, com uma entrada guardada e outra comprimida com deflate.
  - `baixarTudo(lista, { pasta, fetch })`, rodado duas vezes seguidas, chama o `fetch` só na primeira. Um recurso que falha não interrompe os outros, e o resultado tem `{ baixados: [...], pulados: [...], falhas: [{ id, erro }] }`.
  - Depois de rodar, `recursos-instalados.json` tem a fonte e a licença de cada recurso e o `sunAzimuthDeg` do céu.
- [ ] **Step 2: Rodar** `node --test scripts/baixar-recursos.test.mjs`. Esperado: FALHA (funções inexistentes).
- [ ] **Step 3: Implementar.** `scripts/zipMinimo.mjs` exporta `lerZip(buffer: Buffer) -> {nome, dados}[]`, lendo o diretório central e usando `zlib.inflateRawSync` para o método 8. `scripts/baixar-recursos.mjs` exporta `validarLista`, `nomeDestino` e `baixarTudo`. Quando é executado direto, lê `recursos.json`, grava em `public/recursos/` e imprime um resumo, com uma linha por recurso.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASSA.
- [ ] **Step 5: Rodar de verdade no PC do Wel** com `npm run recursos`. Esperado: o resumo mostra todos os recursos baixados e a pasta segue o contrato. Na segunda vez, tudo aparece como "pulado".
- [ ] **Step 6: Commit** na branch `recursos`, com `git add recursos.json scripts/baixar-recursos.mjs scripts/zipMinimo.mjs scripts/baixar-recursos.test.mjs package.json` e a mensagem `feat: lista de recursos CC0 e npm run recursos`.

### Task 2: Repositório de recursos com substituto

**Files:**
- Create: `scene/assets/assetStore.js`, `scene/assets/assetStore.test.js`, `scripts/make-test-recursos.mjs`

**Interfaces:**
- Produces:
  - `TEXTURE_IDS = ["grama","asfalto","asfalto-pista","concreto","terra","telhado","parede","plantacao"]`
  - `assetPaths(id: string) -> { cor, normal, aspereza, ao } | { hdr } | { gltf }` (urls sob `base`)
  - `createAssetStore({ base = "/recursos/", loadTexture, loadHdr, loadGltf, warn = console.warn }) -> { texture(id): Promise<TextureSet|null>, sky(): Promise<{ texture, sunAzimuthDeg }|null>, trees(): Promise<THREE.Object3D[]>, missing(): string[] }`
  - `TextureSet = { map, normalMap|null, roughnessMap|null, aoMap|null }`, com `map` em `SRGBColorSpace`, o resto em linear, `wrapS/T = RepeatWrapping` e anisotropia 8.
  - `getAssetStore()`: instância única do app, com os carregadores reais do Three (`TextureLoader`, `HDRLoader`, `GLTFLoader`) e `sunAzimuthDeg` lido de `recursos-instalados.json`.

- [ ] **Step 1: Escrever os testes** em `assetStore.test.js`, com carregadores falsos que resolvem ou rejeitam por url.
  - `texture("grama")` chamado duas vezes devolve a mesma Promise, e o carregador é chamado uma vez por arquivo.
  - Com `cor` presente e `normal` ausente, devolve `{ map: <tex>, normalMap: null, ... }`.
  - Com `cor` ausente, devolve `null` e `missing()` inclui `"grama"`.
  - `sky()` sem `ceu.hdr` devolve `null`. `trees()` sem nenhuma árvore devolve `[]`, e com só `arvore-1` devolve um modelo.
  - Depois de várias falhas, `warn` foi chamado **uma vez só** (no primeiro microtask depois que tudo assentou) com a lista do que faltou.
- [ ] **Step 2: Rodar** `node --test src/projects/logistica/scene/assets/assetStore.test.js`. Esperado: FALHA.
- [ ] **Step 3: Implementar** `assetStore.js` conforme as Interfaces. Árvores: tenta `arvore-1` a `arvore-3` e devolve os modelos que carregarem.
- [ ] **Step 4: Escrever `scripts/make-test-recursos.mjs`**, que grava em `public/recursos/` recursos de teste gerados no código. São PNGs de 256 px com ruído e cor diferente por id, salvos com os nomes `.jpg` do contrato (o navegador identifica o formato pelo conteúdo, não pelo nome), um `.hdr` RGBE de 64×32 com um ponto claro de sol, uma árvore `.gltf` com tronco e copa embutidos em base64 e o `recursos-instalados.json`. Usa só `node:zlib` para o PNG.
- [ ] **Step 5: Rodar** `node scripts/make-test-recursos.mjs && npm test`. Esperado: a pasta segue o contrato e todos os testes passam.
- [ ] **Step 6: Commit** com a mensagem `feat: repositório de recursos com substituto e recursos de teste`.

### Task 3: Terreno texturizado

**Files:**
- Create: `scene/site/detailShader.js`, `scene/site/detailShader.test.js`
- Modify: `scene/site/terrainGeometry.js`, `scene/site/terrainGeometry.test.js`, `scene/site/terrainLayer.js`, `scene/site/createSiteLayer.js` (passar a store)

**Interfaces:**
- Consumes: `getAssetStore()` e `TextureSet` (Task 2).
- Produces:
  - `TILE_M = { grama: 6, asfalto: 8, "asfalto-pista": 12, concreto: 4, terra: 10, telhado: 6, parede: 4, plantacao: 30 }` (metros por repetição)
  - `TERRAIN_TEX = { asfalto: 0, concreto: 1, terra: 2, pista: 3, pintura: 4 }`
  - `patchGroundDetail(material: MeshStandardMaterial, sets: (TextureSet|null)[], tilesM: number[]) -> void`
  - `patchWallDetail(material, set: TextureSet|null, tileM: number) -> void`
  - `createTerrainLayer(parent, { assets })`, com a mesma API de hoje e mais a promoção assíncrona.

Mapeamento por tipo: `road`, `parking`, `taxiway` → asfalto; `runway` → `asfalto-pista` (na camada 0, com o próprio `TILE_M`); `pavement`, `bus_stop` → concreto; `dirt_runway` → terra; as marcações brancas e amarelas → pintura.

O shader de detalhe:
- A coordenada é `worldPosition.xz / tile`, com projeção de cima.
- A cor final é `vColor × (texel.rgb / média)`, e a média vem de `textureLod(map, uv, 12.0)`. Assim a cor de hoje continua a mesma em média.
- A aspereza é a do material multiplicada pelo texel. A normal entra com a tangente alinhada a x e z.
- `aTex == 3.0`, ou o conjunto nulo, ignora a textura.

- [ ] **Step 1: Escrever os testes.**
  - `terrainGeometry.test.js`: a geometria tem o atributo `aTex` (itemSize 1), com o mesmo número de vértices de `position`. Uma `road` dá 0 nos triângulos de base e 3 nas faixas. `pavement` dá 1, `dirt_runway` dá 2. A ordem dos triângulos não muda: os testes de camada que já existem continuam passando.
  - `detailShader.test.js`: depois de `patchGroundDetail(m, [setA, null, null, null], [8, 4, 10, 12])`, `m.onBeforeCompile` existe e `m.customProgramCacheKey()` muda conforme quais conjuntos são nulos. Com todos nulos, `m.onBeforeCompile` não é definido (o material continua o de hoje).
- [ ] **Step 2: Rodar** `npm test`. Esperado: FALHA nos testes novos.
- [ ] **Step 3: Implementar.** `buildTerrainGeometry` grava `aTex` junto de cada triângulo (`tri(a, b, c, y, color, tex)`). `detailShader.js` exporta as funções e constantes das Interfaces. Para `asfalto-pista`, a pista usa um quarto conjunto, então `sets` tem 4 posições e a pintura passa a ser o índice 4. Nesse caso, ajuste `TERRAIN_TEX` para `{ asfalto: 0, concreto: 1, terra: 2, pista: 3, pintura: 4 }` e use esse mapa nos testes. `terrainLayer` pede os quatro conjuntos (asfalto, concreto, terra, asfalto-pista) à store e aplica o patch quando chegam (`material.needsUpdate = true`).
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASSA.
- [ ] **Step 5: Commit** com a mensagem `feat: terreno com textura por tipo, mesma ordem de desenho`.

### Task 4: Grama, plantações e prédios texturizados

**Files:**
- Modify: `scene/site/createSiteLayer.js` (grama), `scene/site/landscape.js`, `scene/site/buildShell.js`, `scene/site/buildOtherShell.js`, `scene/site/siteShells.js` (passar a store), e os testes de cada um

**Interfaces:**
- Consumes: `patchGroundDetail`, `patchWallDetail` e `TILE_M` (Task 3), e `getAssetStore()` (Task 2).
- Produces: `createSiteLayer(scene, factory, { models, showAlerts, assets })`, onde `assets` é opcional e o padrão nos testes é uma store vazia (`createAssetStore` com carregadores que rejeitam).

Detalhes:
- **Grama:** `patchGroundDetail` com `grama`. Para disfarçar a repetição, o shader da grama soma uma segunda amostra a `uv × 0.23` (peso 0,5) e multiplica por um ruído de valor de baixa frequência (período de 90 m, ±12% de brilho). Isso fica dentro de `patchGroundDetail`, com a opção `{ antiTile: true }`.
- **Plantações:** o canvas das plantações continua sendo a cor. `plantacao` entra como detalhe com `TILE_M.plantacao`.
- **Prédios:** o material do telhado (`roofMat`) usa `patchWallDetail` com `telhado`. O material opaco das paredes (`opaqueMat` e o de `buildOtherShell`) usa `parede`. O vidro e a faixa azul (`band`, `blue`) não mudam. `patchWallDetail` faz projeção triplanar pela normal do mundo, com cor e aspereza, sem normal map.

- [ ] **Step 1: Escrever os testes.**
  - `createSiteLayer.test.js`: com uma store falsa que entrega `grama`, depois de `await` a promoção, o material da grama tem `onBeforeCompile`. Com a store vazia, não tem. Os testes de `setRoofOpacity` que já existem continuam passando com o telhado texturizado (`transparent` e `opacity` seguem funcionando).
  - `buildShell.test.js`: a faixa azul (`band`) nunca recebe `onBeforeCompile`.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FALHA.
- [ ] **Step 3: Implementar** a promoção em cada camada.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASSA, incluindo `architecture.test.js`. Se `createSiteLayer.js` passar de 300 linhas, mova a grama para `scene/site/grassLayer.js`.
- [ ] **Step 5: Commit** com a mensagem `feat: grama, plantações e prédios com textura`.

### Task 5: Céu HDRI, neblina e tom AgX compartilhado

**Files:**
- Create: `scene/core/look.js`, `scene/core/look.test.js`, `scene/site/siteSky.js`, `scene/site/siteSky.test.js`
- Modify: `scene/site/siteStage.js`, `scene/hangar/createStage.js` (só o tom e a exposição)

**Interfaces:**
- Consumes: `getAssetStore().sky()` (Task 2), `SUN_DIR` (já em `siteStage.js`, a ser exportado).
- Produces:
  - `LOOK = { toneMapping: THREE.AgXToneMapping, exposure: 1.0 }` e `applyLook(renderer) -> void`
  - `hdriRotationY(sunDir: Vector3, sunAzimuthDeg: number) -> number` (radianos)
  - `fogDensityFor(reach: number) -> number`, onde `= 1.2 / (reach * 4)`
  - `createSiteSky(scene, { assets, sunDir }) -> { ready: Promise<boolean>, setReach(reach), dispose() }`

Detalhes:
- Sem HDRI, `createSiteSky` mantém o céu em degradê e a `Fog` linear de hoje (o código atual de `skyBackground` e `Fog` passa para `siteSky.js`).
- Com HDRI, usa `PMREMGenerator` → `scene.environment`, o HDR como `scene.background`, com `backgroundRotation.y = environmentRotation.y = hdriRotationY(...)` e `backgroundBlurriness = 0`. Troca a neblina para `FogExp2` com a cor média da faixa do horizonte do HDRI (média da linha central) e, nesse caso, baixa a intensidade da luz hemisférica para 0,6.
- No `siteStage`, o `fitBounds` passa a chamar `sky.setReach(reach)` no lugar de ajustar `fog.near` e `fog.far` diretamente.
- `applyLook` é chamado nos dois palcos, no lugar das linhas de `toneMapping` e `toneMappingExposure`.

- [ ] **Step 1: Escrever os testes.**
  - `look.test.js`: `applyLook(fakeRenderer)` grava `AgXToneMapping` e `1.0`.
  - `siteSky.test.js`: `hdriRotationY` com o sol do HDRI em 0° e `sunDir` vindo de +x devolve o ângulo que leva o azimute 0 até o azimute de `sunDir`. Verifique com dois casos numéricos, com tolerância de 1e-6. `fogDensityFor(100) === 0.003`. `createSiteSky` com a store vazia resolve `ready` como `false` e deixa `scene.fog` como `THREE.Fog`. Com um HDR falso, resolve `true` e deixa `scene.fog` como `THREE.FogExp2`.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FALHA.
- [ ] **Step 3: Implementar.** Confira o sinal da rotação na captura da Task 10: a sombra dos prédios precisa apontar para o lado oposto ao sol visível no céu.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASSA.
- [ ] **Step 5: Commit** com a mensagem `feat: céu HDRI, neblina exponencial e tom AgX nos dois palcos`.

### Task 6: Níveis de qualidade e seletor automático

**Files:**
- Create: `scene/site/quality.js`, `scene/site/quality.test.js`

**Interfaces:**
- Produces:
  - `QUALITY = { padrao: { ao: false, smaa: false, shadowMap: 4096, treeShadows: false, pixelRatio: 1 }, alto: { ao: true, smaa: true, shadowMap: 4096, treeShadows: false, pixelRatio: 1.5 }, ultra: { ao: true, smaa: true, shadowMap: 8192, treeShadows: true, pixelRatio: 2 } }`
  - `QUALITY_ORDER = ["padrao", "alto", "ultra"]`, `QUALITY_KEY = "logistico:qualidade"`
  - `pickLevel(level, avgMs) -> level`: acima de 22 ms, desce um nível (nunca abaixo de `padrao`). Abaixo de 10 ms e em `alto`, sobe para `ultra`. Fora disso, mantém.
  - `readQuality(storage) -> { level, manual }`: valor ausente ou inválido dá `{ level: "alto", manual: false }`. `writeQuality(storage, { level, manual })`.
  - `createFrameMeter({ windowMs = 2000, skip = 30 }) -> { push(dtMs) -> number|null, reset() }`: ignora os primeiros `skip` quadros e devolve a média quando a janela fecha, uma vez por `reset`.

- [ ] **Step 1: Escrever os testes**, com as asserções das Interfaces. Inclua: `pickLevel("padrao", 40) === "padrao"`, `pickLevel("alto", 9) === "ultra"`, `pickLevel("ultra", 9) === "ultra"`, `pickLevel("ultra", 23) === "alto"`, `readQuality` com `"lixo"`, `'{"level":"mega"}'` e `null`. O medidor, com 30 quadros de 100 ms seguidos de 120 quadros de 16 ms, devolve `null` até fechar 2000 ms e depois 16.
- [ ] **Step 2: Rodar** `node --test src/projects/logistica/scene/site/quality.test.js`. Esperado: FALHA.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASSA.
- [ ] **Step 5: Commit** com a mensagem `feat: níveis de qualidade e seletor automático`.

### Task 7: Pós-processamento ligado ao quadro do pátio

**Files:**
- Create: `scene/site/sitePost.js`, `scene/site/sitePost.test.js`
- Modify: `scene/site/useSiteScene.js`, `scene/site/siteStage.js`, `scene/site/createSiteLayer.js` (`isDragging()`), `scene/site/siteLabels.js` e `scene/site/siteMarks.js` (camada de sobreposição)

**Interfaces:**
- Consumes: `QUALITY`, `pickLevel`, `readQuality`, `writeQuality`, `createFrameMeter` (Task 6) e `applyLook`/`LOOK` (Task 5).
- Produces:
  - `OVERLAY_LAYER = 2`. Rótulos, marcas de seleção e rascunho de rua ficam só nessa camada (`layers.set(2)`).
  - `createSitePost(renderer, scene, camera) -> { render(), setSize(w, h), setLevel(level), setAoPaused(bool), dispose() }`. Encadeia `RenderPass` (câmera sem a camada 2) → `GTAOPass` (quando `ao`) → `RenderPass` da camada 2 (`clear = false`) → `SMAAPass` (quando `smaa`) → `OutputPass`.
  - `layer.isDragging() -> boolean`, verdadeiro com um prédio ou uma peça de terreno em arrasto.
  - `stage.setQuality(level)`: ajusta `pixelRatio`, `shadow.mapSize` (descartando o mapa antigo) e chama `post.setLevel`. `stage.quality` dá o `{ level, manual }` atual. `stage.onQuality(cb)` avisa a interface.
  - `window.__site.stats()` passa a incluir `{ level, avgMs }`.

Detalhes:
- No quadro: `post.setAoPaused(layer.isDragging())`, depois `post.render()`, e o medidor recebe o `dt`.
- Quando o medidor fecha e `manual` é falso, aplica `pickLevel` e grava. Ao redimensionar, chama `meter.reset()`.
- O `dispose` do stage descarta o composer, os render targets e o PMREM. As texturas da store são compartilhadas e **não** são descartadas.
- Árvores com sombra no "ultra": chama `layer.setTreeShadows(QUALITY[level].treeShadows)`, implementado na Task 8. Até lá, chame com segurança (`layer.setTreeShadows?.(...)`).
- Se o rótulo ou a marca perder a oclusão por profundidade na segunda passada, aceite. Ela é um destaque de seleção. Registre na captura da Task 10.

- [ ] **Step 1: Escrever os testes** em `sitePost.test.js`, com um renderer falso e um `EffectComposer` injetável (`createSitePost(renderer, scene, camera, { makeComposer })`).
  - `setLevel("padrao")` deixa a lista sem GTAO e sem SMAA. `setLevel("alto")` liga os dois.
  - `setAoPaused(true)` desliga `gtao.enabled`, e `setAoPaused(false)` religa (só quando o nível tem `ao`).
  - `dispose()` chama `composer.dispose()` e o dispose de cada passo.
  - Em `createSiteLayer.test.js`: `isDragging()` é falso no começo, verdadeiro depois de `setDragging("H-02")` e falso depois de `setDragging(null)`. O mesmo vale para a pré-visualização de terreno.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FALHA.
- [ ] **Step 3: Implementar.** Se `useSiteScene.js` passar de 300 linhas, mova o quadro para `scene/site/siteFrame.js`.
- [ ] **Step 4: Rodar** `npm test && npm run build`. Esperado: PASSA.
- [ ] **Step 5: Commit** com a mensagem `feat: pós-processamento do pátio com qualidade automática e AO pausado no arrasto`.

### Task 8: Árvores em modelo real

**Files:**
- Modify: `scene/site/trees.js`, `scene/site/createSiteLayer.js` (passar a store e expor `setTreeShadows`), e o teste de árvores (criar `scene/site/trees.test.js`)

**Interfaces:**
- Consumes: `getAssetStore().trees()` (Task 2) e `treeSpots` (existente).
- Produces:
  - `treeParts(model: Object3D) -> { geometry, material }[]`: uma entrada por material do modelo, com as geometrias daquele material mescladas e já transformadas pela matriz do nó. A altura é normalizada para 7,5 m, com a base em y = 0.
  - `createTrees(parent, { assets })`, com o mesmo `sync(factory)` de hoje e mais `setShadows(bool)`.
  - `layer.setTreeShadows(bool)`.

Detalhes:
- Cada ponto usa o modelo `i % modelos.length`, com a mesma rotação e escala sorteadas de hoje (`p.tint` e `p.scale`).
- Um `InstancedMesh` por parte de cada modelo.
- Sem modelos, fica a árvore de hoje.
- A sombra começa desligada.
- Ao chegar o modelo depois do primeiro `sync`, a malha é refeita com os mesmos pontos.

- [ ] **Step 1: Escrever os testes** em `trees.test.js`.
  - Um modelo falso com 2 materiais dá `treeParts(...).length === 2`, e a caixa da soma tem `max.y` igual a 7,5 com tolerância de 1e-6 e `min.y` igual a 0.
  - Com 2 modelos e 5 pontos, os contadores das instâncias somam 3 e 2 por modelo.
  - Sem modelos, continua havendo uma única malha `trees`.
  - `setShadows(true)` liga `castShadow` em todas as malhas.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FALHA.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASSA.
- [ ] **Step 5: Commit** com a mensagem `feat: árvores em modelo real, com sombra no nível ultra`.

### Task 9 [OUTRA IA]: Botão de qualidade no trilho do pátio

Só depois que a Task 7 estiver na `main`. Fica numa branch própria (`qualidade-botao`).

**Files:**
- Modify: `app/SiteScreen.jsx` e o CSS do trilho (o mesmo arquivo que estiliza `log-rail`)
- Create: `app/useSiteQuality.js`, `app/useSiteQuality.test.js`

**Interfaces:**
- Consumes: `stage.setQuality(level)`, `stage.quality`, `stage.onQuality(cb)` (Task 7, acessados pelo `apiRef` que o `SiteScreen` já recebe de `useSiteScene`) e `QUALITY_ORDER` (Task 6).
- Produces: um botão no trilho, logo depois de "Mostrar alertas", com o ícone `Gauge` do lucide e o rótulo do nível atual ("Qualidade: Alta"). Ao clicar, abre uma lista com Automática, Padrão, Alta e Ultra. Escolher um nível grava `{ level, manual: true }`. Escolher "Automática" grava `manual: false` e mede de novo.

Os textos são em português, em caixa de frase e sem ponto final, e seguem o estilo dos outros botões do trilho.

- [ ] **Step 1: Escrever o teste** do hook `useSiteQuality(apiRef)`, que devolve `{ level, manual, choose(levelOrAuto) }`. `choose("ultra")` chama `setQuality("ultra")` e grava `manual: true`. `choose("auto")` grava `manual: false`.
- [ ] **Step 2: Rodar** e ver falhar. **Step 3:** implementar. **Step 4:** `npm test && npm run build` passam.
- [ ] **Step 5: Commit** com a mensagem `feat: escolha de qualidade no trilho do pátio`.

### Task 10: Verificação por captura

**Files:**
- Create: `scripts/captura-realismo.py` (fora de `src`; usa Playwright com o Chrome do sistema e os argumentos de SwiftShader já usados no projeto)

- [ ] **Step 1: Sem recursos.** Remova a pasta local `public/recursos/` (ela é só local e está no `.gitignore`), rode `npm run dev` e capture `?data=factory` e a planta padrão. Esperado: visual igual ao de antes, um único `console.warn` de recursos e nenhum outro erro no console.
- [ ] **Step 2: Com recursos de teste.** Rode `node scripts/make-test-recursos.mjs` e capture os níveis padrão, alto e ultra, forçados por `localStorage`. Esperado: o chão, os telhados e as árvores mudam, a sombra aponta para o lado oposto ao sol do céu, os rótulos não ficam escurecidos e `__site.stats()` traz o `level`.
- [ ] **Step 3: Ciclo de telas.** Entre e saia de um hangar 5 vezes. Esperado: nenhum erro, nenhum aviso de contexto WebGL e o interior com o mesmo visual, agora com tom AgX.
- [ ] **Step 4: Arrasto.** Arraste um prédio e cancele com Esc. Esperado: o GTAO volta (`__site.post` ou o `stats` indicam).
- [ ] **Step 5:** Comparar as capturas, lado a lado, com as fotos aéreas de referência, que ficam fora do repositório. Anotar diferenças para o Wel.
- [ ] **Step 6: Commit** só do script, com a mensagem `test: captura da versão realista`.
