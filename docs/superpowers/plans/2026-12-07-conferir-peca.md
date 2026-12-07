# Conferir peça — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Botão "Conferir peça" no kanban e no pescador que mostra uma unidade fiel do produto (3D, medidas em mm, acabamento, tamanho real calibrado), gerada pela norma para peças padrão ou por um modelo GLB/STL cadastrado na nuvem.

**Architecture:**
- **Peça padrão:** o domínio puro (`domain/parts/`) reconhece família e dash number e devolve a especificação (medidas em mm, acabamento) a partir de tabelas com fonte citada.
- **Geometria:** `scene/parts/` desenha a peça da especificação ou carrega o arquivo cadastrado, numa cena pequena e própria da janela.
- **Modelos cadastrados:** ficam no Supabase (bucket `part-models` + tabela `part_models`), com a lista guardada no aparelho e os arquivos no service worker.
- **App:** `app/parts/` escolhe a fonte; a interface (`ui/parts/`) mostra a janela, o tamanho real com calibração e o cadastro.

**Tech Stack:** React 18, Three.js 0.187 (`GLTFLoader` e `STLLoader` dos exemplos, sob demanda), Supabase (Storage + Postgres + RLS), `node --test`. Sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-07-conferir-peca-design.md` (aprovado pelo Wel).

## Global Constraints

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo de produção; cores da interface só por tokens; tema claro e escuro; PC e celular.
- **Nunca inventar medida:** dash number fora da tabela → `status: "unknownSize"`. Letra de acabamento desconhecida → "acabamento não identificado", cinza neutro `#9aa0a6`.
- Cada tabela cita a norma e a fonte consultada num comentário no topo do arquivo, e os valores dos testes são copiados dessa fonte.
- Ordem das fontes: **modelo cadastrado > gerado pela norma > sem modelo**.
- Sem internet, com modelo cadastrado ainda não baixado: avisar e **não** trocar pela norma; o botão "Ver a peça padrão da norma" é separado e rotulado.
- Upload: só `.glb` ou `.stl`, no máximo **5 MB** (5 × 1024 × 1024 bytes), recusado se o total passar de **950 MB**. A unidade é `mm` (padrão) ou `m`.
- Calibração: cartão **85,60 × 53,98 mm**; chave `logistico:mm-px` no `localStorage`.
- O monte genérico das caixas não muda.
- Brocas: `DR-<fração>` (ex.: `DR-1/4`) e `DR-<mm>` (`DR-3.2`, `DR-3,2MM`). Broca numerada → `unknownSize`. Cleco (`CL-`) não gera nada.

## Review Focus

1. **Código com espaços, minúsculas ou traços variados** (`an960-10`, `AN960 -10`, `ms21042l3`): reconhecido igual ao canônico. Teste na Task 1.
2. **Arquivo cadastrado com unidade errada** (um STL em metros marcado como mm, com 0,006 mm de largura): a janela avisa "medidas fora do esperado (menor que 0,5 mm ou maior que 2 m) — confira a unidade". Teste na Task 7 (`modelSize`).
3. **Abrir e fechar a janela várias vezes não vaza memória da GPU:** o renderizador e as geometrias da janela são descartados ao fechar. Teste na Task 6.
4. **Calibração absurda** (cartão ajustado para 10 px ou 10.000 px): recusada fora de 2 a 30 px/mm. Teste na Task 5.
5. **Lista de modelos cadastrados velha:** um código cujo arquivo foi apagado na nuvem → o carregamento falha com 404 e a janela mostra "o modelo cadastrado não foi encontrado na nuvem", sem mostrar a norma no lugar. Teste na Task 7 (`describeLoadError`).

---

### Task 1: Reconhecer o código + arruelas e O-ring

**Files:**
- Create:
  - `domain/parts/partCode.js` e teste;
  - `domain/parts/partSpec.js` e teste;
  - `domain/parts/families/washers.js` (AN960, NAS1149) e teste;
  - `domain/parts/families/orings.js` (NAS1611) e teste.

**Interfaces — Produces:**
- `normalizeCode(code: string) -> string`: maiúsculas, sem espaços, traços unificados.
- Uma família é `{ id, label, kind, match(code) -> parsed | null, spec(parsed) -> Spec | { status: "unknownSize" } }`.
- `Spec = { status: "ok", family, label, kind: "washer"|"oring"|"nut"|"collar"|"rivet"|"bolt"|"pin"|"drill", dims: { <nome>: mm }, dimLabels: { <nome>: "Diâmetro interno" … }, finish: { label, color, known: boolean }, approx: string[] }`.
- `partSpec(code: string) -> Spec | { status: "unknownSize", family, label } | { status: "unknown" }`: percorre a lista `FAMILIES` (exportada de `partSpec.js`; as tasks 2 a 4 acrescentam famílias).

- [ ] **Passo 1: pesquisar** as tabelas de AN960 (plana, leve "L"), NAS1149 e NAS1611 numa fonte pública da norma. Anotar a fonte no topo de cada arquivo.
- [ ] **Passo 2: testes que falham:**
  - `normalizeCode(" an960 -10 ") === "AN960-10"`;
  - `partSpec("AN960-10")` → `kind: "washer"`, com diâmetros interno e externo e espessura iguais aos da fonte, mais o acabamento padrão da norma;
  - `partSpec("AN960C10").finish.label` = inox, `known: true`;
  - letra que não existe (`AN960X10`) → `finish.known === false` e cor `#9aa0a6`;
  - `partSpec("AN960-999").status === "unknownSize"`;
  - `partSpec("XPTO-1").status === "unknown"`;
  - NAS1149 com 3 tamanhos;
  - NAS1611 com 3 tamanhos (diâmetro interno e espessura da seção);
  - cada teste usa os valores da fonte, incluindo o menor e o maior tamanho da tabela.
- [ ] **Passo 3:** `node --test src/projects/logistica/domain/parts/*.test.js src/projects/logistica/domain/parts/families/*.test.js` → FAIL.
- [ ] **Passo 4:** implementar.
- [ ] **Passo 5:** PASS.
- [ ] **Passo 6:** commit `feat(peças): reconhecer código; arruelas AN960/NAS1149 e O-ring NAS1611 pela norma`.

### Task 2: Porcas e colar Hi-Lok

**Files:** Create `domain/parts/families/nuts.js` (MS21042, AN365, AN310, HL70) e teste; registrar em `FAMILIES`.

- **Dims das porcas:** `thread` (texto, ex. `"10-32"`), `across` (entre faces), `height`, `insert` (altura do anel de nylon, só AN365).
- **Dims do HL70:** `thread` / furo, `od`, `height`.

- [ ] **Passo 1:** pesquisar as tabelas e anotar as fontes.
- [ ] **Passo 2: testes que falham:**
  - 3 tamanhos por norma, com os valores da fonte;
  - as letras de material de MS21042 (ex.: `MS21042L3`) e de AN365 (`AN365-1032A`), conforme a norma;
  - um tamanho fora da tabela → `unknownSize`.
- [ ] **Passos 3 a 5:** FAIL, implementar, PASS.
- [ ] **Passo 6:** commit `feat(peças): porcas MS21042/AN365/AN310 e colar HL70`.

### Task 3: Rebites

**Files:** Create `domain/parts/families/rivets.js` (MS20470 cabeça universal, MS20426 escareada 100°, NAS1097 escareada reduzida, CR3213 Cherry) e teste.

- **Dims:** `diameter` (1/32" × dash 1), `length` (1/16" × dash 2), `head` (diâmetro da cabeça), `headHeight`.
- **Material pelas letras:** `AD` = 2117-T4, `D` = 2017, `DD` = 2024, `B` = 5056, `A` = 1100…, conforme a norma.

- [ ] **Passo 1:** pesquisar e anotar as fontes.
- [ ] **Passo 2: testes que falham:**
  - `partSpec("MS20470AD4-5")` → `diameter` 3,175, `length` 7,9375, e a cabeça igual à da fonte;
  - `MS20426AD3-4` com a cabeça escareada da fonte;
  - CR3213 com 2 tamanhos;
  - letra de material desconhecida → `known: false`;
  - dash fora da tabela → `unknownSize`.
- [ ] **Passos 3 a 5:** FAIL, implementar, PASS.
- [ ] **Passo 6:** commit `feat(peças): rebites MS20470/MS20426/NAS1097/CR3213`.

### Task 4: Parafusos, pinos e brocas

**Files:**
- Create:
  - `domain/parts/families/bolts.js` (AN3–AN8, NAS6203–NAS6208, MS24693, MS27039, HL10) e teste;
  - `domain/parts/families/drills.js` e teste.

- **Parafusos e pinos:** `diameter`, `thread`, `length` (de AN pelo dash: comprimento da haste), `head` (entre faces ou diâmetro), `headHeight`, `grip` quando a norma define.
- **Brocas:** `diameter` saído do código; `length`, `flute` e a ponta de 118° num padrão genérico, listados em `approx`.

- [ ] **Passo 1:** pesquisar as tabelas e anotar as fontes. Para as brocas, a conta da fração e do mm não precisa de fonte.
- [ ] **Passo 2: testes que falham:**
  - `AN3-5A`: diâmetro 10-32, comprimento da fonte, e o "A" (sem furo) interpretado;
  - NAS6204 com 2 tamanhos;
  - MS24693 e MS27039 com 2 tamanhos cada;
  - HL10 com 2 tamanhos;
  - `DR-1/4` → `diameter` 6,35;
  - `DR-3.2` e `DR-3,2MM` → 3,2;
  - `DR-30` → `unknownSize`;
  - `CL-332` → `unknown`;
  - broca com `approx` incluindo `"length"`.
- [ ] **Passos 3 a 5:** FAIL, implementar, PASS.
- [ ] **Passo 6:** commit `feat(peças): parafusos AN/NAS/MS, pino HL10 e brocas por fração e mm`.

### Task 5: Calibração e tamanho real (puro)

**Files:** Create `domain/parts/calibration.js` e teste.

**Interfaces — Produces:**
- `CARD = { w: 85.6, h: 53.98 }`
- `pxPerMmFromCard(cardWidthPx: number) -> number | null`: `null` fora de 2–30 px/mm.
- `loadCalibration(storage) -> number | null` e `saveCalibration(storage, pxPerMm) -> boolean`, ambos com `try/catch`.
- `realSizePx(mm, pxPerMm) -> number`
- `fitsScreen(spec dims bbox mm, { width, height }, pxPerMm) -> boolean`

- [ ] **Passo 1: testes que falham:**
  - `pxPerMmFromCard(85.6 * 6)` === 6;
  - 10 px → `null`; 10.000 px → `null`;
  - salvar e ler com um `storage` falso;
  - `storage` que lança erro → `null` / `false`, sem quebrar;
  - `realSizePx(10, 6) === 60`.
- [ ] **Passos 2 a 4:** FAIL, implementar, PASS.
- [ ] **Passo 5:** commit `feat(peças): calibração do tamanho real pelo cartão`.

### Task 6: Geometria e cena da janela

**Files:**
- Create:
  - `scene/parts/partGeometry.js` e teste;
  - `scene/parts/partStage.js` e teste.

**Interfaces:**
- **Consumes:** `Spec` (Tasks 1 a 4).
- **Produces:**
  - `buildPart(spec) -> THREE.Group` em metros (1 mm = 0,001), deitado pelo eixo mais comprido em x, centrado na origem, com a cor de `spec.finish.color` (metalness/roughness por material);
  - `createPartStage(canvas, { pixelRatio }) -> { show(group), setMode("orbit" | { real: pxPerMm, view: "front" | "side" }), resize(w, h), dispose() }`:
    - modo órbita: câmera de perspectiva que enquadra a peça e gira com arrastar/pinça;
    - modo real: câmera ortográfica com 1 mm = `pxPerMm` px CSS;
    - régua em mm desenhada ao lado da peça nos dois modos.

- [ ] **Passo 1: testes que falham:**
  - `buildPart(partSpec("AN960-10"))`: o tamanho da caixa envolvente em x e z = diâmetro externo/1000 (±0,01 mm) e em y = espessura/1000;
  - um rebite com comprimento total = `length + headHeight` (ou o que a norma define), deitado em x;
  - `createPartStage` com um canvas falso (`WebGLRenderer` substituído por uma injeção `makeRenderer`): `dispose()` descarta todas as geometrias e materiais que criou (contados por evento `dispose`);
  - `setMode({ real: 6, view: "front" })` → `camera.isOrthographicCamera` com `right - left === largura/6/1000`.
- [ ] **Passos 2 a 4:** FAIL, implementar, PASS.
- [ ] **Passo 5:** commit `feat(peças): geometria das peças padrão e cena da janela (órbita e tamanho real)`.

### Task 7: Modelos cadastrados — nuvem, lista, service worker, escolha da fonte

**Files:**
- Create:
  - `supabase/migrations/20261207000000_modelos_de_pecas.sql`;
  - `app/parts/partModelsApi.js`;
  - `domain/parts/partSource.js` e teste.
- Modify: `src/pwa/swRoutes.js` e teste; `src/pwa/sw.js` (cache `logistico-models`).

**Interfaces — Produces:**
- **Migração:**
  - bucket `part-models`, público para leitura;
  - tabela `public.part_models(code text primary key check (code = upper(code)), path text not null, unit text not null default 'mm' check (unit in ('mm','m')), finish text not null default '', color text, size_bytes int not null, updated_by text, updated_at timestamptz default now())`;
  - políticas: todos leem; `is_editor()` insere, altera e apaga (tabela e `storage.objects` do bucket).
- `partModelsApi(sb) -> { list() -> Promise<Entry[]>, upload(file, { code, unit, finish, color }) -> Promise<Entry>, remove(code), publicUrl(path) }`:
  - o `path` é `<code>-<timestamp>.<ext>`;
  - trocar o modelo apaga o arquivo antigo.
- `validateUpload({ name, size }, totalUsed) -> null | "format" | "tooBig" | "full"`
- `UPLOAD = { maxBytes: 5 * 1024 * 1024, totalMax: 950 * 1024 * 1024 }`
- `choosePartSource(code, entries: Entry[]) -> { source: "upload", entry } | { source: "norm", spec } | { source: "none", reason: "unknown" | "unknownSize", family? }`
- `describeLoadError(err, online) -> "offlineNotDownloaded" | "missing" | "broken"`
- `modelSize(bbox, unit) -> { mm: [x, y, z], suspicious: boolean }`: `suspicious` quando o maior lado é menor que 0,5 mm ou maior que 2000 mm.
- `routeFor` devolve `"models"` para GET em `<origem do supabase>/storage/v1/object/public/part-models/…` (`cache-first` num cache próprio); o resto do Supabase continua `bypass`.
- A lista fica guardada no aparelho (`logistico:part-models`): ler o guardado na hora e atualizar quando houver rede.

- [ ] **Passo 1: testes que falham:**
  - `validateUpload`: `.step` → `"format"`; `.GLB` aceito; 6 MB → `"tooBig"`; total 949 MB + 2 MB → `"full"`;
  - `choosePartSource("AN960-10", [{ code: "AN960-10" }])` → `upload` (o cadastrado vence);
  - sem cadastro → `norm`; `"XYZ"` → `none` / `unknown`;
  - `describeLoadError({ status: 404 }, true)` → `"missing"`; `(TypeError, false)` → `"offlineNotDownloaded"`;
  - `modelSize` em `m` multiplica por 1000; 0,006 mm → `suspicious`;
  - `routeFor` no bucket → `"models"`; `/rest/v1/part_models` → `"bypass"`.
- [ ] **Passo 2:** FAIL.
- [ ] **Passo 3:** implementar. Aplicar a migração pela ferramenta do Supabase (`apply_migration`) no projeto do Wel (ele aprovou o depósito na nuvem) e conferir com `get_advisors` (security) que nada novo aparece.
- [ ] **Passo 4:** PASS e `npm run build`.
- [ ] **Passo 5:** commit `feat(peças): modelos cadastrados na nuvem (tabela, depósito, guardados sem internet)`.

### Task 8: Janela "Conferir peça", calibração e cadastro

**Files:**
- Create:
  - `app/parts/usePartCheck.js`;
  - `ui/parts/PartViewer.jsx`;
  - `ui/parts/CalibrationCard.jsx`;
  - `ui/parts/UploadModel.jsx`;
  - `styles/22-parts.css` (importado no `index.css`).

**Interfaces:**
- **Consumes:** Tasks 1 a 7.
- **Produces:**
  - `usePartCheck({ client, canEdit }) -> { open(code, name), close(), state: { code, name, status: "loading" | "ok" | "unknown" | "unknownSize" | "offlineNotDownloaded" | "missing" | "broken", spec?, entry?, size?, showNorm() }, upload(file, meta), remove() }`;
  - `<PartViewer check={…} canEdit />`: janela (folha no celular) com o canvas da `partStage`, o painel de medidas (`dimLabels` + valores com 2 casas, mais "aproximado" quando o campo está em `approx`), o acabamento, a chave "Tamanho real" (frente/lado; sem calibração abre a `CalibrationCard`), "Calibrar de novo", e para editores "Cadastrar modelo" / "Trocar modelo" / "Apagar modelo";
  - **textos dos estados:**
    - `unknown`: "Não há modelo para este código." (mais o cadastro para editores);
    - `unknownSize`: "A família <label> é conhecida, mas este tamanho não está na tabela.";
    - `offlineNotDownloaded`: "Sem internet: o modelo cadastrado ainda não foi baixado neste aparelho." mais o botão "Ver a peça padrão da norma" quando houver;
    - `missing`: "O modelo cadastrado não foi encontrado na nuvem.";
    - `broken`: "Não foi possível abrir o arquivo do modelo.";
    - `suspicious`: "Medidas fora do esperado — confira a unidade (mm ou m)."
  - **`UploadModel`:** arquivo, unidade (mm/m), acabamento (texto), cor (opcional), espaço usado ("X MB de 1 GB"); os erros de `validateUpload` aparecem em texto.

- [ ] **Passo 1:** teste puro que falta (o resto é ligação, verificada no navegador na Task 10): `statusText(status, { label })` em `domain/parts/partSource.js` devolve os textos acima exatamente. Escrever o teste → FAIL → implementar → PASS.
- [ ] **Passo 2:** implementar o hook e os componentes. `GLTFLoader` e `STLLoader` carregam sob demanda, e o STL ganha material com a cor ou o cinza neutro.
- [ ] **Passo 3:** `npm test` e `npm run build` → PASS.
- [ ] **Passo 4:** commit `feat(peças): janela Conferir peça com tamanho real e cadastro de modelo`.

### Task 9: Botões no kanban e no pescador (PC e celular)

**Files:** Modify:
- `ui/hangar/KanbanModal.jsx` (botão "Conferir peça" no editor da caixa quando `selectedSlot.code`);
- `ui/hangar/PescadorCard.jsx` (no detalhe e no editor da caixinha quando há código ou nome);
- `app/HangarScreen.jsx` e `app/MobileContent.jsx` / `useMobileHangar.js` (criar `usePartCheck` e renderizar `PartViewer`).

O botão tem o ícone `ScanSearch` e o texto "Conferir peça". Pelo nome da caixinha (sem código) a busca de família não acha nada, e a janela mostra o estado `unknown`.

- [ ] **Passo 1:** sem lógica pura nova. `npm test` e `npm run build` → PASS.
- [ ] **Passo 2:** commit `feat(peças): botão Conferir peça no kanban e no pescador`.

### Task 10: Guia, conferência de verdade e publicação

- [ ] **Passo 1:** acrescentar em `docs/nuvem.md` a seção "Modelos de peças":
  - quem pode cadastrar;
  - os formatos (GLB e STL);
  - os limites de 5 MB e 1 GB;
  - como converter STEP em STL/GLB (FreeCAD: abrir o STEP → Exportar → STL; ou um conversor online), com a unidade em mm.
- [ ] **Passo 2:** no Chromium (build local sem nuvem e com nuvem quando possível), conferir:
  - abrir uma caixa de kanban com `AN960-10` → Conferir peça → medidas e 3D; calibrar (cartão simulado) → tamanho real;
  - código desconhecido → "Não há modelo"; `DR-1/4` → broca;
  - no celular de 390 px, o mesmo pela folha;
  - fotos de cada passo.
- [ ] **Passo 3:** revisão independente da branch (opus); corrigir com teste o que for Crítico ou Importante.
- [ ] **Passo 4:**
  - enviar para a `main` e esperar a Vercel ficar "Ready";
  - no endereço publicado, um modelo STL pequeno cadastrado com o login do Wel (só se ele estiver logado no navegador: senão, pedir para ele cadastrar um) abre e fica guardado sem internet.
