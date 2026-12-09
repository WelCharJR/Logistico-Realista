# Carrinho de reposição — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pedidos vão para o próximo carrinho do hangar (horários fixos). No fim calculado da volta tudo
é dado como reabastecido, e no 3D o carrinho faz a volta com uma pessoa repondo as caixas.

**Architecture:**
- **Domínio** (`domain/replenish/cart.js`): horários, a qual saída cada item pertence, o fim da volta
  (a partir de uma duração injetada) e as baixas devidas. Tudo puro.
- **Cena:** `scene/nav/cartRoute.js` monta a volta com várias paradas sobre a grade do GPS; o carrinho e
  a pessoa são desenhados e animados por uma camada própria.
- **App:** `useReplenish` junta as duas coisas, dá a baixa quando é editor e expõe as voltas.

**Tech Stack:** React 18, Three.js 0.187, Supabase, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-09-carrinho-de-reposicao-design.md`

## Global Constraints

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo; cores CSS por tokens; `npm test`,
  `npm run lint` e `npm run build` verdes.
- Fuso: America/Sao_Paulo, tratado como UTC−3 fixo (o Brasil não tem horário de verão desde 2019).
- Velocidade do carrinho: 1,5 m/s. Tempo por caixa: 45 s. Dias padrão: 1–5 (segunda a sexta).
- Status: `aberto | recolhido | pronto | atendido | cancelado`. `pronto` = pescador cheio esperando o
  carrinho; só editores marcam.
- Textos:
  - "No carrinho das HH:MM"; "Entregue às HH:MM"; "Próximo carrinho: HH:MM · N caixas";
  - "Sem horário de carrinho"; "Horários do carrinho";
  - "Cheia, pronta para voltar"; "Ver rota do carrinho"; "Ver a volta".
- Visuais: protótipo do carrinho e da pessoa com subagente Sonnet (preferência do Wel).

## Review Focus

1. **Item pedido depois da última saída do dia (ou num sábado):** vai para o primeiro horário do próximo
   dia válido. Teste: Task 1.
2. **Dois editores com o app aberto no fim da volta:** uma baixa só, pela gravação condicionada ao status
   que já existe; a caixa não enche duas vezes. Teste: Task 1 (`settleDue` é idempotente sobre itens já
   baixados) e Task 3.
3. **Cancelar no minuto da saída:** depois de `departAt` o cancelamento é recusado. Teste: Task 1
   (`cancelOpen`).
4. **Kanban sem caminho até a entrada:** a volta continua, com essa perna em linha reta. Teste: Task 2.
5. **Hangar sem entrada da logística (docks 0):** sai do portão principal. Teste: Task 2.

---

### Task 1: Domínio do carrinho + migração

**Files:** Create `domain/replenish/cart.js` (+ teste `cart.test.js`),
`supabase/migrations/20261209100000_carrinho.sql`. Modify `domain/replenish/recurring.js` (`isOpen`
inclui `pronto`), `effects.js` (`pescadorOut` inclui `pronto`).

**Interfaces (produz):**
- `CART = { speed: 1.5, perBox: 45, days: [1,2,3,4,5], tzOffsetMin: -180 }`
- `normalizeCart(raw) → { times: string[] /* "HH:MM" ordenado, sem repetidos */, days: number[] }`
- `nextDeparture(cart, from: Date) → Date | null` (null sem horários). A saída exatamente igual a `from`
  conta.
- `readyAt(item) → Date`:
  - pedido: `created_at`;
  - recorrente calculado: 00:00 (SP) do dia em que venceu;
  - `pronto`: `updated_at`;
  - `recolhido`: não vai (null).
- `cartRounds(cart, items, now, durationOf) → [{ departAt, endAt, items }]`:
  - um por saída com itens;
  - `durationOf(items) → segundos`;
  - `endAt = departAt + duração`.
- `cartDuration(lengthM, boxes) → segundos` = `lengthM / 1.5 + 45 * boxes`.
- `settleDue(rounds, now) → [{ item, action: "attend" | "pickUp" | "return", roundAt, deliveredAt }]`:
  - só voltas com `endAt <= now`;
  - kanban → `attend`; pescador `aberto` → `pickUp`; pescador `pronto` → `return`.
- `canCancelNow(item, rounds, now) → boolean`: falso se o item está numa volta com `departAt <= now`.
- `cartOverlaps(factory, plans) → [{ a, b, at }]`: hangares cujas voltas se cruzam.
- **Migração:**
  - `status` aceita `pronto`;
  - colunas `round_at timestamptz` e `delivered_at timestamptz`;
  - quem não é editor continua só cancelando (o gatilho já força).

- [ ] **Step 1:** Testes que falham:
  - "pedido às 10:05 com horários 08:00/10:30 → saída 10:30 do mesmo dia (SP)";
  - "pedido sexta 15:00 com último 14:00 → segunda 08:00";
  - "sem horários → null";
  - "volta termina em saída + caminho/1,5 + 45 s por caixa";
  - "settleDue só baixa voltas terminadas e dá a ação certa para kanban, pescador aberto e pronto";
  - "não cancela depois da saída";
  - "cartOverlaps acusa 08:00 no H-01 com volta de 40 min e 08:20 no H-02".
- [ ] **Step 2–4:** Falham; implementar; verdes.
- [ ] **Step 5:** Commit `feat(carrinho): domínio dos horários e da baixa`.

### Task 2: Volta do carrinho na grade

**Files:** Create `scene/nav/cartRoute.js` (+ teste). Modify `scene/nav/route.js`, só se precisar
exportar algo (`distanceField` continua interno, usa `rankKanbans`).

**Interfaces:**
- `logisticsStart(bounds) → { x, z }`:
  - 1 m para dentro da primeira entrada da logística;
  - sem entrada, 1 m para dentro do centro do portão `left`.
- `planCartRound(grid, bounds, stops) → { points, length, order: stopIds[], stopsAt: [{ id, at /* metros */ }] }`:
  - `stops: [{ id, x, z, rotation }]`;
  - vizinho mais perto a partir da entrada (usando `rankKanbans`), depois volta à entrada;
  - parada sem caminho: perna em linha reta.
- `cartPose(plan, t, { perBox }) → { x, z, angle, stopId | null, phase: "drive" | "down" | "fill" | "up" }`
  para o tempo `t` em segundos desde a saída.

- [ ] **Step 1:** Testes:
  - "visita as 3 paradas e volta à entrada";
  - "ordem mais curta: parada perto da porta primeiro";
  - "parada cercada entra em linha reta";
  - "sem docks sai do portão";
  - "cartPose para na parada pelo tempo da caixa".
- [ ] **Step 2–4:** Falha; implementar; verde.
- [ ] **Step 5:** Commit `feat(carrinho): volta com várias paradas`.

### Task 3: App — voltas, baixa e cancelamento

**Files:** Create `app/replenish/useCartRounds.js`. Modify `app/replenish/useReplenish.js`,
`localReplenish.js`, `replenishApi.js` (colunas novas no `COLS`).

**Interfaces:**
- `useCartRounds({ factory, queue, now }) → Map(buildingId → { cart, rounds, plan(round) })`, com o plano
  memorizado por saída.
- `useReplenish` passa a devolver, além do que já devolve:
  - `rounds`;
  - `cartOf(buildingId)`;
  - `markReady(item)`;
  - `saveCart(buildingId, cart)`;
  - `canCancel` passa a considerar a saída.
- Baixa: efeito que roda quando `role` é `editor` ou `local`. Para cada `settleDue`:
  - grava com `from`;
  - `attend` enche a caixa com `checkedAt = deliveredAt`;
  - `return` grava `returnPescadorBox`.
- [ ] **Step 1:** Teste da loja local: "update grava round_at/delivered_at". O resto é coberto pela Task 1.
- [ ] **Step 2–4:** Falha; implementar; verde; conferir no navegador sem nuvem: o pedido vira "No carrinho
  das …" e, com um horário no passado, vira entregue e a caixa fica verde.
- [ ] **Step 5:** Commit `feat(carrinho): baixa no fim da volta`.

### Task 4: Telas

**Files:** Create `ui/replenish/CartHeader.jsx`, `ui/replenish/CartTimes.jsx`. Modify
`ReplenishPanel.jsx`, `ReplenishBox.jsx`, `styles/24-replenish.css`.

- Topo do painel ("Este hangar"):
  - "Próximo carrinho: 10:30 · 4 caixas";
  - botões "Ver rota do carrinho" e "Ver a volta";
  - aviso de horário atropelado;
  - "Sem horário de carrinho".
- Editor: "Horários do carrinho" (lista de HH:MM com adicionar/remover e os dias da semana).
- Itens: "No carrinho das HH:MM"; botão Cancelar só se `canCancel`; pescador `recolhido` → "Cheia,
  pronta para voltar".
- [ ] **Step 1–4:** Teste puro do texto do cabeçalho (`cartSummary(rounds, now)` em `cart.js`).
  Implementar. Conferir no navegador PC e celular.
- [ ] **Step 5:** Commit `feat(carrinho): horários e próximo carrinho no painel`.

### Task 5: Carrinho no 3D

**Files:** Create `scene/hangar/buildCart.js` (rebocador + reboque + pessoa; protótipo pelo Sonnet),
`scene/hangar/cartLayer.js` (+ teste). Modify `scene/hangar/furniture.js` (ou o laço de desenho) e
`useHangarScene.js` (prop `cart`).

**Interfaces:**
- `buildCart() → { group, person, setPhase(phase) }`.
- `createCartLayer(stage).show({ plan, departAt, replay })`:
  - `update(nowMs)` posiciona via `cartPose`;
  - a rota é desenhada com fita e números nas paradas;
  - `hide()`.
- [ ] **Step 1:** Testes:
  - "mostra a rota com N números";
  - "no meio da parada a pessoa está fora do carrinho";
  - "hide libera tudo".
- [ ] **Step 2–4:** Falha; implementar; verde; conferir com captura.
- [ ] **Step 5:** Commit `feat(carrinho): carrinho e pessoa no 3D`.

### Task 6: Fechamento

- [ ] README ("Carrinho de reposição").
- [ ] Revisão final (opus) com o Review Focus; correções com teste.
- [ ] Aplicar a migração e conferir com SQL.
- [ ] Push; CI e Vercel; site.
- [ ] Mensagem ao Wel.
