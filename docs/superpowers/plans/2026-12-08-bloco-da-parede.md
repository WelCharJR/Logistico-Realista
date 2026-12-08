# Bloco da parede — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Trocar as caixas soltas (salas e entradas) e a passarela externa por um bloco calculado
dentro da parede comprida: profundidade única por parede, salas abrindo para o hangar, entradas com
escada e catraca, corredor de cima por dentro e sala de cima "separada".

**Architecture:** O domínio (`domain/rooms/`) calcula, por parede:
- o bloco (`wallBlocks`);
- os trechos de corredor (`upperCorridors`, reescrito);
- o acesso de cada sala.

A profundidade fica igual em todas as peças da parede: ao abrir, ao adicionar, ao mudar de parede e
ao editar. Na cena, cada peça continua com a própria malha (para selecionar e arrastar) e desenha só
o seu trecho. Um `buildAnnex` por parede desenha o resto do bloco: vãos fechados, lajes, teto, pontas
e faixa de janelas.

**Tech Stack:** React 18, Three.js 0.187, Vite 5, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-08-bloco-da-parede-design.md` (+ a das entradas, para tipo
`entrada`, mínimo de uma entrada, porta antiga e câmera).

## Global Constraints

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo; `npm test`, `npm run lint`,
  `npm run build` verdes ao fim de cada tarefa.
- Bloco: profundidade 4–8 m (5–8 com entrada na parede), passo 0,5, padrão 6. Andar 3,5 m
  (`ROOM.storey`). Corredor de cima 1,5 m (`BLOCK.corridor`).
- `rooms[]` ganha só o campo opcional `separate` (booleano, salas de cima).
- Textos exatos:
  - "Profundidade do bloco"
  - "Separada do corredor"
  - "Sem acesso: adicione uma entrada nesta parede ou ligue a escada própria"
- Commits com o trailer da sessão:
  ```
  Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
  Claude-Session: https://claude.ai/code/session_01ExKokM4GrmP8J85X3q43AX
  ```

## Review Focus

1. **Layout antigo com profundidades diferentes na mesma parede:** abre unificado na maior, sem erro;
   nada some. Teste: Task 1 (`normalizeLayout`).
2. **Arrastar uma peça para a outra parede (PC e celular):** ela assume a profundidade do bloco de lá,
   e a checagem de lugar usa essa profundidade. Teste: Task 1 (`placeOnWall` + tapMove).
3. **Aumentar a profundidade do bloco com um kanban logo na frente:** recusa, e nada muda. Teste:
   Task 1.
4. **Sala separada no meio de duas salas ligadas:** o corredor vira dois trechos; o acesso de cada
   lado depende da entrada do próprio trecho. Teste: Task 1.
5. **Kanban novo num vão fechado do bloco:** recusado. Teste: Task 1.

---

### Task 1: Domínio do bloco

**Files:**
- Create: `src/projects/logistica/domain/rooms/block.js` (+ `block.test.js`)
- Modify: `domain/rooms/corridor.js` (reescrito, + teste), `domain/rooms/room.js` (`separate`),
  `domain/rooms/roomPlacement.js`, `domain/rooms/roomEdits.js`, `domain/hangar/items.js`
  (`addRoomAt`), `domain/hangar/tapMove.js`, `domain/hangar/layout.js`

**Interfaces (produz):**
- `BLOCK = { minDepth: 4, entranceMinDepth: 5, maxDepth: 8, corridor: 1.5, defaultDepth: 6 }`.
- `wallDepth(rooms, wall, exceptId?) → number | null`: profundidade do bloco da parede (a maior das
  peças, sem a `exceptId`), ou null se não há peça.
- `placeOnWall(room, rooms) → room`: a mesma sala com `depth = wallDepth(rooms, room.wall, room.id)`
  quando houver.
- `unifyDepths(rooms) → rooms`: cada peça com a profundidade do bloco da sua parede. Usada em
  `normalizeLayout`.
- `wallBlocks(rooms, b) → [{ wall, minX, maxX, depth, storeys: 1|2, rect }]`: um por parede com
  peças. `rect` é o retângulo do chão.
- `setWallDepth(layout, wall, depth) → { layout } | { error }`:
  - aplica a todas as peças da parede, limitada a 4–8 (5–8 com entrada);
  - recusa com "Não cabe aqui" se o novo retângulo do bloco cobre móvel, estação ou faixa livre.
- `upperCorridors(rooms, b) → [{ wall, minX, maxX, entrances: [id], rooms: [id] }]` (corridor.js
  reescrito):
  - trechos por parede, em ordem de x;
  - um trecho junta salas de cima não separadas e entradas que não encostam numa sala separada;
  - uma sala separada entre dois itens corta o trecho.
- `upperAccess(room, rooms) → boolean`:
  - escada própria (`ownStair !== false`) dá acesso;
  - sala separada: precisa de uma entrada encostada (`|borda − borda| ≤ 0,01`);
  - as outras: precisam de uma entrada no próprio trecho de corredor.
- `roomObstacles(layout)`: retângulos de `wallBlocks`, mais `stairRect` das salas com escada própria.
  Some `corridorColumns`, junto com o seu uso em `propsKeepOut` e `roomWarnings`.
- `normalizeRoom`:
  - sala de cima: grava `separate: raw.separate === true`;
  - térreo: não grava `separate`.
- `updateRoom`:
  - patch `depth` → delega a `setWallDepth`;
  - mudança de `wall` → `placeOnWall`;
  - `separate`/`ownStair` contam como mudança de lugar.
- `addRoomAt`: a sala nova passa por `placeOnWall`.
- `tapMove`: `placeAt` e `commitMove` de sala passam por `placeOnWall`.
- `dragItem`: o drop de sala grava também `depth`.

- [ ] **Step 1: Testes que falham** (em `block.test.js`, `corridor.test.js`, `roomEdits.test.js`,
  `tapMove.test.js`, `layout` test):
  - "layout antigo unifica a profundidade na maior": copa depth 4 e auditório depth 6 no fundo →
    ambos 6; uma sala sozinha na frente mantém a dela.
  - "bloco vai da primeira à última peça":
    - entrada em x −25 (len 3) e copa em x 10 (len 6) no fundo → `minX −26.5`, `maxX 13`;
    - `storeys` é 1 sem sala de cima e 2 com.
  - "profundidade do bloco":
    - `setWallDepth(l,"back",7)` muda todas as peças do fundo;
    - com uma entrada na parede, 4 vira 5;
    - com um kanban em z = minZ + 6,5 na frente do bloco, 7 é recusado e o layout fica igual.
  - "corredor partido pela sala separada":
    - no fundo: entrada A em −25, auditório −16 (len 14), arquivo separado 8–19,5 (x 13.75,
      len 11.5), supervisores x 24 (len 6), sem entrada do lado direito;
    - dois trechos; o auditório tem acesso; os supervisores não;
    - uma entrada B encostada em 19,5 (x 21, len 3) dá acesso ao arquivo e não aos supervisores.
  - "kanban novo no vão fechado é recusado": peças em −20 e 10 no fundo; kanban em
    (0, minZ + 2) → `collisionAt` devolve `kind "room"`.
  - "mudar de parede assume a profundidade de lá":
    - `updateRoom` com `{ wall: "front" }`, quando a frente tem bloco de 7, dá `depth` 7;
    - `commitMove` (tapMove) idem.
- [ ] **Step 2:** `npm test` → falham pelo motivo esperado.
- [ ] **Step 3:** Implementar. Apagar o que fica sem uso:
  - `corridorColumns` e `corridorBand`;
  - os testes deles e o de `buildCorridor` (Task 2 apaga o arquivo);
  - ajustar os testes antigos de passarela e colunas, com ruling no ledger.
- [ ] **Step 4:** `npm test`, `npm run lint` verdes.
- [ ] **Step 5:** Commit `feat(bloco): bloco da parede no domínio — profundidade única, corredor por dentro, sala separada`.

### Task 2: Cena do bloco

**Files:**
- Create: `src/projects/logistica/scene/hangar/buildAnnex.js` (+ teste)
- Modify: `scene/hangar/buildRoom.js` (reescrito para o trecho da peça), `scene/hangar/buildEntrance.js`,
  `scene/hangar/roomLayer.js`
- Delete: `scene/hangar/buildCorridor.js` (+ teste)

**Interfaces:**
- `buildAnnex(block, rooms, bounds) → THREE.Group`, nomes de malha fixos para teste:
  - `"annex-gap-wall"`: parede de dentro nos vãos do térreo;
  - `"annex-slab"`: laje a 3,5 m, com o vão da escada de cada entrada que tem escada;
  - `"annex-roof"`: teto a 3,5 ou 7 m;
  - `"annex-end"`: paredes das duas pontas;
  - `"annex-glass"`: faixa de janelas do andar de cima, só com 2 andares;
  - `"corridor-floor"`: piso do corredor, um por trecho de `upperCorridors`.
- `buildRoom(room, bounds, { rooms })` (peça do bloco, coordenadas locais de hoje):
  - térreo: piso, divisórias nas duas pontas, trecho da parede de dentro com porta 1 m e janela, faixa
    na cor do tipo e placa na face de dentro;
  - de cima: o mesmo a 3,5 m, com fundo `depth − 1,5` e parede com porta para o corredor; a separada
    vai até `depth`, sem essa parede;
  - escada própria como hoje, se tiver;
  - sem varanda e sem colunas;
  - `userData` igual ao de hoje.
- `buildEntrance`:
  - catraca na linha `z = depth` (parede de dentro), sem paredes de 3,3 m soltas (as divisórias são do
    bloco);
  - escada quando o bloco tem 2 andares;
  - sem teto próprio (a laje é do bloco);
  - porta por fora como hoje.
- `roomLayer.sync`:
  - um grupo de anexo por parede, chave = `wallBlocks` + `upperCorridors` + escadas;
  - remove passarelas;
  - a peça arrastada (`skip`) fica de fora do cálculo do anexo até soltar.

- [ ] **Step 1: Testes que falham:**
  - `buildAnnex.test.js`:
    - "vãos fechados": peças em −20 e 10 → `annex-gap-wall` cobre o vão entre elas;
    - "2 andares só com sala de cima": `annex-glass` existe só com sala de cima;
    - "teto": `annex-roof` fica a 7 m com sala de cima e a 3,5 m sem.
  - `buildRoom.test.js`: "sala de cima: fundo depth − 1,5; separada: depth", pelo bounding box da
    malha `"room-shell"`.
  - `buildEntrance.test.js`: "catraca na linha da parede de dentro" (z do mundo = minZ + depth ± 0,5).
- [ ] **Step 2:** Falham.
- [ ] **Step 3:** Implementar. Apagar `buildCorridor.js`, a varanda e as colunas.
- [ ] **Step 4:** Verdes. Conferir no navegador com a fábrica de teste (`/tmp/e2e/mkfactory.mjs`,
  ajustada com uma sala separada e a entrada B). Capturas em `/tmp/e2e/bloco/`.
- [ ] **Step 5:** Commit `feat(bloco): desenho do bloco da parede`.

### Task 3: Cartão

**Files:** `domain/rooms/roomCardModel.js` (+ teste), `ui/hangar/RoomCard.jsx`, `app/useRooms.js`

- `roomCardModel`:
  - `ranges.depth` vira o do bloco (4–8, ou 5–8 com entrada na parede);
  - ganha `showSeparate` (sala de cima).
- RoomCard:
  - slider "Profundidade do bloco" (chama `update({ depth })`, que vai para `setWallDepth`);
  - switch "Separada do corredor" junto de "Escada própria".
- [ ] **Step 1:** Teste do modelo: `ranges.depth` com e sem entrada; `showSeparate`.
- [ ] **Step 2–4:** Falha, implementa, verde (`npm test`, `lint`, `build`). Conferir o cartão no
  navegador.
- [ ] **Step 5:** Commit `feat(bloco): profundidade do bloco e sala separada no cartão`.

### Task 4: README, revisão e publicação

- [ ] README: reescrever "Salas do hangar" para o bloco.
- [ ] Revisão final independente (opus) com o Review Focus; corrigir Critical e Important com teste.
- [ ] Push na `main`; CI e Vercel verdes; conferir o site publicado.
- [ ] Mensagem final ao Wel com as rulings e os minors adiados.
