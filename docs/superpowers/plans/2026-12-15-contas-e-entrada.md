# Tela de entrada e sistema de contas — plano de construção

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Entrar no Hangar Digital com usuário e senha (sem e-mail), toda conta nova esperando a aprovação de um administrador, e um painel Contas no próprio site.

**Architecture:** Supabase Auth guarda senha e sessão (o usuário vira um e-mail interno invisível); `public.profiles` guarda usuário, situação e papel; as regras do banco (RLS) olham o perfil por funções em `private`. O app troca a consulta a `editors` pela leitura do próprio perfil, ganha uma tela de entrada que cobre o app inteiro quando a nuvem está ligada, e um menu de conta com Minha conta e Contas. Ações que exigem a chave de serviço ficam na Edge Function `contas-admin`.

**Tech Stack:** React 18, Vite 5, Supabase JS v2 (Auth, PostgREST, Realtime, Functions), Postgres RLS, Deno (Edge Function), `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-15-contas-e-entrada-design.md`

## Global Constraints

- Todo o código em `src/projects/logistica`, camadas app → ui → domain (domain não importa React nem Supabase).
- Arquivo de produção com no máximo 300 linhas; textos para o usuário em português.
- Cores só por tokens de `styles/00-tokens.css` (o teste `noLooseColors` barra cor solta); estilo novo em `styles/28-entry.css`, importado em `styles/index.css`.
- Não rodar `prettier --write`. Lint: `npx.cmd eslint .` sem erros.
- Testes: `timeout 500 node --test --test-reporter=tap --test-timeout=30000 | grep -E "^not ok|^# (pass|fail|cancelled)"` → `# fail 0`.
- Build: `npm.cmd run build` sem erro.
- Usuário: 3–20 caracteres, `a-z 0-9 . _ -`, sem acento, normalizado para minúsculas. Senha: mínimo 8 caracteres.
- Situações: `pendente` | `aprovado` | `recusado`. Papéis: `admin` | `editor` | `leitor`. Tipos: `usuario` | `email`.
- Domínio interno do e-mail: `INTERNAL_DOMAIN = "contas.hangar-digital.app"` (formato válido, não recebe e-mail; trocar se o Supabase recusar — Task 9 testa primeiro).
- Sem "apagar conta"; tirar o acesso = `recusado` + banido no Auth; ninguém muda o próprio papel/situação; nunca zero administradores aprovados.
- Caminho por e-mail com código fica fora (etapa 2). Contas antigas de e-mail continuam no link mágico com `shouldCreateUser: false`.
- Sem nuvem configurada (`getClient()` nulo) o app se comporta exatamente como hoje.
- Claude não digita senhas, chaves nem tokens; ajustes do painel do Supabase e o primeiro administrador são do Wel; aplicar migração/função no projeto real só após o "sim" do Wel no chat.
- Commits terminam com `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` e `Claude-Session: https://claude.ai/code/session_01ExKokM4GrmP8J85X3q43AX`; push na `main` autorizado.

## Review Focus

1. Usuário digitado com maiúscula/espaço ("Joao.Silva ") no cadastro e depois no login → é a mesma conta (normalização igual nos dois e no gatilho do banco). Teste na Task 1.
2. Aprovado abre o app sem internet → continua entrando e editando com o perfil guardado; pendente guardado continua na tela de espera. Teste na Task 2 (estado a partir do perfil guardado) e Task 4 (cache).
3. Administrador rebaixa a si mesmo ou rebaixa o último administrador → o banco recusa e o painel mostra o motivo. Verificação SQL na Task 3 e Task 9.
4. Conta pendente chamando a API direto (`select` em `factory_site`, `insert` em `replenish_requests`) → zero linhas/recusado. Verificação SQL na Task 9.
5. Editor que perde o acesso enquanto estava sem internet → ao reconectar, nada sobe, backup baixado e aviso sem a palavra "e-mail". Teste na Task 6.

---

### Task 1: Regras de conta (domain)

**Files:**
- Create: `src/projects/logistica/domain/accounts/accounts.js`
- Test: `src/projects/logistica/domain/accounts/accounts.test.js`

**Interfaces:**
- Produces:
  - `INTERNAL_DOMAIN: string`
  - `normalizeUsername(raw: string) => string` (trim + minúsculas)
  - `usernameProblem(raw: string) => string | null` (texto do erro ou null)
  - `passwordProblem(pw: string, repeat?: string) => string | null`
  - `internalEmail(username: string) => string` (`<normalizado>@INTERNAL_DOMAIN`)
  - `isInternalEmail(email: string) => boolean`
  - `accountLabel(profile, email) => string` (display_name, senão username, senão parte antes do @)
  - `ROLE_TEXT = { admin: "Administrador", editor: "Editor", leitor: "Leitor" }`
  - `STATUS_TEXT = { pendente: "Aguardando aprovação", aprovado: "Aprovado", recusado: "Sem acesso" }`
  - `authErrorText(error: { message: string } | null) => string` (português)

- [ ] **Step 1: Write the failing tests**

```js
test("usuário: normaliza e valida", () => {
  assert.equal(normalizeUsername("  Joao.Silva "), "joao.silva");
  assert.equal(usernameProblem("jo"), "Use de 3 a 20 caracteres.");
  assert.equal(usernameProblem("joão"), "Use só letras sem acento, números, ponto, _ ou -.");
  assert.equal(usernameProblem("a".repeat(21)), "Use de 3 a 20 caracteres.");
  assert.equal(usernameProblem(" Joao.Silva "), null);
});
test("senha", () => {
  assert.equal(passwordProblem("1234567"), "A senha precisa de pelo menos 8 caracteres.");
  assert.equal(passwordProblem("12345678", "12345679"), "As senhas não são iguais.");
  assert.equal(passwordProblem("12345678", "12345678"), null);
});
test("e-mail interno", () => {
  assert.equal(internalEmail(" Joao.Silva"), "joao.silva@" + INTERNAL_DOMAIN);
  assert.equal(isInternalEmail("x@" + INTERNAL_DOMAIN), true);
  assert.equal(isInternalEmail("x@gmail.com"), false);
});
test("nome mostrado", () => {
  assert.equal(accountLabel({ display_name: "João", username: "joao" }, null), "João");
  assert.equal(accountLabel({ display_name: "", username: "joao" }, null), "joao");
  assert.equal(accountLabel(null, "wel@x.com"), "wel");
});
test("erros do login em português", () => {
  assert.equal(authErrorText({ message: "Invalid login credentials" }), "Usuário ou senha errados.");
  assert.equal(authErrorText({ message: "User already registered" }), "Este usuário já existe. Escolha outro.");
  assert.equal(authErrorText({ message: "duplicate key value violates unique constraint" }), "Este usuário já existe. Escolha outro.");
  assert.equal(authErrorText({ message: "Failed to fetch" }), "Sem conexão. Tente de novo.");
  assert.equal(authErrorText({ message: "qualquer outra" }), "Não deu certo. Tente de novo.");
});
```

- [ ] **Step 2:** Rodar `node --test src/projects/logistica/domain/accounts/accounts.test.js` → FAIL (módulo não existe).
- [ ] **Step 3:** Implementar `accounts.js` com as assinaturas acima (regex do usuário `^[a-z0-9._-]{3,20}$` sobre o normalizado; checar tamanho antes dos caracteres).
- [ ] **Step 4:** Rodar o teste → PASS.
- [ ] **Step 5:** Commit "Contas: regras de usuário, senha e textos".

### Task 2: Estados de acesso (editState)

**Files:**
- Modify: `src/projects/logistica/app/cloud/editState.js`
- Modify: `src/projects/logistica/app/cloud/editState.test.js`

**Interfaces:**
- Produces: `editState({ configured, session, profile })` onde `profile` é `{ status, role } | null` (`undefined` = ainda conferindo). Retorna `"local" | "viewer" | "checking" | "pending" | "rejected" | "not-editor" | "editor" | "admin"` ("not-editor" = leitor aprovado, nome mantido para não mexer em quem já compara). `canEdit(state)` = local, editor, admin. `cloudOpen(state)` = not-editor, editor, admin (checking fica fora: como o `useAuth` entrega o perfil guardado de imediato, `checking` só acontece no primeiro login do aparelho). `isAdmin(state)` = admin. `closedNow` sem mudança.

- [ ] **Step 1: Reescrever os testes**

```js
const s = (profile, session = { user: {} }) => editState({ configured: true, session, profile });
test("quem pode o quê", () => {
  assert.equal(editState({ configured: false, session: null, profile: null }), "local");
  assert.equal(s(null, null), "viewer");
  assert.equal(s(undefined), "checking");
  assert.equal(s(null), "pending", "entrou e não tem perfil: trata como pendente");
  assert.equal(s({ status: "pendente", role: null }), "pending");
  assert.equal(s({ status: "recusado", role: "editor" }), "rejected");
  assert.equal(s({ status: "aprovado", role: "leitor" }), "not-editor");
  assert.equal(s({ status: "aprovado", role: "editor" }), "editor");
  assert.equal(s({ status: "aprovado", role: "admin" }), "admin");
  assert.deepEqual(["local", "editor", "admin", "not-editor", "pending", "rejected", "checking", "viewer"].map(canEdit), [true, true, true, false, false, false, false, false]);
});
test("cloudOpen: só aprovados leem a nuvem", () => {
  for (const x of ["editor", "admin", "not-editor"]) assert.equal(cloudOpen(x), true, x);
  for (const x of ["viewer", "local", "pending", "rejected", "checking"]) assert.equal(cloudOpen(x), false, x);
});
```

Manter o teste de `closedNow`.

- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Implementar. Trocar `state !== "editor"` em `useCloudFactory.js` (oferta de enviar a fábrica quando a nuvem está vazia) por `!canEdit(state) || state === "local"`.
- [ ] **Step 4:** Rodar todos os testes → PASS (corrigir outros usos de `isEditor`/`checking` que quebrarem: `grep -rn "checking\|isEditor" src/projects/logistica`).
- [ ] **Step 5:** Commit "Contas: estados de acesso por perfil".

### Task 3: Migração do banco

**Files:**
- Create: `supabase/migrations/20261215000000_contas.sql`
- Test: `src/projects/logistica/app/cloud/migrationContas.test.js` (lê o SQL como texto)

**Interfaces:**
- Produces (banco):
  - `public.profiles(id uuid pk references auth.users on delete cascade, username text unique, display_name text, kind text check in ('usuario','email'), status text not null default 'pendente' check in (...), role text check in ('admin','editor','leitor'), created_at timestamptz default now(), decided_at timestamptz, decided_by uuid, last_seen_at timestamptz)`.
  - Gatilho `private.handle_new_user()` after insert on `auth.users` (security definer, `search_path = ''`): se o e-mail termina em `@contas.hangar-digital.app` → `kind='usuario'`, `username` = `raw_user_meta_data->>'username'` normalizado (precisa bater com a parte antes do @, senão `raise exception`), `display_name` do metadata; senão, só se `new.invited_at is not null` (convite feito pelo Wel no painel) → `kind='email'`, sem username; e-mail real sem convite → `raise exception 'Cadastro só por usuário.'` (impede criar conta com senha usando o e-mail de outra pessoa; a etapa 2 revê esta regra). Valida o usuário com a mesma regex da Task 1. Sempre `status='pendente'`, `role=null`.
  - `private.is_approved()`, `private.is_admin()`; `private.is_editor()` **redefinida** = aprovado e role in ('editor','admin'). Todas `stable security definer set search_path = ''`, execute só para `authenticated`.
  - Gatilho `private.guard_profile()` before update on profiles: quem não é admin só muda `display_name` e `last_seen_at`; ninguém muda o próprio `status`/`role`; se o resultado deixaria zero linhas com `status='aprovado' and role='admin'`, `raise exception 'Precisa ficar pelo menos um administrador.'`; ao mudar status/role grava `decided_at = now()`, `decided_by = auth.uid()`.
  - Políticas em profiles: select próprio (`id = auth.uid()`) ou `private.is_admin()`; update próprio ou admin (o gatilho limita colunas); sem insert/delete para `authenticated`. `grant select, update on public.profiles to authenticated`. Realtime: `alter publication supabase_realtime add table public.profiles`.
  - Trocar as políticas de leitura `using (true)`: "fábrica: logados leem", "prédios: logados leem", "modelos: logados leem", "reposição: quem entrou lê" → `using ((select private.is_approved()))`; "reposição: quem entrou pede" e "reposição: quem pediu cancela o próprio" ganham `(select private.is_approved()) and ...`.
  - Migração de dados: perfil para cada `auth.users` existente — e-mail em `public.editors` → `aprovado/editor/email`; os demais → `aprovado/leitor/email`. Depois `drop table public.editors`.
  - O gatilho de guarda deixa passar tudo quando `auth.uid() is null` (SQL Editor, chave de serviço). Comentário no fim com o SQL do primeiro administrador para o Wel rodar: `update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<seu e-mail>');`

- [ ] **Step 1: Teste de texto**

```js
const sql = readFileSync(new URL("../../../../../supabase/migrations/20261215000000_contas.sql", import.meta.url), "utf8");
test("migração de contas: nenhuma leitura aberta a qualquer logado", () => {
  for (const name of ["fábrica: logados leem", "prédios: logados leem", "modelos: logados leem", "reposição: quem entrou lê"]) assert.match(sql, new RegExp(`drop policy "${name}"`));
  assert.doesNotMatch(sql, /for select to authenticated using \(true\)/);
  assert.match(sql, /drop table public\.editors/);
  assert.match(sql, /contas\.hangar-digital\.app/);
  assert.match(sql, /\^\[a-z0-9\._-\]\{3,20\}\$/);
});
```

- [ ] **Step 2:** Rodar → FAIL.
- [ ] **Step 3:** Escrever a migração (ordem: tabela → funções → gatilhos → dados → políticas → drop editors). **Não aplicar** no projeto real nesta tarefa.
- [ ] **Step 4:** Rodar → PASS.
- [ ] **Step 5:** Commit "Contas: migração de perfis, papéis e regras do banco".

### Task 4: useAuth com perfil

**Files:**
- Create: `src/projects/logistica/app/cloud/profileCache.js` (+ `profileCache.test.js`)
- Modify: `src/projects/logistica/app/cloud/useAuth.js`

**Interfaces:**
- Consumes: Task 1 (`internalEmail`, `normalizeUsername`, `authErrorText`).
- Produces:
  - `profileCache.read(userId) => profile | null`, `profileCache.write(userId, profile)`, `profileCache.clear(userId)`; chave `logistico:perfil:<userId>`; guarda só `{ status, role, username, display_name, kind }`.
  - `useAuth(client)` devolve `{ ready, session, email, profile, refreshProfile(), signUp({ username, displayName, password }) => {ok}|{error}, signIn({ username, password }) => {ok}|{error}, sendOldLink(email) => {ok}|{error}, updateDisplayName(name), changePassword(pw) => {ok}|{error}, signOut() }`. `profile`: `undefined` enquanto não há nem cache nem resposta; cache aparece de imediato; resposta do banco sobrescreve e grava o cache; erro de rede mantém o cache.
  - `signUp` chama `client.auth.signUp({ email: internalEmail(username), password, options: { data: { username: normalizeUsername(username), display_name } } })`.
  - Ao ler o perfil com sucesso, grava `last_seen_at = now()` no máximo uma vez por sessão do app.
  - `refreshProfile` roda ao voltar para a tela (`visibilitychange`) e a cada 5 min (reaproveitar `pullTimer.js` se servir).

- [ ] **Step 1:** Teste do cache: grava/lê com `globalThis.localStorage` falso; ignora JSON quebrado (devolve null); só os 5 campos são guardados.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar `profileCache.js` e o novo `useAuth.js` (remover `EDITOR_CACHE`/`editors`). **Step 4:** Testes → PASS; `npx.cmd eslint .` limpo.
- [ ] **Step 5:** Commit "Contas: login por usuário e senha e perfil guardado".

### Task 5: Chamadas do painel (accountsApi) e Edge Function

**Files:**
- Create: `src/projects/logistica/app/cloud/accountsApi.js` (+ `accountsApi.test.js` com cliente falso)
- Create: `supabase/functions/contas-admin/index.ts`

**Interfaces:**
- Produces:
  - `createAccountsApi(client)` → `{ list() => Promise<profile[]>` (ordenado: pendentes por `created_at` asc, depois o resto por nome), `decide(id, { status, role }) => {ok}|{error}`, `pendingCount() => Promise<number>`, `onChange(cb) => unsubscribe` (Realtime em `profiles`), `resetPassword(id, password) => {ok}|{error}`, `setAccess(id, allow: boolean) => {ok}|{error}` }`.
  - `resetPassword`/`setAccess` → `client.functions.invoke("contas-admin", { body: { action: "reset-password" | "set-access", userId, password?, allow? } })`.
  - Edge Function: lê `Authorization`, cria um cliente com o JWT de quem chama, lê o próprio perfil (`profiles` onde `id = auth.uid()`) e exige `status='aprovado' and role='admin'`; depois, com `SUPABASE_SERVICE_ROLE_KEY` (variável que o Supabase já injeta na função), `auth.admin.updateUserById(userId, { password })` ou `{ ban_duration: allow ? "none" : "876000h" }` e, no `set-access`, `update profiles set status = allow ? 'aprovado' : 'recusado'`. Recusa `userId === chamador`. Respostas JSON `{ ok: true }` / `{ error: "<português>" }` com status 403/400.
  - Mensagem do gatilho "Precisa ficar pelo menos um administrador." chega no `error.message` e o `decide` a devolve como está.

- [ ] **Step 1:** Testes do `accountsApi` com cliente falso: `list` ordena pendentes primeiro; `decide` envia exatamente `{ status, role }` com `.eq("id", id)`; `resetPassword` chama `functions.invoke("contas-admin", { body: { action: "reset-password", userId, password } })`; erro vira `{ error }`.
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar os dois arquivos. **Step 4:** Testes → PASS.
- [ ] **Step 5:** Commit "Contas: chamadas do painel e função de administrador".

### Task 6: Perder o acesso sem internet

**Files:**
- Modify: `src/projects/logistica/app/cloud/useCloudFactory.js` (`onDenied`)

**Interfaces:**
- Consumes: `downloadBackup` (já importado no arquivo).

- [ ] **Step 1:** Criar `deniedText(id)` em `editState.js` e testar: `deniedText("H-01")` === `"Você não tem mais permissão para editar; a mudança em H-01 não foi salva na nuvem e foi guardada num backup."`
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** No `onDenied`, chamar `downloadBackup(prevRef.current, new Date(), "backup-sem-permissao-" + label(id))` uma vez por reconexão (guardar um flag até o próximo `onStatus("synced")`) e usar `deniedText`. **Step 4:** Testes → PASS.
- [ ] **Step 5:** Commit "Contas: quem perdeu o acesso guarda as mudanças num backup".

### Task 7: Tela de entrada e tela de espera

**Files:**
- Create: `src/projects/logistica/ui/account/EntryScreen.jsx` (entrar / criar conta / link de conta antiga)
- Create: `src/projects/logistica/ui/account/WaitingScreen.jsx`
- Create: `src/projects/logistica/styles/28-entry.css`; Modify: `styles/index.css`
- Modify: `src/projects/logistica/app/App.jsx`

**Interfaces:**
- Consumes: Task 1 (validações, textos), Task 2 (`editState`), Task 4 (`useAuth`).
- Produces: `<EntryScreen auth={auth} />`, `<WaitingScreen auth={auth} state="pending"|"rejected" />`.
- App: com `client` e sem `devData`: `!auth.ready` → nada (fundo); estado `viewer` → `EntryScreen`; `pending`/`rejected`/`checking` → `WaitingScreen` (checking mostra "Conferindo seu acesso…"); demais → app de hoje. Vale para PC e celular (decidir antes do `if (mobile)`). `editState` recebe `profile: auth.profile`.
- EntryScreen, três modos na mesma página (estado local, sem rota):
  - Entrar: Usuário, Senha (botão mostrar/esconder), "Entrar", "Não tem conta? Criar conta", "Conta antiga? Entrar com link no e-mail".
  - Criar conta: Nome (como aparece para os outros), Usuário, Senha, Repetir senha, "Pedir acesso"; validação da Task 1 ao enviar; sucesso já cai na tela de espera (a sessão vem do `signUp`).
  - Link: e-mail → `sendOldLink` → "Enviamos um link para seu e-mail. Abra-o neste aparelho para entrar." (mesma mensagem de hoje).
  - `autocomplete`: `username`, `current-password` / `new-password`; `inputmode` padrão; botão desabilitado e texto "Entrando…/Enviando…" enquanto espera.
- WaitingScreen: pendente → "Seu pedido foi enviado. Assim que um administrador aprovar, o Hangar abre aqui." + "Conferir de novo" (`refreshProfile`) + "Sair"; recusado → "Seu acesso não foi liberado. Fale com o responsável." + "Sair".

- [ ] **Step 1:** Implementar as telas e o portão no App.
- [ ] **Step 2:** `npx.cmd eslint .`, testes (inclui `noLooseColors`/`contrast`) e `npm.cmd run build` → limpos.
- [ ] **Step 3:** Conferir no navegador (dev server `dev-local`, porta 5175) a tela de entrada em 375×812 e 1440×900, tema claro e escuro, e as mensagens de validação sem enviar nada ao servidor (usuário "jo", senhas diferentes). Voltar o viewport para desktop.
- [ ] **Step 4:** Commit "Contas: tela de entrada e tela de espera".

### Task 8: Menu da conta, Minha conta e painel Contas

**Files:**
- Modify: `src/projects/logistica/ui/shell/AccountButton.jsx` (vira menu: nome, papel, Minha conta, Contas com número de pendentes só para admin, Sair)
- Create: `src/projects/logistica/ui/account/MyAccountDialog.jsx`
- Create: `src/projects/logistica/ui/account/AccountsPanel.jsx` (+ `AccountRow.jsx` se passar de 300 linhas)
- Create: `src/projects/logistica/app/cloud/usePendingCount.js`
- Modify: `styles/28-entry.css`, `styles/17-account.css`

**Interfaces:**
- Consumes: Task 4 (`auth`), Task 5 (`createAccountsApi`), Task 2 (`isAdmin`).
- Produces: `usePendingCount(api, enabled) => number` (lê ao abrir, ao voltar para a tela e em `onChange`).
- Minha conta: nome de exibição (salvar), usuário ou e-mail (só leitura), papel, trocar senha (só `kind === "usuario"`, com repetir; `passwordProblem`), Sair.
- Contas (diálogo grande no PC, tela cheia no celular): seção "Pedidos de acesso" (nome, usuário/e-mail, "pediu há X"; botões "Aprovar como Leitor", "Aprovar como Editor", "Recusar"), seção "Com acesso" (papel num seletor Leitor/Editor/Administrador → `decide`; "Redefinir senha" para `kind usuario` → pede a nova senha duas vezes → `resetPassword`; "Tirar acesso" com `askConfirm` → `setAccess(id, false)`), seção "Sem acesso" ("Devolver acesso" → `setAccess(id, true)`). A própria linha do administrador não tem botões. Erros aparecem na linha.
- No celular, o mesmo menu precisa existir onde a conta aparece hoje (`cloud.account` é usado no TopBar; conferir o `MobileApp`/`MobileTop` e colocar o mesmo `AccountButton`).

- [ ] **Step 1:** Teste de `usePendingCount` não é viável sem React; em vez disso, testar a função pura `sortProfiles(list)` (se ficar em `accountsApi.js`, já coberta na Task 5) e um `timeAgo(date, now)` em `domain/accounts/accounts.js`: `timeAgo(now - 90s)` → "há 1 min", `now - 3h` → "há 3 h", `now - 2d` → "há 2 dias".
- [ ] **Step 2:** Rodar → FAIL. **Step 3:** Implementar. **Step 4:** Lint, testes e build limpos; conferir no navegador o menu e os diálogos com dados falsos injetados só no navegador (sem tocar no banco), em 375×812 e 1440×900.
- [ ] **Step 5:** Commit "Contas: menu da conta, Minha conta e painel Contas".

### Task 9: Ligar no Supabase de verdade (com o Wel)

**Files:**
- Modify: `docs/nuvem.md` (seção 3 reescrita: criar conta, aprovar no painel, primeiro administrador, ajustes do painel; seção sobre iPhone: com usuário e senha o app instalado entra direto)

- [ ] **Step 1:** Pedir ao Wel, no chat, os ajustes do painel: permitir cadastro; desligar "Confirm email". Esperar ele dizer que fez.
- [ ] **Step 2:** Perguntar ao Wel se pode aplicar a migração `20261215000000_contas.sql` e publicar a função `contas-admin` no projeto `uimjlvxqmdoggnunvlrs`. Só com o "sim": `apply_migration` e `deploy_edge_function` (MCP do Supabase).
- [ ] **Step 3:** Pedir ao Wel para rodar o SQL do primeiro administrador (comentário no fim da migração) com o e-mail dele.
- [ ] **Step 4:** Verificar com `execute_sql` em transação com `rollback`, simulando papéis (`set local role authenticated; set local request.jwt.claims = '{"sub":"<id>","email":"..."}'`): perfil pendente lê 0 linhas de `factory_site` e não insere em `replenish_requests`; leitor lê e não grava; editor grava; admin não consegue se rebaixar; não dá para ficar sem admin. `get_advisors` (security) sem alertas novos.
- [ ] **Step 5:** Wel testa ponta a ponta no site (Claude não cria conta nem digita senha): cria uma conta de teste no celular → vê a tela de espera → aprova pelo painel no PC → a conta de teste abre a fábrica; redefinir senha; tirar acesso (a conta de teste volta para "Seu acesso não foi liberado").
- [ ] **Step 6:** Commit da doc e push.

---

## Notas para quem executa

- **Commitar cada tarefa, mas só dar push depois da Task 9 verificada.** Cada push na `main` publica na Vercel; sem a migração aplicada, o site novo mostraria a tela de entrada para todos e os editores de hoje não entrariam.
- A Task 9 depende do Wel em três pontos (ajustes do painel, "sim" para aplicar, primeiro administrador).
