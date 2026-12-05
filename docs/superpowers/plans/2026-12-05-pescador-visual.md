# Armário pescador — visual real (portas, bandeja com tampinhas)

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** Trocar o 3D do armário e da caixa pelo das fotos do Wel, mantendo dados, cartão, busca e estações.
**Spec:** `docs/superpowers/specs/2026-12-05-armario-pescador-design.md`, seção "Ajuste do visual".

## Global Constraints
- `PESCADOR`: `w 0.9`, `d 0.45`, `feet 0.08` (rodízios), `boxH 0.06`, `gap 0.012`, `top 0.025`. Os demais valores não mudam.
- ≤ 300 linhas por arquivo. Tema claro e escuro: as cores do 3D são constantes do arquivo, como em `buildCabinet`.
- `userData` do clique: `drawerId` = caixa, `toolId` = caixinha, como antes.

## Review Focus
1. Portas fechadas não podem deixar a caixa de trás pegar o clique: o clique no armário fechado seleciona, sem abrir caixa.
2. Trocar de caixa com as portas abertas não fecha e reabre as portas.

### Task 1: Armário com portas e rodízios; bandeja com espinha
**Files:** Modify `domain/pescador/pescador.js` (medidas) e `scene/hangar/buildPescador.js` e o teste.

- **Produces:**
  - `group.userData.doors = [esquerda, direita]`, cada uma um grupo-pivô na aresta de fora (gira em y);
  - caixa = bandeja (base escura) + espinha central;
  - `box.userData = { drawerId, closedZ, height, rows: { A: zFrente, B: zTrás } }`.
- **Teste:**
  - 2 portas;
  - 10 caixas de baixo para cima;
  - sem caixinhas antes de abrir;
  - um raio vindo da frente com as portas fechadas acerta a porta (`userData.door`) antes de qualquer caixa;
  - altura = `pescadorHeight(10)`.

### Task 2: Abrir — portas, caixa, tampinhas
**Files:** Modify `scene/hangar/pescadorControl.js` e o teste.

- **Produces:** `BOX_OPEN = { slide: 0.42, doorDeg: 105, lidDeg: 110, seconds: 0.26 }`.
  - Abrir: as portas abrem (só se estavam fechadas), a caixa sai, e cada caixinha ganha uma malha com `toolId` e uma tampa transparente com o nome (sprite sobre a tampa), com dobradiça na espinha.
  - `highlight(cellId)`: abre a tampa dessa caixinha e pinta a caixinha; as outras tampas ficam fechadas.
  - Fechar: a caixa volta e as portas fecham.
  - Trocar de caixa: as portas continuam abertas.
- **Teste:**
  - portas a −105°/+105° depois de abrir;
  - trocar de caixa mantém as portas abertas;
  - `highlight("A2")` → a tampa A2 aberta e a B1 fechada;
  - fechar devolve as portas a 0;
  - os testes atuais continuam valendo.

### Task 3: Conferir e publicar
- Fotos no Chromium (PC e celular) com uma caixa aberta e uma caixinha destacada.
- Revisão independente, envio para a `main`, conferência na Vercel.
