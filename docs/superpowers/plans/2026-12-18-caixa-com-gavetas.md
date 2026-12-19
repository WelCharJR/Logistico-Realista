# Caixa com gavetas e chapinhas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** trocar a caixa azul de uma bandeja por uma caixa vermelha com 5 gavetas e contar as 15 chapinhas de cada pessoa, registrando de quem é a emprestada.

**Architecture:** cada bandeja de `packTrays` passa a ser uma gaveta, sem mudar a arrumação. O modelo novo (`buildToolChest`) tem o corpo, as frentes e uma gaveta que sai e se inclina; `toolboxView` guarda uma espuma por gaveta à vista. As regras das chapinhas ficam num arquivo próprio do domínio e usam uma coluna nova em `tool_checkouts`.

**Tech Stack:** React 18, Three.js 0.187, Vite 5, Supabase, node:test.

**Spec:** `docs/superpowers/specs/2026-12-18-caixa-com-gavetas-design.md`

Caminhos relativos a `src/projects/logistica/`, salvo indicação.

## Global Constraints

- 15 chapinhas por pessoa; passar de 15 avisa e pergunta, nunca bloqueia.
- `badge_owner_name`: null = chapinha própria; "" = "chapinha emprestada, sem nome"; texto até 120 letras = dono.
- A migração só é aplicada no Supabase com o "sim" do Wel, e antes do push do app na `main`.
- O app nunca diz que saiu ou voltou sem o servidor ter gravado. Sem "marcar todas" na devolução.
- A animação nunca trava o toque. Movimento reduzido: nada voa e as gavetas trocam sem deslizar.
- `scene` não importa `ui` nem `app`; `domain` não importa Three nem React; produção até 300 linhas. `drawerView.js` e `pointerInput.js` não são tocados.
- Textos em português; cores da interface só por variáveis de `styles/00-tokens.css`.
- Editar sem prettier, mantendo CRLF/LF. Nunca `git add -A`; nunca commitar `DESIGN.md` nem `design-amostra/`.
- Suíte: `timeout 500 node --test --test-timeout=30000 > /tmp/t.log 2>&1; grep -E "^ℹ (pass|fail)|^✖" /tmp/t.log` → `fail 0`. Lint: `npx.cmd eslint .` → sem saída. Commits terminam com a linha Co-Authored-By.
- CLAUDE.md: modelo 3D e visual com Sonnet (Task 4); o resto com Opus.

## Review Focus

1. Trocar de gaveta várias vezes seguidas, com ferramentas ainda no ar → uma só aberta no fim, nenhuma ferramenta solta ou duplicada. (Task 5)
2. Devolver uma própria tendo uma emprestada → a emprestada continua emprestada e sobra 1 chapinha livre. (Task 1)
3. Alguém leva uma das separadas enquanto a janela "Chapinha de quem?" está aberta → só as que restaram vão, sem erro. (Task 3)
4. Retiradas antigas e marcações sem a coluna nova → contam como chapinha própria, sem texto estranho. (Task 1)
5. Sexta gaveta aparece e some com a caixa aberta → o corpo cresce sem perder o que está dentro. (Task 5)

## Arquivos

| Arquivo | Papel |
|---|---|
| `domain/tools/badges.js` (novo) | conta das chapinhas, quais são emprestadas, textos |
| `supabase/migrations/20261218000000_chapinha_emprestada.sql` (novo, na raiz do projeto) | a coluna |
| `ui/common/dialogs.js`, `DialogHost.jsx` | pergunta com vários campos |
| `app/tools/useToolCheckouts.js`, `checkoutApi.js`, `useToolbox.js` | gravar, ler e perguntar |
| `scene/toolbox/buildToolChest.js` (novo), `chestPanel.js` (novo) | o modelo; painel de chapinhas e números |
| `scene/toolbox/buildToolbox.js` | apagado |
| `scene/toolbox/boxFrame.js`, `toolboxView.js`, `toolboxControl.js` | enquadramento, gavetas, toque |
| `ui/tools/ToolboxBar.jsx`, `ToolCheckout.jsx`, `FodPanel.jsx`, `ShiftClose.jsx`, `styles/35-toolbox.css` | textos |

---

### Task 1: regras das chapinhas

**Files:** Create `domain/tools/badges.js`, `domain/tools/badges.test.js`. Modify `checkouts.js`, `cabinet.js`, `cabinetEdits.js`, `shiftClose.js`, `toolbox.js` e os testes deles.

**Interfaces — Produces:**
- `fromRow(r).badgeOwner: string | null` (coluna ausente ou null → null); `legacyCheckouts` usa `tool.out.badge ?? null`.
- `checkOut(layout, cabinetId, toolId, who, now, badge = null)`: grava `out.badge` só se não for null; `normalize` preserva `out.badge` texto.
- `BADGES = 15`
- `badgeUse(mine, drafts) → { own, used, free, over }`: `mine` = retiradas abertas da pessoa; `drafts` = número de separadas. `own` = as com `badgeOwner === null`; `used = min(15, own + drafts)`; `free = 15 - used`; `over` = separadas que não cabem em `max(0, 15 - own)`.
- `borrowedOf(draftItems, over) → itens`: os últimos `over`.
- `badgeText(checkout) → ""` | `"chapinha emprestada, sem nome"` | `"chapinha de Fulano"`.
- `badgeNames(checkouts, me) → string[]`: nomes de quem pegou e de donos, sem repetir (sem diferenciar maiúsculas), sem o próprio, em ordem alfabética.
- `boxSummary({ …, badges })` ganha `badges: "9 de 15 chapinhas"` e, com `over`, `"15 de 15 chapinhas · 2 acima das suas 15"`; `badges` omitido → null.
- `closingRow`: item com emprestada ganha `badge: "chapinha de Fulano"`; as outras não têm o campo.

- [ ] **Step 1: testes que falham**

```js
const own = (n) => Array.from({ length: n }, () => ({ badgeOwner: null }));
test("conta: própria ocupa, emprestada não, separada reserva", () => {
  assert.deepEqual(badgeUse([...own(7), { badgeOwner: "Ana" }], 2), { own: 7, used: 9, free: 6, over: 0 });
  assert.deepEqual(badgeUse(own(14), 3), { own: 14, used: 15, free: 0, over: 2 });
  assert.deepEqual(badgeUse(own(17), 1), { own: 17, used: 15, free: 0, over: 1 }); // antigas, de antes da conta
});
test("devolver uma própria libera; a emprestada continua emprestada", () => {
  assert.equal(badgeUse([...own(14), { badgeOwner: "" }], 0).free, 1);
});
test("emprestadas são as últimas separadas", () => assert.deepEqual(borrowedOf(["a", "b", "c"], 2), ["b", "c"]));
test("linha sem a coluna é chapinha própria", () => assert.equal(fromRow({ id: "1" }).badgeOwner, null));
```
  Mais: `badgeText` nos três casos; `badgeNames` com repetidos e o próprio nome; ida e volta de `out.badge` por `checkOut` + `normalize`; `closingRow` com e sem `badge`; os dois textos de `boxSummary`.
- [ ] **Step 2:** `node --test domain/tools` → os novos falham (módulo e campos não existem).
- [ ] **Step 3:** implementar as assinaturas acima.
- [ ] **Step 4:** `node --test domain/tools` → tudo passa.
- [ ] **Step 5:** commit "Chapinhas: conta das 15 e das emprestadas".

### Task 2: a coluna no banco

**Files:** Create `supabase/migrations/20261218000000_chapinha_emprestada.sql`. Modify `app/tools/checkoutApi.js` e teste.

**Interfaces — Produces:** `COLS` inclui `badge_owner_name`; `take(fields)` aceita o campo.

- [ ] **Step 1:** teste em `checkoutApi.test.js`: a consulta de `list` e a de `take` pedem `badge_owner_name`. Rodar → falha.
- [ ] **Step 2:** incluir em `COLS`. Escrever a migração, sem aplicar:

```sql
-- Chapinha emprestada: cada pessoa tem 15; quando faltam, usa a de outra. A ferramenta segue no nome de
-- quem pegou (taken_by). null = chapinha própria; '' = emprestada sem nome; texto = de quem é.
alter table public.tool_checkouts
  add column badge_owner_name text check (badge_owner_name is null or char_length(badge_owner_name) <= 120);
```
  O carimbo não muda: no insert ele não toca na coluna e no update volta para a linha antiga (`new := old`).
- [ ] **Step 3:** `node --test app/tools/checkoutApi.test.js` → passa.
- [ ] **Step 4:** commit "Banco: coluna da chapinha emprestada (ainda não aplicada)".

### Task 3: perguntar e gravar

**Files:** Modify `ui/common/dialogs.js`, `DialogHost.jsx`, `app/tools/useToolCheckouts.js`, `app/tools/useToolbox.js`, `ui/tools/ToolCheckout.jsx`, `styles/25-dialogs.css`. Test: `dialogs.test.js`, `useToolbox.test.js`.

**Interfaces:**
- Consumes: `badgeUse`, `borrowedOf`, `badgeNames` (Task 1).
- Produces:
  - `askFields({ title, body?, fields: [{ key, label }], suggestions?: string[], confirm = "OK" }) → Promise<{ [key]: string } | null>`; `fillFields(values, fields, key, text, touched) → values`: escrever no primeiro campo copia para os que a pessoa ainda não mexeu.
  - `useToolCheckouts`: `mine(me, buildingId, layout) → checkouts` (nuvem: abertas da conta em todos os hangares; local: as do hangar aberto), `names(me) → string[]`, `take(buildingId, cabinet, tool, area, badge = null)`, `takeMany(buildingId, items, area, who, badges = new Map())` com `badges: refKey → nome`. `badge_owner_name` só vai no insert quando `badge !== null`, aparado e cortado em 120.
  - `useToolbox` devolve `badges` (= `badgeUse(...)`), usado por `boxSummary` e pela cena.
  - `askBadges(items, names)` em `app/tools/askBadges.js` (novo) → `Map` | null, usado pela caixa e pelo cartão. Título: "Faltou chapinha"; corpo: "Você já usa as suas 15. De quem é a chapinha de cada uma? Pode deixar em branco."; confirmar: "Levar".

- [ ] **Step 1: testes que falham**, em `useToolbox.test.js` com o servidor de mentira, 14 retiradas próprias abertas em outro hangar e 3 separadas:
  - "passou de 15: pergunta pelas duas últimas e grava o dono": a pergunta atual tem 2 campos (T2, T3); responder `{ T2: "Ana", T3: "" }` pelas chaves deles → linhas com `badge_owner_name` ausente em T1, `"Ana"` em T2 e `""` em T3.
  - "cancelar não leva nada": responder null → 0 linhas novas, 3 ainda separadas, e o botão Levar funciona de novo.
  - "levaram uma com a janela aberta": T3 é retirada por outra pessoa antes da resposta → gravam T1 e T2, sem aviso duplicado de T3.
  - "dentro das 15 não pergunta": sem as 14 → nenhuma pergunta.
  - em `dialogs.test.js`: `fillFields` copia do primeiro, respeita o já mexido; cancelar responde null.
- [ ] **Step 2:** rodar os dois arquivos → falham.
- [ ] **Step 3:** implementar. Em `take`, perguntar antes de `run` (a espera não é "gravando") e, depois da resposta, filtrar as enviadas pelas que ainda estão em `draftRef.current`. No cartão, mesma pergunta quando `badgeUse(mine, 1).over`. Nos campos, `<datalist>` com as sugestões e `maxLength={120}`.
- [ ] **Step 4:** `node --test app/tools ui/common` → passa. `npx.cmd eslint .` → limpo.
- [ ] **Step 5:** commit "Chapinha emprestada: pergunta de quem é e grava".

### Task 4: o modelo da caixa (Sonnet)

**Files:** Create `scene/toolbox/buildToolChest.js`, `chestPanel.js`, `buildToolChest.test.js`. Modify `scene/core/theme.js` (`red: "#c62828"`, `black: "#1b1d21"`). `buildToolbox.js` sai na Task 5.

**Interfaces — Produces:** `buildToolChest({ drawers = 5 }) →`
- `group`: origem no centro da base do corpo, de frente para +z, sem inclinação própria;
- `drawers: [{ content, front }]`: `content` tem origem no topo do fundo da gaveta, vão livre `BOX`; `front.userData.drawer = i`;
- `setOpen(i, t)`: 0 dentro do corpo, 1 na frente e abaixo dele, inclinada `DRAWER_TILT` a mais que o corpo; até t ≈ 0,4 só desliza para a frente, depois desce e inclina;
- `setLatch(t)`: 0 solta, 1 travada;
- `setCounts(number[])`: número em cada frente, "–" para 0; `setBadges({ free, drafts, mine })`: 15 lugares no painel, na ordem livre (metal), separada (amarela), gancho vazio;
- `size: { w, tall, low }`: largura e altura projetadas com uma gaveta aberta, e quanto fica abaixo da origem;
- `dispose()`.

Referência de forma: primeira foto do Wel. Corpo vermelho, laterais com alívios e tampa pretas, alça em cima, duas travas no painel, puxador claro de ponta a ponta em cada frente, trilhos escuros nas laterais da gaveta. Sem marca nem texto além dos números.

- [ ] **Step 1: testes que falham** (malha de verdade no Node):
  - cada `content` tem o vão `BOX` livre com a gaveta aberta (mesma verificação por vértices e raios de `buildToolbox.test.js`);
  - com `setOpen(i, 1)`, vista pela câmera, a frente de toda outra gaveta e o painel ficam visíveis: um raio até o centro de cada `front` acerta esse `front`, para i = 0…4;
  - com tudo em 0, nenhum vértice de gaveta fica mais de 2 cm à frente da frente fechada;
  - `setBadges({ free: 6, drafts: 2, mine: 7 })` → 6 de metal, 2 amarelas, 7 ganchos;
  - `drawers: 6` → 6 frentes e corpo mais alto;
  - até 14000 triângulos; `dispose` libera toda geometria, material e textura.
- [ ] **Step 2:** `node --test scene/toolbox/buildToolChest.test.js` → falha.
- [ ] **Step 3:** implementar; números e chapinhas em `chestPanel.js`, com `textTexture`.
- [ ] **Step 4:** rodar de novo → passa.
- [ ] **Step 5:** commit "Caixa com gavetas: o modelo".

### Task 5: gavetas na cena

**Files:** Modify `scene/toolbox/boxFrame.js`, `toolboxView.js`, `toolboxControl.js`, `scene/hangar/furniture.js`, `app/tools/useToolbox.js`, `app/HangarScreen.jsx` e testes. Create `scene/toolbox/drawerFoam.js` (espuma, recortes e contornos de uma gaveta, tirados de `toolboxView`). Delete `buildToolbox.js` e teste.

**Interfaces:**
- Consumes: `buildToolChest` (Task 4); `badges` de `useToolbox` (Task 3).
- Produces:
  - `frameBox({ w, h, barPx, reveal, size, area })` com `size = { w, tall, low }`; `BOX_VIEW.tilt` = 12°, `share` = 0,62, e 0,8 quando `h < 480`; largura mínima 150 px.
  - estado da cena: `{ view, barPx, barArea, items, spots, tray, trays, latched, badges, shake }`. `latched` substitui `lid`: true = gavetas fechadas e travas batidas.
  - `createToolboxControl(stage, { onTap, onDrawer, … })`; `view.pick` devolve `"gaveta:N"` para uma frente; `useToolbox.setTray` é o `onDrawer`.

- [ ] **Step 1: testes que falham**
  - `boxFrame.test.js`: nos tamanhos que já estão no teste, cabe na largura, fica acima da barra e `topPx ≤ h * share + 8`; em 1280 × 800 a largura é ≥ 280 px e em 375 × 812 é ≥ 240 px.
  - `toolboxView.test.js`:
    - "trocar de gaveta: a anterior fecha levando as ferramentas dela; a nova abre";
    - "trocar 4 vezes em 0,3 s com ferramentas no ar: no fim só a última aberta, um objeto por ferramenta, nenhum salto maior que 0,2 entre quadros";
    - "ferramenta de gaveta fechada não aparece nem recebe toque";
    - "sexta gaveta: a caixa refeita mantém as ferramentas onde estavam; ao sumir, volta a 5";
    - "toque na frente devolve gaveta:N; latched fecha tudo e trava".
    Os testes atuais de voo, devolução e toque continuam, com `lid: "aberta"` trocado por `latched: false`.
  - `useToolbox.test.js`: `latched` true ao levar tudo e false ao reabrir.
- [ ] **Step 2:** `node --test scene/toolbox app/tools` → os novos falham.
- [ ] **Step 3:** implementar. Tempo de abrir ou fechar: 0,35 s, as duas ao mesmo tempo. A pose do lugar é lida a cada quadro do `content` da gaveta (o voo já persegue um alvo que se move). Espuma só nas gavetas com abertura > 0. Contagem mudou de 5 para 6 (ou voltou): refazer o modelo mantendo `entries`. Trava: 0,15 s depois que a gaveta fecha.
- [ ] **Step 4:** rodar de novo → passa; `wc -l scene/toolbox/*.js` → até 300 cada; `grep -rn "buildToolbox\b" .` → nada.
- [ ] **Step 5:** commit "Caixa com gavetas na cena".

### Task 6: barra, cartão, Conferência e turno

**Files:** Modify `ui/tools/ToolboxBar.jsx`, `ToolCheckout.jsx`, `FodPanel.jsx`, `ShiftClose.jsx`, `styles/35-toolbox.css`.

**Interfaces — Consumes:** `summary.badges`, `badgeText`, `toolbox.setTray`, `toolbox.trays`.

- [ ] **Step 1:** barra: sai o bloco `.log-toolbox-dots` (e o CSS); entra `summary.badges` em `.log-toolbox-badges`, com a cor de aviso quando há `over`. Na faixa do celular, só o número ("9/15") com `aria-label` completo. Na lista escondida, um botão por gaveta: "Gaveta 2, 4 ferramentas", `aria-current` na aberta.
- [ ] **Step 2:** `badgeText(c)` junto do nome: cartão ("Com Wel · chapinha de Ana"), Conferência (também na ferramenta removida) e histórico do fechamento ("Furadeira (chapinha de Ana)").
- [ ] **Step 3:** `node --test styles ui` e `npx.cmd eslint .` → limpos.
- [ ] **Step 4:** commit "Chapinhas na barra, no cartão, na Conferência e no turno".

### Task 7: conferir de verdade e publicar

- [ ] **Step 1:** no navegador (`dev-local`), 1280 × 800, 1920 × 1080, 375 × 812 e 812 × 375: separar 15 variadas, trocar de gaveta, levar, devolver uma, devolver todas. A gaveta do hangar aparece inteira acima da caixa. Capturas comparadas com a foto.
- [ ] **Step 2:** com o nome "Teste" e 16 separadas: a janela pergunta por 1; o nome aparece na Conferência. Devolver tudo no fim e limpar o navegador de teste.
- [ ] **Step 3:** suíte, lint e `npm.cmd run build` → limpos. Revisão final do branch por um revisor novo (Opus), com o Review Focus.
- [ ] **Step 4:** pedir ao Wel o "sim" da migração; aplicar; conferir por leitura que a coluna existe e que a lista de retiradas responde.
- [ ] **Step 5:** só depois do Step 4: ff-merge na `main`, push, apagar o branch, parar o servidor de teste.
