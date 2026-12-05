# App instalável que funciona sem internet (PWA) — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** O Logistico vira um app instalável que abre e edita sem internet, puxa da nuvem a cada 5 min e mostra no celular o estado da sincronização.

**Architecture:** Um service worker escrito à mão (`src/pwa/sw.js`) é empacotado no build por um plugin do Vite (`scripts/pwa/vitePwa.mjs`), que também gera a lista do que guardar e a versão do cache. No app, `app/pwa/registerSw.js` registra o worker, pede armazenamento persistente e avisa quando há versão nova; `app/cloud/pullTimer.js` puxa a nuvem ao voltar para a tela e a cada 5 min; `domain/cloud/syncLabel.js` decide o texto do indicador, que aparece no chip do hangar do celular.

**Tech Stack:** React 18, Vite 5 (esbuild 0.21 já vem com ele), Service Worker + Cache Storage, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-05-app-offline-design.md` (aprovado pelo Wel em 2026-12-05).

## Global Constraints

- Camadas app → ui → scene → domain; no máximo 300 linhas por arquivo de produção em `src/projects/logistica` (`architecture.test.js`).
- Nenhuma dependência nova no `package.json`.
- No PC tudo continua igual (a barra de cima e o `CloudStatus` não mudam); ele só passa também a abrir offline e a mostrar o aviso de versão nova.
- O worker só é registrado no build de produção (`import.meta.env.PROD`); `npm run dev` fica sem worker.
- Nunca recarregar sozinho: a troca de versão só acontece quando a pessoa toca em "Atualizar".
- Intervalo da busca periódica: **5 minutos** (300 000 ms).
- Textos do indicador: "Sincronizado", "Sem internet · N mudanças guardadas", "Enviando…", "Conflito: backup baixado".
- Manifest: nome "Hangar Digital", tela cheia (`standalone`), cor do tema.
- **Ruling (Wel, 2026-12-05):** as texturas (`recursos/`) ficam para depois. Elas não entram na lista guardada na instalação; se existirem no servidor, ficam guardadas depois do primeiro uso, como qualquer outro arquivo do próprio site.

## Review Focus

1. **Primeira abertura sem worker ainda ativo, e depois recarregar sem rede:** a página tem que abrir do cache (o `activate` faz `clients.claim()`; a navegação cai no `index.html` guardado). Teste: a verificação ponta a ponta da Tarefa 6.
2. **Link do login por e-mail (`/#access_token=…` ou `?code=…`):** a navegação recebe o `index.html` guardado e o hash/query continua com a página. Teste: `routeFor` classifica a navegação com query como `"shell"` (Tarefa 1).
3. **Resposta de erro (404/500) de um arquivo do site:** não pode ficar guardada, senão vira erro permanente offline. Teste: `shouldStore` (Tarefa 1).
4. **Chamadas ao Supabase e POSTs:** nunca passam pelo cache. Teste: `routeFor` dá `"bypass"` (Tarefa 1).
5. **Busca periódica sem rede, com a aba escondida ou com uma busca ainda em andamento:** não dispara (sem pisca-pisca do status nem buscas empilhadas). Teste: `shouldPull` e o timer (Tarefa 3).

---

### Tarefa 1: Service worker e o plugin que o monta

**Files:**
- Create: `src/pwa/swRoutes.js`, `src/pwa/swRoutes.test.js`
- Create: `src/pwa/sw.js`
- Create: `scripts/pwa/precache.mjs`, `scripts/pwa/precache.test.mjs`
- Create: `scripts/pwa/vitePwa.mjs`
- Modify: `vite.config.js` (acrescentar `vitePwa()` depois de `dropTestModels()`)

**Interfaces:**
- Produces: `routeFor({ method, mode, url }, origin) -> "bypass" | "shell" | "cache-first" | "swr"`; `shouldStore(response) -> boolean`; `precacheList(paths: string[]) -> string[]`; `cacheVersion(files: { path: string, bytes: Uint8Array }[]) -> string`; `dist/sw.js` (aceita a mensagem `{ type: "SKIP_WAITING" }`).

- [ ] **Passo 1: testes que falham**

`src/pwa/swRoutes.test.js`:
- `routeFor` com `POST` de qualquer lugar → `"bypass"`.
- `GET` em `https://abc.supabase.co/rest/v1/building` → `"bypass"`.
- `GET` em `https://fonts.googleapis.com/css2?family=Inter` e em `https://fonts.gstatic.com/s/inter/x.woff2` → `"swr"`.
- `mode: "navigate"` em `https://app.test/` e em `https://app.test/?celular=1` → `"shell"`.
- `GET` em `https://app.test/assets/index-abc.js` e `https://app.test/recursos/parede/cor.jpg` → `"cache-first"`.
- `GET` em `https://app.test/sw.js` → `"bypass"`.
- `shouldStore({ ok: true, type: "basic" })` → `true`; `{ ok: false, status: 404 }` → `false`; `{ type: "opaque", ok: false }` → `false`.

`scripts/pwa/precache.test.mjs`:
- `precacheList(["index.html", "assets/a.js", "assets/a.js.map", "sw.js", "recursos/grama/cor.jpg", "recursos/recursos-instalados.json", "models/_test/x.glb", "manifest.webmanifest", "icons/icon-192.png"])` → `["assets/a.js", "icons/icon-192.png", "index.html", "manifest.webmanifest"]` (ordenado; caminhos com `\` viram `/`).
- `cacheVersion` devolve 12 caracteres hexadecimais; é igual para o mesmo conteúdo e muda quando muda um byte de qualquer arquivo ou um caminho.

- [ ] **Passo 2:** `node --test src/pwa scripts/pwa` → FAIL (módulos não existem).

- [ ] **Passo 3: implementar**
- `swRoutes.js`: módulo ESM puro, sem nada do navegador; `FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"]`.
- `precache.mjs`: exclui `*.map`, `sw.js`, tudo sob `recursos/` e `models/_test/`; a versão é o sha256 (`node:crypto`) de cada caminho seguido dos seus bytes, nos 12 primeiros hexadecimais.
- `sw.js` (importa `swRoutes.js`; recebe `__PRECACHE__` e `__VERSION__` pelo `define`):
  - caches `logistico-app-${__VERSION__}`, `logistico-runtime` e `logistico-fonts`;
  - `install`: `addAll` da lista, resolvida contra `self.registration.scope`; sem `skipWaiting`;
  - `activate`: apaga os `logistico-app-*` antigos e chama `clients.claim()`;
  - `message` com `SKIP_WAITING` → `self.skipWaiting()`;
  - `fetch`:
    - `"shell"`: `index.html` do cache, ou a rede se faltar;
    - `"cache-first"`: procura em todos os caches; se não achar, pede à rede e guarda em `logistico-runtime` quando `shouldStore`;
    - `"swr"`: responde do cache e atualiza da rede ao fundo, guardando em `logistico-fonts` quando `ok` ou `opaque`;
    - `"bypass"`: não chama `respondWith`.
- `vitePwa.mjs`: plugin `apply: "build"`. No `closeBundle`, percorre o `outDir`, monta a lista com `precacheList`, lê os bytes, calcula `cacheVersion` e empacota `src/pwa/sw.js` com o `build` do `esbuild` (`bundle`, `format: "iife"`, `minify`, `write: false`, `define` com os dois valores em JSON). Grava `outDir/sw.js` e escreve no console `pwa: N arquivos, versão X`.

- [ ] **Passo 4:**
  - `node --test src/pwa scripts/pwa` → PASS.
  - `npm run build` → no fim aparece `pwa: … arquivos`.
  - `grep -c "logistico-app-" dist/sw.js` ≥ 1, e `dist/sw.js` não contém `recursos/`.

- [ ] **Passo 5:** commit `feat(pwa): service worker com lista gerada no build (app abre sem internet)`.

### Tarefa 2: Instalável — manifest, ícones e registro

**Files:**
- Create: `public/manifest.webmanifest`, `public/icons/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png` (180), `public/icons/icon.svg` (fonte), `public/favicon.svg`
- Create: `src/projects/logistica/app/pwa/registerSw.js`, `registerSw.test.js`
- Create: `src/projects/logistica/app/pwa/usePwa.js`
- Create: `src/projects/logistica/ui/common/UpdateBanner.jsx`, `src/projects/logistica/styles/20-pwa.css` (importado como os outros estilos)
- Modify: `index.html` (manifest, apple-touch-icon, favicon, `apple-mobile-web-app-capable`, `apple-mobile-web-app-title`), `app/App.jsx` (chamar `usePwa` e mostrar `UpdateBanner` no PC e no celular)

**Interfaces:**
- Produces:
  - `registerSw({ nav, doc, prod, onUpdate }) -> Promise<{ apply(): void } | null>`;
  - `requestPersist(nav) -> Promise<boolean>`;
  - `usePwa() -> { updateReady: boolean, applyUpdate(): void }`;
  - `<UpdateBanner onUpdate />`.

- [ ] **Passo 1: testes que falham** (`registerSw.test.js`, com `nav`/`doc` falsos):
  - `prod: false` → `null`, e `register` não é chamado;
  - `nav` sem `serviceWorker` → `null`;
  - registro com `waiting` presente e `controller` presente → `onUpdate` chamado uma vez;
  - registro com `waiting` presente mas sem `controller` (primeira instalação) → `onUpdate` não é chamado;
  - `updatefound` → o `installing` vira `"installed"` com `controller` → `onUpdate` chamado;
  - `apply()` manda `{ type: "SKIP_WAITING" }` ao `waiting`;
  - `doc` dispara `visibilitychange` com `visibilityState: "visible"` → `reg.update()` chamado;
  - `requestPersist` com `nav.storage.persist` resolvendo `true` → `true`; sem `nav.storage` → `false`, sem erro.
- [ ] **Passo 2:** `node --test src/projects/logistica/app/pwa` → FAIL.
- [ ] **Passo 3: implementar**
  - `registerSw` registra `"./sw.js"` com `{ scope: "./" }`.
  - No `apply()`, um único `controllerchange` faz `location.reload()`; o recarregamento só acontece depois que a pessoa tocou.
  - `usePwa` chama `registerSw({ prod: import.meta.env.PROD, … })` e `requestPersist(navigator)` uma vez.
  - Banner: "Nova versão disponível" + botão "Atualizar"; tokens do tema (`--panel-solid`, `--ink`, `--blue`, `--on-accent`); acima da área segura de baixo; `:active` com `scale(0.97)`.
  - Ícones: o desenho `Boxes` do lucide, branco sobre `#2f55e4` com cantos arredondados (o maskable com margem de 20%), gerados com `rsvg-convert` a partir de `icon.svg`.
  - Manifest:
    - `name: "Hangar Digital"`, `short_name: "Hangar"`;
    - `start_url: "./"`, `scope: "./"`, `display: "standalone"`;
    - `background_color: "#0a0a0b"`, `theme_color: "#0a0a0b"`;
    - `icons` (192, 512, maskable 512 com `purpose: "maskable"`), `lang: "pt-BR"`.
- [ ] **Passo 4:**
  - `npm test` → PASS;
  - `npm run build` → `dist/manifest.webmanifest` e os ícones aparecem na lista do `sw.js`.
- [ ] **Passo 5:** commit `feat(pwa): app instalável (manifest, ícones) e aviso de versão nova`.

### Tarefa 3: Buscar da nuvem ao voltar e a cada 5 minutos

**Files:**
- Create: `src/projects/logistica/app/cloud/pullTimer.js`, `pullTimer.test.js`
- Modify: `app/cloud/useCloudFactory.js` (cria o timer depois do `sync.start()`; `dispose` na limpeza)

**Interfaces:**
- Consumes: `sync.setOnline(true)` (já existe: envia o pendente e depois relê a nuvem).
- Produces: `PULL_MS = 300_000`; `shouldPull({ hidden, onLine, inFlight }) -> boolean`; `createPullTimer({ pull, doc, nav, intervalMs = PULL_MS, setInterval, clearInterval }) -> { dispose() }`.

- [ ] **Passo 1: testes que falham:**
  - `shouldPull`: `true` só com `{ hidden: false, onLine: true, inFlight: false }`; qualquer outro valor → `false`.
  - O timer, com relógio falso:
    - chama `pull` 1 vez a cada `intervalMs` com a aba visível;
    - não chama com `doc.hidden = true` ou `nav.onLine = false`;
    - `visibilitychange` para visível chama `pull` na hora;
    - com um `pull` ainda pendente (promessa não resolvida), o próximo tique não chama de novo;
    - depois de `dispose`, nenhum tique ou evento chama `pull`.
- [ ] **Passo 2:** `node --test src/projects/logistica/app/cloud/pullTimer.test.js` → FAIL.
- [ ] **Passo 3:** implementar; no hook, `pull: () => sync.setOnline(true)`. "Ao abrir" já é o `sync.load()`; o arquivo continua ≤ 300 linhas.
- [ ] **Passo 4:** `npm test` → PASS.
- [ ] **Passo 5:** commit `feat(nuvem): busca as mudanças ao voltar para o app e a cada 5 minutos`.

### Tarefa 4: Indicador de sincronização no celular

**Files:**
- Create: `src/projects/logistica/domain/cloud/syncLabel.js`, `syncLabel.test.js`
- Modify:
  - `app/cloud/cloudSync.js`: expor `pendingCount: () => pending.size`;
  - `app/cloud/useCloudFactory.js`: devolver `{ status, pending, conflict }`; `pending` é atualizado no `onStatus` e depois de cada `sync.change`; `conflict` vira `true` no `onConflict` e volta a `false` 15 s depois;
  - `app/App.jsx`: passar `sync: { status, pending, conflict }` dentro de `cloud`;
  - `app/MobileApp.jsx`: passar `cloud?.sync` ao chip;
  - `ui/mobile/HangarChip.jsx`: ponto colorido no chip; o texto aparece como primeira linha da lista ao tocar;
  - `styles/19-mobile-app.css`.

**Interfaces:**
- Produces: `syncLabel({ status, pending = 0, conflict = false }) -> { tone: "ok" | "busy" | "warn" | "alert", text: string } | null`.

- [ ] **Passo 1: testes que falham** (`syncLabel.test.js`):
  - `{ status: null }` → `null` (sem nuvem, sem indicador);
  - `{ status: "synced" }` → `{ tone: "ok", text: "Sincronizado" }`;
  - `{ status: "saving" }` → `{ tone: "busy", text: "Enviando…" }`;
  - `{ status: "offline", pending: 3 }` → `{ tone: "warn", text: "Sem internet · 3 mudanças guardadas" }`;
  - `{ status: "offline", pending: 1 }` → `text: "Sem internet · 1 mudança guardada"`;
  - `{ status: "offline", pending: 0 }` → `text: "Sem internet · tudo salvo aqui"`;
  - `{ status: "synced", conflict: true }` → `{ tone: "alert", text: "Conflito: backup baixado" }` (o conflito vence qualquer status).

  Em `cloudSync.test.js`, um caso novo: duas mudanças sem rede → `pendingCount() === 2`; depois do envio → `0`.
- [ ] **Passo 2:** `node --test src/projects/logistica/domain/cloud src/projects/logistica/app/cloud` → FAIL.
- [ ] **Passo 3: implementar**
  - O chip mostra um ponto de 8 px antes do código, com a cor do tom: `--green`, `--blue`, `--yellow` ou `--red`; `busy` pulsa e respeita `prefers-reduced-motion`.
  - O `aria-label` do botão passa a incluir o texto.
  - Primeira linha da lista: `role="status"`, ponto e texto, não clicável.
- [ ] **Passo 4:** `npm test` → PASS (inclui `noLooseColors`/`contrast`).
- [ ] **Passo 5:** commit `feat(celular): estado da sincronização no chip do hangar`.

### Tarefa 5: Guia — publicação na Vercel

**Files:** Modify: `docs/nuvem.md`

- [ ] **Passo 1:** acrescentar a seção "4. Publicar (Vercel) e instalar no celular":
  - o endereço `https://logistico-realista-slu4.vercel.app`;
  - publicação automática a cada envio para a `main`;
  - as 3 variáveis cadastradas na Vercel;
  - o endereço nas URLs do Supabase (Site URL e Redirect URLs);
  - como instalar: Android pelo menu do Chrome → "Instalar app"; iPhone pelo Safari → Compartilhar → "Adicionar à Tela de Início";
  - abrir uma vez com internet antes de depender do modo offline;
  - as texturas do pátio ficam para depois.
- [ ] **Passo 2:** commit `docs(nuvem): publicar na Vercel e instalar no celular`.

### Tarefa 6: Conferir de verdade

- [ ] **Passo 1: ponta a ponta no workspace.** Com `npm run build && npx vite preview --port 4173` e o Chromium do Playwright (script descartável fora do repositório):
  1. abrir `http://localhost:4173/?celular=1` e esperar `navigator.serviceWorker.ready`;
  2. `context.setOffline(true)` e recarregar;
  3. a página abre, com o `canvas` presente e sem erro na página.

  Se o Chromium não estiver disponível no workspace, registrar `Ruling:` e fazer só a etapa 2.
- [ ] **Passo 2: publicação real.**
  - Enviar para a `main` e esperar a Vercel ficar "Ready".
  - No navegador do app do Wel, abrir o endereço e conferir `navigator.serviceWorker.controller` depois de recarregar.
  - Conferir o `manifest` e que a lista de caches contém `logistico-app-…`.
- [ ] **Passo 3:** pedir ao Wel o teste no celular: instalar, modo avião, editar, voltar a rede e ver a mudança no PC.
