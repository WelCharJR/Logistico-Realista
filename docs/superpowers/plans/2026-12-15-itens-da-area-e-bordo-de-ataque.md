# Itens da área + Bordo de ataque — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Kanbans, gaveteiros/quadros, brocários e pescadores passam a pertencer (calculado) à área onde estão, visível nos cards, na busca e na cena; e uma estação nova "Bordo de ataque" para KC-390 e Super Tucano.

**Architecture:** Uma função de domínio pura (`domain/hangar/areaMembers.js`) responde "de que área é este item" e "que itens tem esta área"; UI, busca e cena só consomem. O tipo `leading` entra nas tabelas existentes de estações (`stationLayout.js`, `stationStatus.js`) e ganha um construtor 3D em código em `scene/hangar/station/`.

**Tech Stack:** React 18, Three.js, Vite 5, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-15-itens-da-area-e-bordo-de-ataque-design.md`

## Global Constraints

- Arquivos de produção com no máximo 300 linhas; textos em português; sem `prettier --write`.
- Cores em CSS/JSX só por tokens (teste `noLooseColors`); as cores de `AREA_TYPES` em JS seguem o padrão já existente (hex).
- Nada muda no banco nem no formato salvo: pertencer é calculado, nunca guardado.
- Camadas: app → ui → domain; ui não importa app.
- Comandos (em `Logistico-Realista`): testes `timeout 500 node --test --test-timeout=30000`; lint `npx.cmd eslint .`; build `npm.cmd run build`.
- Modelo 3D: Sonnet (CLAUDE.md: "Sonnet para designs e criação 3D").

## Review Focus

- Área com contorno côncavo (em L): um item no "vão" do L não pertence a ela — teste em Task 1.
- Item exatamente na borda ou área com menos de 3 pontos: não quebra; área degenerada não contém nada — teste em Task 1.
- Brocário em cima de um pescador (`on`): pertence à área do pescador, não à posição velha dele — teste em Task 1.
- Áreas sobrepostas: vence a menor; empate → a primeira da lista — teste em Task 1.
- Área antiga salva com tipo desconhecido continua virando "generic"; `leading` salvo abre como bordo de ataque — teste em Task 5.

---

### Task 1: Regra de pertencer (domínio)

**Files:**
- Create: `src/projects/logistica/domain/hangar/areaMembers.js`
- Test: `src/projects/logistica/domain/hangar/areaMembers.test.js`

**Interfaces:**
- Produces:
  - `pointInPolygon(p:{x,z}, points:{x,z}[]) -> boolean` (ray casting; < 3 pontos → false)
  - `polygonArea(points) -> number` (m², sempre ≥ 0)
  - `areaAt(layout, p:{x,z}) -> area|null` (a menor que contém; empate → primeira)
  - `MEMBER_KINDS = { kanban:"Kanban", cabinet:"Gaveteiro", board:"Quadro", brocario:"Brocário", pescador:"Pescador" }`
  - `itemPosition(layout, id) -> {x,z}|null` (brocário com `on` usa a posição do pescador)
  - `areaOfItem(layout, id) -> area|null`
  - `itemsInArea(layout, areaId) -> [{ id, kind, label, name, x, z }]` ordenado por kind (ordem de `MEMBER_KINDS`) e depois nome; `kind` de gaveteiro com `type === "quadro"` (use `isBoard` de `domain/tools/cabinet.js`) é `"board"`.

- [ ] **Step 1: testes que falham** — `areaMembers.test.js` com:
  - quadrado 0..10: (5,5) dentro, (11,5) fora; L côncavo `[(0,0),(10,0),(10,4),(4,4),(4,10),(0,10)]`: (7,7) fora, (2,7) dentro;
  - `pointInPolygon` com 2 pontos → false; `polygonArea` do quadrado 10×10 = 100 (horário ou anti-horário);
  - `areaAt` com área grande A (0..20) e pequena B (5..10) sobrepostas: ponto (6,6) → B; (15,15) → A; (30,30) → null;
  - `areaOfItem` de um brocário com `on: "P-01"` cujo pescador está dentro de B, mas com x/z próprios fora → B;
  - `itemsInArea(layout,"B")` devolve kanban, gaveteiro, quadro, pescador, brocário na ordem de `MEMBER_KINDS`, com `label` "Kanban"/"Gaveteiro"/"Quadro"/...;
  - `areaOfItem(layout, "nao-existe")` → null.
- [ ] **Step 2:** rodar `node --test src/projects/logistica/domain/hangar/areaMembers.test.js` → FAIL (módulo não existe).
- [ ] **Step 3:** implementar.
- [ ] **Step 4:** rodar de novo → PASS.
- [ ] **Step 5:** commit "Áreas: regra de que área é cada item".

### Task 2: Área nos cards e "Nesta área"

**Files:**
- Create: `src/projects/logistica/ui/hangar/AreaTag.jsx` (`AreaTag({ area })` → `<small className="log-area-tag">` com bolinha na cor do tipo e "Área: <nome>" ou "Sem área")
- Create: `src/projects/logistica/ui/hangar/AreaItems.jsx` (`AreaItems({ items, onPick })` → seção "Nesta área" com contagem e botões `label · nome`; vazia → "Nenhum item dentro desta área.")
- Modify: `ui/hangar/DetailCard.jsx` (kanban: `<AreaTag>`; área: passa `items={itemsInArea(layout, area.id)}` e `onPickItem` ao `AreaCard`)
- Modify: `ui/hangar/AreaCard.jsx` (renderiza `<AreaItems>` depois do bloco de materiais; continua ≤ 300 linhas)
- Modify: `ui/hangar/CabinetCard.jsx`, `BrocarioCard.jsx`, `PescadorCard.jsx` (prop nova `area = undefined`; quando definida, `<AreaTag area={area}>` logo abaixo do título)
- Modify: `app/HangarCards.jsx`, `app/MobileContent.jsx` (calculam `areaOfItem(layout, id)` e passam `area`; passam `onPickItem` = `pickFromList` / `h.search.pickFromList`)
- Modify: `styles/` — CSS de `.log-area-tag` e `.log-area-items` num arquivo novo `styles/29-area-items.css`, importado em `styles/index.css`.
- Test: `ui/hangar/areaItems.test.js` — renderização estática (`react-dom/server` `renderToStaticMarkup`, como nos testes de UI existentes) de `AreaTag` com e sem área, e `AreaItems` vazio/com 2 itens.

**Interfaces:** Consumes Task 1 (`areaOfItem`, `itemsInArea`, `AREA_TYPES` para a cor).

- [ ] Step 1: teste falhando (`AreaTag` com `{name:"Asa KC-390", type:"wing"}` contém "Área: Asa KC-390"; sem área contém "Sem área"; `AreaItems` com `[]` contém "Nenhum item"; com 2 itens contém "Nesta área" e "2").
- [ ] Step 2: rodar → FAIL. Step 3: implementar componentes e ligar nos cards. Step 4: rodar → PASS; suíte + lint.
- [ ] Step 5: commit "Cards mostram a área do item e a área lista os itens".

### Task 3: Área na busca

**Files:**
- Modify: `domain/search/searchFactory.js` — `factoryMatches`, `factoryToolMatches`, `factoryPescadorMatches` acrescentam `areaName` (nome da área do kanban / gaveteiro-ou-brocário / pescador no layout daquele prédio, ou `""`).
- Modify: `domain/stock/stock.js` `groupResults` — leva `areaName` para o grupo.
- Modify: `ui/shell/SearchBox.jsx` — quando `areaName`, a linha de código vira `<código> · <areaName>`.
- Test: `domain/search/searchFactory.test.js` (casos novos).

**Interfaces:** Consumes Task 1 (`areaAt`, `itemPosition`). `factoryMatches` usa `b.content` como layout.

- [ ] Step 1: testes falhando — fábrica com 1 hangar, área "Asa KC-390" contendo o kanban K-01 e o gaveteiro G-01: `factoryMatches(...)[0].areaName === "Asa KC-390"`, `groupResults(...)[0].areaName === "Asa KC-390"`, ferramenta do G-01 com `areaName` igual; kanban fora de área → `""`.
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS + suíte.
- [ ] Step 5: commit "Busca mostra a área do resultado".

### Task 4: Destaque na cena

**Files:**
- Create: `scene/hangar/areaMarks.js` — `buildAreaMarks(items:[{x,z}], color:string) -> { group: THREE.Group, dispose() }`: um anel achatado no chão (y = 0.03) em volta de cada item, cor do tipo da área, `depthWrite: false`, transparente ~0.85.
- Modify: `scene/hangar/drawnLayer.js` — dentro de `showSupply(id)`: também remove/descarta as marcas anteriores e, se `id` é área, cria `buildAreaMarks(itemsInArea(layout, id), AREA_TYPES[type].color)`; descarta no `dispose`.
- Modify: `scene/hangar/useHangarScene.js` — o efeito que chama `showSupply` também depende das posições de gaveteiros, brocários e pescadores (para as marcas acompanharem quando algo é movido).
- Test: `scene/hangar/areaMarks.test.js` — 3 itens → 3 filhos no grupo; `dispose()` sem erro; lista vazia → grupo vazio.

- [ ] Step 1–4: TDD como acima. Step 5: commit "Cena destaca os itens da área selecionada".

### Task 5: Bordo de ataque — dados

**Files:**
- Modify: `domain/hangar/stationLayout.js` — `AREA_TYPES.leading = { label: "Bordo de ataque", color: "#0e9fb5", short: "BORDO DE ATAQUE" }` (antes de `jigs`); `FOOTPRINT.kc390.leading = [9, 5]`, `FOOTPRINT.tucano.leading = [6, 3.5]`.
- Modify: `domain/stations/stationStatus.js` — `STEPS.leading = ["Posicionar nervuras no gabarito", "Fixar o revestimento", "Furação", "Rebitagem", "Inspeção de qualidade"]`; `DEFAULT_MATERIALS.leading` = mesmos da `wing`; `JIG_PREFIX.leading = "GAB-BA"`.
- Modify: `ui/hangar/AreaPresetCard.jsx` — `PRESET_TYPES` com `"leading"` depois de `"tail"`.
- Modify: `scene/models/catalog.js` — `"station-leading": entry([9, 5, 4], "unit")`.
- Test: `domain/hangar/stationLayout.test.js`, `domain/stations/stationStatus.test.js` (casos novos).

- [ ] Step 1: testes falhando — `sanitizeArea({type:"leading"}).type === "leading"`; `sanitizeArea({type:"xyz"}).type === "generic"`; `hasModel("leading")` e `hasStage("leading")` true; `presetSize("leading","kc390")` não nulo; `stationDefaults("leading","tucano").jig.code === "GAB-BA-ST-01"` e `"GAB-BA-390-01"` para kc390; `stepOf({type:"leading", progress:0}).label === "Posicionar nervuras no gabarito"` e `total === 5`.
- [ ] Step 2: FAIL. Step 3: implementar. Step 4: PASS + suíte (o teste de catálogo/estações existente que percorre tipos deve continuar passando — se exigir construtor 3D, a Task 6 resolve; registre como Ruling se precisar ordenar).
- [ ] Step 5: commit "Estação Bordo de ataque: tipo, tamanho, etapas e gabarito".

### Task 6: Bordo de ataque — modelo 3D (Sonnet)

**Files:**
- Create: `scene/hangar/station/leadingEdge.js` — `leadingEdgeStation(g, aircraft, stage)`, no padrão de `wingStation` em `stations.js` (usa `kit.js`, `jigs.js`: `bench`, `cradle`, `platform`, `toolCart`, `portal`).
  - Peça: perfil em "D" do bordo de ataque deitado no eixo X (comprimento ~7 m KC-390 / ~4,5 m Super Tucano), nariz arredondado para um lado, segurado por berços/gabarito horizontal.
  - `skeleton`: só nervuras em "D" espaçadas + longarina traseira; `skin`: nervuras + painel curvo cobrindo parte; `complete`: painel inteiro, pintado.
  - Plataforma de trabalho de um lado, bancada e carrinho de ferramentas do outro; cabe em `FOOTPRINT` (9×5 / 6×3,5).
- Modify: `scene/hangar/station/stations.js` — `BUILDERS.leading = leadingEdgeStation` (import).
- Test: `scene/hangar/station/leadingEdge.test.js` — para cada aeronave e etapa, o grupo tem filhos, e a caixa envolvente (`Box3`) cabe em `FOOTPRINT` em X/Z; `complete` tem mais malhas de revestimento que `skeleton`.

- [ ] Step 1–4: TDD. Step 5: commit "Estação Bordo de ataque: modelo 3D".

### Task 7: Conferir, revisar, enviar

- [ ] `dev-local` (5175), PC e celular (375×812): desenhar área Bordo de ataque KC e ST; ver esqueleto/revestimento/completa mudando com o progresso; selecionar área com kanban e gaveteiro dentro → anéis + "Nesta área"; tocar num item → vai até ele; card do gaveteiro mostra "Área: …"; busca mostra "· <área>".
- [ ] Suíte, lint, build verdes. Revisão final (Opus) do intervalo inteiro. Commit, push na main.
