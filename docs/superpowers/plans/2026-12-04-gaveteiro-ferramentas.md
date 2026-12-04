# Gaveteiro de ferramentas — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** um gaveteiro de ferramentas interativo no hangar. Cada gaveta abre em 3D com as ferramentas na espuma recortada, e ao lado aparece um cartão com o código, o nome e o estado de cada uma.

**Architecture:**
- O domínio puro fica em `domain/tools/`. Ali ficam os tipos, as medidas, o estado, a distribuição na gaveta e a validação do gaveteiro.
- O que já existe recebe os gaveteiros ao lado dos kanbans: o layout, a fábrica, o backup, a colisão e a busca.
- Na cena, o gaveteiro fechado é um objeto só. Só a gaveta aberta ganha espuma e modelos de ferramenta, carregados na hora: a versão do código, ou o GLB se ele existir.

**Tech Stack:** React 18, Three.js 0.187, Vite 5, node:test (`npm test`).

**Spec:** `docs/superpowers/specs/2026-12-04-gaveteiro-ferramentas-design.md`

Todos os caminhos são relativos a `src/projects/logistica/`, a não ser que o texto diga outra coisa.

## Global Constraints

- Camadas app → ui → scene → domain, verificadas por `architecture.test.js`. `domain/` não importa React nem Three.js.
- Nenhum arquivo de produção pode passar de 300 linhas. Não entra dependência nova.
- `npm test` e `npm run build` precisam passar ao fim de cada tarefa.
- Gaveteiro: **1,1 m de largura × 0,6 m de fundo × 1,0 m de altura**. São **7 gavetas: 5 rasas e 2 fundas**. Não tem logotipo, só uma etiqueta com o código.
- Ids: o gaveteiro é `G-NN` (único no hangar). A ferramenta é `<gaveta>-<NN>`, por exemplo `3-07`.
- Calibração: validade padrão do torquímetro de **180 dias**. O aviso aparece a partir de **15 dias** antes de vencer.
- Datas em texto ISO. Funções que dependem da hora recebem `now` como parâmetro.
- Os GLBs opcionais ficam em `public/recursos/ferramentas/<tipo>.glb`, uma pasta fora do git. Sem o GLB, usa-se o modelo do código.
- Fábricas e backups antigos, sem `cabinets`, continuam abrindo normalmente.
- Commits com autor "Wel" e as linhas de atribuição da sessão.

## Review Focus

1. Um backup de uma versão futura traz um tipo de ferramenta desconhecido. O backup deve abrir, e a ferramenta aparece com a forma genérica (Task 3).
2. Uma gaveta é editada até ficar cheia e depois recebe mais uma ferramenta. O sistema deve recusar e dizer o motivo, e nada pode ficar sobreposto (Task 2).
3. Um gaveteiro é arrastado para cima de um kanban, e um kanban para cima de um gaveteiro. Os dois casos devem ser bloqueados (Task 4).
4. O usuário abre e fecha gavetas 50 vezes seguidas. A memória de GPU deve voltar ao valor de antes, ou seja, os modelos e a espuma precisam ser descartados (Task 9).
5. A busca por um código que existe como material e também como ferramenta deve mostrar os dois, cada um com seu tipo (Task 5).

## Divisão do trabalho

As tarefas marcadas **[Outra IA]** só mexem em arquivos novos ou em arquivos que nenhuma tarefa minha toca ao mesmo tempo. As instruções para ela estão no fim do plano.

| Ordem | Eu (Claude) | Outra IA |
|-------|-------------|----------|
| 1 | Task 1, Task 3 (bases; envio para `main`) | — espera Task 1 e 3 na `main` |
| 2 | Task 4, Task 8 | Task 2, Task 5, Task 6, Task 7 (branch `outra-ia/gaveteiro`) |
| 3 | junto o branch dela; Task 9, Task 10, Task 11 | — |

---

### Task 1: Tipos de ferramenta e estado

**Files:**
- Create: `domain/tools/toolTypes.js`, `domain/tools/toolStatus.js`
- Test: `domain/tools/toolTypes.test.js`, `domain/tools/toolStatus.test.js`

**Interfaces:**
- Produces:
  - `TOOL_TYPES`: `{ [type]: { label: string, sizes: { [size]: { w, d, h } }, calibrates: boolean, calibrationDays: number|null } }`. As medidas estão em metros, da ferramenta deitada na gaveta. `w` é o lado comprido (eixo x da gaveta) e `d` é o fundo.
  - `toolSize(tool) -> { w, d, h }`. Com tipo desconhecido devolve `GENERIC_SIZE`.
  - `isKnownType(type) -> boolean`, `defaultSize(type) -> string`, `GENERIC_SIZE`.
  - `toolStatus(tool, now) -> { out: null|{ who, days }, calibration: null|{ status: "ok"|"due"|"expired"|"unknown", left, interval }, problem: boolean }`.

Valores de `TOOL_TYPES`:

| tipo | label | tamanhos (w × d × h, m) | calibra |
|------|-------|-------------------------|---------|
| `furadeira` | Furadeira | compacta 0,20×0,16×0,055 · grande 0,26×0,20×0,075 | não |
| `martelete` | Martelete | compacta 0,20×0,15×0,055 · grande 0,28×0,19×0,08 | não |
| `parafusadeira` | Parafusadeira | compacta 0,17×0,15×0,05 · grande 0,22×0,19×0,07 | não |
| `torquimetro` | Torquímetro | unica 0,42×0,05×0,035 | sim, 180 dias |
| `chave-mandril` | Chave de mandril | unica 0,11×0,045×0,02 | não |

- `GENERIC_SIZE = { w: 0.15, d: 0.08, h: 0.04 }`.
- `defaultSize`: devolve "grande" para os três tipos que têm dois tamanhos e "unica" para os outros.
- `toolSize`: se o tamanho guardado na ferramenta não existir para aquele tipo, usa o tamanho padrão.

- [ ] **Step 1: Escrever os testes que falham**

```js
test("toolSize: tipo e tamanho; tamanho inválido cai no padrão; tipo desconhecido é genérico", () => {
  assert.deepEqual(toolSize({ type: "furadeira", size: "compacta" }), { w: 0.2, d: 0.16, h: 0.055 });
  assert.deepEqual(toolSize({ type: "furadeira", size: "xx" }), TOOL_TYPES.furadeira.sizes.grande);
  assert.deepEqual(toolSize({ type: "lixadeira" }), GENERIC_SIZE);
});
test("toolStatus: fora, calibração e problema", () => {
  const NOW = Date.parse("2026-12-04T12:00:00Z"), ago = (d) => new Date(NOW - d * 864e5).toISOString();
  assert.equal(toolStatus({ type: "furadeira" }, NOW).problem, false);
  assert.deepEqual(toolStatus({ type: "furadeira", out: { who: "J. Silva", since: ago(2) } }, NOW).out, { who: "J. Silva", days: 2 });
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(170) }, NOW).calibration.status, "due");   // usa 180 do tipo
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(200) }, NOW).calibration.status, "expired");
  assert.equal(toolStatus({ type: "torquimetro", calibratedAt: ago(200) }, NOW).problem, true);
  assert.equal(toolStatus({ type: "furadeira", calibratedAt: ago(10), calibrationDays: 30 }, NOW).calibration.status, "ok");
  assert.equal(toolStatus({ type: "furadeira" }, NOW).calibration, null);  // sem calibração cadastrada
});
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL, porque os módulos ainda não existem.
- [ ] **Step 3: Implementar.** `toolStatus` reaproveita `jigState` de `domain/stations/stationStatus.js`, passando `{ checkedAt: calibratedAt, intervalDays: calibrationDays ?? TOOL_TYPES[type]?.calibrationDays }`. A calibração só existe quando há `calibratedAt`. `problem` é verdadeiro quando há `out` ou quando a calibração está `expired`.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit** com a mensagem `feat(gaveteiro): tipos de ferramenta e estado`.

### Task 2: Distribuição das ferramentas na gaveta [Outra IA]

**Files:**
- Create: `domain/tools/drawerLayout.js`
- Test: `domain/tools/drawerLayout.test.js`

**Interfaces:**
- Consumes: `toolSize` (Task 1), `CABINET` (Task 3).
- Produces:
  - `packDrawer(drawer) -> { spots: [{ toolId, x, z, w, d, h }], overflow: [toolId] }`. Os valores `x` e `z` são o centro do recorte, a partir do centro da gaveta, em metros.
  - `canAdd(drawer, tool) -> { ok: true } | { ok: false, reason: "alta" | "cheia" }`.

Algoritmo, em prateleiras e na ordem de `drawer.tools`:
- A área útil é `CABINET.inner` (largura × fundo). A margem é de 0,03 m e o espaço entre recortes é de 0,02 m.
- As ferramentas vão da esquerda para a direita. Quando a próxima não cabe na largura, ela abre uma nova fileira mais ao fundo. A altura da fileira é o maior `d` daquela fileira.
- Se a ferramenta não cabe no fundo da gaveta, ela vai para `overflow`. Se a altura dela é maior que `CABINET.drawerHeight[drawer.depth]`, ela também vai para `overflow`.
- Nada se sobrepõe.

- [ ] **Step 1: Escrever os testes que falham**

```js
test("15 chaves de mandril cabem numa gaveta rasa sem sobrepor", () => { /* spots.length 15, overflow [] , nenhum par de retângulos se cruza */ });
test("4 furadeiras grandes cabem na funda; não entram na rasa (alta)", () => {
  assert.deepEqual(canAdd(rasa([]), { type: "furadeira", size: "grande" }), { ok: false, reason: "alta" });
  assert.equal(packDrawer(funda(4 furadeiras grandes)).overflow.length, 0);
});
test("furadeira compacta entra na rasa", () => assert.equal(canAdd(rasa([]), { type: "furadeira", size: "compacta" }).ok, true));
test("gaveta cheia recusa com 'cheia'", () => { /* funda com furadeiras até overflow; canAdd → reason "cheia" */ });
test("todos os recortes ficam dentro da área útil", () => { /* |x|+w/2 <= inner.w/2, |z|+d/2 <= inner.d/2 */ });
```

- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar** o algoritmo acima.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit** com a mensagem `feat(gaveteiro): distribuição na gaveta`.

### Task 3: Gaveteiro no layout, na fábrica e no backup

**Files:**
- Create: `domain/tools/cabinet.js`
- Modify: `domain/hangar/layout.js` (`normalizeLayout`), `domain/factory/factory.js` (`sanitizeBuilding`: girar também os `cabinets`), `domain/factory/backup.js` (`readBackup`)
- Test: `domain/tools/cabinet.test.js`, `domain/factory/backup.test.js` (acrescentar casos)

**Interfaces:**
- Produces:
  - `CABINET = { w: 1.1, d: 0.6, h: 1.0, inner: { w: 1.02, d: 0.52 }, drawerHeight: { rasa: 0.06, funda: 0.14 }, drawers: ["rasa","rasa","rasa","rasa","rasa","funda","funda"] }`.
  - `emptyCabinet(id, name, x = 0, z = 0) -> cabinet`, com 7 gavetas de ids "1" a "7" e `tools: []`.
  - `nextCabinetId(cabinets) -> "G-NN"`, o próximo número livre, começando em `G-01`.
  - `nextToolId(drawer) -> "<gaveta>-NN"`.
  - `normalizeCabinet(raw) -> cabinet`. Completa o que falta e descarta ferramentas sem `id`.
  - `validCabinet(raw) -> boolean`. Para ser válido: `id` e `name` em texto, `x` e `z` numéricos, exatamente 7 gavetas, ids de ferramenta únicos no gaveteiro, e todo `out` não nulo com `who` preenchido. O tipo da ferramenta não é validado.
  - O layout ganha `cabinets: []`.

- [ ] **Step 1: Escrever os testes que falham.** Casos:
  - `normalizeLayout({kanbans:[]}).cabinets` é `[]`.
  - Um gaveteiro salvo com 7 gavetas volta igual.
  - `validCabinet` com 6 gavetas, com id repetido ou com `out:{}` dá `false`.
  - Uma ferramenta de tipo `"lixadeira"` dá `true`.
  - `readBackup` aceita um backup antigo sem `cabinets`.
  - `readBackup` recusa um backup com gaveteiro malformado.
  - `readBackup` mantém um gaveteiro válido depois da volta completa: `makeBackup` → `JSON` → `readBackup`.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar.** Em `readBackup`, um hangar só é válido se `content.cabinets` estiver ausente ou for uma lista em que `every(validCabinet)` seja verdadeiro. A validação roda nos dados crus, como já se faz com os kanbans.
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit** com a mensagem `feat(gaveteiro): dados no layout, fábrica e backup`. Enviar para `main`, porque a outra IA começa a partir daqui.

### Task 4: Colisão entre gaveteiro e kanban

**Files:**
- Modify: `domain/hangar/placement.js`
- Test: `domain/hangar/placement.test.js`

**Interfaces:**
- Produces:
  - `collisionAt(item, layout, kind = "kanban") -> { kind: "kanban"|"cabinet"|"area"|"path", id } | null`.
  - A meia-medida do retângulo vem de `kind`. Para o kanban, como hoje: `PLACE.rackHalfX/Z`. Para o gaveteiro: `CABINET.w/2` e `CABINET.d/2`, menos `PLACE.gap`.
  - A função compara com todos os kanbans e todos os gaveteiros, menos o próprio item, que é identificado pelo `id` e pelo `kind`.

- [ ] **Step 1: Escrever os testes que falham.** Casos:
  - Um gaveteiro sobre um kanban devolve `{kind:"kanban"}`.
  - Um kanban sobre um gaveteiro devolve `{kind:"cabinet"}`.
  - Um gaveteiro a 1 m de um kanban devolve `null`.
  - Um gaveteiro dentro de uma área comum devolve `null`.
  - Os testes de kanban que já existem continuam passando sem mudança.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL nos casos novos.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit**.

### Task 5: Busca de ferramentas [Outra IA]

**Files:**
- Modify: `domain/search/searchFactory.js`
- Test: `domain/search/searchFactory.test.js`

**Interfaces:**
- Produces:
  - `matchTools(cabinets, query, exactCode = null) -> [{ cabinet, drawer, tool }]`. Usa as mesmas regras de `matchSlots`: código ou nome, sem diferenciar maiúsculas, e só o código exato quando `exactCode` é passado.
  - `factoryToolMatches(factory, query, { exactCode, firstId }) -> [{ buildingId, buildingName, cabinet, drawer, tool }]`, com a mesma ordem de prédios de `factoryMatches`.
  - `searchFactory` passa a devolver os materiais com `kind: "material"`. Depois deles, para cada prédio, vêm as ferramentas: `{ kind: "ferramenta", buildingId, buildingName, cabinetId, drawerId, toolId, code, name, type }`.
  - `factoryMatches` e `matchSlots` **não mudam**.

- [ ] **Step 1: Escrever os testes que falham.** Casos:
  - Um código que existe como material e como ferramenta aparece nos dois `kind`.
  - Busca por nome sem diferenciar maiúsculas.
  - `exactCode` funciona.
  - Os testes atuais de `searchFactory` continuam passando; acrescentar `kind: "material"` onde comparam objetos inteiros.
- [ ] **Step 2: Rodar** `npm test`. Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar** `npm test`. Esperado: PASS.
- [ ] **Step 5: Commit**.

### Task 6: Gaveteiros de exemplo [Outra IA]

**Files:**
- Create: `domain/demo/exampleCabinets.js`
- Modify: o lugar onde `exampleKanbans` entra na fábrica de demonstração (achar com `grep -rn exampleKanbans domain/demo`)
- Test: `domain/demo/exampleCabinets.test.js`

**Interfaces:**
- Consumes: `emptyCabinet` (Task 3), `canAdd` (Task 2), `toolStatus` (Task 1).
- Produces: `exampleCabinets(now) -> [cabinet]`. São 2 gaveteiros, `G-01` "Gaveteiro linha 3" e `G-02` "Gaveteiro linha 5", colocados perto dos kanbans de exemplo e sem colidir com eles.
  - Os códigos são fictícios: `FER-NNNN` para as ferramentas e `TQ-NNNN` para os torquímetros.
  - As datas são **calculadas a partir de `now`**. Exemplo: um torquímetro calibrado há 170 dias, que fica "vence logo"; outro calibrado há 30 dias, que fica "em dia".
  - No total: pelo menos 2 ferramentas fora (com nome de pessoa fictícia, por exemplo "J. Silva"), 1 torquímetro vencendo e 1 em dia. As gavetas rasas têm de 10 a 15 itens e as fundas de 4 a 6.
  - Só o `G-01` tem torquímetro, porque é ferramenta rara.

- [ ] **Step 1: Escrever os testes que falham.** Casos:
  - Todo gaveteiro passa em `validCabinet`.
  - Toda gaveta tem `packDrawer(...).overflow.length === 0`.
  - Com qualquer `now`, existe uma ferramenta com calibração `"due"`.
  - Existem pelo menos 2 ferramentas com `out`.
  - Nenhum gaveteiro colide (`collisionAt(..., "cabinet")`) com os kanbans de exemplo do mesmo hangar.
- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.**
- [ ] **Step 4: Rodar.** Esperado: PASS.
- [ ] **Step 5: Commit**.

> Esta tarefa usa `collisionAt` com `kind` (Task 4, que é minha). Se a Task 4 ainda não estiver na `main`, deixe esse teste para o fim e me avise. Não implemente a Task 4.

### Task 7: Modelos 3D das ferramentas (código + GLB opcional) [Outra IA]

**Files:**
- Create: `scene/tools/toolMeshes.js` (versões do código), `scene/tools/toolModels.js` (carregamento sob demanda e GLB)
- Test: `scene/tools/toolMeshes.test.js`, `scene/tools/toolModels.test.js`

**Interfaces:**
- Consumes: `toolSize`, `isKnownType` (Task 1).
- Produces:
  - `buildToolMesh(type) -> THREE.Group`. A caixa envolvente do grupo tem tamanho `1 × 1 × 1` e fica centrada em x e z, com a base em y = 0. Quem usa escala o grupo para `w × h × d`. Para tipo desconhecido, devolve uma caixa simples cinza.
  - `createToolModels({ base = "/recursos/ferramentas/", loadGltf }) -> { get(type): Promise<THREE.Group>, dispose() }`.
    - `get` devolve sempre um **clone** pronto para uso.
    - Ele tenta `base + type + ".glb"` uma vez por tipo. Se der certo, usa o GLB normalizado para a caixa 1×1×1. Se falhar ou passar de 4000 triângulos, usa `buildToolMesh`.
    - Um aviso só para o conjunto inteiro, como o `assetStore`.
  - `dispose()` libera as geometrias e materiais guardados.

Formas no código, com materiais `MeshStandardMaterial` e cores sem marca. Cada uma precisa ser reconhecível vista de cima, com no máximo 600 triângulos:
- **Furadeira / parafusadeira**: forma de pistola. Corpo cilíndrico, cabo inclinado e base retangular da bateria. A parafusadeira é mais curta e tem ponta sextavada; a furadeira tem mandril cônico.
- **Martelete**: corpo cilíndrico longo, cabo de pistola e bico fino na frente.
- **Torquímetro**: haste longa com cabeça de catraca redonda numa ponta e cabo emborrachado na outra.
- **Chave de mandril**: um T pequeno com a ponta dentada.

- [ ] **Step 1: Escrever os testes que falham.** Casos:
  - Para cada tipo de `TOOL_TYPES`, a `Box3` de `buildToolMesh(type)` mede 1±0,01 em x, y e z, e tem `min.y` igual a 0.
  - O número de triângulos de cada tipo é no máximo 600.
  - Um tipo desconhecido também cabe na caixa 1×1×1.
  - `get` com um `loadGltf` falso que falha devolve a versão do código e só tenta o arquivo 1 vez em 3 chamadas.
  - `get` com um GLB falso de 10 mil triângulos cai na versão do código.
- [ ] **Step 2: Rodar.** Esperado: FAIL.
- [ ] **Step 3: Implementar.** Para normalizar e contar triângulos, reaproveite `countTriangles` de `scene/models/loadModel.js`.
- [ ] **Step 4: Rodar.** Esperado: PASS.
- [ ] **Step 5: Commit**.

### Task 8: Gaveteiro fechado na cena (montar, clicar, arrastar)

**Files:**
- Create: `scene/hangar/buildCabinet.js`
- Modify:
  - `scene/hangar/createStage.js`: criar `cabinetMeshes: Map` e montar os gaveteiros.
  - `scene/hangar/useHangarScene.js`: sincronizar com `layout.cabinets`.
  - `scene/hangar/picking.js` e `scene/hangar/pointerInput.js`: clique, arrasto e colisão com `kind`.
  - `pointerInput.js` já tem 299 linhas. Antes de mudar, extrair o arrasto para `scene/hangar/dragItem.js`.
- Test: `scene/hangar/buildCabinet.test.js`

**Interfaces:**
- Consumes: `CABINET`, `collisionAt(…, "cabinet")`, `toolStatus`.
- Produces:
  - `buildCabinet(cabinet) -> THREE.Group`, com `userData { id, kind: "cabinet", drawers: [Mesh por gaveta, com userData.drawerId] }`. Corpo laranja, frentes cinza-escuro com puxador, pés e etiqueta com o código.
  - `paintCabinet(group, cabinet, now)`: um ponto vermelho no selo quando alguma ferramenta tem `problem`.
  - O clique chama `setSelected(id)` com `selectedKind = "cabinet"`. O clique numa gaveta chama `onOpenDrawer(cabinetId, drawerId)`.
- [ ] **Step 1:** Escrever o teste que falha. O tamanho do grupo é 1,1 × 1,0 × 0,6 (±0,02). Há 7 gavetas em `userData.drawers`. `paintCabinet` liga o ponto quando há ferramenta fora.
- [ ] **Step 2:** Rodar e ver falhar.
- [ ] **Step 3:** Implementar e integrar à cena. O arrasto usa a colisão e o encaixe dos kanbans (`alignTo` com kanbans e gaveteiros), e mostra o aviso "em cima do kanban" ou "em cima do gaveteiro".
- [ ] **Step 4:** Rodar `npm test` e `npm run build`. Esperado: PASS.
- [ ] **Step 5:** Commit.

### Task 9: Gaveta aberta (vista B)

**Files:**
- Create:
  - `scene/hangar/drawerView.js`: espuma, ferramentas e animação.
  - `scene/hangar/foam.js`: placa de espuma com os recortes.
- Modify: `scene/hangar/useHangarScene.js` (ligar `openDrawer`/`closeDrawer`), `scene/hangar/cameraRig.js` (vista da gaveta)
- Test: `scene/hangar/drawerView.test.js`

**Interfaces:**
- Consumes: `packDrawer` (Task 2), `createToolModels` (Task 7), `toolStatus`, `buildCabinet`.
- Produces: `createDrawerView(stage, { models, reducedMotion }) -> { open(cabinetGroup, cabinet, drawerId), close(), highlight(toolId), pick(raycaster) -> toolId|null, update(dt), dispose() }`.
  - `open`: a gaveta desliza 0,45 m para fora em 0,6 s. A espuma ganha um recorte por `spot`, com profundidade de 70% da altura da ferramenta. Cada ferramenta presente é colocada no recorte com escala `w × h × d`. Uma ferramenta com `out` deixa o recorte vazio e um selo vermelho "falta".
  - As etiquetas aparecem só na ferramenta destacada e nas que faltam.
  - A câmera usa `focusRef` para descer sobre a gaveta, com a gaveta no terço esquerdo da tela.
  - `close`: a gaveta volta, a câmera volta para a vista anterior, e a espuma e os clones são descartados.
  - Com `reducedMotion`, tudo acontece sem animação.
  - Os modelos são pedidos só no `open`.
- [ ] **Step 1:** Escrever os testes que falham, com stage e models falsos:
  - `open` cria um objeto por ferramenta presente e nenhum para as que estão fora.
  - `close` chama `dispose` em todas as geometrias criadas.
  - Abrir e fechar 50 vezes não aumenta o número de filhos da cena.
- [ ] **Step 2:** Rodar e ver falhar.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Rodar `npm test` e `npm run build`.
- [ ] **Step 5:** Commit.

### Task 10: Cartão, ações e busca na tela

**Files:**
- Create:
  - `ui/hangar/CabinetCard.jsx`: lista de gavetas → lista de ferramentas → editor da ferramenta.
  - `app/useCabinetActions.js`: adicionar, renomear, girar e remover gaveteiro; adicionar, editar e remover ferramenta; saída e devolução; registrar calibração.
- Modify:
  - `app/HangarScreen.jsx`: botão "Gaveteiro" ao lado de "Kanban", o cartão e o estado `openDrawer`. O arquivo tem 293 linhas; extrair o que for preciso para não passar de 300.
  - `app/useMaterialSearch.js` e `ui/shell/SearchBox.jsx`: resultados `kind: "ferramenta"` com ícone de ferramenta. Escolher um resultado abre o hangar, o gaveteiro e a gaveta, e destaca a ferramenta.
  - O CSS do cartão, junto com o do kanban.
- Test: `app/useCabinetActions.test.js`, com as funções de atualização puras extraídas para teste.

**Interfaces:**
- Consumes: tudo o que vem antes.
- Produces: ações puras no formato `(layout, ...args) -> layout`: `addCabinet`, `updateTool`, `addTool`, `removeTool`, `checkOut(who, now)`, `checkIn`, `calibrate(now)`.
  - `addTool` recusa com o motivo de `canAdd`, mostrado no cartão como "Não cabe: ferramenta alta para gaveta rasa" ou "Não cabe: gaveta cheia".
  - O modo visualização bloqueia todas as ações.
  - Desfazer e refazer funcionam pelo `setLayout` que já existe.
- [ ] **Step 1:** Escrever os testes das ações puras:
  - `addTool` numa gaveta cheia devolve `{ error: "cheia" }`.
  - `checkOut` grava `{ who, since }`.
  - `calibrate` grava `calibratedAt = now`.
  - `addCabinet` gera `G-01`, depois `G-02`.
  - O torquímetro novo nasce com `calibrationDays` 180.
- [ ] **Step 2:** Rodar e ver falhar.
- [ ] **Step 3:** Implementar as ações, o cartão e a integração com a busca.
  - Os estados no cartão são: "No lugar", "Fora · <pessoa> há N dias", "Calibrar em N dias" e "Calibração vencida".
  - Em tela estreita (abaixo de 720 px), o cartão vai para baixo da cena.
- [ ] **Step 4:** Rodar `npm test` e `npm run build`.
- [ ] **Step 5:** Commit.

### Task 11: Verificação no PC do Wel

- [ ] Abrir `http://localhost:5173` no navegador do app, no PC do Wel, e verificar:
  - Adicionar e arrastar um gaveteiro; ele não sobe em cima de kanban.
  - Abrir cada gaveta dos exemplos; a ferramenta que falta aparece como recorte vazio.
  - Buscar `TQ-` e chegar ao torquímetro.
  - Exportar e importar o backup.
  - Abrir e fechar gavetas 20 vezes e conferir que `renderer.info.memory` volta ao valor de antes.
  - O console fica sem erros.
- [ ] Rodar o `npm test` e o `npm run build` finais e enviar para a `main`.

---

## Instruções para a outra IA

Cole o texto abaixo para a outra IA **depois** que a Task 3 estiver na `main`. Eu aviso quando estiver.

```
Você vai implementar parte do "gaveteiro de ferramentas" no repositório WelCharJR/Logistico-Realista.

1. git pull na main. Crie o branch outra-ia/gaveteiro a partir dela.
2. Leia o design: docs/superpowers/specs/2026-12-04-gaveteiro-ferramentas-design.md
   Leia o plano:  docs/superpowers/plans/2026-12-04-gaveteiro-ferramentas.md
   (seções "Global Constraints" e "Review Focus" valem para você).
3. Faça SOMENTE as tarefas marcadas [Outra IA], nesta ordem: Task 2, Task 5, Task 7, Task 6.
   As Tasks 1 e 3 já estão prontas na main; use o que elas exportam, sem mudar.
4. Em cada tarefa, siga os passos: escreva o teste, veja falhar (npm test), implemente,
   veja passar, um commit por tarefa. Use exatamente os nomes de funções, arquivos e valores do plano.
5. Não mexa em arquivos fora da lista "Files" das suas tarefas. Em especial NÃO mexa em
   placement.js, pointerInput.js, picking.js, createStage.js, useHangarScene.js, HangarScreen.jsx.
6. Regras: nenhum arquivo acima de 300 linhas; domain/ não importa React nem three;
   nenhuma dependência nova; npm test e npm run build passando ao final.
7. Se algo no plano estiver errado ou impossível, não invente: anote no fim do arquivo
   docs/superpowers/plans/2026-12-04-gaveteiro-notas-outra-ia.md (o que, por quê, o que você fez)
   e siga com a decisão mais simples que respeite o design.
8. Ao terminar: git push origin outra-ia/gaveteiro (não faça merge na main) e responda com
   a lista de commits, o resultado do npm test e as notas do passo 7.
```
