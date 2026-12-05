# Fábrica compartilhada no Supabase — plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a mesma fábrica em qualquer computador, editada por várias pessoas ao mesmo tempo, guardada no
Supabase (uma linha por prédio + uma do pátio), com login por link mágico e funcionando sem internet.

**Architecture:** o app continua "local primeiro" (navegador). Uma camada de nuvem em `app/cloud/`
compara a fábrica antes/depois de cada mudança (funções puras em `domain/factory/cloudDiff.js`),
envia só os prédios alterados, recebe mudanças de outros pelo Realtime e aplica na fábrica. Toda a regra
de envio, revisão e conflito fica num núcleo testável (`cloudSync.js`) com a API do Supabase injetada.

**Tech Stack:** React 18, Vite 5, `@supabase/supabase-js` v2, Postgres (RLS, Realtime), node:test.

**Spec:** `docs/superpowers/specs/2026-12-04-supabase-fabrica-compartilhada-design.md`

Caminhos relativos a `src/projects/logistica/`, salvo indicação. Projeto Supabase: `uimjlvxqmdoggnunvlrs`.

## Global Constraints

- Camadas app → ui → scene → domain (`architecture.test.js`); `domain/` não importa supabase nem React.
- Nenhum arquivo de produção acima de 300 linhas; `npm test` e `npm run build` passando em cada tarefa.
- Única dependência nova: `@supabase/supabase-js` (versão 2).
- Configuração em `.env.local` (fora do git): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (chave pública).
  Sem elas o app funciona exatamente como hoje (só navegador).
- Fábrica única: `factory_id = 'main'`.
- Dados de teste (`?data=...`, `devData`) nunca são enviados nem substituídos pela nuvem.
- Sem rede o app abre com a cópia do navegador e continua editável.
- Ao vivo vale a última mudança (com aviso para quem foi sobrescrito); mudança feita sem rede que
  encontra versão mais nova na nuvem: **a da nuvem vale**, e a local vira arquivo de backup baixado.
- Textos exatos: "Fulano alterou este hangar" → `${email} alterou este hangar.`; conflito sem rede →
  `O ${id} foi alterado por ${email} enquanto você estava sem conexão; suas mudanças nele foram guardadas num backup.`;
  prédio apagado → `${id} foi removido por ${email}.`; sem permissão → `Seu e-mail não tem permissão para editar.`
- Commits com autor "Wel" e as linhas de atribuição da sessão.

## Review Focus

1. Duas abas com a mesma conta: a mudança da aba A aparece na B e **não** volta como aviso na própria A
   (eco do Realtime) — Task 4 (`session_id`).
2. Uma pessoa digitando no nome de um kanban enquanto chega mudança remota do mesmo hangar: a remota
   espera o envio local; nada de cursor pulando ou texto perdido — Task 4.
3. A nuvem fora do ar ou a chave errada: o app abre do navegador, mostra "sem conexão" e não trava — Task 6.
4. Quem não está logado arrasta um kanban ou um prédio: nada muda nem é enviado — Task 7.
5. Backup importado ou "restaurar planta padrão" por um editor: substitui a fábrica de todos só depois
   de confirmar, apagando na nuvem os prédios que saíram — Task 7.

---

### Task 1: Esquema no Supabase

**Files:**
- Create: `supabase/migrations/20261205000000_fabrica_compartilhada.sql` (na raiz do repositório, cópia da migração aplicada)

**Interfaces:**
- Produces (tabelas, schema `public`):
  - `factory_site (id text pk default 'main', rev int not null default 1, data jsonb not null, updated_at timestamptz, updated_by text, session_id text)`
  - `factory_buildings (factory_id text not null default 'main', building_id text not null, ord int not null, rev int not null default 1, data jsonb not null, updated_at timestamptz, updated_by text, session_id text, primary key (factory_id, building_id))`
  - `editors (email text primary key)` — e-mails em minúsculas.
  - função `is_editor() returns boolean` (security definer): `exists(select 1 from editors where email = lower(auth.jwt()->>'email'))`.
  - gatilho `before insert or update` nas duas tabelas da fábrica: `updated_at = now()`,
    `updated_by = auth.jwt()->>'email'`, e no update `rev = old.rev + 1`.
  - RLS: `select` liberado para `anon, authenticated` nas duas tabelas da fábrica; `insert/update/delete`
    só `authenticated` com `is_editor()`; `editors`: `select` só `authenticated` e só a própria linha.
  - Realtime: `alter publication supabase_realtime add table factory_site, factory_buildings;`
  - `drop table public.factory_state;` (linha vazia, liberada para qualquer um).

- [ ] **Step 1:** Perguntar ao Wel o(s) e-mail(s) dos editores (o dele primeiro).
- [ ] **Step 2:** Aplicar a migração com `apply_migration` (nome `fabrica_compartilhada`) e salvar o mesmo SQL no arquivo acima.
- [ ] **Step 3: Verificar** com `execute_sql`:
  - `set local role anon; insert into factory_buildings(building_id, ord, data) values ('X',0,'{}');` → erro de RLS.
  - `set local role anon; select count(*) from factory_buildings;` → funciona (0).
  - `select * from pg_publication_tables where pubname='supabase_realtime';` → as duas tabelas.
  - `get_advisors` (security) sem alerta novo sobre essas tabelas.
- [ ] **Step 4:** Inserir os e-mails do Step 1 em `editors`.
- [ ] **Step 5:** Commit (`feat(nuvem): esquema da fábrica compartilhada no Supabase`).

### Task 2: Dividir, juntar e comparar a fábrica (domínio puro)

**Files:**
- Create: `domain/factory/cloudDiff.js`
- Test: `domain/factory/cloudDiff.test.js`

**Interfaces:**
- Produces:
  - `splitFactory(factory) -> { site: object, buildings: [{ id, ord, data }] }` — `site` = a fábrica sem `buildings`; `ord` = posição na lista.
  - `joinFactory(site, rows) -> factory` — `rows: [{ id, ord, data }]`, ordena por `ord`; passa por `sanitizeFactory` (prédio inválido cai fora).
  - `diffFactory(prev, next) -> { site: boolean, upserts: [id], deletes: [id] }` — compara por JSON de cada prédio (e do `site` + ordem).
  - `replaceBuilding(factory, id, data, ord) -> factory` (insere se não existe, na posição `ord`); `removeBuilding(factory, id) -> factory`.
  - `renameBuildingId(factory, oldId, newId) -> factory`.
- [ ] **Step 1: Testes que falham:**
  - `joinFactory(splitFactory(f).site, splitFactory(f).buildings)` deep-equal `f` (planta de Gavião Peixoto).
  - Mover um kanban de `H-01` → `diffFactory` = `{ site: false, upserts: ["H-01"], deletes: [] }`.
  - Renomear o pátio (campo de `site`) → `site: true`, sem upserts.
  - Apagar um prédio → `deletes: [id]`; trocar a ordem de dois prédios → `upserts` com os dois (ord mudou).
  - `replaceBuilding` de um id novo com `ord` 2 entra na posição 2; `renameBuildingId` troca o id e o `?hangar` não importa.
- [ ] **Step 2:** `npm test` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit.

### Task 3: Cliente e API do Supabase

**Files:**
- Modify: `package.json` (`@supabase/supabase-js`), `.gitignore` (`.env.local` se faltar)
- Create: `.env.example` (raiz), `app/cloud/cloudConfig.js`, `app/cloud/supabaseApi.js`
- Test: `app/cloud/cloudConfig.test.js`

**Interfaces:**
- Produces:
  - `cloudConfig(env = import.meta.env) -> { url, key } | null` (null sem as duas variáveis).
  - `createSupabaseApi(client, { sessionId }) -> api` com:
    - `fetchAll() -> Promise<{ site: { rev, data, updated_by } | null, rows: [{ id, ord, rev, data, updated_by }] }>`
    - `insertBuilding({ id, ord, data }) -> Promise<{ ok, rev } | { taken: true }>` (código `23505` → `taken`)
    - `updateBuilding({ id, ord, data }, { expectRev }) -> Promise<{ ok, rev } | { conflict: true } | { gone: true }>`
      (com `expectRev`: `.eq('rev', expectRev)`; resposta vazia → `conflict` se a linha existe, senão `gone`; sem `expectRev`: vazio → `gone`)
    - `deleteBuilding(id) -> Promise<{ ok }>`
    - `saveSite(data, { expectRev }) -> Promise<{ ok, rev } | { conflict: true }>` (upsert sem `expectRev`)
    - `subscribe(onChange) -> unsubscribe` — `onChange({ table: "site"|"building", type: "upsert"|"delete", id, ord, rev, data, updated_by, session_id })`.
    - Toda escrita grava `session_id`.
  - `getClient()` — singleton `createClient(url, key)` ou null.
- [ ] **Step 1:** Teste de `cloudConfig`: sem variáveis → null; com as duas → `{ url, key }`; com só uma → null.
- [ ] **Step 2–4:** FAIL → implementar → PASS. (`supabaseApi.js` não tem teste unitário: é fina; coberta na Task 9.)
- [ ] **Step 5:** `npm install @supabase/supabase-js@2`, `npm run build` passa; commit.

### Task 4: Núcleo de sincronização

**Files:**
- Create: `app/cloud/cloudSync.js`
- Test: `app/cloud/cloudSync.test.js` (API falsa em memória com o mesmo contrato da Task 3)

**Interfaces:**
- Consumes: `diffFactory`, `splitFactory` (Task 2); contrato de `api` (Task 3).
- Produces: `createCloudSync({ api, storage, sessionId, delayMs = 800, onRemote, onConflict, onGone, onIdTaken, onStatus }) -> sync`
  - `sync.load() -> Promise<{ site, rows } | null>` (null se falhar; status `offline`)
  - `sync.change(prevFactory, nextFactory)` — marca pendentes e agenda o envio (`delayMs`).
  - `sync.setOnline(bool)`; `sync.flush() -> Promise`; `sync.dispose()`.
  - `sync.isPending(id) -> boolean` (a store usa para segurar mudança remota).
  - status: `"synced" | "saving" | "offline"`.
  - Pendentes guardados no `storage` (chave `logistica-nuvem-pendentes`): `{ [id]: { baseRev, offline: boolean } }`, `id` = id do prédio ou `"@site"`.
- Regras (cada uma com teste):
  - Envia só os prédios do `diffFactory`; vários `change` dentro de `delayMs` viram um envio.
  - Ao vivo (pendente criado com status online): `updateBuilding` **sem** `expectRev` (última vale); `gone` → `onGone(id, updated_by)` e o prédio não volta.
  - Pendente feito sem rede (status offline ao marcar, ou carregado do `storage` ao abrir): `updateBuilding` com `expectRev = baseRev`; `conflict` → `onConflict(id, localData, remoteRow)` e o pendente é descartado (a nuvem vale).
  - Prédio novo: `insertBuilding`; `taken` → `onIdTaken(id)` (o app troca o código e chama `change` de novo).
  - `subscribe`: evento com `session_id` igual ao próprio é ignorado; evento de prédio com pendente local é **segurado** até o envio terminar e então descartado (o local é mais novo); sem pendente → `onRemote(evento)`.
  - Falha de rede no envio → status `offline`, pendentes ficam (marcados `offline: true`), nova tentativa em `setOnline(true)`.
- [ ] **Step 1:** Escrever os testes das regras acima (um `test()` por regra) com relógio falso (`delayMs: 0` + `await sync.flush()`).
- [ ] **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit.

### Task 5: Login por link mágico

**Files:**
- Create: `app/cloud/useAuth.js`, `app/cloud/editState.js`, `ui/shell/AccountButton.jsx`, CSS junto do topo
- Test: `app/cloud/editState.test.js`

**Interfaces:**
- Produces:
  - `editState({ configured, session, isEditor }) -> "local" | "viewer" | "editor" | "not-editor"`
    (sem configuração: `local`, edita como hoje; sem sessão: `viewer`; com sessão: `editor` ou `not-editor`).
  - `useAuth(client) -> { session, email, isEditor, signIn(email) -> Promise<{ ok } | { error }>, signOut() }`
    - `signIn`: `signInWithOtp({ email, options: { shouldCreateUser: false, emailRedirectTo: location.origin + location.pathname } })`.
    - `isEditor`: `select email from editors` (RLS devolve só a própria linha) ⇒ 1 linha.
  - `<AccountButton auth state />`: sem sessão "Entrar" → campo de e-mail → "Enviamos um link para seu e-mail."; com sessão mostra o e-mail e "Sair"; `not-editor` mostra `Seu e-mail não tem permissão para editar.`
- [ ] **Step 1:** Testes de `editState` (as quatro combinações). **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** Commit.

### Task 6: Ligar a nuvem à fábrica

**Files:**
- Create: `app/cloud/useCloudFactory.js`
- Modify: `app/useLayoutStore.js` (expor `applyRemote(fn)`; ver abaixo), `app/App.jsx`
- Test: `app/cloud/applyRemote.test.js` (função pura extraída: `applyRemoteEvent(factory, event) -> factory`)

**Interfaces:**
- Consumes: Tasks 2–5.
- Produces:
  - `useLayoutStore` ganha `readOnly` (parâmetro) e `applyRemote(nextFactory, { buildingId })`:
    troca a fábrica sem passar pelo histórico; zera o histórico do prédio `buildingId` (ou o do pátio se
    `"@site"`); se for o hangar aberto, recarrega o `layout` dele. Com `readOnly`, `setLayout` e
    `applySite` não mudam nada (rede de segurança da Task 7).
  - `useCloudFactory({ store, devData, setNotice, auth }) -> { status, state }`:
    - Ao abrir (sem `devData`, com config): `sync.load()`; nuvem vazia e `state === "editor"` → pergunta
      `Enviar esta fábrica para a nuvem? Ela passa a ser a fábrica de todos.` e sobe; nuvem com dados →
      `joinFactory` e `applyRemote` (prédios com pendente local mantêm a versão local).
    - A cada mudança de `store.factory` (editor): `sync.change(prev, next)`.
    - `onRemote` → `applyRemoteEvent` + aviso `${email} alterou este hangar.` quando é o hangar aberto.
    - `onConflict` → baixa `backup-conflito-<id>-<aaaa-mm-dd>.json` (formato `makeBackup` com a fábrica local) + aviso.
    - `onGone` → aviso `${id} foi removido por ${email}.`; `onIdTaken` → `nextBuildingId` com os ids da nuvem + `renameBuildingId`.
    - `online`/`offline` do navegador → `sync.setOnline`.
- [ ] **Step 1:** Testes de `applyRemoteEvent`: upsert de prédio existente troca o prédio; upsert de id novo insere na posição `ord`; delete remove; evento do pátio troca o `site` e mantém os prédios.
- [ ] **Step 2–4:** FAIL → implementar → PASS; `npm run build`.
- [ ] **Step 5:** Commit.

### Task 7: Somente leitura, status e confirmações

**Files:**
- Modify: `app/HangarScreen.jsx` (modo visualização forçado quando `state` não é `editor`/`local`; botão de
  visualização escondido), `app/SiteScreen.jsx` + `ui/site/*` (com `readOnly`: sem "Adicionar prédio",
  "Adicionar terreno", desfazer/refazer, sem arrastar prédio), `app/useHangarActions.js` (importar backup),
  `app/App.jsx` (restaurar planta), `ui/shell/TopBar.jsx` (status e `AccountButton`).
- Create: `ui/shell/CloudStatus.jsx`
- Test: o teste de `useLayoutStore`/store com `readOnly` se existir; senão `app/cloud/readOnly.test.js` com a função pura que a store usa (`guardedUpdate(readOnly, prev, next) -> prev|next`).

**Interfaces:**
- `CloudStatus`: `synced` → "Salvo na nuvem"; `saving` → "Salvando…"; `offline` → "Sem conexão — salvo neste computador". Nada quando `local`.
- Importar backup e restaurar planta, com nuvem e `editor`: `window.confirm("Isto substitui a fábrica de todos que usam o app. Continuar?")`; ao confirmar, os prédios que saíram são apagados na nuvem (sai do `diffFactory`).
- [ ] **Step 1:** Testes de `guardedUpdate` (readOnly devolve o anterior). **Step 2–4:** FAIL → implementar → PASS.
- [ ] **Step 5:** `npm test`, `npm run build`; commit.

### Task 8: Configuração para o Wel

**Files:**
- Create: `docs/nuvem.md` (como configurar)
- [ ] **Step 1:** Pegar URL e chave pública com `get_project_url` / `get_publishable_keys`; escrever `.env.example` com os nomes e `docs/nuvem.md` com:
  colocar os valores em `.env.local`; no painel do Supabase (Authentication → URL Configuration) adicionar
  `http://localhost:5173` e os outros endereços em "Redirect URLs"; convidar as pessoas (Authentication →
  Users → Invite) e acrescentar os e-mails em `editors`.
- [ ] **Step 2:** Commit.

### Task 9: Verificação ponta a ponta no PC do Wel

- [ ] Wel cria `.env.local`, entra pelo link mágico. Navegador do app, duas abas:
  - Aba A move um kanban → aba B mostra em poucos segundos, com o aviso; aba A não recebe aviso.
  - Sem login (aba anônima): vê a fábrica, não consegue arrastar nem adicionar.
  - Status "Salvo na nuvem" após editar; tabela `factory_buildings` com o `rev` subindo (`execute_sql`).
  - Conflito sem rede: simular com `sync.setOnline(false)` pela janela de desenvolvimento, editar H-01 na
    aba A, editar H-01 na aba B, voltar a rede na A → aviso de conflito e arquivo baixado; H-01 fica com a versão da B.
- [ ] `npm test`, `npm run build`, enviar para a `main`.
