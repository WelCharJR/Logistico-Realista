# Fila de reposição — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Pedidos de reposição (qualquer pessoa logada), combinados recorrentes por caixa, fila ao
vivo para a logística atender (kanban: cheio e conferido; pescador: recolhido → devolvido) e ponto de
recolha no 3D.

**Architecture:**
- **Domínio** (`domain/replenish/`): períodos, recorrentes vencidos, a fila e os efeitos de atender
  na fábrica. Tudo puro.
- **App:** `useReplenish` fala com uma "loja" de pedidos, que é a tabela no Supabase (com Realtime)
  ou o `localStorage`, e aplica os efeitos pela loja da fábrica.
- **Telas:** botões de pedir nos cartões, painel "Reposição" no PC e no celular, editor de combinados.
- **Cena:** fantasma da caixa de pescador fora do lugar e a pilha no ponto de recolha.

**Tech Stack:** React 18, Three.js 0.187, Supabase (Postgres + RLS + Realtime), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-09-fila-de-reposicao-design.md`

## Global Constraints

- Camadas e ≤ 300 linhas; `npm test`, `npm run lint` e `npm run build` verdes ao fim de cada tarefa.
- Status: `aberto | recolhido | atendido | cancelado`; source: `pedido | recorrente`.
- Período: semana ISO `AAAA-Www` (dia 1 = segunda … 7 = domingo); mês `AAAA-MM` (dia 1–28).
- Textos:
  - "Pedir reposição", "Reposição pedida", "Cancelar pedido";
  - "Atendido", "Recolhido", "Devolvido";
  - "Reposição" (painel), "Ponto de recolha", "Repor toda semana", "Repor todo mês".
- Trailer da sessão nos commits.

## Review Focus

1. **Recorrente no fim do período:** um combinado de segunda, visto no domingo seguinte, aparece; na
   segunda de depois, vale o período novo, e o item antigo não atendido some (é "toda semana"). Teste:
   Task 1.
2. **Dois editores atendendo o mesmo recorrente ao mesmo tempo:** só um registro (único no banco); o
   app trata o "já existe" sem erro. Teste: Task 2 (loja local) e migração.
3. **Pessoa sem ser editor tentando atender ou cancelar pedido alheio:** o botão nem aparece, e o banco
   recusa. Teste: Task 1 (`can`) e verificação de RLS na Task 5.
4. **Caixa que mudou de material ou foi apagada depois do pedido:** a fila mostra o que está gravado
   no pedido e não quebra. Teste: Task 1.
5. **Pescador sem ponto de recolha no hangar:** pedir funciona, e a pilha simplesmente não é
   desenhada. Teste: Task 4.

---

### Task 1: Domínio da fila

**Files:**
- Create: `domain/replenish/period.js`, `recurring.js`, `queue.js`, `effects.js`, `permissions.js`
  (+ testes)
- Modify: `domain/hangar/stationLayout.js` (área `pickup`), `domain/hangar/layout.js` (normaliza
  `recurring`), `domain/pescador/pescador.js` (idem)

**Interfaces (produz):**
- `periodKey(every, date) → "AAAA-Www" | "AAAA-MM"`.
- `isDue(combo, date) → boolean`: o dia do combinado já chegou dentro do período atual.
- `normalizeRecurring(raw) → [{ id, boxes: string[], every, day }]`: descarta o inválido.
- `dueRecurring(factory, requests, date) → [{ buildingId, targetKind, targetId, boxId, period }]`:
  - vencidos no período atual;
  - sem registro (qualquer status) no mesmo período.
- `buildQueue(factory, requests, date) → [{ key, kind: "pedido"|"recorrente"|"sugestao", status,
  buildingId, targetKind, targetId, boxId, label, sub, requestedBy, createdAt, period, request? }]`:
  - abertos e recolhidos;
  - recorrentes vencidos;
  - sugestões (kanban acabando ou acabou, sem item aberto para a mesma caixa);
  - ordem: pedidos, recorrentes, sugestões, e dentro de cada grupo os mais antigos primeiro.
- `openCount(queue)`: conta pedidos e recorrentes (sugestões não contam).
- `fillKanbanBox(layout, kanbanId, boxId, nowIso) → layout`: `qty` = capacidade, `checkedAt` = agora.
- `pescadorOut(requests, buildingId) → Map("PE-01:3" → "aberto"|"recolhido")`.
- `can(state, action, request, me) → boolean`:
  - `state` vem de `editState`;
  - ações: `request | cancel | attend | combos`;
  - `local` e `editor` podem tudo;
  - `not-editor` pode `request`, e `cancel` só do próprio pedido aberto.
- `AREA_TYPES.pickup = { label: "Ponto de recolha", color: "#f5a524", short: "RECOLHA" }`, sem
  modelo nem estação.

- [ ] **Step 1: Testes que falham:**
  - `periodKey`:
    - "week", 2026-12-27 (domingo) → "2026-W52";
    - "week", 2026-12-28 → "2026-W53";
    - "week", 2027-01-04 → "2027-W01";
    - "month" → "2026-12".
  - `isDue`, semana `day 1`: terça → true; com `day 3` (quarta) numa terça → false.
  - `dueRecurring`: some depois de um registro `atendido` ou `cancelado` no mesmo período; volta no
    período seguinte.
  - `buildQueue`:
    - ordem certa;
    - sugestão não duplica caixa com pedido aberto;
    - pedido de caixa apagada (o kanban não existe mais) aparece com o rótulo gravado;
    - `openCount`.
  - `fillKanbanBox`: `qty` = capacidade e `checkedAt` = agora.
  - `can`: a tabela de casos (editor, not-editor dono, not-editor alheio, local).
- [ ] **Step 2–4:** Falham; implementar; verdes.
- [ ] **Step 5:** Commit `feat(reposicao): domínio da fila`.

### Task 2: Banco e loja de pedidos

**Files:**
- Create: `supabase/migrations/20261209000000_fila_de_reposicao.sql`,
  `app/replenish/replenishApi.js` (Supabase), `app/replenish/localReplenish.js` (+ teste),
  `app/replenish/useReplenish.js`

**Interfaces:**
- **Migração:**
  - a tabela do design;
  - gatilho que carimba `requested_by` e `requester` na inserção, e `updated_by` e `updated_at`;
  - RLS como no design;
  - índice único parcial para recorrentes;
  - tabela na publicação `supabase_realtime`.
- **Lojas** (Supabase e local), com a mesma forma:
  - `list() → rows`;
  - `insert(row) → { ok, row } | { exists } | { denied }`;
  - `update(id, patch) → { ok, row } | { denied }`;
  - `subscribe(onRow) → unsubscribe`.
- **`useReplenish({ client, editing, me, store, setNotice })`:**
  - devolve `{ queue, open, request(target), cancel(item), attend(item), pickUp(item), can }`;
  - `attend` do kanban aplica `fillKanbanBox` na fábrica (na tela aberta pelo `setLayout`, nos
    outros hangares pelo `applySite`);
  - recorrente sem registro → insere com o status final.
- [ ] **Step 1:** Teste da loja local:
  - insere e lista;
  - recorrente duplicado no mesmo período → `{ exists: true }`;
  - `update`.
- [ ] **Step 2–4:** Falha; implementar; verde.
- [ ] **Step 5:** Commit `feat(reposicao): tabela no banco, loja local e hook`.

### Task 3: Telas

**Files:**
- Create: `ui/replenish/ReplenishPanel.jsx`, `ui/replenish/RequestButton.jsx`,
  `ui/replenish/RecurringEditor.jsx`, `styles/24-replenish.css`
- Modify:
  - `ui/hangar/KanbanModal.jsx`: na caixa, "Pedir reposição" ou "Reposição pedida · Cancelar pedido";
  - `ui/hangar/PescadorCard.jsx`: o mesmo, por caixa;
  - o editor de combinados no kanban e no pescador;
  - TopBar e MobileTop: botão "Reposição" com o número de abertos;
  - montagem no App (PC e celular).
- **Painel:**
  - lista por hangar (filtro "Este hangar" ou "Todos");
  - cada item mostra marca, alvo e caixa, material, quem pediu e quando;
  - botões conforme `can`;
  - clicar no item abre o hangar e o kanban ou pescador.
- [ ] **Step 1:** Teste puro do que o painel mostra (`queueRows(queue, filter)` em
  `domain/replenish/queue.js`): filtro e rótulos.
- [ ] **Step 2–4:** Falha; implementar; verde. Conferir no navegador:
  - PC: pedir, ver no painel, atender (a caixa fica verde), cancelar;
  - celular: pedir pelo cartão.
- [ ] **Step 5:** Commit `feat(reposicao): pedir, combinar e atender no PC e no celular`.

### Task 4: Cena

**Files:**
- Create: `scene/hangar/pickupLayer.js` (+ teste)
- Modify: `scene/hangar/buildPescador.js` (caixa fantasma), `scene/hangar/buildAreaDecor.js` (placa
  do ponto)

**Interfaces:**
- `buildPescador(p, { out })`: `out` é um `Set` de ids de caixa fora; essas caixas ficam translúcidas.
- `createPickupLayer(stage).sync(areas, pending)`: em cada área `pickup`, uma pilha com as caixas
  `aberto` dos pescadores do hangar; cada pescador vai para o ponto mais perto.
- [ ] **Step 1:** Testes:
  - "pilha com N caixas no centro do ponto";
  - "sem ponto, nada";
  - "caixa fora fica translúcida".
- [ ] **Step 2–4:** Falha; implementar; verde. Conferir no navegador.
- [ ] **Step 5:** Commit `feat(reposicao): ponto de recolha e caixa fora no 3D`.

### Task 5: Fechamento

- [ ] README ("Fila de reposição").
- [ ] Revisão final independente (opus) com o Review Focus; correções com teste.
- [ ] Aplicar a migração no Supabase (`uimjlvxqmdoggnunvlrs`). Conferir as regras com SQL:
  - `anon` não lê;
  - o insert de quem não é editor só passa como pedido;
  - quem não é editor não atualiza o pedido de outro.
- [ ] Push na `main`; CI e Vercel verdes; conferir o site publicado.
- [ ] Mensagem final ao Wel.
