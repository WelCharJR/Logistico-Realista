# Armário pescador — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Novo móvel "Armário pescador" no hangar: caixas empilhadas com caixinhas (nome + código), visível em 3D, no cartão, na busca, nas estações, no PC e no celular.

**Architecture:** O armário segue o caminho do gaveteiro em cada camada:
- **domínio:** `domain/pescador/` (medidas, normalização e edições puras) e a busca em `searchFactory`;
- **cena:** `buildPescador`, `pescadorLayer` e `pescadorControl`;
- **app:** `usePescador` e `PescadorCard`.

O clique numa caixa reaproveita o caminho de clique da gaveta (`userData.drawerId` / `toolId` → `onOpenDrawerRef`). No app, um despachante manda para o gaveteiro ou para o pescador, conforme o id.

**Tech Stack:** React 18, Three.js 0.187, `node --test`. Sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-05-armario-pescador-design.md` (aprovado pelo Wel).

**Pontos de ligação (Graphify, commit 47e21a0):** o gaveteiro está ligado em:
- `layout.js`, `backup.js`;
- `placement.js`, `tapMove.js`, `items.js`;
- `peek.js`, `focus.js`, `bubbles.js`, `tap.js`;
- `searchFactory.js`, `useMaterialSearch.js`, `SearchBox.jsx`;
- `createStage.js`, `cabinetLayer.js`, `drawerControl.js`, `useHangarScene.js`, `pointerInput.js`, `touchInput.js`, `dragItem.js`, `tapMovePreview.js`, `screenOf.js`;
- `useCabinet.js`, `HangarCards.jsx`, `HangarScreen.jsx`, `TopBar.jsx`;
- `useMobileHangar.js`, `useMobileSelection.js`, `MobileContent.jsx`, `AddButton.jsx`, `MobileHangarScreen.jsx`.

## Global Constraints

- Camadas app → ui → scene → domain. No máximo **300 linhas** por arquivo de produção (`architecture.test.js`). Cores só por tokens (`noLooseColors`) e contraste testado.
- Ids: `PE-NN` (próximo livre no hangar). Caixas `"1".."N"`, sempre pela posição (1 = a de baixo). Caixinhas `A1..A{perSide}` e `B1..B{perSide}`.
- Valores: armário novo com **10 caixas**; de **1 a 20** caixas; caixa nova **2 × 5**; `perSide` de **3 a 8**; `sides` sempre 2.
- Pôr e tirar caixas só **no topo**.
- Caixinha = `{ id, name, code }`. Sem quantidade, mínimo ou alertas: o pescador nunca entra em `stockAlerts`, KPIs nem raio-X de estoque.
- A busca de texto e código usa a mesma regra de `matchSlots` (exato sem diferenciar maiúsculas com código escolhido; senão, substring de "código + nome"). Caixinha só com nome entra na busca por texto.
- As estações usam `sameMaterial`. Material só no pescador tem `status: "pescador"`, que não bloqueia a estação nem gera aviso.
- Textos: rótulo do móvel "Armário pescador"; nome padrão "Novo pescador"; resultado `PE-01 · Caixa 3 · A2`; estação `No pescador PE-01 · Caixa 3 · A2`.
- Kanban e gaveteiro não mudam de comportamento.

## Review Focus

1. **Fábrica salva antes desta mudança** (layout sem `pescadores`): abre com `pescadores: []`, sem erro. Teste na Task 1.
2. **Backup com pescador malformado** (sem `boxes`, ou `boxes` com 0 ou 21 itens): `readBackup` devolve `null`. Teste na Task 1.
3. **Tirar a caixa de cima ou diminuir o formato com conteúdo:** a função devolve `lost > 0`, o app pergunta, e "Cancelar" não muda nada. Teste puro na Task 2; confirmação na Task 7.
4. **O mesmo código num kanban e numa caixinha:** aparece nos dois grupos da busca. Teste na Task 4.
5. **Apagar o armário com uma caixa aberta**, aqui ou por outro editor na nuvem: a caixa fecha, a câmera volta, e o "Desfazer" do celular põe o armário de volta. Teste puro de `restoreItem` na Task 3; fechar na Task 7, conferido no navegador.

---

### Task 1: Modelo do armário (dados, normalização, backup)

**Files:**
- Create: `src/projects/logistica/domain/pescador/pescador.js`, `pescador.test.js`
- Modify: `domain/hangar/layout.js` (normalizar `pescadores`), `domain/factory/backup.js` (validar), `domain/factory/backup.test.js`

**Interfaces — Produces:**
- `PESCADOR = { w: 0.62, d: 0.46, feet: 0.06, boxH: 0.085, gap: 0.012, top: 0.03, minBoxes: 1, maxBoxes: 20, boxes: 10, sides: 2, perSide: 5, minPerSide: 3, maxPerSide: 8 }`
- `pescadorHeight(boxCount: number) -> number` = `feet + n*(boxH+gap) + top`
- `cellIds(perSide: number) -> string[]`: `["A1".."A{n}", "B1".."B{n}"]`
- `emptyBox(id: string, perSide = 5) -> { id, sides: 2, perSide, cells: [{ id, name: "", code: "" }] }`
- `emptyPescador(id, name, x = 0, z = 0) -> { id, name, x, z, rotation: 0, boxes: [10 caixas vazias] }`
- `nextPescadorId(list) -> "PE-NN"`
- `normalizePescador(raw) -> pescador`:
  - os ids das caixas viram a posição;
  - `perSide` é limitado a 3–8 (padrão 5);
  - as caixinhas são completadas e ordenadas pelos ids esperados, e os textos aparados;
  - caixinhas a mais são descartadas;
  - sem `boxes` válido → 10 caixas vazias.
- `validPescador(raw) -> boolean`: `id` e `name` string; `x` e `z` finitos; `boxes` array com 1 a 20 itens, cada um com `cells` array.
- `layout.pescadores` sempre existe depois de `normalize...` em `layout.js`, ao lado de `cabinets`.

- [ ] **Passo 1: testes que falham** (`pescador.test.js`):
  - `emptyPescador("PE-01","x")` tem 10 caixas com ids "1".."10", cada uma com 10 caixinhas `A1..A5, B1..B5`, todas vazias;
  - `nextPescadorId([{id:"PE-01"},{id:"PE-03"}]) === "PE-02"`;
  - `cellIds(3)` → `["A1","A2","A3","B1","B2","B3"]`;
  - `normalizePescador({ id:"PE-01", name:"a", x:1, z:2, boxes:[{ id:"9", perSide: 99, cells:[{ id:"B2", name:" Arruela ", code:"AN960" }, { id:"Z9", name:"lixo" }] }] })`: 1 caixa com id `"1"`, `perSide` 8, a caixinha `B2` com `{ name:"Arruela", code:"AN960" }`, sem `Z9`, total de 16 caixinhas;
  - `normalizePescador({ id:"PE-02", name:"", x:0, z:0 })` → 10 caixas;
  - `validPescador`: um bom → `true`; `boxes: []` → `false`; 21 caixas → `false`; sem `boxes` → `false`; `x: NaN` → `false`;
  - `pescadorHeight(10)` ≈ `0.06 + 10*0.097 + 0.03`.

  Em `backup.test.js`:
  - hangar com `content.pescadores` válido → lido;
  - com um pescador inválido → `null`;
  - sem `pescadores` → lido, e o layout normalizado tem `pescadores: []`.
- [ ] **Passo 2:** `node --test src/projects/logistica/domain/pescador/pescador.test.js src/projects/logistica/domain/factory/backup.test.js` → FAIL.
- [ ] **Passo 3:** implementar. O `backup.js` valida `pescadores` como faz com `cabinets` (`null` ou um array em que todos passam em `validPescador`).
- [ ] **Passo 4:** os mesmos testes passam, e `npm test` também.
- [ ] **Passo 5:** commit `feat(pescador): modelo do armário (caixas e caixinhas), normalização e backup`.

### Task 2: Edições do armário

**Files:** Create `domain/pescador/pescadorEdits.js`, `pescadorEdits.test.js`

**Interfaces:**
- **Consumes:** Task 1.
- **Produces** (funções puras `layout -> resultado`):
  - `findPescador(layout, id) -> pescador | null`
  - `addPescador(layout, name, x = 0, z = 0) -> { id, layout }` (nome vazio → "Novo pescador")
  - `renamePescador(layout, id, name) -> layout`
  - `rotatePescador(layout, id, delta) -> layout`
  - `removePescador(layout, id) -> layout`
  - `addBox(layout, id) -> { layout } | { error: "max" }` (caixa nova no topo, 2 × 5)
  - `removeTopBox(layout, id) -> { layout, lost } | { error: "min" }` (`lost` = caixinhas preenchidas da caixa tirada)
  - `setBoxFormat(layout, id, boxId, perSide) -> { layout, lost }`:
    - mantém o conteúdo das caixinhas que continuam existindo (`A1..A{n}`, `B1..B{n}`);
    - `lost` conta as preenchidas que somem;
    - `perSide` fora de 3–8 → limitado.
  - `setCell(layout, id, boxId, cellId, { name, code }) -> layout` (textos aparados; código em maiúsculas)
  - `filledCount(box) -> number` (caixinha com nome ou código)

- [ ] **Passo 1: testes que falham:**
  - `addPescador` com nome `"  "` → nome "Novo pescador", id `PE-01`; o segundo é `PE-02`;
  - `addBox` com 10 caixas → 11, e a nova tem id `"11"`; com 20 → `{ error: "max" }`;
  - `removeTopBox`: tira a última; `lost` é 2 quando ela tem 2 caixinhas preenchidas; com 1 caixa → `{ error: "min" }`; as outras caixas mantêm id e conteúdo;
  - `setBoxFormat` de 5 para 3 com `A4` e `B5` preenchidas → `lost: 2`, e `A1` preservada; de 5 para 7 → `lost: 0`, com `A6`, `A7`, `B6`, `B7` vazias;
  - `setCell` grava `{ name: "Arruela", code: "AN960-10" }` a partir de `(" Arruela ", "an960-10 ")`;
  - `rotatePescador(…, -90)` em 0 → 270;
  - `removePescador` tira só o pedido.
- [ ] **Passo 2:** `node --test src/projects/logistica/domain/pescador/pescadorEdits.test.js` → FAIL.
- [ ] **Passo 3:** implementar, no mesmo estilo de `cabinetEdits.js` (`withPescador`).
- [ ] **Passo 4:** PASS.
- [ ] **Passo 5:** commit `feat(pescador): edições (caixas no topo, formato, caixinhas)`.

### Task 3: O armário no hangar (colisão, mover, itens, celular)

**Files:** Modify, com os respectivos testes:
- `domain/hangar/placement.js`
- `domain/hangar/tapMove.js`
- `domain/hangar/items.js`
- `domain/mobile/peek.js`
- `domain/mobile/focus.js`
- `domain/mobile/bubbles.js`
- `domain/mobile/tap.js`

**Interfaces:**
- **Consumes:** `PESCADOR`, `addPescador`.
- **Produces:**
  - `kind "pescador"` em `collisionAt` e no `HALF` de `placement`/`tapMove`, com `halfX = PESCADOR.w/2` e `halfZ = PESCADOR.d/2`; o pescador entra em "outros" (alinhamento e colisão);
  - `LISTS` passa a incluir `"pescadores"`;
  - `addPescadorAt(layout, { x, z }) -> { id, layout }`;
  - `peekFor`: título = nome; subtítulo "N caixas";
  - `focusView`: `{ x, z, radius: 5, angle }`;
  - `actionsFor("pescador", false)` → `["Ver caixas", "Ir até"]`; `actionsFor("pescador", true)` → `["Ver caixas", "Ir até", "Mover", "Apagar"]`, na mesma ordem que o gaveteiro usa;
  - `routeTap(hit, { selected, contentId, openCabinetId, openPescadorId })`: `hit.kind === "pescador" && hit.drawerId && openPescadorId === hit.id` → `{ type: "openDrawer", id, drawerId, toolId }`.

- [ ] **Passo 1: testes que falham**, um em cada arquivo de teste existente:
  - `collisionAt` de um kanban em cima de um pescador → `{ kind: "pescador", id: "PE-01" }`;
  - `removeWithUndo` + `restoreItem` de um pescador o põe de volta no mesmo índice;
  - `addPescadorAt(l, { x: 3, z: 4 })` → pescador em (3, 4);
  - `peekFor` → `{ title: "Pescador A", subtitle: "10 caixas" }`;
  - `focusView` → `radius` 5;
  - as listas de `actionsFor` acima;
  - `routeTap` abre a caixa com o armário selecionado, e sem ele só seleciona.
- [ ] **Passo 2:** rodar os 7 arquivos de teste → FAIL nos casos novos.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** `npm test` → PASS.
- [ ] **Passo 5:** commit `feat(pescador): armário no hangar (colisão, mover, criar e apagar no celular)`.

### Task 4: Busca

**Files:** Modify `domain/search/searchFactory.js` e `searchFactory.test.js`

**Interfaces — Produces:**
- `matchPescador(pescadores, query, exactCode = null) -> [{ pescador, box, cell }]`:
  - regra de `matchSlots`;
  - **inclui** caixinhas só com nome na busca por texto (comparando "código + nome");
  - com `exactCode`, só caixinhas com aquele código.
- `factoryPescadorMatches(factory, query, { exactCode, firstId }) -> [{ buildingId, buildingName, pescador, box, cell }]`, na ordem de hangares de `factoryMatches`.
- `searchFactory` acrescenta `{ kind: "pescador", buildingId, buildingName, pescadorId, boxId, cellId, code, name }` depois das ferramentas.

- [ ] **Passo 1: testes que falham:**
  - código `AN960` num kanban e numa caixinha → `factoryMatches` e `factoryPescadorMatches` acham os dois;
  - busca "arruela" acha a caixinha só com nome `"Arruela lisa"` e código vazio;
  - `exactCode: "AN960"` não acha `"AN960-10"` nem uma caixinha só com nome;
  - o hangar atual vem primeiro;
  - `searchFactory` termina com o item `kind: "pescador"`.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** PASS.
- [ ] **Passo 5:** commit `feat(pescador): busca acha as caixinhas (código e nome)`.

### Task 5: Estações consideram o pescador

**Files:**
- Create: `domain/stations/materialText.js`, `materialText.test.js` (sai `materialText`/`MATERIAL_TONE`/`MATERIAL_LABEL` de `AreaCard.jsx`, que está com 299 linhas)
- Modify:
  - `domain/stations/stationStatus.js` e o teste;
  - `ui/hangar/AreaCard.jsx` (recebe `pescadores`);
  - `ui/hangar/ListCard.jsx`;
  - `scene/hangar/drawnLayer.js`;
  - quem renderiza `AreaCard` (passa `layout.pescadores`).

**Interfaces — Produces:**
- `materialState(code, kanbans, now = Date.now(), pescadores = []) -> { code, status, where, stash }`:
  - `stash` = `[{ pescadorId, boxId, cellId }]` das caixinhas cujo código casa por `sameMaterial`;
  - sem kanban e com `stash` → `status: "pescador"`;
  - com kanban, o status continua o do kanban.
- `stationState(area, kanbans = [], now = Date.now(), pescadores = [])`: `"pescador"` não entra em `lacking` nem em `warnings`.
- `materialText(mat) -> string`:
  - `"pescador"` → `"No pescador PE-01 · Caixa 3 · A2"`, mais `" (+N)"` se houver mais de um lugar;
  - kanban **e** pescador → o texto atual do kanban mais `" · também no pescador"`;
  - os demais estados ficam como hoje.
- `MATERIAL_TONE.pescador = "green"` e `MATERIAL_LABEL.pescador = "No pescador"`.

- [ ] **Passo 1: testes que falham:**
  - estação "working" com material só no pescador → `status` continua `"working"`, sem `reasons` nem `warnings`, e `materials[0].status === "pescador"`;
  - material em nenhum lugar → continua `"missing"` e `"waiting"`;
  - material no kanban (cheio) e no pescador → status do kanban, com `stash.length === 1`;
  - `sameMaterial`: o código da estação `"MS21042L3"` casa com a caixinha `"MS21042"`;
  - `materialText` para os três casos.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar. Os três chamadores passam `layout.pescadores` (`drawnLayer`: `layoutRef.current.pescadores`). `supplyLinks` não muda: as linhas são só dos kanbans.
- [ ] **Passo 4:** `npm test` → PASS. `AreaCard.jsx` fica abaixo de 300 linhas.
- [ ] **Passo 5:** commit `feat(estações): material guardado no pescador não aparece mais como "não encontrado"`.

### Task 6: 3D — armário, caixas e clique

**Files:**
- Create:
  - `scene/hangar/buildPescador.js` e teste;
  - `scene/hangar/pescadorLayer.js`;
  - `scene/hangar/pescadorControl.js` e teste;
  - `scene/hangar/useFurnitureSync.js`, com os efeitos de gaveteiro e gaveta tirados de `useHangarScene.js` (294 linhas).
- Modify:
  - `scene/hangar/createStage.js` (`pescadorMeshes: new Map()`);
  - `useHangarScene.js`;
  - `pointerInput.js`, `touchInput.js`, `dragItem.js`, `tapMovePreview.js`, `screenOf.js`.

**Interfaces:**
- **Consumes:** `PESCADOR`, `pescadorHeight`, `cellIds`; `drawerFocus` de `drawerView.js`; `textTexture`, `addBox`, `mat` e `disposeTree` de `core/theme.js`.
- **Produces:**
  - `buildPescador(p) -> THREE.Group`:
    - `userData = { id, kind: "pescador", boxes: [Group] }`;
    - cada caixa é um grupo `userData = { drawerId: box.id, closedZ }`, com um filho `lid` (gira em x pela aresta de trás) e as caixinhas: malhas com `userData.toolId = cellId`, escondidas enquanto a tampa está fechada;
    - a etiqueta com o id fica em cima, como no gaveteiro;
    - altura `pescadorHeight(n)`.
  - `createPescadorLayer(stage) -> { sync(list, { skip }), dispose() }`: igual a `cabinetLayer`. Mudar o número de caixas ou o formato refaz o grupo; mover só reposiciona.
  - `createPescadorControl(stage, { focusRef, rig, layoutRef }) -> { sync(open: { pescadorId, boxId } | null, { stay }), highlight(cellId|null), update(dt), dispose() }`:
    - abrir: a caixa desliza 0,35 m para +z local e a tampa abre 100°, em 220 ms com ease-out (instantâneo com reduced motion);
    - as caixinhas aparecem com o texto (`name || code`) por cima;
    - liga `stage.state.drawerOpen = true` e `closeUp = true`, e a câmera vai até a caixa com `drawerFocus`;
    - fechar devolve tudo e volta a câmera como o `drawerControl` faz, inclusive o `stay`;
    - `highlight` destaca a caixinha.
  - `useFurnitureSync({ sceneApiRef, layout, layoutRef, openDrawer, selectedToolId, openBox, selectedCellId, selectedId })`: os efeitos de sincronização dos dois móveis.
  - `useHangarScene` passa a aceitar `openBox` e `selectedCellId`.
  - **Picking:** as listas de raycast de `pointerInput` e `touchInput` incluem `pescadorMeshes`. O arrasto vale para `kind` `"pescador"` como para `"cabinet"` (não com caixa aberta). O duplo clique num pescador seleciona e aproxima (raio 5), com o aviso `"<nome> · clique numa caixa para abrir"` (ou "toque").
  - `dragItem`, `tapMovePreview` e `screenOf` acham a malha do pescador e usam `PESCADOR.w`/`PESCADOR.d`.

- [ ] **Passo 1: testes que falham:**
  - `buildPescador` com 10 caixas → 10 grupos de caixa, ids "1".."10", e a caixa 1 é a mais baixa;
  - formato 2 × 3 → 6 malhas de caixinha;
  - `pescadorControl`, com um palco falso como em `drawerControl.test.js`:
    - `sync({ pescadorId, boxId: "3" })` liga `state.drawerOpen`, chama `focusRef` uma vez, e depois de `update(1)` a caixa 3 está a `closedZ + 0.35`;
    - `sync(null)` desliga `drawerOpen`;
    - pescador que não existe no layout → nada abre.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar. Primeiro mover os efeitos do gaveteiro para `useFurnitureSync` (os testes atuais continuam passando), depois acrescentar o pescador. Cores do armário: corpo cinza-azulado e caixas translúcidas azuis, com constantes de cor da cena, como em `buildCabinet`.
- [ ] **Passo 4:** `npm test` → PASS, com a arquitetura (≤ 300 linhas) incluída.
- [ ] **Passo 5:** commit `feat(pescador): armário em 3D, caixa que sai e abre, arrastar e clicar`.

### Task 7: App no PC — cartão, busca, criar

**Files:**
- Create: `app/usePescador.js`, `ui/hangar/PescadorCard.jsx`, `styles/21-pescador.css` (importado no `index.css`)
- Modify:
  - `app/HangarScreen.jsx` (hook, despachante do clique, cartão, botão de criar e `openBox` para a cena);
  - `app/HangarCards.jsx`;
  - `ui/shell/TopBar.jsx` (botão "Adicionar armário pescador", ícone `Package`);
  - `app/useMaterialSearch.js` (`pescadorResults`, `pickPescador`, pedido vindo de outro hangar);
  - `ui/shell/SearchBox.jsx` (grupo "Pescador", ícone `Package`, linha `PE-01 · Caixa 3 · A2`);
  - `ui/mobile/MobileTop.jsx`, `app/SiteScreen.jsx` (repassam os props).
  - `ui/hangar/ListCard.jsx` (seção "Armários pescador" com id e nome; tocar seleciona) e `pickFromList` em `useMaterialSearch` (pescador: seleciona e aproxima com `focusView`). O gaveteiro não está nessa lista hoje e continua fora: não é pedido do design.

**Interfaces:**
- **Consumes:** Tasks 1, 2, 4 e 6.
- **Produces:** `usePescador({ layout, setLayout, viewOnly, selected, setSelected, setNotice })` devolve `{ pescador, openBox, cellId, setCellId, onOpenBoxRef, openCell({ pescadorId, boxId, cellId }), openBoxById(boxId), closeBox(), add(), rename(name), rotate(delta), remove(), addBox(), removeTopBox(), setFormat(boxId, perSide), setCell(boxId, cellId, patch) }`:
  - `removeTopBox` e `setFormat` com `lost > 0` perguntam `"A caixa N tem X caixinhas preenchidas que serão apagadas. Continuar?"` e não mudam nada se a pessoa cancelar;
  - o armário que sumiu (apagado aqui ou pela nuvem) fecha a caixa (efeito igual ao de `useCabinet`);
  - Esc fecha.
- **Despachante em `HangarScreen`:** `onOpenDrawerRef.current = (id, drawerId, toolId) => (layout.pescadores.some(p => p.id === id) ? pes.onOpenBoxRef : cab.onOpenDrawerRef).current?.(id, drawerId, toolId)`, passado à cena no lugar de `cab.onOpenDrawerRef`.
- **`PescadorCard`:**
  - cabeçalho com nome editável, id, girar e apagar (modo Editar);
  - lista de caixas de cima para baixo; tocar numa caixa a abre (`openBoxById`);
  - a caixa aberta mostra a grade de 2 linhas (A e B) × `perSide`, cada caixinha com nome e código;
  - no modo Editar, a caixinha escolhida mostra dois campos (nome, código) e "Limpar";
  - botões "Pôr caixa" e "Tirar caixa de cima", e o seletor de formato da caixa aberta (3–8 por lado);
  - fora do modo Editar, só leitura.
- **Busca:** a caixinha neste hangar chama `pes.openCell`; noutro hangar, `onOtherHangar({ buildingId, pescadorId, boxId, cellId, code })`, e o efeito de `pickRef` trata `pick.pescadorId`. Os recentes guardam `cell.code || cell.name`.

- [ ] **Passo 1: teste que falha:** `usePescador` tem lógica que depende do React. A parte que dá para testar puro — a frase de confirmação — fica em `domain/pescador/pescadorEdits.js` como `lossQuestion(boxId, lost) -> string`. Teste: `lossQuestion("3", 2)` → `"A caixa 3 tem 2 caixinhas preenchidas que serão apagadas. Continuar?"` e `lossQuestion("3", 1)` → `"… tem 1 caixinha preenchida que será apagada. Continuar?"`.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar o hook, o cartão, o CSS, a busca e a barra.
- [ ] **Passo 4:** `npm test` → PASS. `npm run build` sem erros.
- [ ] **Passo 5:** commit `feat(pescador): cartão, busca e criação no PC`.

### Task 8: Celular

**Files:** Modify:
- `app/useMobileHangar.js` (cria `usePescador`, despachante e `openBox` para a cena);
- `app/useMobileSelection.js`:
  - `kindOf`/`nameOf` incluem `pescadores`;
  - "Ver caixas" → `content: { type: "pescador", id }`;
  - `routeTap` recebe `openPescadorId: pes.pescador?.id`;
  - o "openDrawer" usa o despachante.
- `app/MobileContent.jsx` (renderiza `PescadorCard`);
- `ui/mobile/AddButton.jsx` (`["pescador", Package, "Pescador"]`);
- `app/MobileHangarScreen.jsx` (criar com `addPescadorAt`, como o gaveteiro).

- [ ] **Passo 1:** sem lógica pura nova: `actionsFor`, `routeTap`, `peekFor`, `focusView` e `addPescadorAt` já foram testados na Task 3. `npm test` continua PASS.
- [ ] **Passo 2:** implementar.
- [ ] **Passo 3:** `npm test` e `npm run build` → PASS.
- [ ] **Passo 4:** commit `feat(celular): armário pescador (criar, ver caixas, mover, apagar)`.

### Task 9: Conferir de verdade e publicar

- [ ] **Passo 1:** build local e `vite preview`, com o Chromium do Playwright (script fora do repositório):
  - **PC 1400 px**, hangar H-02 com `?data=` desligado e a fábrica local:
    - criar um armário, conferir as 10 caixas em 3D;
    - clicar na caixa 3 (sai e abre);
    - preencher A2 com "Arruela"/`AN960`;
    - buscar `AN960` e chegar à caixinha;
    - tirar a caixa de cima e diminuir o formato com conteúdo (aparece a pergunta);
    - tirar fotos.
  - **Celular 390 px:** "+", Pescador, "Ver caixas", tocar numa caixa, apagar e Desfazer.
  - **Estação com o material só no pescador:** o cartão mostra "No pescador PE-01 · Caixa 3 · A2".
- [ ] **Passo 2:** revisão independente da branch (opus). Corrigir com teste o que for Crítico ou Importante.
- [ ] **Passo 3:** enviar para a `main`, esperar a Vercel ficar "Ready" e conferir no endereço publicado que o pescador aparece e a busca funciona.
