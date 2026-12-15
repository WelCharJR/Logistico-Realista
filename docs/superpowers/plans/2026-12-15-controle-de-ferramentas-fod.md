# Controle de ferramentas contra FOD — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Qualquer conta aprovada retira e devolve ferramentas pelo próprio nome, com histórico na nuvem; um painel "Conferência FOD" mostra por área o que está fora e o que passou de 12 h.

**Architecture:** Regras puras em `domain/tools/checkouts.js` juntam duas fontes num estado só (linhas da tabela `tool_checkouts` e o `out` antigo do layout). Na nuvem, `app/tools/` fala com a tabela (mesmo molde de `app/replenish/`) e fornece um contexto React; sem nuvem, as ações usam o `out` do layout como hoje. A UI lê só o contexto.

**Tech Stack:** React 18, Three.js, Supabase (Postgres + RLS + Realtime), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-15-controle-de-ferramentas-fod-design.md`

## Global Constraints

- Produção ≤ 300 linhas por arquivo; textos em português; sem `prettier --write`; cores só por tokens no CSS/JSX.
- Camadas: app → ui → domain (ui não importa app).
- Atraso: fora há mais de **12 h** (`OVERDUE_HOURS = 12`).
- Sem conexão: ação recusada com aviso, nunca otimista ("Não foi possível registrar (sem conexão?).").
- A migração **não** é aplicada no Supabase sem o "sim" do Wel no chat.
- Comandos (em `Logistico-Realista`): testes `timeout 500 node --test --test-timeout=30000` (`scripts/baixar-recursos.test.mjs` é instável); lint `npx.cmd eslint .`; build `npm.cmd run build`.

## Review Focus

- Dois aparelhos retiram a mesma ferramenta ao mesmo tempo: só um consegue; o outro vê "Já retirada por X" (índice único → código 23505) — teste no api (Task 3).
- Devolver uma retirada que outra pessoa já devolveu: nada quebra, a lista recarrega (update com `returned_at is null` não grava) — teste no api (Task 3).
- Ferramenta com `out` antigo **e** retirada aberta na nuvem: aparece uma vez só (a da nuvem vence) — teste no domínio (Task 1).
- Retirada aberta de ferramenta/gaveteiro que não existe mais no layout: aparece como "Ferramenta removida" na área guardada e editor encerra — teste no domínio (Task 1).
- Leitor sem conexão toca em Retirar: aviso e nenhuma mudança na tela — teste do hook via api falso (Task 3).

---

### Task 1: Regras de retirada (domínio)

**Files:** Create `domain/tools/checkouts.js`, Test `domain/tools/checkouts.test.js`

**Interfaces — Produces:**
- `OVERDUE_HOURS = 12`
- `toolKey(buildingId, cabinetId, toolId) -> string` (`"H-02|G-01|1-03"`)
- `fromRow(row) -> Checkout` onde `Checkout = { id, key, buildingId, cabinetId, toolId, toolLabel, areaId, areaName, takenBy, takenByName, takenAt, returnedAt, returnedByName, legacy:false }` (row em snake_case da tabela)
- `legacyCheckouts(layout, buildingId) -> Checkout[]` — ferramentas com `out`: `id "antigo:"+key`, `legacy:true`, `takenByName = out.who`, `takenAt = out.since`, área = `areaOfItem(layout, cabinetId)`, `toolLabel` = código + nome.
- `openCheckouts(layout, buildingId, rows) -> Map<key, Checkout>` — abertas da nuvem daquele prédio + antigas cujo key não tem aberta da nuvem.
- `outInfo(checkout, now) -> { who, areaName, hours, overdue, legacy }`
- `takeProblem(tool, open:Map, key, now) -> string|null` — `"Já retirada por <nome>."` ou `"Calibração vencida — não retire."` (usa `toolStatus`).
- `canGiveBack(checkout, { role, uid }) -> boolean` — role `"local"|"editor"|"admin"` sempre; legado só esses; senão `takenBy === uid`.
- `removalProblem(layout, buildingId, open, { cabinetId, toolId = null }) -> string|null` — `"Devolva as ferramentas antes de remover."` se a ferramenta (ou alguma do gaveteiro) está fora.
- `fodByArea(layout, buildingId, open, now) -> Group[]` onde `Group = { areaId|null, name, removedArea, items: Item[], overdue }`, `Item = { checkout, cabinet|null, tool|null, removed, hours, overdue }`. Inclui **todas** as áreas atuais do layout (vazias também, na ordem do layout); grupo "Sem área" e grupos "(área removida)" só quando têm itens. Área do item = `checkout.areaId`.
- `fodSummary(groups) -> { out, overdue }`

- [ ] Step 1: testes (falham): key; fromRow; legado vira Checkout com a área do gaveteiro; aberta da nuvem vence o `out` antigo da mesma ferramenta (1 entrada); `outInfo` com 13 h → overdue, 11 h → não; `takeProblem` já fora / calibração vencida (`calibratedAt` há 400 dias, `calibrationDays: 180`) / livre → null; `canGiveBack` (leitor dono sim, leitor outro não, editor sim, legado leitor não); `removalProblem` por ferramenta e por gaveteiro; `fodByArea`: área vazia presente com 0 itens, item em área removida vira grupo "(área removida)" com o `areaName` guardado, ferramenta apagada → `removed:true`, retirada sem área → "Sem área"; `fodSummary`.
- [ ] Step 2: FAIL → Step 3: implementar → Step 4: PASS → Step 5: commit "FOD: regras de retirada".

### Task 2: Tabela na nuvem (migração; não aplicar)

**Files:** Create `supabase/migrations/20261216000000_retiradas_de_ferramentas.sql`, Test `app/cloud/migrationRetiradas.test.js` (lê o SQL como `migrationContas.test.js`).

Conteúdo (spec "Dados"): tabela `public.tool_checkouts` com as colunas do spec (+ `check (char_length(tool_label) <= 200)`, `area_name <= 120`); índice único parcial `tool_checkouts_uma_aberta` (factory_id, building_id, cabinet_id, tool_id) where returned_at is null; índice (factory_id, returned_at, taken_at); gatilho `public.stamp_tool_checkout()` `security definer`, `set search_path = ''`: INSERT → `taken_by = auth.uid()`, `taken_by_name` = `coalesce(nullif(trim(p.display_name),''), p.username, split_part(email,'@',1))` de `public.profiles`, `taken_at = now()`, `returned_* = null`; UPDATE → mantém tudo do `old` exceto `returned_at = now()`, `returned_by = auth.uid()`, `returned_by_name` (mesma regra) e só se `old.returned_at is null` (senão `new := old`). RLS: `enable`; `revoke all from anon`; `grant select, insert, update to authenticated`; políticas: ler aprovados; inserir aprovado com `taken_by = auth.uid()`; devolver `using (returned_at is null and (taken_by = auth.uid() or private.is_editor()))` com `private.is_approved()`; sem delete. Publicação realtime.

- [ ] Step 1: teste (falha): SQL contém `create table public.tool_checkouts`, o índice único com `where returned_at is null`, `revoke all on public.tool_checkouts from anon`, `private.is_approved()` em todas as políticas, nenhum `using (true)`, nenhum `delete`, `add table public.tool_checkouts`.
- [ ] Step 2–4: FAIL → escrever SQL → PASS. Step 5: commit "FOD: tabela de retiradas (migração)".

### Task 3: Ligação com a nuvem, modo local e contexto

**Files:**
- Create `app/tools/checkoutApi.js` (+ `checkoutApi.test.js` com cliente falso): `createCheckoutApi(sb) -> { list(), take(fields), giveBack(id), subscribe(onRow, onReady) }`. `list`: abertas + devolvidas nos últimos 30 dias da fábrica `main`, ordem `taken_at`, limite 2000. Tabela ainda não criada (código `PGRST205` ou `42P01`) → `list` devolve `null` (sem aviso): o contexto fica `available:false` e o card mostra só o `out` antigo. `take`: insert → `{ok,row}` | `{exists:true}` (23505) | `{denied:true}` (42501). `giveBack`: update `{returned_at: now}` com `.is("returned_at", null)` → `{ok,row}` | `{changed:true}` (nada gravado). Erro de rede → lança. Canal `"retiradas-"+ ++seq`.
- Create `app/tools/useToolCheckouts.js`: `useToolCheckouts({ client, state, uid, onCloud, store, setNotice }) -> ctx` com `ctx = { available, mode: "cloud"|"local", open(buildingId, layout) -> Map, history(key) -> Checkout[] (até 5, mais recentes), take(buildingId, cabinet, tool, area|null), giveBack(checkout), now }`. Local: `take`/`giveBack` usam `checkOut`/`checkIn` de `cabinetEdits` via `store.updateBuildings` (o `take` local recebe o nome digitado: `take(..., area, who)`). Nuvem: sem `cloudOpen(state)` → `available:false`; falha de rede → `setNotice("Não foi possível registrar (sem conexão?).")`; `exists` → "Outra pessoa acabou de retirar esta ferramenta." e recarrega; legado devolvido por editor → limpa o `out` do layout.
- Create `ui/tools/checkoutContext.js` (`CheckoutContext`, `useCheckouts()`), `app/tools/CheckoutRoot.jsx` (provider); Modify `app/App.jsx` (envolve PC e celular dentro de `ReplenishRoot`, com os mesmos args).
- Test: `app/tools/useToolCheckouts` não tem teste de hook; a lógica testável fica em `checkoutApi.test.js` + Task 1.

- [ ] Step 1: testes do api (falham): list monta a consulta certa; tabela inexistente → null; take 23505 → exists; giveBack sem linha → changed; erro de rede lança.
- [ ] Step 2–4. Step 5: commit "FOD: retiradas na nuvem e no aparelho".

### Task 4: Card da ferramenta, "Falta" no 3D e bloqueio de remover

**Files:**
- Create `ui/tools/ToolCheckout.jsx`: no lugar → select de área (áreas do layout + "Sem área", sugerida `areaOfItem(layout, cabinet.id)`) + botão **Retirar** (desabilitado com o `takeProblem` como texto); modo local → o form antigo "Quem pegou?" + "Saída"; fora → "Com <nome> · <área> · há <tempo>" (vermelho se atrasada, "Registro antigo" se legado) + **Devolver** se `canGiveBack`; "Últimas retiradas" (até 3).
- Modify `ui/hangar/ToolEditor.jsx`: troca o bloco `tool.out ? … : <form …>` por `<ToolCheckout …/>` (aparece também com `viewOnly`).
- Modify `app/useCabinet.js`: `removeTool`/`removeCabinet` consultam `removalProblem` e mostram o aviso em vez de apagar.
- Create `domain/tools/checkouts.js` export extra `withCheckouts(layout, buildingId, open) -> layout` (só para a cena: ferramenta fora ganha `out: {who, since}`; teste na Task 1 file, novo caso). Modify `app/HangarScreen.jsx` e `app/useMobileHangar.js`: o layout entregue a `useHangarScene` passa por `withCheckouts` (o store não muda).
- [ ] Step 1: teste de `withCheckouts` (falha) → implementar → PASS; ligar UI; suíte + lint. Step 5: commit "FOD: retirar e devolver no card, Falta no 3D".

### Task 5: Conferência FOD e alerta

**Files:**
- Create `ui/tools/FodPanel.jsx`: lista `fodByArea` do hangar aberto; cabeçalho de cada área com cor da área, "Tudo de volta" (verde) ou "N fora · M atrasadas" (vermelho/âmbar); itens com ferramenta, quem, há quanto tempo; tocar → seleciona o gaveteiro e abre a ferramenta (`onGoTo(cabinetId, toolId)`); item `removed` → "Ferramenta removida" + **Encerrar registro** (editor/admin, chama `giveBack`).
- Create `ui/tools/FodButton.jsx`: botão no topo (PC, ao lado de Reposição) e item no menu do celular (`HangarSheet`), com contador de ferramentas fora; vermelho quando há atrasadas. **Ruling do plano:** o "alerta do topo" do spec é este contador (o selo de alertas existente é de estoque dos kanbans e fica como está).
- Modify `ui/shell/TopBar.jsx`, `ui/mobile/HangarSheet.jsx`, CSS `styles/30-fod.css` (+ index).
- [ ] Teste: lógica já coberta (Task 1); verificação no navegador (Task 6). Commit "FOD: painel de conferência".

### Task 6: Conferir, revisar, aplicar com o sim

- [ ] `dev-local` (modo local): retirar com nome, ver "Falta" na gaveta, Conferência por área, bloqueio de remover, devolver.
- [ ] Revisão final (Opus) do intervalo; correções com teste antes.
- [ ] Merge na main e push (o app em produção não quebra sem a tabela: `list` devolve null, sem aviso; coberto no teste do api).
- [ ] Pedir ao Wel o "sim" para aplicar a migração; com o sim: `apply_migration`, conferir RLS com usuários falsos numa transação que termina com `rollback`, advisors.
