# Várias estações por área — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a área vira uma célula com uma lista de estações, cada uma arrastável/girável dentro da área, com card próprio.

**Architecture:** o dado novo é `area.stations[]`. Uma função pura converte cada estação numa **área virtual** (retângulo do tamanho da estação em x, z, rotação, com os campos de estação), e tudo o que hoje trabalha com "a área que é estação" (3D, status, timelapse, trabalhadores, fluxo, obstáculos) passa a receber essas áreas virtuais — quase sem mudança nesses módulos. Áreas antigas são lidas como uma estação.

**Tech Stack:** React 18, Three.js, Node test runner. Todos os caminhos abaixo são relativos a `src/projects/logistica/` (exceto `docs/`).

**Spec:** `docs/superpowers/specs/2026-12-15-varias-estacoes-por-area-design.md`

## Global Constraints

- Arquivos de produção ≤ 300 linhas; textos em português; cores só por tokens em CSS/JSX; ui não importa app.
- Testes: `timeout 500 node --test --test-timeout=30000` (na pasta `Logistico-Realista`); `scripts/baixar-recursos.test.mjs` é instável (ENOTEMPTY) — ignorar. Lint `npx.cmd eslint .`; build `npm.cmd run build`.
- Commits com o trailer de `/tmp/trailer.txt` (`{ echo "msg"; cat /tmp/trailer.txt; } | git commit -q -F -`). Branch `estacoes-na-area`.
- Rotação de estação em **graus**, mesmo sentido do `rotation` dos outros itens (o retângulo da estação tem direção `-rotation·π/180` no plano XZ, como `stationObstacle`).
- Layout antigo abre igual: mesma posição, escala e dados da estação.
- Edição só no modo editar (`viewOnly` recusa tudo).

## Review Focus

1. Área antiga (sem `stations`) com estação: depois de abrir e editar outra coisa, a estação continua no mesmo lugar, escala, andamento, materiais e gabarito (a primeira gravação não pode deslocar nem zerar nada). → teste em T1 (`legacy round-trip`).
2. Área girada (ex.: 30°) com 2 estações: mover/girar a área mantém as estações dentro e nas mesmas posições relativas. → teste em T2.
3. Estação que não cabe em lugar nenhum da área: "+ Estação" avisa "Área sem espaço livre" e não grava nada. → teste em T2.
4. Kanban/gaveteiro arrastado sobre uma estação de uma área **genérica**: recusado (hoje só áreas com tipo de estação bloqueiam). → teste em T3.
5. Apagar a área selecionada com estações, ou apagar uma estação selecionada: seleção e card fecham sem erro (id some). → verificação no navegador em T7.

---

### Task 1: Modelo das estações (puro)

**Files:**
- Create: `domain/stations/stations.js`, `domain/stations/stations.test.js`

**Interfaces — Produces:**
- `STATION_TYPES: string[]` = `["fuselage","wing","tail","leading","final","jigs"]`.
- `areaStations(area): Station[]` — `area.stations` se for array; senão, se `hasModel(area.type)` e ≥3 pontos, **uma** estação legada `{ id: "E-" + area.id, type, aircraft, stage, progress, status, materials, jig, x, z, rotation }` tirada dos campos da área, com `x,z` = centro de `stationFit(area).rect` e `rotation = -deg(rect.angle)`; senão `[]`.
- `stationScale(area, station): number` — `stationFit({ ...area, type: station.type, aircraft: station.aircraft }).scale` (regra da maquete: encolhe só se não couber na área sozinha).
- `stationArea(area, station): VirtualArea` — `{ ...station, name: area.name, areaId: area.id, points: rectPoints(x, z, long, short, -rad(rotation)) }` com `long/short` = maior/menor lado de `FOOTPRINT[aircraft][type]·scale + 2·MARGIN` (exportar `MARGIN` de `stationLayout.js`). Deve dar `stationFit(virtual).scale === stationScale(area, station)` e `rect` centrado em `x,z`.
- `allStations(layout): { area, station, virtual }[]`; `findStation(layout, id): { area, station } | null`.
- `stationObstacles(layout): Obstacle[]` — `stationObstacle(virtual)` com `id = station.id`.
- `areaSummary(area, kanbans, now, pescadores): { count, status, andon, aircraft, progress }` — pior status (`stopped > waiting > working > idle`), `aircraft` só se todas iguais (senão `null`), `progress` da única estação quando `count === 1` (senão `null`).
- `materialize(area): Area` — grava `stations: areaStations(area)` e remove da área `progress, stage, status, materials, jig` (mantém `type`, `aircraft`, `name`, `points`).

- [ ] **Step 1: testes** (`stations.test.js`): área legada vira 1 estação com id `E-<areaId>` e os mesmos campos; `stationFit(stationArea(...))` dá o mesmo `scale` e o mesmo centro que `stationFit(area)` legada (tolerância 1e-6), inclusive numa área girada 30° e numa cauda (peça mais larga que comprida); **legacy round-trip**: `areaStations(materialize(a))` = `areaStations(a)`; área genérica sem `stations` → `[]`; `areaSummary` com estações `working`+`stopped` → `stopped`/`red`, `aircraft` misto → `null`; `stationObstacles` lista uma por estação.
- [ ] **Step 2:** rodar → FAIL (módulo não existe).
- [ ] **Step 3:** implementar `stations.js`.
- [ ] **Step 4:** rodar → PASS.
- [ ] **Step 5:** commit "Estações: modelo da estação dentro da área".

### Task 2: Edições das estações (puro)

**Files:**
- Create: `domain/stations/stationEdits.js`, `domain/stations/stationEdits.test.js`

**Interfaces — Consumes:** T1. **Produces:**
- `nextStationId(layout): string` — `"E-01"`, `"E-02"`… o menor número livre entre todas as áreas (ids legados `E-A-…` não contam).
- `stationProblem(layout, areaId, { id, type, aircraft, x, z, rotation }): null | { kind: "outside" } | { kind, id }` — os 4 cantos do retângulo **sem a margem** (`FOOTPRINT·scale`) dentro do polígono da área (`pointInPolygon` de `areaMembers.js`); sem sobrepor outra estação (`rectsOverlap` com `stationObstacles`, ignorando a própria); sem sobrepor kanbans, gaveteiros, brocários no chão, pescadores e salas (reusar a lista de `collisionAt` — extrair dela um `itemCollision(rect, layout, skip)` exportado de `placement.js`).
- Toda edição de estação (`addStation`, `updateStation`, `poseStation`, `removeStation`, `moveAreaBy`, `turnAreaBy`) primeiro passa a área por `materialize` (a área antiga é gravada no formato novo na primeira edição).
- `addStation(layout, areaId, type, aircraft, now): { layout, id } | { problem: "Área sem espaço livre" | "Ponto de recolha não recebe estação" }` — `stationDefaults(type, aircraft, now)` + pose: tenta o centro da área e depois uma grade de 0,5 m dentro do retângulo da área, nas rotações da área e +90°; a primeira sem `stationProblem`. Materializa a área antes.
- `updateStation(layout, id, patch)` — mesma regra de `updateArea` hoje (trocar tipo/aeronave completa com `stationDefaults`; trocar tipo troca os materiais).
- `poseStation(layout, id, { x, z, rotation }): { layout } | { problem }` — grava só se `stationProblem` for null.
- `removeStation(layout, id)`.
- `moveAreaBy(layout, areaId, dx, dz)` e `turnAreaBy(layout, areaId, degrees)`: `{ layout } | { problem }` — movem/giram os pontos **e** as estações (giro em torno do centro de `orientedRect(points)`, `rotation += degrees` no sentido de `rotateArea`); recusam se alguma estação passar a ter `stationProblem` de item (`{ kind, id }`; "outside" não acontece num movimento rígido).

- [ ] **Step 1: testes**: `nextStationId` reaproveita o menor livre; `addStation` numa área 20×10 vazia põe no centro; uma segunda estação grande não sobrepõe a primeira; área pequena demais → `{ problem: "Área sem espaço livre" }` e layout intacto; área `pickup` → `{ problem: "Ponto de recolha não recebe estação" }`; `updateStation` numa área legada grava `stations` e tira os campos antigos da área; `poseStation` fora da área → `{ problem: { kind: "outside" } }`; em cima de kanban → `{ kind: "kanban" }`; `turnAreaBy` 90° numa área girada 30° com 2 estações: estações continuam dentro e com a mesma distância entre si; `moveAreaBy` para cima de um kanban → `problem`; `updateStation` trocando tipo troca materiais; `removeStation` tira só ela.
- [ ] **Step 2:** FAIL. **Step 3:** implementar (e `itemCollision` em `placement.js`, com `collisionAt` passando a usá-lo). **Step 4:** PASS + suíte de `placement`.
- [ ] **Step 5:** commit "Estações: criar, mover, girar e remover dentro da área".

### Task 3: Quem desvia das estações

**Files:**
- Modify: `domain/hangar/placement.js` (bloco das áreas em `collisionAt` → `stationObstacles(layout)`, `{ kind: "station", id }`), `domain/rooms/roomPlacement.js`, `app/replenish/cartPlans.js`, `app/useHangarNav.js` (trocar `layout.areas.map(stationObstacle)` por `stationObstacles(layout)`; chave de cache com `allStations` x,z,rotation,tipo,aeronave), `domain/stations/stationStatus.js` (`flowLinks` recebe as áreas virtuais: quem chama passa `allStations(layout).map(s => s.virtual)`), `app/useKeyboardShortcuts.js` (texto `station: "em cima da estação"`).
- Test: `domain/hangar/placement.test.js`, `domain/stations/stationStatus.test.js`.

- [ ] **Step 1: testes**: kanban sobre estação de área `generic` com `stations` → `{ kind: "station" }`; área legada continua bloqueando como antes; `flowLinks` com áreas virtuais liga asa → montagem final por id de estação.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS + suíte inteira.
- [ ] **Step 5:** commit "Estações: kanbans, salas, GPS e carrinho desviam de todas".

### Task 4: Estações no 3D

**Files:**
- Modify: `scene/hangar/drawnLayer.js` (por área: piso + decor com `areaSummary`; por estação: raiz `"station:<id>"` com `userData.kind = "station"`, `userData.id`, `userData.areaId`, `buildStationModel(virtual)` + `buildWorkers(virtual, estado)`; chave de refazer por estação com os campos de hoje; varredura de etapa e timelapse por **id da estação**; fluxo com as áreas virtuais; linhas de abastecimento: estação selecionada → `supplyLinks(virtual)`; área selecionada → as marcas dos itens + as linhas de todas as estações dela), `scene/hangar/buildAreaDecor.js` (`buildAreaDecor(area, summary)`: andon de `summary.andon`; subtítulo: 1 estação = como hoje "Situação · N%"; várias = "N estações · <pior situação>"; 0 = sem subtítulo; `areaLabel` usa `summary.aircraft`), `scene/hangar/pointerInput.js` (clicar estação seleciona o id dela; com a estação já selecionada, arrastar move o grupo e no soltar chama `deps.onPoseStation(id, pose)`; arrastar a área chama `deps.onMoveArea(id, dx, dz)` no lugar do `setLayout` direto), `app/useKeyboardShortcuts.js` (R / Shift+R gira a estação selecionada 15°; WASD empurra 0,5 m; áreas usam `moveAreaBy/turnAreaBy`).
- Ajustar `drawnLayer` para ficar ≤ 300 linhas (extrair a parte das estações para `scene/hangar/stationLayer.js` se precisar).

- [ ] **Step 1:** teste puro do texto do totem (exportar `areaSignText(summary, area)` de `buildAreaDecor.js`): 1 estação → "Em montagem · 40%"; 3 estações com uma parada → "3 estações · Parada"; 0 → "".
- [ ] **Step 2:** FAIL. **Step 3:** implementar o 3D e o arrasto. **Step 4:** PASS + lint.
- [ ] **Step 5:** commit "Estações: cada uma no 3D, arrastável e girável".

### Task 5: Cards (PC)

**Files:**
- Create: `ui/hangar/StationCard.jsx` (o miolo de estação do `AreaCard` de hoje: andon, tipo de peça (só `STATION_TYPES`), aeronave, situação, progresso, materiais, gabarito, modelo/escala, timelapse, rota; mais girar ±15°, aviso "Fora da área — arraste para dentro" quando `stationProblem` der `outside`, e "Segure para remover estação"), `ui/hangar/AreaStations.jsx` (lista das estações com o ponto de status e "+ Estação": tipo sugerido = tipo da área se for de estação, senão asa; aeronave = a da área).
- Modify: `ui/hangar/AreaCard.jsx` (vira o card da célula: nome, tipo da área (todos os `AREA_TYPES`, **sem** criar/apagar estações), resumo `areaSummary`, `AreaStations`, itens, rota, girar, "Ajustar ao tamanho da estação" só quando a área tem exatamente 1 estação, remover área), `ui/hangar/DetailCard.jsx` (id selecionado que é estação → `StationCard`), `app/useDrawingTools.js` (`addStation`, `updateStation`, `poseStation`, `rotateStationBy`, `removeStation`, `moveArea`, `turnArea` usando T2 e avisando o `problem`; `placeArea` cria a área com `stations: [estação nova]`; `updateArea` deixa de chamar `stationDefaults`; timelapse por id de estação), `app/HangarScreen.jsx` e `app/HangarCards.jsx` (passar as ações; `HangarScreen` ≤ 300 linhas), `ui/hangar/ListCard.jsx` (status da área por `areaSummary`).
- Busca: se `searchFactory.js` listar áreas com status, usar `areaSummary`.

- [ ] **Step 1:** teste puro de `stationCardInfo` se algum cálculo novo sair do JSX (ex.: rótulo "maquete N%"); senão, coberto por T1/T2 e pela verificação no navegador (sem testes de render no repo).
- [ ] **Step 2–4:** implementar, lint, suíte.
- [ ] **Step 5:** commit "Estações: card da estação e card da área com a lista".

### Task 6: Celular

**Files:**
- Modify: `domain/mobile/bubbles.js` (`station: ["Ver estação", "Ir até"]` / edição `["Mover", "Ver estação", "Apagar"]`), `app/useMobileSelection.js` (`kindOf` reconhece estação; "Ver estação" abre `{ type: "station", id }`; "Apagar" estação → `removeStation` com desfazer), `app/MobileContent.jsx` (renderiza `StationCard`), `domain/hangar/tapMove.js` (kind `"station"`: pose `{x,z,rotation}` da estação, `placeProblem` → `stationProblem`, `rotateMove` gira 15°, `commitMove` → `poseStation`; kind `"area"` passa a usar `moveAreaBy`).
- Test: `domain/hangar/tapMove.test.js`, `domain/mobile/bubbles.test.js`.

- [ ] **Step 1: testes**: `startMove` numa estação devolve kind `"station"` com a pose dela; `placeAt` fora da área → `problem.kind === "outside"`; `commitMove` grava x, z e rotação; mover área por toque leva as estações; bolhas da estação.
- [ ] **Step 2:** FAIL. **Step 3:** implementar. **Step 4:** PASS.
- [ ] **Step 5:** commit "Estações: mover e abrir no celular".

### Task 7: Verificação, revisão e envio

- [ ] Navegador (dev-local, `?hangar=H-02`): área antiga abre igual (mesmo lugar e escala); "+ Estação" põe uma segunda; arrastar dentro funciona e fora recusa; R gira; mover/girar a área leva as estações; kanban sobre estação recusado; card da estação abre ao clicar; timelapse da estação; apagar estação e apagar área fecham o card sem erro; celular: Mover e Ver estação. Console sem erros.
- [ ] Suíte, lint, build.
- [ ] Revisão final da branch (Opus), correções com teste que falha antes.
- [ ] Merge em main e push (autorizado).
