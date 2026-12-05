# Estilo C com tema claro e escuro — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Apply the "C · minimalista premium" style to the whole app (PC and phone), with light and dark themes, a theme button and the new animations.

**Architecture:**
- All colours become semantic tokens (CSS variables) defined once in `styles/00-tokens.css`, for `:root[data-theme="light"]` and `:root[data-theme="dark"]`.
- The other stylesheets only use tokens. A test forbids loose colours, and another checks contrast.
- The theme is decided by pure code (`domain/ui/theme.js`). It is applied before the first paint by an inline script in `index.html`, and changed by `app/useTheme.js`.

**Tech Stack:** CSS (variables, `color-mix`, `@starting-style`), React 18, `node --test`.

**Spec:** `docs/superpowers/specs/2026-12-05-estilo-c-temas-design.md`

Paths are relative to `src/projects/logistica/` unless they start with `index.html`, `src/` or `docs/`.

## Global Constraints

- **Dark palette:**
  - bg #0a0a0b, panel rgba(20,20,22,.88), line #26262a, text #ededee, text-2 #8b8b93, accent #6d8bff;
  - ok #3dd68c, warn #f5a524, bad #e5484d.
- **Light palette:**
  - bg #fafafa, panel rgba(255,255,255,.92), line #ececee, text #111113, text-2 #707079, accent #2f55e4;
  - ok #18794e, warn #b45309, bad #cd2b31.
- **Kanban boxes:** always blue (#2f55e4 in the UI; the scene doesn't change).
- **Shape:**
  - corners 12px on cards and 8–10px on controls;
  - 1px border;
  - headings with `letter-spacing: -0.025em`;
  - codes (H-01, K-12) in mono, in a neutral chip.
- **Text contrast:** main text ≥ 4.5:1 against its background, in both themes.
- **Theme:**
  - key `localStorage["logistico:theme"]` = `"light" | "dark"`;
  - with nothing saved (or an invalid value) it follows `prefers-color-scheme`;
  - applied as `document.documentElement.dataset.theme` before the first paint;
  - `meta[name=theme-color]` follows (light #fafafa, dark #0a0a0b).
- **Animations:**
  - cards enter with scale .96→1 + blur 3px→0 + opacity in 220ms `var(--ease-out)`;
  - indicators in a cascade (+40ms each);
  - occupancy bar `scaleX` in 600ms;
  - status pulse at 2s;
  - press `scale(.97)` at 140ms;
  - theme switch: only `background-color, color, border-color` at 200ms;
  - nothing animates on typing or the keyboard;
  - `prefers-reduced-motion` keeps only the fade.
- **No layout or behaviour changes:** the current tests stay green; layers and ≤300 lines (`architecture.test.js`).
- **3D scene unchanged.**

## Review Focus

1. **Contrast** of text-2 on panel and of text on accent/ok/warn/bad backgrounds, in **both** themes. → test in Task 2 (`contrast.test.js`).
2. **Invalid saved theme** (`"azul"`, empty, `localStorage` blocked in private mode) → follows the system without breaking. → test in Task 1 + `try/catch` in the script and the hook.
3. **Dark flash on load** (light shows up, then dark). → script in `index.html` (Task 1) + check in the browser in Task 6.
4. **Phone elements outside `.log-app`** (the hangar chip, the toast, `.log-mobile-overlay`) need the tokens. → tokens on `:root` (Task 2) + check in Task 6.
5. **Leftover loose colours** (one hex forgotten in a file) break the dark theme in that spot. → test in Task 2 (`noLooseColors.test.js`) whose list of unmigrated files reaches zero in Task 4.

---

### Task 1: Choosing and applying the theme

**Files:**
- Create: `domain/ui/theme.js`, `domain/ui/theme.test.js`, `app/useTheme.js`
- Modify: `index.html` (inline script in `<head>`, `color-scheme`)

**Interfaces (Produces):**
- `THEME_KEY = "logistico:theme"`, `THEME_COLOR = { light: "#fafafa", dark: "#0a0a0b" }`.
- `pickTheme({ saved, systemDark }) -> "light" | "dark"`: `saved` counts only if it is `"light"` or `"dark"`; otherwise it returns `systemDark ? "dark" : "light"`.
- `otherTheme(t) -> "light" | "dark"`.
- `useTheme() -> { theme, toggle }`:
  - it starts from `document.documentElement.dataset.theme` (set by the script) or from `pickTheme`;
  - `toggle` saves (`try/catch`), applies `dataset.theme` and updates `meta[name=theme-color]`;
  - with nothing saved it follows changes to `prefers-color-scheme` (a `change` listener).
- `index.html`:
  - a small inline script that does the same as `pickTheme` (it repeats it in 6 lines, because modules load after the first paint), inside a `try`;
  - `<meta name="color-scheme" content="light dark">`;
  - the initial theme-color `#fafafa`.
- [ ] **Step 1: Failing test:**
  - `pickTheme({saved:"dark", systemDark:false})` → `"dark"`;
  - `({saved:"light", systemDark:true})` → `"light"`;
  - `({saved:"azul", systemDark:true})` → `"dark"`;
  - `({saved:null, systemDark:false})` → `"light"`;
  - `otherTheme("dark")` → `"light"`.
- [ ] **Step 2:** `node --test domain/ui/theme.test.js` → FAIL (module doesn't exist).
- [ ] **Step 3:** Implement `theme.js`, `useTheme.js` and the script.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** Commit `feat(tema): escolher e aplicar o tema claro/escuro`.

### Task 2: Tokens, contrast and the loose-colour guard

**Files:**
- Modify: `styles/00-tokens.css` (tokens on `:root`, both themes; migrate this file)
- Create: `styles/contrast.test.js`, `styles/noLooseColors.test.js`

**Interfaces (Produces):** CSS variables on `:root[data-theme="light"]` (and plain `:root`, which is light) and `:root[data-theme="dark"]`:
- **What already exists keeps its name**, now with a value per theme: `--bg`, `--card` (= panel), `--line`, `--line-strong`, `--ink` (= text), `--muted` (= text-2), `--faint`, `--blue` (= accent), `--blue-2`, `--blue-soft`, `--green`, `--green-soft`, `--yellow` (= warn), `--red` (= bad), `--shadow`, `--radius` (12px).
- **New:**
  - `--panel-solid` (opaque panel, for modals and drawers), `--field` (input background), `--hover` (row background on hover);
  - `--on-accent` (text on accent, #fff in both), `--warn-soft`, `--red-soft`;
  - `--bin` (#2f55e4 in both: kanban boxes);
  - `--code-bg`, `--code-ink`, `--overlay` (modal backdrop);
  - `--shadow-lg`;
  - `--display-track: -0.025em`;
  - `--mono` (already exists, moves to `:root`);
  - `--ease-out` and `--ease-in-out` move to `:root`.
- Tints (backgrounds at 8–15%) can use `color-mix(in srgb, var(--x) N%, transparent)` without a new token.
- `.log-app` keeps only `background: var(--bg); color: var(--ink)` and the layout.
- **`contrast.test.js`:**
  - reads `00-tokens.css`, takes the hex values of the **light** and **dark** blocks, and computes the WCAG contrast (panel = its opaque colour over `--bg`);
  - asserts ≥ 4.5 for: ink/bg, ink/panel, muted/panel, on-accent/blue, and red/panel;
  - asserts ≥ 3 for green/panel and yellow/panel (status text is bold).
- **`noLooseColors.test.js`:**
  - no `.css` file in `styles/` except `00-tokens.css` may contain `#hex` or `rgb(`/`rgba(` with a number;
  - list `PENDING = [...]` of the files not migrated yet, which the test skips;
  - it starts with every file except 00, and Tasks 3–4 empty it;
  - the test also fails if a file in `PENDING` no longer has loose colours (so the list doesn't keep a migrated file).
- [ ] **Step 1:** Write both tests (contrast against the new tokens; loose colours with the full PENDING). Run them → FAIL (00 still has loose colours in `.log-app`, and there are no dark tokens yet).
- [ ] **Step 2:** Rewrite `00-tokens.css` with the tokens for both themes (Global Constraints values) and the buttons in the C style (12px, 1px border, `scale(.97)` at 140ms).
- [ ] **Step 3:** `npm test` → PASS.
- [ ] **Step 4:** Commit `feat(tema): tokens do estilo C para claro e escuro`.

### Task 3: Migrate the shell and the yard (top bar, tools, menus, search, account, site)

**Files:** Modify `styles/01-topbar.css`, `02-tools.css`, `09-clean-screen.css`, `10-dev.css`, `11-search-memory.css`, `12-signature.css`, `15-site.css`, `17-account.css`; remove them from `PENDING`.

**Interfaces:**
- Consumes: Task 2 tokens.
- Produces:
  - every colour via a token;
  - C style: panels with `var(--card)` + `backdrop-filter: blur(8px)`, 1px border, `--radius`, titles with `--display-track`;
  - `.log-code` (codes) becomes a neutral chip: `var(--code-bg)`/`var(--code-ink)`, `--mono`, 10.5–11px.
- [ ] **Step 1:** Remove the 8 files from PENDING → `node --test styles/noLooseColors.test.js` FAIL listing them.
- [ ] **Step 2:** Migrate them.
- [ ] **Step 3:** `npm test && npm run build` → PASS.
- [ ] **Step 4:** Commit `style(tema): barra, ferramentas, menus e pátio no estilo C`.

### Task 4: Migrate cards, modal, drawers and the phone

**Files:** Modify `styles/03-cards.css`, `04-nav-card.css`, `05-drawer.css`, `06-kanban-modal.css`, `07-responsive.css`, `08-hold-timelapse.css`, `13-percent.css`, `14-inventory-groups.css`, `16-cabinet.css`, `19-mobile-app.css`; `PENDING` empty.

**Interfaces:**
- Consumes: Task 2 tokens.
- Produces:
  - kanban boxes in the UI (`.kanban-bin`, slot grids) with `var(--bin)`;
  - stock/status colours with `--green`/`--yellow`/`--red` and their `-soft`;
  - modals and drawers with `--panel-solid` + `--overlay`.
  
  In `19-mobile-app.css`, everything via tokens, including `.log-mobile-overlay` (outside `.log-app`: that's why the tokens live on `:root`).
- [ ] **Step 1:** Empty PENDING → test FAIL listing the 10 files.
- [ ] **Step 2:** Migrate them.
- [ ] **Step 3:** `npm test && npm run build` → PASS (0 loose colours).
- [ ] **Step 4:** Commit `style(tema): cards, janelas e celular no estilo C`.

### Task 5: Theme button and the new animations

**Files:**
- Modify: `ui/shell/TopBar.jsx` (sun/moon button), `ui/mobile/HangarChip.jsx` ("Tema" item), `app/App.jsx` (calls `useTheme` and passes it down), `app/MobileApp.jsx`
- Create: `styles/18-motion.css` (imported after 17 and before 19)

**Interfaces:**
- Consumes: `useTheme()` (Task 1).
- Produces:
  - **TopBar**, both modes (yard and hangar): a `log-icon-btn` button with `Sun` (dark theme shows Sun) / `Moon`, `aria-label="Tema escuro"`/`"Tema claro"`, which calls `theme.toggle`. It receives `theme` as a prop (`{ theme, toggle }`).
  - **HangarChip:** at the end of the list, a separator and the item "Tema: Escuro" / "Tema: Claro" that alternates.
  - **`18-motion.css`:**
    - entrance of `.log-card`, `.log-pop`, `.log-menu` and `.log-m-bubbles-card` with `@starting-style` (scale .96, blur 3px, opacity 0 → normal, 220ms `--ease-out`, `transform-origin` toward the trigger where there is one);
    - `.log-kpi` in a cascade (`animation-delay` 0/40/80/120/160ms);
    - occupancy bars (`.log-bar i`, or the class used by DetailCard/KpiCards) with `scaleX` 0→1 in 600ms;
    - the status selo/badge (`.log-badge`, `.chip` of the cloud) with `pulse` at 2s;
    - theme switch: `.log-app *` only with `transition-property: background-color, color, border-color` at 200ms. Never `all`, and not on inputs while typing (the transition doesn't change on typing, so that's fine).
  - `@media (prefers-reduced-motion: reduce)`: no transform/blur, only opacity 160ms.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test && npm run build` → PASS.
- [ ] **Step 3:** Commit `feat(tema): botão de tema e animações do estilo C`.

### Task 6: Check in the browser (both themes, PC and phone)

- [ ] **Step 1:** After Wel's `git pull`, in the app's built-in browser:
  - PC, light and dark: yard, hangar, a selected kanban, the kanban window, the materials drawer, the cabinet and the account menu;
  - phone (`?celular=1`, mobile preset), light and dark: top bar, bubbles, content sheet, chip and toast.
  
  In each one, look for illegible text, leftover white/grey spots, and kanban boxes that aren't blue.
- [ ] **Step 2:** Reload with dark saved and check there is no light flash.
- [ ] **Step 3:** Fix what shows up (each fix with a commit; contrast through `contrast.test.js`).
- [ ] **Step 4:** Push to `main`.
