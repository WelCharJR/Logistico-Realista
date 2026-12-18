# Caixa de ferramentas — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** pegar, levar e devolver várias ferramentas de uma vez numa caixa 3D que fica na frente da câmera.

**Architecture:** as regras ficam no domínio (`domain/tools/toolbox.js`). As "separadas" vivem no aparelho; "com você" é sempre derivado das retiradas abertas. A caixa é uma cena própria, com câmera própria, desenhada por cima do quadro normal; a ferramenta voa partindo do ponto da tela onde ela está na gaveta. Um hook (`useToolbox`) liga domínio, retiradas, cena e barra.

**Tech Stack:** React 18, Three.js 0.187, Vite 5, Supabase (tabela `tool_checkouts` já existente), node:test.

**Spec:** `docs/superpowers/specs/2026-12-18-caixa-de-ferramentas-design.md`

Caminhos abaixo são relativos a `src/projects/logistica/`, salvo indicação.

## Global Constraints

- Nada muda no banco: sem migração, sem função nova.
- O app nunca diz que saiu ou voltou sem o servidor ter gravado; nunca otimista.
- Sem botão "marcar todas" na devolução.
- Com a caixa fechada, tocar numa ferramenta funciona como hoje. No modo editar a caixa não abre.
- Voo ≈ 0,45 s; 60 ms entre ferramentas da mesma leva; tampa ≈ 0,35 s; movimento reduzido: nada voa.
- A animação nunca trava o toque.
- `scene` não importa `ui` nem `app`; `domain` não importa Three nem React; arquivos de produção até 300 linhas. `drawerView.js` (298) e `pointerInput.js` (300) não são tocados.
- Textos em português. Cores só por variáveis de `styles/00-tokens.css` (há teste que recusa cor solta).
- Editar sem prettier, mantendo CRLF/LF de cada arquivo. Nunca `git add -A`; nunca commitar `DESIGN.md` nem `design-amostra/`.
- Suíte: `timeout 500 node --test --test-timeout=30000 > /tmp/t.log 2>&1; grep -E "^ℹ (pass|fail)" /tmp/t.log` → `fail 0`. Lint: `npx.cmd eslint .` → sem saída. Commits terminam com a linha Co-Authored-By.

## Review Focus

1. Tocar, destocar e tocar de novo com a ferramenta ainda no ar → ela muda de rumo de onde está; uma só cópia na tela. (Task 5)
2. Reabrir o app com separadas que alguém já levou, venceram ou foram apagadas → saem da lista com aviso; as outras ficam. (Task 1)
3. "Levar" com a rede caindo no meio, ou resposta perdida → cada ferramenta termina no estado real do servidor; as que falharam seguem separadas. (Task 2)
4. Cena refeita (kanban novo, hangar redimensionado) ou tela girada com a caixa aberta → a caixa volta igual, sem revoar. (Task 5)
5. Um editor devolve por outro aparelho uma ferramenta que está marcada aqui → ela some da caixa e da contagem. (Task 1)

## Arquivos

| Arquivo | Papel |
|---|---|
| `domain/tools/toolbox.js` (novo) | separadas, minhas retiradas, itens da caixa, bandejas, área sugerida |
| `domain/tools/drawerLayout.js` | `freeSpot` passa a receber as medidas e é exportada |
| `app/tools/draftStore.js` (novo) | guarda as separadas por conta e hangar |
| `app/tools/checkoutBatch.js` (novo) | grava várias retiradas/devoluções e resume o resultado |
| `app/tools/useToolCheckouts.js` | `takeMany`, `giveBackMany` |
| `app/tools/useToolbox.js` (novo) | estado da caixa e ações |
| `ui/common/dialogs.js`, `DialogHost.jsx` | pergunta com várias opções |
| `scene/toolbox/toolPose.js` (novo) | onde a ferramenta (ou o recorte dela) está no mundo |
| `scene/toolbox/boxFrame.js` (novo) | tamanho e lugar da caixa na tela |
| `scene/toolbox/boxFlight.js` (novo) | matemática do voo |
| `scene/toolbox/buildToolbox.js` (novo) | o modelo da caixa, com tampa |
| `scene/toolbox/toolboxView.js` (novo) | conteúdo: espuma, ferramentas, voos, toque |
| `scene/toolbox/toolboxControl.js` (novo) | liga a caixa ao hangar: esconder na gaveta, selo, tremida, entrada |
| `ui/tools/ToolboxBar.jsx`, `ToolboxButton.jsx`, `styles/35-toolbox.css` (novos) | barra/faixa e botão |

---

### Task 1: Regras da caixa (domínio)

**Files:**
- Create: `domain/tools/toolbox.js`, `app/tools/draftStore.js`
- Modify: `domain/tools/drawerLayout.js` (`freeSpot(depth, size, placed)` → `export function freeSpot({ w, d }, size, placed)`; ajustar o único chamador)
- Test: `domain/tools/toolbox.test.js`, `app/tools/draftStore.test.js`

**Interfaces — Consumes:** `openCheckouts`, `takeProblem`, `toolKey` (`checkouts.js`); `toolSize`; `areaOfItem`.

**Interfaces — Produces:**
```js
export const BOX = { w: 0.6, d: 0.36, h: 0.08 };           // medida de dentro de uma bandeja (m)
refKey(ref)                                               // ref = { cabinetId, toolId } → "G-01|1-02"
toggleDraft(draft, ref) → draft                           // draft = ref[]
isMine(checkout, me) → boolean                            // me = { uid, who }; local: uid "local", legacy e takenByName === who
pruneDraft(draft, { layout, buildingId, open, me, now }) → { draft, dropped: [{ ref, text }] }
boxItems({ layout, buildingId, draft, open, me, checked, missing }) → [{ key, ref, tool, state, checkout }]
                                                          // state: "separada" | "comigo" | "marcada" | "falta"; key = refKey
packTrays(items, kept = new Map()) → Map(key → { tray, x, z, w, d, h })
suggestedArea(layout, draft) → area | null
// draftStore.js
loadDraft(storage, uid, buildingId) → ref[] ; saveDraft(storage, uid, buildingId, draft)   // chave "logistico:caixa:<uid>:<buildingId>"
```

- [ ] **Step 1: Escrever os testes que falham.** Layout de teste com `emptyCabinet("G-01", "Linha 3")` e ferramentas `1-01`, `1-02` (chave-mandril), `1-03` (torquímetro).

```js
test("toggleDraft: entra no fim e sai sem mexer nas outras", () => {
  const d = toggleDraft(toggleDraft([], A), B);
  assert.deepEqual(d, [A, B]);
  assert.deepEqual(toggleDraft(d, A), [B]);
});
test("pruneDraft: a que outra pessoa levou sai com o nome dela; as outras ficam", () => {
  const r = pruneDraft([A, B], { ...ctx, open: openWith(A, { takenBy: "u2", takenByName: "Ana" }) });
  assert.deepEqual(r.draft, [B]);
  assert.match(r.dropped[0].text, /^Ana acabou de retirar/);
});
test("pruneDraft: retirada por mim sai sem aviso (virou 'com você')", () => { /* dropped: [] */ });
test("pruneDraft: calibração vencida e ferramenta apagada saem com o motivo", () => {
  // textos: /Calibração vencida/ e /não existe mais/
});
test("pruneDraft: nada mudou devolve a mesma lista (===)", () => {});
test("boxItems: minhas primeiro (a mais antiga antes), depois as separadas na ordem do toque", () => {});
test("boxItems: marcada e falta só valem para as que estão comigo; chave devolvida por outro aparelho some", () => {
  const items = boxItems({ ...ctx, open: new Map(), draft: [], checked: new Set([refKey(A)]), missing: new Set() });
  assert.deepEqual(items, []);
});
test("boxItems: ferramenta minha apagada do layout aparece com o nome guardado", () => {}); // tool = { id, type: null, code: toolLabel }
test("boxItems local: só as com o meu nome em `out`", () => {});
test("packTrays: quem já tinha lugar não se mexe ao entrar ou sair outra", () => {});
test("packTrays: sem espaço na bandeja 0 abre a 1; 30 ferramentas têm todas um lugar, sem encostar", () => {});
test("toda ferramenta do catálogo, em todo tamanho, cabe na bandeja vazia", () => {}); // percorre TOOL_TYPES
test("suggestedArea: a área do gaveteiro da primeira separada; sem separadas, null", () => {});
// draftStore
test("guarda por conta e hangar; dado estragado ou storage ausente vira lista vazia", () => {});
```

- [ ] **Step 2: Rodar e ver falhar.** `node --test src/projects/logistica/domain/tools/toolbox.test.js src/projects/logistica/app/tools/draftStore.test.js` → FAIL (módulo não existe).
- [ ] **Step 3: Implementar.** `packTrays` mantém os lugares de `kept` cujas chaves continuam e põe cada nova no primeiro `freeSpot` da primeira bandeja com espaço.
- [ ] **Step 4: Rodar os dois testes e os de `drawerLayout`/`board`** → PASS.
- [ ] **Step 5: Commit** "Caixa de ferramentas: regras (separadas, com você, bandejas)".

### Task 2: Levar e devolver em lote

**Files:**
- Create: `app/tools/checkoutBatch.js`
- Modify: `app/tools/useToolCheckouts.js`
- Test: `app/tools/checkoutBatch.test.js`

**Interfaces — Consumes:** `createCheckoutApi().take/giveBack/list`; `ownConflict`; `edits.checkOut/checkIn`.

**Interfaces — Produces:**
```js
takeBatch(api, fieldsList, { uid }) → Promise<{ results: [{ key, status, who? }], rows, list }>
giveBackBatch(api, checkouts, { uid }) → Promise<mesma forma>
  // key = toolKey(...). status: "ok" | "taken" | "returned" | "denied" | "offline"; rows: linhas confirmadas; list: lista relida ou null
batchNotice("levar" | "devolver", results) → string | null
// em useToolCheckouts:
takeMany(buildingId, refs, area, { who }) → Promise<results>     // local: grava `out` de todas numa mudança só
giveBackMany(checkouts) → Promise<results>
```

- [ ] **Step 1: Testes que falham** (api falsa com respostas por ferramenta):

```js
test("uma recusada não derruba as outras", async () => {
  const { results } = await takeBatch(api({ "1-01": { ok: true, row }, "1-02": { exists: true }, "1-03": new Error("Failed to fetch") }), fields, { uid: "u1" });
  assert.deepEqual(results.map((r) => r.status), ["ok", "taken", "offline"]);
  assert.equal(results[1].who, "Ana"); // nome vem da lista relida
});
test("resposta perdida: 'já retirada' por mim mesmo conta como ok", async () => {});
test("devolver: já devolvida por mim = ok; por outro = returned; sem permissão = denied", async () => {});
test("a lista é relida no máximo uma vez por lote, e só quando houve conflito", async () => {});
test("conflito e a releitura também cai: status offline (não afirma nada)", async () => {});
test("batchNotice: tudo certo não avisa; mistura diz o que ficou e por quê", () => {
  assert.equal(batchNotice("levar", [ok, ok]), null);
  assert.equal(batchNotice("levar", [ok, taken("Ana", "FER-02"), offline]), "FER-02: Ana acabou de retirar. 1 não registrada (sem conexão?).");
});
```
(os resultados levam também `label`, o `tool_label`, usado no aviso)

- [ ] **Step 2: Rodar** → FAIL. **Step 3: Implementar** com as gravações em paralelo (`Promise.all` com captura por item). `useToolCheckouts` aplica `rows`/`list` com o `merge` que já existe e chama `setNotice(batchNotice(...))` uma vez. `take` e `giveBack` de uma só continuam como estão.
- [ ] **Step 4: Rodar o teste e `checkoutApi.test.js`, `checkouts.test.js`** → PASS. **Step 5: Commit** "Retiradas: levar e devolver várias de uma vez".

### Task 3: Pergunta com opções e estado da caixa

**Files:**
- Modify: `ui/common/dialogs.js`, `ui/common/DialogHost.jsx`, `app/useHangarCore.js`, `app/useCabinet.js`
- Create: `app/tools/useToolbox.js`
- Test: teste existente de `dialogs` (criar `ui/common/dialogs.test.js` se não houver); `domain/tools/toolbox.test.js`

**Interfaces — Produces:**
```js
askChoice({ title, body?, options: [{ value, label, tone: "primary" | "ghost" | "danger" }] }) → Promise<value | null>
// domínio: função pura usada pelo hook e pela barra
boxSummary({ items, mode, view, waiting }) → { drafts, mine, checked, missing: string[], tone: "calmo" | "aviso", primary: { label, enabled } | null }
useToolbox({ layout, buildingId, viewOnly, setNotice }) → {
  view,            // "fechada" | "faixa" | "aberta"
  mode,            // "pegar" | "devolver"
  items, spots, tray, trays, setTray, lid /* "aberta" | "fechada" */, shake /* { ref, n } | null */,
  summary, areaId, setAreaId, who, setWho, busy, available,
  open(view), close(), setMode(mode), tap(ref), tapInBox(key), take(), giveBack(), empty(),
  guardLeave() → Promise<boolean>,
}
```
`useHangarCore` devolve `toolbox`. `useCabinet` recebe `toolbox`: em `onOpenDrawerRef`, com `toolbox.view !== "fechada"` e uma ferramenta tocada, chama `toolbox.tap({ cabinetId, toolId })` e não a destaca (no quadro com a área fechada também abre a área). Sem ferramenta, abre a gaveta como hoje.

Regras fixas:
- `tap` em "pegar": com `takeProblem` → `shake` e aviso; minha → aviso "Já está com você. Para devolver, use Devolver."; senão `toggleDraft`. Em "devolver": aviso "Você está devolvendo. Toque nas ferramentas dentro da caixa."
- `tapInBox`: separada sai da caixa; minha em "devolver" marca/desmarca; minha em "pegar" → o mesmo aviso acima.
- `take` com lote todo "ok" → `lid = "fechada"` e, 900 ms depois (0 com movimento reduzido), `view = "fechada"`. Senão a tampa fica aberta.
- `giveBack` grava só as marcadas; as minhas não marcadas entram em `missing`. Nenhuma sobrando → fecha como acima.
- `busy` impede segundo envio. Entrar no modo editar fecha a caixa, sem apagar as separadas. `open` no modo editar → aviso "Saia do modo editar para usar a caixa."
- `pruneDraft` roda quando o layout ou as retiradas mudam e o modo das retiradas não é "wait".
- `guardLeave`: sem separadas → `true`. Senão `askChoice` "5 ferramentas ainda não registradas": Levar agora (`true` só se todas deram certo) · Esvaziar (`true`) · Continuar depois (`true`, mantém) · fechar a janela → `false`.

- [ ] **Step 1: Testes que falham** para `askChoice` e `boxSummary`:

```js
test("askChoice: devolve o valor da opção; cancelar devolve null", async () => {});
test("boxSummary: 5 separadas fechada = aviso '5 ainda não registradas'", () => {});
test("boxSummary pegar: 'Levar 5'; nenhuma separada desliga; waiting desliga", () => {});
test("boxSummary devolver: 4 de 5 marcadas = 'Devolver 4 de 5'; missing lista os nomes das 'falta'", () => {});
```
- [ ] **Step 2: Rodar** → FAIL. **Step 3: Implementar.** `DialogHost` mostra um botão por opção em `kind: "choice"`; Esc responde `null`.
- [ ] **Step 4: Testes, lint** → PASS / sem saída. **Step 5: Commit** "Caixa de ferramentas: estado e ações".

### Task 4: Caixa 3D, enquadramento e voo

*(modelo 3D: Sonnet, como pede o CLAUDE.md)*

**Files:**
- Create: `scene/toolbox/buildToolbox.js`, `boxFrame.js`, `boxFlight.js`, `toolPose.js`
- Modify: `scene/hangar/foam.js` (novo parâmetro opcional `floorColor(spot) → cor | null`)
- Test: `scene/toolbox/buildToolbox.test.js`, `boxFrame.test.js`, `boxFlight.test.js`, `toolPose.test.js`, e o caso novo junto dos testes de espuma em `drawerView.test.js`

**Interfaces — Produces:**
```js
buildToolbox() → { group, content /* Group: origem no centro do fundo de dentro, mesmos eixos do packTrays */, setLid(t) /* 0 fechada, 1 aberta */, dispose() }
frameBox({ w, h, fov, distance, barPx, reveal }) → { x, y, z, scale, topPx }   // na câmera da caixa; topPx: altura ocupada na tela, com a barra
flightPose(from, to, t, arc) → { position, quaternion, scale }                 // t 0..1
FLIGHT = { seconds: 0.45, stagger: 0.06, lid: 0.35 }
toolPose(stage, ref) → { position, quaternion, scale, object | null } | null   // modelo; senão o recorte/sombra; senão o gaveteiro; null sem gaveteiro
```

- [ ] **Step 1: Testes que falham:**

```js
// frameBox
test("a caixa cabe na largura e fica acima da barra: 1280×800, 375×812 e 812×375", () => {
  // largura na tela ≤ 90 % de w e ≤ 560 px; base ≥ barPx; topPx ≤ 0.5 * h
});
test("reveal 0 deixa a caixa inteira abaixo da tela", () => {});
// flightPose
test("começa em from, termina em to e passa acima da reta no meio", () => {});
// buildToolbox
test("a bandeja BOX cabe dentro da caixa; a tampa fechada cobre e aberta libera; menos de 8000 triângulos", () => {});
test("dispose libera geometrias e materiais próprios", () => {});
// toolPose
test("gaveta aberta: lugar do modelo; com a ferramenta fora: o recorte; gaveta fechada: o gaveteiro", () => {});
test("quadro: lugar do modelo mesmo com a área fechada", () => {});
// foam
test("floorColor pinta só o recorte pedido; sem ele, o amarelo de sempre", () => {});
```
- [ ] **Step 2: Rodar** → FAIL. **Step 3: Implementar.** Caixa de código (metal pintado, cantos arredondados, alça, duas travas, pivô da tampa atrás), com a paleta de `scene/core/theme.js`.
- [ ] **Step 4: Rodar** → PASS. **Step 5: Commit** "Caixa de ferramentas: modelo 3D, enquadramento e voo".

### Task 5: A caixa na cena

**Files:**
- Create: `scene/toolbox/toolboxView.js`, `scene/toolbox/toolboxControl.js`
- Modify: `scene/hangar/drawLoop.js`, `scene/hangar/furniture.js`, `scene/hangar/useHangarScene.js`
- Test: `scene/toolbox/toolboxView.test.js`, `scene/toolbox/toolboxControl.test.js`

**Interfaces — Consumes:** Tasks 1 e 4; `sharedToolModels`, `toolSilhouette`, `fitScale`, `buildFoam`, `dressStampCase`, `applyViewInset`.

**Interfaces — Produces:**
```js
createToolboxView({ models, reducedMotion }) → { scene, camera, sync(state, { poseOf, instant }), pick(ndc) → key | "caixa" | null, update(dt), resize(w, h), active() → boolean, flying() → Set(key), topPx(), dispose() }
// state = { view, barPx, items, spots, tray, lid, shake }
createToolboxControl(stage, { onTap(key), setInset(px), models }) → { sync(state), update(dt), render(renderer), dispose() }
```
Propriedade nova de `useHangarScene`: `toolbox` (o `state` acima) e `refs.onToolboxTapRef`.

Decisões:
- Cena e câmera próprias; depois do `renderer.render(scene, camera)`: `autoClear = false`, `clearDepth()`, render da caixa, `autoClear = true`. Só quando `active()` (aberta, revelando ou com algo voando).
- Voo: a pose no mundo é projetada pela câmera do hangar e refeita na câmera da caixa no mesmo ponto da tela, com o mesmo tamanho aparente; dali voa até o recorte. A volta é o inverso, até `toolPose`.
- Cada chave tem um só objeto. Alvo novo no meio do voo parte da pose atual.
- Enquanto a ferramenta está separada ou voltando, o modelo dela na gaveta/quadro fica invisível (revisto a cada quadro, porque a gaveta pode ser refeita) e continua clicável. As separadas ganham o selo "Na sua caixa".
- `shake`: o modelo na gaveta balança em `rotation.y` por 0,4 s.
- Toque na caixa: ouvinte em fase de captura em `stage.host`; se acertou a caixa, para o evento (a cena por baixo não recebe) e chama `onTap` quando solta sem arrastar.
- `view: "faixa"` fica com `reveal` 0 e sobe a 1 por 1,2 s quando chega uma ferramenta.
- Inset da câmera = `topPx()` da caixa revelada; na faixa, só `barPx`.
- Estados: "separada" com contorno âmbar, "marcada" recorte verde, "falta" recorte vermelho.

- [ ] **Step 1: Testes que falham** (modelos falsos como em `drawerView.test.js`):

```js
test("item novo voa da pose dada e termina no lugar dele na bandeja", async () => {});
test("tocar, destocar e tocar no meio do voo: um só objeto por chave, sem salto de posição entre quadros", async () => {});
test("primeira sincronização com itens (cena refeita): todos já no lugar, nada voando", async () => {});
test("três novas na mesma leva saem com 60 ms entre elas", async () => {});
test("item removido volta para a pose de origem e só então some", async () => {});
test("movimento reduzido: aparece no lugar na hora", async () => {});
test("só a bandeja atual aparece; pick devolve a chave da ferramenta e 'caixa' no vazio dela", async () => {});
test("resize: a caixa continua dentro da tela e os itens não voam", async () => {});
test("fechada e sem voo: active() é false", async () => {});
// control
test("a separada fica invisível na gaveta, também depois de a gaveta ser refeita, e volta ao pousar", async () => {});
test("toque na caixa não chega à cena; fora dela chega", () => {});
test("dispose tira os ouvintes e libera o que criou, sem tocar nos modelos compartilhados", () => {});
```
- [ ] **Step 2: Rodar** → FAIL. **Step 3: Implementar.** **Step 4: Testes novos e os de `scene/hangar`** → PASS. **Step 5: Commit** "Caixa de ferramentas na cena".

### Task 6: Barra, faixa do celular e saída do hangar

*(visual: Sonnet)*

**Files:**
- Create: `ui/tools/ToolboxBar.jsx`, `ui/tools/ToolboxButton.jsx`, `styles/35-toolbox.css` (importar no fim de `styles/index.css`)
- Modify: `app/HangarScreen.jsx`, `app/MobileHangarScreen.jsx`, `app/useMobileHangar.js`, `ui/shell/TopBar.jsx`, `ui/mobile/HangarSheet.jsx`, `ui/hangar/CabinetCard.jsx`
- Test: `styles/*.test.js` existentes

**Interfaces:** `ToolboxBar({ toolbox, areas, onHeight(px), mobile })`; `ToolboxButton({ toolbox, compact })`.

- [ ] **Step 1: Barra.** Conteúdo: título com a contagem; área ("Vai usar em", como no `ToolCheckout`); pontos das bandejas quando há mais de uma; ação principal de `summary.primary`; "Devolver"/"Voltar a pegar"; "Esvaziar" com separadas; fechar. Sem nuvem e sem nome: campo "Quem está pegando?". `missing` em vermelho: "Falta: torquímetro". Alvos de toque ≥ 44 px; `aria-live="polite"` na contagem; mesma lista de ferramentas acessível por teclado (botões visualmente discretos, um por item, chamando `tapInBox`).
- [ ] **Step 2: Botão** ao lado do FOD (PC e folha do celular) e no cartão do gaveteiro/quadro. Com separadas e fechada: âmbar, "5 ainda não registradas". Com ferramentas comigo: "5 com você".
- [ ] **Step 3: Telas.** PC abre em "aberta"; celular abre em "faixa" e tocar nela vai a "aberta". No celular, com a caixa aberta, `HangarSheet`, `MobileContent` e as bolhas somem e a altura da barra vai para `setInset`; a gaveta precisa abrir com um toque (o gaveteiro já selecionado). O PC ganha `insetRef`/`insetFnRef`.
- [ ] **Step 4: Saída.** `onLeave`, `onEnterOther`, `onGoToBox` (PC), `nav.onPick` e `onOtherHangar` (celular) passam por `toolbox.guardLeave()` só quando há separadas.
- [ ] **Step 5: Suíte, lint e `npm.cmd run build`** → `fail 0`, sem saída, build OK. **Step 6: Commit** "Caixa de ferramentas: barra, faixa do celular e aviso ao sair".

### Task 7: Conferir no navegador

- [ ] Preview "dev-local" (5175). No PC: 5 ferramentas de 2 gavetas e 1 do quadro → Levar → Conferência FOD mostra as mesmas → Devolver 4 de 5 (a quinta vermelha, caixa aberta) → devolver a última (tampa fecha).
- [ ] Celular (375×812): a gaveta inteira visível com a faixa; a caixa abre um pouco a cada chegada; sem rolagem lateral.
- [ ] Recarregar com separadas; sair do hangar com separadas (as três opções); modo editar; Ctrl+Z durante; 12 toques rápidos; tema escuro; movimento reduzido.
- [ ] Console sem erros; `window.__hangar.stats()` com a caixa fechada igual ao de antes.
- [ ] Parar o preview e voltar o viewport para "desktop".

A disputa entre dois aparelhos e a queda de rede ficam cobertas pelos testes da Task 2: o preview local não tem nuvem, e a conta real é do Wel.
