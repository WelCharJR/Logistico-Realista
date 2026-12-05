# Indicador online/offline constante — plano

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Palavra de estado da nuvem sempre visível no chip do celular e na barra do PC.
**Architecture:** `syncLabel` ganha `short`/`bar`; `HangarChip` e `CloudStatus` só exibem.
**Tech Stack:** React 18, CSS com tokens, `node --test`.
**Spec:** `docs/superpowers/specs/2026-12-05-indicador-online-design.md`

## Global Constraints
- ≤ 300 linhas por arquivo; camadas app → ui → domain; cores só por token (`noLooseColors`).
- Topo do celular inalterado. Sem nuvem: nada muda.

## Review Focus
1. Nome de hangar longo + "Offline · 12" num celular de 360 px: o chip não pode passar da tela nem empurrar a palavra de estado para fora (a palavra nunca encolhe; o nome sim).
2. PC com janela estreita (regra de `07-responsive.css`): a palavra de estado continua inteira.

---

### Task 1: Textos curtos no `syncLabel`

**Files:** Modify `src/projects/logistica/domain/cloud/syncLabel.js`, `syncLabel.test.js`
**Interfaces:** Produces `syncLabel(...) -> { tone, text, short, bar } | null`

- [ ] **Passo 1: testes que falham:**
  - `synced`: `short: "Online"`, `bar: "Online"`;
  - `saving`: `short: "Enviando…"`, `bar: "Enviando…"`;
  - `offline` com 3: `short: "Offline · 3"`, `bar: "Offline · 3 guardadas"`;
  - `offline` com 1: `bar: "Offline · 1 guardada"`;
  - `offline` com 0: `short: "Offline"`, `bar: "Offline"`;
  - conflito: `short: "Conflito"`, `bar: "Conflito: backup baixado"`.
  
  O `text` atual continua igual.
- [ ] **Passo 2:** rodar o teste: FAIL.
- [ ] **Passo 3:** implementar.
- [ ] **Passo 4:** rodar o teste: PASS.
- [ ] **Passo 5:** commit `feat(nuvem): textos curtos do estado (chip e barra)`.

### Task 2: Chip do celular e barra do PC

**Files:**
- Modify:
  - `ui/mobile/HangarChip.jsx` (palavra `short` depois do ponto);
  - `styles/19-mobile-app.css` (palavra `flex: none` com a cor do tom; nome com `min-width: 0` e reticências; chip até `calc(100vw - 20px - safe-area)`);
  - `ui/shell/CloudStatus.jsx` (recebe `sync`; ponto + `bar`; `title` = `text`);
  - `ui/shell/TopBar.jsx` (passa `cloud.sync`);
  - `styles/17-account.css` (ponto; texto `white-space: nowrap`, sem corte);
  - `styles/07-responsive.css`, se ele esconder ou cortar o texto do status.
- [ ] **Passo 1:** `npm test`: PASS, incluindo arquitetura, `noLooseColors` e contraste.
- [ ] **Passo 2:** conferir no navegador:
  - celular de 360 px com o nome mais longo (H-02) nos estados online e offline (forçar `sync` num build local, ou desligar a rede);
  - PC largo e estreito.
- [ ] **Passo 3:** commit `feat: estado online/offline sempre visível no chip do celular e na barra do PC`.
