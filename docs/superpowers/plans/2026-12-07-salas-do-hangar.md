# Salas do hangar e entradas da logística — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Salas editáveis presas às paredes compridas do hangar (térreo e andar de cima, com escada) e as entradas da logística ao lado dos portões no lugar das docas de caminhão.

**Architecture:**
- **Domínio** (`domain/rooms/`): modelo, edições e regras de lugar das salas, todos puros.
- **Galpão** (`domain/hangar/hallSize.js`): passa a calcular as entradas da logística e as faixas livres das pontas.
- **Cena:** uma camada `scene/hangar/roomLayer.js` refaz só a sala que mudou, no padrão do `pescadorLayer`.
- **Interface:** um cartão `RoomCard` e um hook `useRooms` ligam tudo no PC e no celular.

**Tech Stack:** React 18, Three.js 0.187, `node --test`. Sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-07-salas-do-hangar-design.md` (aprovado pelo Wel). Inclui a seção "Decisões tomadas depois da revisão do construtor".

## Global Constraints

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo de produção; cores da interface só por tokens (cores na cena podem ser hex); tema claro e escuro; PC e celular.
- **Sala:** `{ id: "SL-NN", type, name, wall: "front"|"back", x, length, depth, floor: 0|1 }`.
  - `length` 2–20 m e `depth` 2–8 m, os dois em passo de 0,5.
  - `x` fica dentro da parede com 0,5 m de folga das pontas.
- **Tipos e padrões** (comprimento × profundidade, andar):

  | Tipo | Nome | Medida | Andar |
  |---|---|---|---|
  | copa | Copa | 6×4 | 0 |
  | supervisores | Sala dos supervisores | 8×5 | 0 |
  | maquinas | Sala de máquinas | 6×5 | 0 |
  | ferramentaria | Ferramentaria | 10×5 | 0 |
  | vestiario | Vestiário/banheiro | 6×4 | 0 |
  | auditorio | Auditório | 14×6 | 1 |
  | generica | Sala | 6×4 | 0 |

- **Andares:** pé-direito de 3,5 m por andar. O andar de cima só vale com altura do hangar ≥ 8 m.
- **Escada:** 1,2 m de largura, encostada na lateral da sala de cima. Ocupa o chão.
- **Entradas da logística:**
  - `docks` = número por portão ligado, de 0 a 2;
  - porta de 3 × 3 m na parede da ponta, a 1,5 m da borda do portão, para fora;
  - com 1 entrada, ela fica no lado de z negativo;
  - hangar sem portão não tem entradas.
- **Faixa livre:** 5 m a partir da parede da ponta, na frente de cada portão ligado e de cada entrada, cobrindo a largura do vão mais 1 m de cada lado. Nenhuma sala do térreo nem escada entra nela.
- **Porta de pessoas:** na parede da frente; nenhuma sala do térreo a cobre.
- **Colunas da sala de cima:** são só visuais.
- **Textos:**
  - "Não cabe aqui";
  - "Esta sala bloqueia uma entrada";
  - "Sala em cima de outro item";
  - "Há salas no andar de cima: mude-as para o térreo antes";
  - "Entradas da logística (por portão)".

## Review Focus

1. **Fábrica salva antes (sem `rooms`, com `docks` 0–2):** abre igual, sem salas, com as docas convertidas em entradas por portão e sem erro no backup. O teste vai na Task 1 (`normalizeLayout`) e na Task 2 (`hallBounds` com `docks: 2`).
2. **Hangar mínimo (40 × 30) com 2 entradas por portão:** as faixas livres podem tomar a parede inteira. Adicionar sala então mostra "Não cabe aqui" em vez de pôr a sala fora. O teste vai na Task 3 (`findRoomSpot` devolve `null`).
3. **Diminuir o hangar no pátio com salas:**
   - a largura e a profundidade mínimas respeitam as salas;
   - a altura abaixo de 8 m com sala de cima é recusada;
   - o desfazer do pátio não fura essas regras.

   O teste vai na Task 3 (`minHallFor`, `updateBuilding`, `restoreSite`).
4. **Sala arrastada até a ponta ou trocada de parede:** só muda `x` ao longo da parede, sem sair do hangar nem atravessar a outra parede. O teste vai na Task 3 (`slideRoom`).
5. **Nome longo ou com emoji:** a placa corta com "…" e o cartão não estoura. O teste vai na Task 1 (`normalizeRoom` corta em 40 caracteres) e a verificação visual na Task 7.

---

### Task 1: Modelo da sala

**Files:**
- Create: `domain/rooms/room.js` e `domain/rooms/room.test.js`.
- Modify:
  - `domain/hangar/layout.js` (normaliza `rooms`);
  - `domain/backup.js` (valida `rooms`);
  - `domain/hangar/items.js` (`LISTS` + `addRoomAt`).

**Interfaces — Produces:**
- `ROOM = { minLength: 2, maxLength: 20, minDepth: 2, maxDepth: 8, step: 0.5, endGap: 0.5, storey: 3.5, upperMinHeight: 8, stairWidth: 1.2, nameMax: 40 }`
- `ROOM_TYPES: { [type]: { label, length, depth, floor, color } }`, com as chaves da tabela acima.
- `normalizeRoom(raw) -> Room`:
  - tipo desconhecido vira `generica`;
  - valores ficam presos nos limites e arredondados ao passo;
  - o nome é cortado em 40 caracteres (vazio vira o rótulo do tipo).
- `nextRoomId(layout) -> "SL-NN"`
- `newRoom(type, wall, x, id) -> Room`
- `addRoomAt(layout, { type, wall, x }) -> { id, layout } | { error: "Não cabe aqui" }`. Usa `findRoomSpot` da Task 3; até lá, coloca no `x` pedido.

- [ ] **Passo 1: testes que falham:**
  - `normalizeRoom({})` → `generica`, `front`, 6×4, andar 0;
  - comprimento 25 → 20; profundidade 1 → 2; 3,3 → 3,5;
  - um nome de 60 caracteres fica com 40;
  - `nextRoomId` com SL-01 e SL-07 → SL-08;
  - `normalizeLayout` sem `rooms` → `rooms: []`;
  - backup com `rooms` inválido é recusado; sem `rooms` é aceito.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** PASS.
- [ ] **Passo 5:** commit `feat(salas): modelo da sala (tipos, limites, id) no layout e no backup`.

### Task 2: Entradas da logística e faixas livres

**Files:**
- Modify:
  - `domain/hangar/hallSize.js` e seu teste;
  - `domain/factory/site.js` (só o comentário de `docks`).

**Interfaces — Produces:**
- `hallBounds(...)` ganha `logisticsDoors: [{ wall: "left"|"right", z, w: 3, h: 3 }]` e mantém `docks` como contagem por portão.
- O campo antigo `bounds.docks` (lista de x no fundo) é removido. Todos os usos mudam nas Tasks 6 e 7.
- `entranceZones(bounds) -> [{ minX, maxX, minZ, maxZ }]` (faixas livres de 5 m):
  - uma para cada portão ligado (largura do portão + 2 m);
  - uma para cada entrada (3 m + 2 m).

- [ ] **Passo 1: testes que falham:**
  - hangar 60 × 44, portões ligados, `docks: 2` → 4 entradas, nas paredes esquerda e direita, com |z| = 15 + 1,5 + 1,5 (a borda do portão está em ±15 e o centro da porta fica 1,5 m depois de 1,5 m de folga);
  - `docks: 1` → só as de z negativo;
  - portão `end` desligado → só as da esquerda;
  - `entranceZones` com 6 faixas, cada uma com 5 m de fundo a partir de `minX` ou `maxX`;
  - hangar 40 × 30 (portão de 18 m) → entradas em |z| = 12, ainda dentro da parede (o descarte de entradas que não cabem fica só como proteção, com teste em profundidade fictícia via `hallBounds` + portão largo).
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** PASS.
- [ ] **Passo 5:** commit `feat(hangar): entradas da logística ao lado dos portões e faixas livres`.

### Task 3: Regras de lugar

**Files:**
- Create: `domain/rooms/roomPlacement.js` e teste.
- Modify:
  - `domain/hangar/placement.js` (`collisionAt` considera salas do térreo e escadas);
  - `domain/hangar/hallSize.js` (`minHallFor` considera salas);
  - `domain/factory/site.js` (altura × sala de cima, também no `restoreSite`);
  - `domain/hangar/tapMove.js` (tipo `room`).

**Interfaces — Produces:**
- `roomRect(room, bounds) -> { minX, maxX, minZ, maxZ }`: a sala no chão, no fundo da parede.
- `stairRect(room, bounds, rooms) -> rect | null`:
  - a escada fica na lateral de menor `x` se couber, senão na de maior `x`;
  - mede 1,2 m de largura e 3,5/0,6 m de comprimento (passos de 0,6 m), saindo da parede para dentro;
  - `null` se não couber em nenhuma lateral.
- `roomProblem(room, layout) -> null | { kind: "wall"|"room"|"entrance"|"door"|"kanban"|"cabinet"|"pescador"|"area"|"height", id? }`:
  - **térreo:** checa parede, salas do térreo, porta de pessoas, faixas livres, móveis e áreas de estação (mesma regra de `collisionAt`: área comum não conta);
  - **andar de cima:** checa salas de cima, altura < 8 m e se a escada cabe; a escada passa pelas checagens do térreo;
  - rotas nunca contam.
- `roomWarnings(room, layout) -> string[]`: os avisos "Esta sala bloqueia uma entrada" e "Sala em cima de outro item", para salas já salvas.
- `slideRoom(room, x, bounds) -> Room`: prende `x` à parede com `endGap`.
- `pickWall(z) -> "front"|"back"`: devolve "front" para z > 0.
- `findRoomSpot(layout, room) -> x | null`: o `x` livre mais perto do pedido, testando a cada 0,5 m.
- `collisionAt(item, layout, kind)` também devolve `{ kind: "room", id }` quando o móvel está dentro de uma sala do térreo ou de uma escada.
- `minHallFor(layout)`:
  - a largura cabe a maior soma de salas por parede e andar + folgas;
  - a profundidade é ≥ 2 × (maior profundidade) + 4.
- `updateBuilding`: altura < 8 com sala de cima → devolve `{ error: "Há salas no andar de cima: mude-as para o térreo antes" }`. O app (`useSiteActions`) mostra o aviso.
- `tapMove`: no `LIST` entra `room: "rooms"`. `poseOf` da sala é `{ x, z: centro, rotation: 0 }`. No `placeAt` do tipo `room`, o ponto vira `slideRoom` + `pickWall`, e o problema vem de `roomProblem`. `rotateMove` não gira sala.

- [ ] **Passo 1: testes que falham** (os do Review Focus 2, 3 e 4 entram aqui):
  - sala na frente cobrindo a porta de pessoas → `door`;
  - sala no canto esquerdo da frente com 8 m de fundo → `entrance`;
  - duas salas do térreo na mesma parede se sobrepondo → `room`;
  - térreo + sala de cima por cima → ok;
  - sala de cima em hangar de 7,5 m → `height`;
  - sala sobre kanban → `kanban`; sobre área comum → ok; sobre rota → ok;
  - kanban arrastado para dentro de sala → `collisionAt` → `room`;
  - escada da sala de cima sobre um pescador → `pescador`;
  - hangar 40 × 30 com 2 entradas por portão e sala de 20 m → `findRoomSpot` → `null`;
  - `slideRoom` com x = 999 → `maxX` − length/2 − 0,5;
  - `minHallFor` com 3 salas de 20 m na mesma parede → largura ≥ 61;
  - `updateBuilding` com altura 7,5 e sala de cima → erro; com altura 7,5 sem sala de cima → ok;
  - `restoreSite` de uma foto com altura 7 e sala de cima agora → fica ≥ 8;
  - `roomWarnings` de uma sala salva na faixa de um portão ligado depois → a frase exata.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** PASS e `npm test` inteiro.
- [ ] **Passo 5:** commit `feat(salas): regras de lugar (paredes, entradas, porta, andares, escada) e móveis desviando das salas`.

### Task 4: Edições e busca

**Files:**
- Create: `domain/rooms/roomEdits.js` e teste.
- Modify: `domain/search/searchFactory.js` e teste (tipo `sala`).

**Interfaces — Produces:**
- `updateRoom(layout, id, patch) -> { layout } | { error }`:
  - patch com `type`, `name`, `length`, `depth`, `wall`, `floor` ou `x`;
  - trocar o `type` não muda o tamanho, mas muda o nome se ele ainda era o rótulo do tipo antigo;
  - a mudança é recusada com "Não cabe aqui" (ou com o texto da altura) quando `roomProblem` acusar.
- `removeRoom(layout, id) -> layout`
- `searchFactory` devolve `{ kind: "room", hangarId, room }` para consulta que bate com o nome ou o rótulo do tipo, sem acento e sem diferenciar maiúsculas.

- [ ] **Passo 1: testes que falham:**
  - aumentar uma sala até encostar em outra → erro e layout igual;
  - trocar para o andar de cima em hangar de 7,5 m → erro de altura;
  - trocar o tipo de "Copa" (nome padrão) para supervisores → nome "Sala dos supervisores";
  - nome personalizado é mantido;
  - busca "copa" e "COPA" acham; "supervisao" acha "Sala dos supervisores".
- [ ] **Passos 2 a 4:** FAIL, implementar, PASS.
- [ ] **Passo 5:** commit `feat(salas): editar sala e achar pela busca`.

### Task 5: Desenho da sala

**Files:**
- Create:
  - `scene/hangar/buildRoom.js` e teste;
  - `scene/hangar/roomLayer.js` e teste.
- Modify:
  - `scene/hangar/furniture.js` (sincroniza `rooms`);
  - `scene/hangar/createStage.js` (`roomMeshes: new Map()`).

**Interfaces — Produces:**
- `buildRoom(room, bounds, { rooms, materials }) -> THREE.Group` com `userData = { id, kind: "room", cut: Mesh /* parede voltada para dentro */ }`. O grupo tem:
  - paredes de divisória, teto, rodapé;
  - fachada com porta e janelas (1 janela a cada 4 m de comprimento, no máximo 4);
  - placa com o nome (corte "…" no canvas) e faixa na cor do tipo;
  - na sala de cima: laje a 3,5 m, guarda-corpo, escada (degraus de 0,6 m + corrimão) em `stairRect`, e colunas de 0,2 m nos cantos de fora que não estão sobre sala do térreo.
- `createRoomLayer(stage) -> { sync(rooms, { bounds, skip }), setCut(dx, dz), dispose() }`:
  - refaz só as salas cujo JSON mudou;
  - materiais compartilhados e não descartados na troca;
  - `setCut` esconde a fachada de quem fica entre a câmera e a sala, com a mesma regra de `wallCutaway`: fachada da frente = normal −z para salas da parede `front`.
- `buildRoom` é chamado também ao mudar o hangar, porque as salas dependem de `bounds`.

- [ ] **Passo 1: testes que falham:**
  - caixa envolvente de uma copa 6×4 na parede do fundo de 60×44 = x 6, z 4, y ≈ 3,5, encostada em `minZ`;
  - sala de cima: y máximo ≈ 7 + guarda-corpo, com 2 colunas quando não há sala embaixo e 0 quando há;
  - `sync` com uma sala mudada refaz só ela (identidade do grupo das outras é a mesma);
  - `dispose` libera as geometrias próprias, mas não os materiais compartilhados até o fim (contar `dispose`).
- [ ] **Passos 2 a 4:** FAIL, implementar, PASS.
- [ ] **Passo 5:** commit `feat(salas): desenho das salas, andar de cima com escada e corte da fachada`.

### Task 6: Hangar sem docas — entradas, enfeites e letreiro

**Files:**
- Modify:
  - `scene/hangar/buildHall.js`:
    - as aberturas das paredes `left`/`right` ganham as entradas;
    - a porta de enrolar de 3 × 3 m tem moldura azul e placa "L1…";
    - faixa tracejada no chão à frente;
    - saem as portas de doca, as vagas e o nivelador do fundo;
    - `buildHall` devolve `{ ..., setSignClear(maxRoomTopY) }`;
  - `scene/hangar/buildProps.js`:
    - saem caminhão, paletes e empilhadeira de doca;
    - `buildProps(scene, { reducedMotion, bounds, keepOut: rect[] })` posiciona canto de recarga e faixa da empilhadeira fora de `keepOut` (salas, escadas, faixas livres), ou não os põe;
  - `scene/site/buildShell.js` (entradas no pátio);
  - `ui/site/HangarCard.jsx` (texto "Entradas da logística (por portão)" e o comentário);
  - `scene/hangar/furniture.js` ou `useHangarScene.js`: quando `rooms` muda, refaz os enfeites com o novo `keepOut` e chama `setSignClear`.

**Interfaces:**
- **Consumes:** `logisticsDoors` e `entranceZones` (Task 2); `roomRect`, `stairRect` (Task 3).
- **Produces:**
  - `propsKeepOut(layout, bounds) -> rect[]`, em `domain/rooms/roomPlacement.js`, com teste;
  - `signHeight(rooms, bounds) -> y | null`:
    - 5,4 m sem sala de cima na faixa do letreiro (|x| ≤ 5,2) na parede do fundo;
    - senão 7,6 m, se a altura do hangar ≥ 8,4;
    - senão `null` (o letreiro vai para a parede da frente).

- [ ] **Passo 1: testes que falham:**
  - `propsKeepOut` inclui a faixa livre do portão e a sala;
  - `signHeight` sem sala → 5,4; com auditório de cima no centro do fundo em hangar de 8,5 → 7,6; em hangar de 8 → `null`.
- [ ] **Passos 2 a 4:** FAIL, implementar, PASS. `npm run build` passa.
- [ ] **Passo 5:** commit `feat(hangar): entradas da logística no lugar das docas; enfeites e letreiro desviam das salas`.

### Task 7: Interface — adicionar, editar, mover

**Files:**
- Create:
  - `app/useRooms.js`;
  - `ui/hangar/RoomCard.jsx`;
  - `styles/23-rooms.css` (importado no `index.css`).
- Modify:
  - `ui/shell/TopBar.jsx` (botão "Sala", ícone `DoorOpen`, ao lado do pescador);
  - `ui/mobile/AddButton.jsx` (item "Sala");
  - `app/HangarScreen.jsx`, `ui/hangar/HangarCards.jsx` (cartão da sala selecionada);
  - `app/useMobileHangar.js`, `useMobileSelection.js`, `MobileContent.jsx` (folha e "Mover");
  - `scene/hangar/dragItem.js` (arrasto de sala: só `x` ao longo da parede; o ponteiro na outra metade do hangar troca de parede; recusa com "Não cabe aqui");
  - `domain/mobile/peek.js` / `bubbles.js` / `focus.js` (sala selecionável no celular, foco com `fitRadius`);
  - `useMaterialSearch.js` / `SearchBox.jsx` (grupo "Salas", que foca e seleciona);
  - lista de itens (`ListCard`).

**Interfaces:**
- **Consumes:** Tasks 1 a 6.
- **Produces:**
  - `useRooms({ layout, setLayout, viewOnly, selected, setSelected, setNotice }) -> { room, add(type?), update(patch), remove(), warnings }`;
  - `add()` sem tipo cria uma `generica` no fundo, no lugar livre mais perto do centro da vista, ou mostra "Não cabe aqui".
- **RoomCard:**
  - tipo (select), nome, comprimento e profundidade (os mesmos controles de barra/− + do cartão do hangar, passo 0,5), parede (Frente/Fundo), andar (Térreo/Em cima, desligado com o motivo se < 8 m);
  - os avisos de `roomWarnings`;
  - apagar segurando 2 s;
  - no modo visualização, só leitura.

- [ ] **Passo 1:** `npm test` e `npm run build` passam (a lógica nova é coberta pelas Tasks 1 a 4).
- [ ] **Passo 2: conferir no Chromium** (build sem nuvem), com fotos:
  - **PC:**
    - adicionar copa, supervisores e auditório;
    - arrastar a copa ao longo do fundo e tentar pôr na faixa do portão (aparece "Não cabe aqui");
    - aumentar até encostar (recusado);
    - trocar de parede;
    - auditório em cima, com escada;
    - kanban arrastado para dentro da sala (recusado);
    - nome longo com emoji na placa;
    - buscar "copa";
  - **Celular 390 px:** "+" → Sala, cartão na folha, "Mover" ao longo da parede.
- [ ] **Passo 3:** commit `feat(salas): adicionar, editar e mover salas no PC e no celular`.

### Task 8: Fechamento

- [ ] **Passo 1:** acrescentar ao `README.md` uma seção curta "Salas do hangar" (adicionar, editar, andar de cima, entradas da logística).
- [ ] **Passo 2:** revisão independente da branch (opus) com o Review Focus; corrigir com teste o que for Crítico ou Importante.
- [ ] **Passo 3:** enviar para a `main` e conferir na Vercel:
  - o hangar antigo abre com 4 entradas e sem docas;
  - adicionar uma sala e recarregar mantém a sala.
