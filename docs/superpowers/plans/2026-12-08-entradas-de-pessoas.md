# Entradas de pessoas e corredor de cima — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cada hangar tem as próprias entradas de pessoas (porta, corredor, catraca e escada), uma
passarela calculada no andar de cima que liga entradas e salas de cima, e escada própria opcional nas
salas de cima.

**Architecture:** A entrada é o tipo `entrada` da lista `rooms`, preso ao térreo. As regras ficam em
`domain/rooms/`: lugar, porta antiga, passarela e acesso. O desenho fica em `scene/hangar/`, com um
construtor para a entrada e outro para a passarela, chamados pela camada de salas. A porta fixa antiga
só existe enquanto o hangar não tem nenhuma entrada.

**Tech Stack:** React 18, Three.js 0.187, Vite 5, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-08-entradas-de-pessoas-design.md` (leia junto, inclusive
"Decisões tomadas depois da revisão do construtor").

## Global Constraints

- Camadas app → ui → scene → domain; nenhum arquivo de produção passa de 300 linhas (`architecture.test.js`).
- Cores no CSS só por tokens; hex só em scene/domain.
- `npm test`, `npm run lint` e `npm run build` verdes ao fim de cada tarefa.
- Formato salvo compatível: `rooms[]` só ganha o tipo `entrada` e o campo opcional `ownStair`.
- Sala de cima salva sem `ownStair` é lida como `ownStair: true`; sala de cima nova nasce com `false`.
- Entrada: padrão 3 × 5 m; comprimento 3–8 m; profundidade 5–8 m; sempre `floor: 0`.
- Passarela: 1,2 m de largura, a 3,5 m (`ROOM.storey`).
- Textos exatos:
  - "O hangar precisa de pelo menos uma entrada"
  - "Sem acesso: adicione uma entrada nesta parede ou ligue a escada própria"
  - "Em cima de uma entrada: a escada dela precisa de espaço"
  - "Entrada adicionada. Arraste-a ao longo da parede para mudar de lugar."
- Commits terminam com o trailer da sessão:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01ExKokM4GrmP8J85X3q43AX
  ```

## Review Focus

1. Hangar salvo antes com salas de cima (sem `ownStair`): abre com as escadas de hoje, sem aviso novo
   de acesso. Teste: Task 1.
2. Apagar a última entrada por qualquer caminho (botão do cartão, bolha do celular, tecla Delete,
   "Desfazer" no meio): o hangar nunca fica sem entrada se já tinha uma. Teste: Task 1 (guarda em
   `removeItem`/`removeWithUndo`).
3. Arrastar uma entrada para baixo de uma sala de cima, ou uma sala de cima para cima de uma entrada:
   recusa e volta ao último lugar livre. Teste: Task 2.
4. Mudar o tipo de uma sala de cima para "Entrada": ela desce para o térreo e o lugar é conferido de
   novo; sem lugar, a mudança é recusada. Teste: Task 2.
5. Hangar sem portões e com entradas: a câmera entra pela entrada mais perto, e não pelo meio da frente
   (onde pode haver uma sala). Teste: Task 2.

---

### Task 1: Modelo — tipo `entrada`, `ownStair`, mínimo de uma entrada, hangar novo e planta

**Files:**
- Modify: `src/projects/logistica/domain/rooms/room.js`, `room.test.js`
- Create: `src/projects/logistica/domain/rooms/entrances.js`, `entrances.test.js`
- Modify: `src/projects/logistica/domain/hangar/items.js` (+ teste), `domain/factory/site.js`
  (`addBuilding`), `domain/demo/gaviaoPeixoto.js` (+ testes que esperam `rooms: []`)

**Interfaces:**
- Produces:
  - `ROOM_TYPES.entrada = { label: "Entrada de pessoas", length: 3, depth: 5, floor: 0, color: "#2f55e4", name: "Entrada" }`.
    O nome padrão de um tipo passa a ser `def.name ?? def.label`, em `normalizeRoom`, `newRoom` e
    `updateRoom`.
  - `ENTRANCE = { minLength: 3, maxLength: 8, minDepth: 5, maxDepth: 8 }`.
  - `normalizeRoom` mudanças:
    - entrada: força `floor: 0` e limita comprimento e profundidade ao `ENTRANCE`;
    - floor 1: grava `ownStair: raw.ownStair === false ? false : true`;
    - floor 0: não grava `ownStair`.
  - `newRoom(type, wall, x, id)`: sala de cima nova sai com `ownStair: false`.
  - `validRoom` aceita `ownStair` ausente ou booleano.
  - Em `entrances.js`:
    - `isEntrance(room) → boolean`;
    - `entrancesOf(layout) → room[]`;
    - `hasEntrances(layout) → boolean`;
    - `isLastEntrance(layout, id) → boolean`;
    - `withDefaultEntrance(layout) → layout`: se o layout não tem entrada, acrescenta
      `newRoom("entrada", "front", 0, nextRoomId(rooms))`; senão devolve o mesmo objeto.
  - `removeItem(layout, id)` e `removeWithUndo(layout, id)` não apagam a última entrada: devolvem o
    layout igual e `removed: null`.

- [ ] **Step 1: Testes que falham**
  - `room.test.js` "entrada: térreo e limites":
    - `normalizeRoom({type:"entrada", floor:1, length:1, depth:20})` dá `floor` 0, `length` 3 e `depth` 8;
    - `newRoom("entrada","front",0,"SL-01").name === "Entrada"`.
  - "ownStair: antiga sem o campo mantém a escada; nova não tem":
    - `normalizeRoom({type:"auditorio", floor:1}).ownStair === true`;
    - `newRoom("auditorio","back",0,"SL-02").ownStair === false`;
    - `"ownStair" in normalizeRoom({type:"copa", floor:0}) === false`.
  - `entrances.test.js` "a última entrada não sai":
    - layout com uma entrada `SL-01` e uma copa: `isLastEntrance(l,"SL-01")` é true;
    - `removeItem(l,"SL-01")` devolve as mesmas salas;
    - `removeWithUndo(l,"SL-01").removed === null`;
    - com duas entradas, apagar uma funciona.
  - `entrances.test.js` "withDefaultEntrance": num layout vazio, cria 1 entrada `front` em x 0; num
    layout que já tem entrada, devolve o mesmo objeto (`===`).
  - Teste de `site.js` "hangar novo nasce com uma entrada": `addBuilding(f).factory` → o hangar novo
    tem `content.rooms` com uma entrada.
  - Teste da planta de exemplo: cada hangar de `gaviaoPeixotoFactory()` tem exatamente 1 entrada,
    `front`, em x 0.
- [ ] **Step 2:** `npm test` → os testes novos falham pelo motivo esperado (tipo ou função inexistente).
- [ ] **Step 3:** Implementar as interfaces acima.
  - `addBuilding` chama `withDefaultEntrance` no layout vazio.
  - A planta de exemplo chama `withDefaultEntrance` em `hallContent`.
  - Atualizar as expectativas antigas de `rooms: []` que mudarem por isso, com ruling no ledger.
- [ ] **Step 4:** `npm test` e `npm run lint` verdes.
- [ ] **Step 5:** Commit `feat(entradas): tipo entrada, escada própria e mínimo de uma entrada`.

### Task 2: Regras — porta antiga, entrada × andar de cima, passarela, acesso e câmera

**Files:**
- Create: `src/projects/logistica/domain/rooms/corridor.js`, `corridor.test.js`
- Modify: `domain/rooms/roomPlacement.js` (+ teste), `domain/rooms/roomEdits.js` (+ teste),
  `domain/hangar/placement.js`, `domain/factory/pose.js` (+ teste)

**Interfaces:**
- Consumes: Task 1 (`isEntrance`, `hasEntrances`, `ownStair`, `ENTRANCE`).
- Produces (em `corridor.js`):
  - `BALCONY = 1.2`.
  - `upperCorridors(rooms, b) → [{ wall, minX, maxX, depth }]`:
    - uma passarela por parede que tenha alguma sala de cima **e** alguma entrada;
    - `minX`/`maxX` cobrem todas as entradas e salas de cima dessa parede;
    - `depth` é a maior profundidade entre as salas de cima e as entradas dessa parede (a passarela
      vai de `depth` a `depth + 1,2` a partir da parede).
  - `corridorColumns(rooms, b) → [{ ownerId, rect }]`:
    - colunas 0,3 × 0,3 m na borda de dentro da passarela, a cada ≤ 6 m, sempre uma em cada ponta;
    - pula colunas onde há sala do térreo ou entrada com `depth ≥ depth + 1,2` embaixo, e dentro das
      `entranceZones`;
    - `ownerId` é o id da entrada ou sala de cima mais perto.
  - `upperAccess(room, rooms) → boolean`: `room.ownStair` ou existe entrada na mesma parede.
- Mudanças em `roomPlacement.js`:
  - `stairRect` devolve `null` quando a sala de cima tem `ownStair === false`.
  - `roomFootprints` não dá retângulo de escada para quem não tem escada própria.
  - A regra da porta antiga (`coversDoor`) só vale quando `!hasEntrances(layout)`.
  - Novo problema `{ kind: "entrance-below" }`: sala de cima cujo retângulo cruza, em x, uma entrada
    da mesma parede, ou entrada cujo retângulo cruza uma sala de cima da mesma parede.
  - Sem regra nova de profundidade: o hangar tem no mínimo 30 m de fundo e as peças no máximo 8 m,
    então 8 + 1,2 = 9,2 m fica sempre abaixo de 14 m (`30/2 − 1`), e as duas passarelas nunca se
    encontram. Ledgerar como ruling contra a decisão 3 do design.
  - Sala de cima sem escada própria não pede escada: o "stair" só vale com `ownStair`.
  - `roomWarnings`:
    - "Sala sem lugar para a escada" só para quem tem escada própria;
    - sala de cima sem acesso ganha "Sem acesso: adicione uma entrada nesta parede ou ligue a escada própria";
    - coluna da passarela em cima de móvel ou estação dá "Sala em cima de outro item" para o `ownerId`.
  - `propsKeepOut` inclui as colunas.
- `ROOM_ERRORS.entranceBelow = "Em cima de uma entrada: a escada dela precisa de espaço"`;
  `updateRoom` usa esse texto quando `problem.kind === "entrance-below"`. Mudar `type` para
  `entrada` conta como mudança de lugar (re-confere).
- `collisionAt` (`placement.js`): as colunas da passarela bloqueiam móveis novos, com
  `{ kind: "room", id: ownerId }`.
- `entryPoint(b, cameraWorld)` (`pose.js`):
  - sem portões e com entradas, as opções são as portas das entradas:
    - frente: local `{ x: r.x, z: maxZ }`, ângulo 0;
    - fundo: local `{ x: r.x, z: minZ }`, ângulo π;
  - sem entradas, mantém a porta antiga.

- [ ] **Step 1: Testes que falham**
  - `corridor.test.js` "passarela liga entradas e salas da parede":
    - hangar 60×44, entrada `back` em x −20, auditório `back` floor 1 em x 5 (len 14, depth 6);
    - espera `[{ wall:"back", minX:-21.5, maxX:12, depth:6 }]`;
    - sem entrada nessa parede, devolve `[]`.
  - "colunas: pulam sala do térreo funda": com uma copa (depth 8) no meio do trecho, nenhuma coluna
    tem centro em x dentro da copa, e há coluna nas duas pontas.
  - `roomPlacement.test.js` "porta antiga só sem entradas": uma copa no meio da frente é recusada sem
    entradas (`kind "door"`) e aceita quando há uma entrada em x 20.
  - "sala de cima em cima de entrada": auditório `back` floor 1 sobre uma entrada `back` dá `kind`
    `"entrance-below"`, e o contrário (entrada sob o auditório) também.
  - "passarelas nunca se encontram": hangar 40×30, entrada e auditório depth 8 nas duas paredes:
    `upperCorridors` das duas paredes somam 2 × (8 + 1,2) < 30.
  - "sem acesso": auditório `ownStair:false` sem entrada na parede → o aviso de acesso aparece; com
    entrada, some; com `ownStair:true`, nunca aparece.
  - `roomEdits.test.js` "virar entrada desce e re-confere": uma sala de cima mudada para
    `type:"entrada"` fica `floor 0`; se cair sobre uma copa, devolve `{error:"Não cabe aqui"}`.
  - `pose.test.js` "sem portões entra pela entrada mais perto": prédio sem portões com entradas em
    `back` x −10 e `front` x 15 e câmera do lado do fundo → `facing` corresponde a π + giro do
    prédio, com o ponto em x −10.
- [ ] **Step 2:** `npm test` → falham pelo motivo esperado.
- [ ] **Step 3:** Implementar. Manter `roomPlacement.js` ≤ 300 linhas; a passarela vive em
  `corridor.js`, que não importa `roomPlacement.js`, para evitar ciclo. Os retângulos comuns podem ir
  para um `rect.js`, se precisar.
- [ ] **Step 4:** `npm test`, `npm run lint` verdes.
- [ ] **Step 5:** Commit `feat(entradas): regras da entrada, passarela de cima, acesso e câmera`.

### Task 3: Cena — entrada, passarela, salas de cima e porta antiga

**Files:**
- Create: `src/projects/logistica/scene/hangar/buildEntrance.js`, `buildCorridor.js` (+ testes)
- Modify: `scene/hangar/buildRoom.js`, `scene/hangar/roomLayer.js`, `scene/hangar/buildHall.js`,
  `scene/hangar/useHangarScene.js` (`hallKey`), `scene/site/buildShell.js`

**Interfaces:**
- Consumes: Task 2 (`upperCorridors`, `corridorColumns`, `stairRect`, `BALCONY`).
- Produces:
  - `buildEntrance(room, bounds, { rooms }) → THREE.Group`, com `userData` igual ao das salas
    (`id`, `kind:"room"`, `wall`, `halfX`, `halfZ`, `columns:0`). Desenho, em coordenadas locais
    das salas (parede em z 0, para +z):
    - porta 1,2 × 2,45 m (moldura azul, folha cinza, placa verde, como `personDoor` de hoje);
    - a folha aparece também do lado de fora da parede (z −0,3), para quem olha de fora ver a porta;
    - duas paredes laterais de 3,3 m;
    - catracas: 2 a 4 postes com braços, conforme o comprimento, na ponta de dentro;
    - faixa de pedestres no piso saindo da catraca.
  - **Só se houver sala de cima na mesma parede** (`rooms`): escada encostada no lado de menor x,
    da parede (chão) até a ponta de dentro (3,5 m), e laje de teto a 3,5 m.
  - `buildRoom(room, bounds, { rooms })`:
    - delega para `buildEntrance` quando `isEntrance(room)`;
    - nas salas de cima, não desenha a escada quando `ownStair` é false;
    - não desenha a varanda no trecho em x coberto por uma passarela da mesma parede;
    - estende a laje do andar de cima da frente da sala até a passarela, quando a sala é mais rasa.
  - `buildCorridor(corridor, columns, bounds) → THREE.Group`: laje de 1,2 m, guarda-corpo do lado do
    hangar e colunas.
  - `createRoomLayer(stage).sync(rooms, { bounds, skip })` passa a sincronizar também as passarelas,
    num grupo próprio, reconstruído quando muda a chave delas.
  - `buildHall(scene, layer, bounds, { …, legacyDoor = true })`:
    - com `legacyDoor: false`, não abre o vão do meio da frente;
    - não desenha `personDoor` nem a faixa de pedestres do meio.
  - `useHangarScene`: o `hallKey` ganha `hasEntrances(layout)`, para reconstruir a parede uma vez ao
    adicionar a primeira entrada ou apagar a última.
  - `buildShell` (pátio) faz o mesmo `legacyDoor`. Com entradas, desenha a folha da porta na face de
    fora de cada entrada (sem abrir vão na parede).

- [ ] **Step 1: Testes que falham**
  - `buildEntrance.test.js` "escada só com andar de cima": sem sala de cima na parede,
    `userData.stair === false` e não há malha chamada `"stair"`; com auditório na parede, há.
  - "catracas pelo comprimento": entrada de 3 m tem 2 postes (`name "turnstile"`) e a de 8 m tem 4.
  - `buildCorridor.test.js` "laje do tamanho da passarela": a caixa da laje tem largura
    `maxX − minX` e profundidade 1,2, na altura 3,5, e o número de colunas é igual a
    `columns.length`.
  - `buildRoom.test.js` "sem escada própria não desenha escada" e "varanda some onde passa a
    passarela".
  - `buildHall.test.js` "porta antiga só com legacyDoor": o grupo `wall-front` tem a malha da porta
    de pessoal só quando `legacyDoor` é true. Use um `name "person-door"` na porta.
- [ ] **Step 2:** Falham pelo motivo esperado.
- [ ] **Step 3:** Implementar. Todos os arquivos ficam ≤ 300 linhas.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build` verdes. Conferir no navegador (build
  local, Playwright):
  - entrada no fundo e na frente;
  - auditório ligado pela passarela;
  - hangar antigo com a porta do meio;
  - capturas em `/tmp/e2e/entradas/`.
- [ ] **Step 5:** Commit `feat(entradas): desenho da entrada, passarela de cima e porta antiga`.

### Task 4: Interface — adicionar entrada, cartão, menu do PC e celular

**Files:**
- Modify: `src/projects/logistica/ui/hangar/RoomCard.jsx`, `app/useRooms.js`, `ui/shell/TopBar.jsx`,
  `app/HangarScreen.jsx`, `ui/mobile/AddButton.jsx`, `app/MobileHangarScreen.jsx`,
  `styles/23-rooms.css`
- Test: `src/projects/logistica/domain/rooms/roomCardModel.test.js` (lógica do cartão)

**Interfaces:**
- Consumes: Tasks 1–2.
- Produces:
  - `roomCardModel(room, layout) → { types, showFloor, showOwnStair, canRemove, removeHint }` em
    `domain/rooms/roomCardModel.js`. É pura e testável.
    - `types` lista as salas mais a entrada;
    - `showFloor` é false para entrada;
    - `showOwnStair` só para sala de cima;
    - `canRemove` é false na última entrada, com `removeHint` "O hangar precisa de pelo menos uma
      entrada".
  - `useRooms.add(type, near)` com `type: "entrada"`: avisa "Entrada adicionada. Arraste-a ao longo
    da parede para mudar de lugar."
  - TopBar (hangar):
    - os três botões de ícone (gaveteiro, pescador, sala) viram um só menu **"Adicionar ▾"**, no
      mesmo padrão do menu "Visualização";
    - itens: Gaveteiro, Pescador, Sala, Entrada;
    - a prop `onAddRoom(type)` recebe `"generica"` ou `"entrada"`.
    - Ruling a ledgerar: reduz o aperto da barra a 1400 px.
  - Celular: o "+" ganha o item `["entrance", DoorClosed, "Entrada"]`, e `MobileHangarScreen` cria
    com `rooms.add("entrada", at)` e entra no modo mover.

- [ ] **Step 1:** Testes que falham para `roomCardModel`, com os cinco campos acima, em três casos:
  entrada única, sala de cima e copa.
- [ ] **Step 2:** Falham (módulo inexistente).
- [ ] **Step 3:** Implementar o modelo e ligar a UI.
  - RoomCard: o switch "Escada própria" usa o mesmo componente de switch dos outros cartões; o
    Apagar fica desabilitado com `title={removeHint}`.
- [ ] **Step 4:** `npm test`, `npm run lint`, `npm run build` verdes. Conferir no navegador:
  - PC: menu Adicionar → Entrada; arrastar; cartão sem andar; Apagar bloqueado na última;
  - celular (390 px): "+" → Entrada → ✓ → cartão na folha;
  - sem erros no console.
- [ ] **Step 5:** Commit `feat(entradas): adicionar e editar entradas no PC e no celular`.

### Task 5: README, revisão final e publicação

- [ ] **Step 1:** README: na seção "Salas do hangar", acrescentar as entradas de pessoas, a passarela
  de cima e a escada própria (4 a 6 linhas).
- [ ] **Step 2:** Revisão final da branch inteira, com revisor independente (opus), usando o Review
  Focus acima.
- [ ] **Step 3:** Corrigir Critical e Important com teste que falha antes; ledger.
- [ ] **Step 4:** Push na `main`. Esperar CI e Vercel verdes e conferir no site publicado que um
  hangar antigo abre com a porta do meio e sem erros.
- [ ] **Step 5:** Mensagem final ao Wel em português, com as rulings e os minors adiados. Apagar o
  workspace do plano.
