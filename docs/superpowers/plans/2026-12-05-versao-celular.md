# Versão própria para celular — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On a phone, the app opens a dedicated screen: straight into hangar H-02, full-screen scene with Sims-style camera, bubbles on the touched object, a content sheet, the route, Sims-style move, create and delete, and drawing areas and paths. The PC stays as it was.

**Architecture:**
- `App.jsx` picks `MobileApp` (when `isMobileDevice`) or the current flow.
- `MobileApp` uses the same store (`useLayoutStore`), cloud, search (`useMaterialSearch`), route (`useHangarNav`), actions and drawing hooks, and the same 3D stage (`useHangarScene`).
- `useHangarScene` gains `touch: true`: it swaps `attachPointerInput` (mouse) for `attachTouchInput` (new). The camera rig gains pan and tilt.
- Pure logic (gestures, device and starting hangar, bubbles, removing and creating items, move of a new item) lives in `domain/mobile/` and `domain/hangar/` with tests.
- The phone layer from the previous attempt leaves the PC code.

**Tech Stack:** React 18, Three.js 0.187, Vite 5, `node --test`, lucide-react.

**Spec:** `docs/superpowers/specs/2026-12-05-versao-celular-design.md`

Paths are relative to `src/projects/logistica/` unless they start with `src/` or `docs/`.

## Global Constraints

- **The PC is identical**, with the same URL. At the end, `git diff cb963c8 -- app/HangarScreen.jsx ui/shell/TopBar.jsx styles/07-responsive.css` shows only the comment line in 07 (the stacked yard layout stays).
- **Mobile when:** `matchMedia("(max-width: 820px) and (pointer: coarse)")`, or `?celular=1` (forces phone) / `?celular=0` (forces PC).
- **Initial hangar:** `"H-02"` if it exists and is a hangar; otherwise the first hangar whose name contains "Estrutura" (case-insensitive); otherwise the first hangar.
- **No yard on the phone.** The phone does not edit the factory plan or the hangar size.
- **Top bar:** only the search box and **Ver | Editar**. Copy, verbatim from the spec: "Ver conteúdo", "Ver ferramentas", "Ir até", "Mover", "Editar", "Apagar", "Desfazer ponto", "Concluir", "Cancelar", "Kanban", "Gaveteiro", "Área", "Caminho".
- **Camera:**
  - 1 finger = pan;
  - pinch = zoom;
  - two fingers twisting = rotate;
  - two fingers moving up or down together = tilt, from "quase de cima" down to ~30° above the ground;
  - the target is clamped inside the hangar.
  
  Dragging only moves an item while **Mover** is active.
- **Edits:** everything that edits appears only in Editar and with `canEdit` (cloud). Writes go through the guarded `setLayout`. Move: one write on ✓. Delete: confirm `"Apagar <nome>?"`, and Ctrl+Z / undo reverts it.
- **Code limits:** layers app → ui → scene → domain, ≤300 lines per production file (`architecture.test.js`).
- **Mobile-native rules:** inputs ≥16px, `:active`, safe areas, `-webkit-tap-highlight-color` already global, `touch-action: none` only on the canvas and the drag handles.
- **Phone CSS** in `styles/19-mobile-app.css`, all under `.log-mobile` (root of MobileApp), so it doesn't touch the PC or the yard.
- **Tests:** `npm test` (node --test) green, and `npm run build` OK on every task.

## Review Focus

1. **Tap vs. drag:** a tap that wanders a few pixels must count as a tap (bubbles, drawing point); a 1-finger drag must never select or add a point. → test in Task 1 (`classifyTouch`).
2. **The second finger lands while the first is already panning (or moving an item):** it switches to zoom/rotate without jumping. A move in progress doesn't take the item along with the second finger. → test in Task 1 (`twoFinger` with the first frame) + a step in Task 2.
3. **An item created via + and then cancelled with ✕** disappears without leaving a ghost; **deleting what's open in the content sheet** closes the sheet. → test in Task 1 (`createdCancel`) + steps in Tasks 5 and 7.
4. **Search pointing to another hangar** opens that hangar and selects the box when the scene is ready, not before (focusRef is still empty on the first render). → step in Task 6.
5. **A visitor (not an editor) tapping Editar** gets the login, not edit mode. A remote change with the sheet open doesn't break anything. → step in Task 4.

---

### Task 1: Pure mobile logic (domain)

**Files:**
- Create:
  - `domain/mobile/device.js` + `device.test.js`
  - `domain/mobile/gestures.js` + `gestures.test.js`
  - `domain/mobile/bubbles.js` + `bubbles.test.js`
  - `domain/hangar/items.js` + `items.test.js`
- Modify: `domain/hangar/tapMove.js` (+ tests in `tapMove.test.js`)

**Interfaces (Produces):**
- `isMobileDevice({ coarseNarrow: boolean, search: string }) -> boolean`. `?celular=1` → true, `?celular=0` → false, otherwise `coarseNarrow`.
- `startHangarId(factory) -> string`, following the Global Constraints rule. It uses `hangarsOf` from `../factory/buildingTypes.js`.
- `TOUCH = { tap: 10, tapMs: 350 }` and `classifyTouch({ dx, dy, ms }) -> "tap" | "drag"`. It is a tap when `hypot ≤ TOUCH.tap` and `ms ≤ TOUCH.tapMs`.
- `PAN = { factor: 1.1 }` and `panDelta(dxPx, dyPx, angle, radius, viewportH) -> { dx, dz }` (world): "the ground follows the finger", with magnitude `hypot(dxPx, dyPx) * radius * PAN.factor / viewportH`.
  - The camera sits at `target + (sin a, cos a)·r`. Dragging the finger up (`dyPx < 0`) brings the target toward the camera (+(sin a, cos a)).
  - Dragging it right (`dxPx > 0`) takes the target to the left on screen (−(cos a, −sin a)).
  - The tests below fix the signs.
- `twoFinger(prev: [p, q], next: [p, q]) -> { zoom, rotate, tilt, pan: {x, y} }`:
  - `zoom` = prevDist / nextDist (>1 shrinks the radius… multiply `radius` by `zoom`);
  - `rotate` = the change in the p→q angle (rad);
  - `pan` = centroid delta (px);
  - `tilt` = the vertical centroid delta (px) **only when** the two fingers moved vertically in the same direction (both dy > 2px with the same sign) and `|zoom − 1| < 0.02` and `|rotate| < 0.03`. In that case `pan` is `{0, 0}`. Otherwise `tilt` is 0.
- `clampTarget({ x, z }, bounds) -> { x, z }`: clamps inside `{ minX, maxX, minZ, maxZ }`.
- `TILT = { min: 0.58, max: 6 }` (height/distance ratio: ~30° to ~80°). `clampTilt(t) -> number`.
- `actionsFor(kind, editing) -> string[]`:
  - kanban: `["Ver conteúdo","Ir até"]` + editing `["Mover","Apagar"]`;
  - cabinet: `["Ver ferramentas"]` + editing `["Mover","Apagar"]`;
  - area: `["Ir até"]` + editing `["Editar","Apagar"]`;
  - path: editing only `["Editar","Apagar"]`;
  - anything else: `[]`.
- `bubbleAt(anchor: {x,y}, size: {w,h}, viewport: {w,h,top,bottom}) -> {x, y, below: boolean}`. It places the bubble above the anchor (12px gap), centred horizontally and clamped inside `[8, w−8]`. If it doesn't fit below `top` (the top bar), it goes below the anchor (`below: true`). It doesn't go past `bottom`.
- `removeItem(layout, id) -> layout`: removes it from kanbans, cabinets, areas or paths. It returns the same object if nothing is found.
- `addKanbanAt(layout, { x, z }) -> { layout, id }`: generic name `"Novo kanban"`, id `"K-" + last 4 digits of Date.now()` (the same pattern as `useHangarActions.addKanban`), `slots: emptySlots()`, rotation 0. `addCabinetAt` uses `edits.addCabinet(layout, "")` from `../tools/cabinetEdits.js` and places it at `{x, z}`.
- `tapMove.js`: `startMove(layout, id, { isNew = false } = {})` keeps `isNew` in the state; `dragTo(state, point, layout)` = `placeAt` (alias for drag, same alignment); `createdCancel(layout, state) -> layout` = `removeItem` when `state.isNew`, otherwise the same layout.

- [ ] **Step 1: Write the failing tests** (one file per module) with these cases:
  - `isMobileDevice({coarseNarrow:false, search:"?celular=1"})` → true; `({coarseNarrow:true, search:"?celular=0"})` → false; `({coarseNarrow:true, search:""})` → true.
  - `startHangarId` with H-01 + H-02 → `"H-02"`; without H-02 but with `{id:"H-07", name:"Estrutura ST"}` → `"H-07"`; with neither → the first hangar; H-02 as a non-hangar building → falls into the next rule.
  - `classifyTouch({dx:6,dy:5,ms:200})` → `"tap"`; `({dx:30,dy:0,ms:100})` → `"drag"`; `({dx:2,dy:2,ms:900})` → `"drag"`.
  - `panDelta(0,-100,0,10,1000).dz > 0`; `panDelta(100,0,0,10,1000).dx < 0`; magnitude: `Math.hypot(...)` of `panDelta(0,-100,0,10,1000)` ≈ `1.1`.
  - `twoFinger`: pinch from 200px to 100px → `zoom === 2`; a 90° twist → `rotate ≈ ±π/2`; both fingers going up 20px together → `tilt === -20` and `pan` zero; the first frame with `prev === next` → everything neutral (zoom 1, rotate 0, tilt 0, pan 0).
  - `clampTarget({x:99,z:-99}, {minX:-30,maxX:30,minZ:-22,maxZ:22})` → `{x:30,z:-22}`; `clampTilt(10)` → 6; `clampTilt(0.1)` → 0.58.
  - `actionsFor("kanban", false)` → `["Ver conteúdo","Ir até"]`; `("kanban", true)` → `[..., "Mover","Apagar"]`; `("path", false)` → `[]`.
  - `bubbleAt({x:5,y:300},{w:200,h:50},{w:375,h:812,top:70,bottom:812})` → `x === 8` (left edge clamped), `below === false`; anchor at `y:90` → `below === true`.
  - `removeItem` removes a kanban, an area and a path; an unknown id → the same object. `addKanbanAt(layout,{x:3,z:4})` → a new kanban at (3, 4) named "Novo kanban" with all its boxes.
  - `createdCancel` with `isNew` → the item disappears; without `isNew` → the same layout.
- [ ] **Step 2:** `node --test domain/mobile domain/hangar/items.test.js domain/hangar/tapMove.test.js`. Expected: FAIL (modules don't exist).
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** Same command. Expected: PASS. Then `npm test`: everything green.
- [ ] **Step 5:** Commit `feat(celular): lógica pura da versão celular (gestos, hangar inicial, bolhas, criar/apagar)`.

### Task 2: Scene — touch camera, tap and drag of the item

**Files:**
- Create: `scene/hangar/touchInput.js`
- Modify: `scene/hangar/cameraRig.js` (tilt + pan), `scene/hangar/useHangarScene.js` (option `touch`, `screenOfRef`)

**Interfaces:**
- Consumes: Task 1 (`classifyTouch`, `panDelta`, `twoFinger`, `clampTarget`, `clampTilt`, `TILT`); `stage`, `rig`, `picking` (`pickableRacks`, `snapPoint`, `showGhost`, `preview`).
- Produces:
  - `cameraRig`:
    - `controls.tilt`, default `0.9` (PC identical: `y = target.y + radius * tilt`);
    - `rig.pan(dx, dz, bounds)` moves `target` and `targetGoal` and clamps them with `clampTarget`;
    - `rig.tiltBy(deltaPx)` → `controls.tilt = clampTilt(tilt * (1 + deltaPx * 0.01))` (fingers going up = more from above). Both stop the flight (`stopFlight`).
  - `attachTouchInput(stage, { rig, picking, drawer }, deps) -> detach`, used **instead of** `attachPointerInput` when `useHangarScene({ touch: true })`. It reads:
    - `deps.touchRef.current = { mode: "camera" | "move" | "draw" | "preset", onTap(hit), onDragItem(point), onDragEnd() }`
    - `hit = { id, kind, slotId?, drawerId?, toolId? } | { floor: { x, z } }`, using the same "walk up to `userData.id`" as `pointerInput.onDown`.
  - Behaviour:
    - **1 finger, mode camera / draw / preset:** a drag = `rig.pan(panDelta(...))`; a tap (`classifyTouch`) = `onTap(hit)`. In draw mode the tap on the floor goes as `{ floor: snapPoint(...) }`, and the app adds the point.
    - **1 finger, mode move:** if the finger lands on the item being moved, the drag calls `onDragItem(floorPoint)` and on release `onDragEnd()`; if it lands outside, it pans.
    - **2 fingers:** `twoFinger` every move → `radiusGoal *= zoom` (with `clampRadius`), `angleGoal += rotate`, `rig.tiltBy(tilt)`, `rig.pan(panDelta(pan))`. The second finger landing cancels the item drag in progress (without moving it: `onDragEnd` is not called; the item stays where it was in the last valid frame).
    - Momentum on release: the same `trackVelocity`/`releaseGoal` from `orbitMomentum.js` for the rotation.
  - `refs.screenOfRef.current = (id) -> { x, y, visible } | null`: projects the top of the object (kanban/cabinet mesh, or the centre of the area/path at y=0) to px in the canvas.
- [ ] **Step 1:** In `cameraRig.js`, add `tilt`, `pan` and `tiltBy`. `npm test` — PC unchanged (the default tilt of 0.9 reproduces the current height).
- [ ] **Step 2:** Implement `touchInput.js` and the `touch` option in `useHangarScene.js` (keep each file ≤300 lines; if `useHangarScene` goes past, move the input choice and `screenOfRef` into a small `scene/hangar/inputSetup.js`).
- [ ] **Step 3:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 4:** Commit `feat(celular): câmera de toque estilo Sims e toque/arrasto na cena`.

### Task 3: The PC goes back to being PC (remove the old phone layer)

**Files:**
- Delete:
  - `app/useMobileHangar.js`, `app/MobileHangar.jsx`
  - `ui/mobile/MoreMenu.jsx`
  - `styles/18-mobile.css`, `styles/mobileScope.test.js`
  - `app/useIsPhone.js`
- Modify:
  - `app/HangarScreen.jsx` (remove mobile, move, `log-phone`, `phone`; keep `HangarCards` without `phone`, or bring the block back inline if that's simpler)
  - `app/HangarCards.jsx` (remove the `phone` prop)
  - `ui/shell/TopBar.jsx` (remove the `phone` branch, `ModeSwitch`, `MoreMenu`)
  - `scene/hangar/pointerInput.js` (remove `tapMoveRef` and `phoneRef`, back to the mouse/finger behaviour from before the plan)
  - `styles/index.css` (remove the 18 import)
- Keep: `domain/mobile/*`, `domain/hangar/tapMove.js`, `scene/core/viewInset.js`, `scene/hangar/tapMovePreview.js`, `ui/mobile/MobileSheet.jsx`, `ModeSwitch.jsx`, `RoutePill.jsx` (MoveBar leaves in Task 7), `app/useTapMove.js` (it moves to the mobile screen).
- [ ] **Step 1:** Remove it. In `useHangarScene`, keep `insetFnRef`/`insetRef`/`movePreviewRef`/`cameraAngleRef` (optional; the mobile screen uses them).
- [ ] **Step 2:** `git diff cb963c8 -- src/projects/logistica/app/HangarScreen.jsx src/projects/logistica/ui/shell/TopBar.jsx src/projects/logistica/styles/07-responsive.css src/projects/logistica/scene/hangar/pointerInput.js`. Expected: TopBar and pointerInput unchanged; HangarScreen differs only in the `HangarCards`/`navCard` extraction (same props); 07 only in the comment.
- [ ] **Step 3:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 4:** Commit `refactor(celular): tela do PC sem a camada de celular antiga`.

### Task 4: MobileApp — opens in H-02, top bar, chip, toast and login

**Files:**
- Create:
  - `app/MobileApp.jsx` (store, cloud, initial hangar, chip, toast)
  - `app/MobileHangarScreen.jsx` (keyed by hangar)
  - `app/useMobileScene.js` (scene refs + `useHangarScene({ touch: true, ... })`)
  - `ui/mobile/MobileTop.jsx` (search + Ver|Editar)
  - `ui/mobile/HangarChip.jsx`
  - `ui/mobile/Toast.jsx`
  - `styles/19-mobile-app.css`
- Modify: `app/App.jsx` (branch), `styles/index.css` (import 19)

**Interfaces:**
- Consumes: `isMobileDevice`, `startHangarId` (Task 1); `useHangarScene` with `touch: true` (Task 2); `SearchBox` (`ui/shell/SearchBox.jsx`); `ModeSwitch`; the `cloud` object from `App.jsx` (`{ status, readOnly, account, confirmShared }`).
- Produces:
  - `App.jsx` computes `const mobile = useState(() => isMobileDevice({ coarseNarrow: matchMedia("(max-width: 820px) and (pointer: coarse)").matches, search: location.search }))[0]`. If true, it renders `<MobileApp store notice setNotice cloud devToggle={null} />` and nothing from the yard or the PC.
  - `MobileApp`:
    - on mount, `store.openHangar(startHangarId(store.factory))`;
    - renders `<MobileHangarScreen key={store.activeId} .../>` + `HangarChip`;
    - the chip shows `"<id> <nome> ▾"` and opens a list of the hangars (`hangarsOf`), where tapping one calls `store.openHangar(id)`;
    - `Toast` shows `notice` for 2.5s.
  - `MobileHangarScreen` (≤300 lines; split hooks into `app/useMobile*.js` if needed): the `.log-mobile` root, the full-screen canvas, `MobileTop` at the top.
    - **Ver | Editar:** when `cloud?.readOnly` and the person taps Editar, it doesn't switch; it opens a small sheet with `cloud.account` (login) and the text "Entre com um e-mail de editor para editar." With no cloud (local), Editar works.
  - CSS: everything under `.log-mobile`.
    - `.log-mobile` = `position: fixed; inset: 0; overflow: hidden`.
    - The top bar has padding `env(safe-area-inset-top)`, a 44px search box and a 16px font.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 3:** Built-in browser, mobile preset, `http://localhost:5173/?celular=1`:
  - it opens in H-02 with the scene filling the screen and only search + Ver|Editar at the top;
  - the chip lists the hangars and switches;
  - with `?celular=0` (or no parameter on the PC) → the yard as it is today.
  
  Signed out: Editar shows the login.
- [ ] **Step 4:** Commit `feat(celular): app de celular abre no H-02 com busca, Ver|Editar e troca de hangar`.

### Task 5: Bubbles, content sheet and delete

**Files:**
- Create:
  - `ui/mobile/ActionBubbles.jsx`
  - `app/useMobileSelection.js` (selection, sheet, bubble actions)
- Modify: `app/MobileHangarScreen.jsx`

**Interfaces:**
- Consumes: `actionsFor`, `bubbleAt`, `removeItem` (Task 1); `refs.screenOfRef` (Task 2); `MobileSheet` (snap low/mid/full; here it opens at `"mid"`, and dragging below `low` closes it → `onSnap("closed")` is new in MobileSheet: when the release velocity goes down from `low`, it calls `onSnap("closed")`); `DetailCard`, `TrackCard`, `CabinetCard`, `KanbanModal` (existing props); `useCabinet`, `useHangarActions`, `useDrawingTools` (existing hooks, same params as in `HangarScreen`).
- Produces:
  - `touchRef.onTap(hit)` in mode camera:
    - an object → `setSelected(id)` and bubbles over it;
    - a box (`slotId`) of an already-selected kanban → opens the content of that box;
    - a drawer of an open cabinet → `cab.onOpenDrawerRef`;
    - the floor → clears the selection and closes the bubbles.
  - `<ActionBubbles anchorRef={screenOfRef} id actions onAction />`: position via `requestAnimationFrame` (writes `style.transform` directly, without re-rendering React); each button is ≥44px tall.
  - Actions:
    - "Ver conteúdo" → sheet (mid) with `DetailCard` + `TrackCard` of the kanban; tapping a box in TrackCard → `KanbanModal` as today;
    - "Ver ferramentas" → sheet with `CabinetCard`;
    - "Editar" (area/path) → sheet with `DetailCard`;
    - "Apagar" → `window.confirm("Apagar " + nome + "?")` → `setLayout(l => removeItem(l, id))` + `setSelected(null)` + closes the sheet if it was showing that item.
  - The sheet sets the inset (`insetFnRef`) so the camera centres above it.
- [ ] **Step 1:** Sheet that closes — RED, then GREEN.
  - The rule: `snapSheet` returns `"closed"` when the nearest level is `low` and (`velocity <= -SHEET.flick` or `heightPx < heights.low * 0.75`).
  - Tests in `domain/mobile/sheet.test.js`: `snapSheet(h800, 100, -0.8)` → `"closed"`; `snapSheet(h800, 60, 0)` → `"closed"`; `snapSheet(h800, 130, 0)` → `"low"`.
  - The old case `snapSheet(h800, 130, -SHEET.flick) → "low"` becomes `"closed"` (ledger Ruling: the sheet is now only on the phone, where pulling down closes it).
  - In `MobileSheet`, `onSnap("closed")` passes it to the screen, which closes the content.
- [ ] **Step 2:** Implement the rest.
- [ ] **Step 3:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 4:** Browser (mobile, `?celular=1`):
  - tapping a kanban → bubbles next to it; "Ver conteúdo" → sheet with the boxes, and the kanban stays visible above;
  - Apagar (Editar) → confirmation → it disappears, and undo brings it back (if undo has no button on the phone, check through the state);
  - tapping the floor closes the bubbles.
- [ ] **Step 5:** Commit `feat(celular): bolhas de ação, folha de conteúdo e apagar`.

### Task 6: Search and route

**Files:**
- Create: `app/useMobileRoute.js`
- Modify: `app/MobileHangarScreen.jsx`, `app/MobileApp.jsx`

**Interfaces:**
- Consumes: `useMaterialSearch` (with `onOtherHangar`), `useHangarNav` (`onArrive`), `RoutePill`, `MobileSheet`.
- Produces:
  - **Search:** picking a result → `pickResult` as on the PC (camera on the box) + bubbles on the kanban.
  - **Another hangar:** `MobileApp` keeps `pickRef.current = pick` and calls `store.openHangar(pick.buildingId)`. In the new hangar's screen, `useMaterialSearch` receives `arriveRef = { current: {} }`, and `MobileHangarScreen` calls `arriveRef.current.onArrive?.()` once, **after the first frame with the scene ready** (when `focusRef` is no longer the empty function: check it in an effect + `requestAnimationFrame`).
  - **"Ir até":** `openNav(id)` for an area, or `setDestId`/`openNav()` for a kanban (the existing hook ranks by the search); then `startWalk()` straight away. While walking: the content sheet is closed and the `RoutePill` (inset 96) shows. Tapping the pill → the sheet with the `NavCard`; ✕ → stop. `onArrive` → opens "Ver conteúdo" of the destination.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 3:** Browser:
  - search for a material in H-02 → camera on the box with bubbles;
  - a material from another hangar → switches hangar and selects it;
  - Ir até → label → arrival opens the content.
- [ ] **Step 4:** Commit `feat(celular): busca e rota no celular`.

### Task 7: Sims-style move and creating via +

**Files:**
- Create:
  - `ui/mobile/MoveControls.jsx` (⟲ ✓ ✕ floating next to the item)
  - `ui/mobile/AddButton.jsx` (+ with Kanban, Gaveteiro, Área, Caminho)
- Modify:
  - `app/useTapMove.js` (receives drag from the scene; `start(id, { isNew })`; ✕ of a new item → `createdCancel`)
  - `app/MobileHangarScreen.jsx`
- Delete: `ui/mobile/MoveBar.jsx`

**Interfaces:**
- Consumes: Task 1 (`startMove` with `isNew`, `dragTo`, `rotateMove`, `canConfirm`, `commitMove`, `createdCancel`, `addKanbanAt`, `addCabinetAt`); Task 2 (`touchRef` mode `"move"`, `onDragItem`, `onDragEnd`; `movePreviewRef`); `screenOfRef` for placing the controls.
- Produces:
  - "Mover" → `move.start(id)` and `touchRef.mode = "move"`; the item rises (`tapMovePreview.show` already lifts it with the dragFx; add `position.y += 0.15` while moving and restore it in `clear`).
  - `onDragItem(p)` → `dragTo` + preview.
  - `MoveControls` (anchored to the item):
    - ⟲ → `rotateMove`;
    - ✓ (`disabled` when it can't confirm, and the text "Não cabe aqui" when there's a `problem`) → `confirm`;
    - ✕ → `cancel`; for a new item it is `setLayout(l => createdCancel(l, state))`.
  - "+" (only in Editar):
    - **Kanban** → `addKanbanAt(layout, rig target)` → `move.start(id, { isNew: true })`;
    - **Gaveteiro** → `addCabinetAt` → the same;
    - **Área** / **Caminho** → Task 8.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 3:** Browser:
  - Editar → tap a kanban → Mover → drag the item (it follows and aligns), ⟲ rotates, on top of another it turns red and ✓ is off, ✓ saves;
  - + Kanban → appears in the middle already in move → ✕ removes it;
  - switching to Ver mid-move cancels.
- [ ] **Step 4:** Commit `feat(celular): mover arrastando com o dedo e criar pelo +`.

### Task 8: Draw areas and paths

**Files:**
- Create: `ui/mobile/DrawBar.jsx` (Desfazer ponto, Concluir, Cancelar, + path type), `app/useMobileDraw.js`
- Modify: `app/MobileHangarScreen.jsx`

**Interfaces:**
- Consumes: `useDrawingTools` (`chooseTool`, `choosePathType`, `finishDrawing`, `cancelDrawing`, `draftRef`, `setDraft`, `areaPreset`, `setAreaPreset`, `presetRef`, `rotatePreset`, `clearPreviewRef`); `AreaPresetCard` (inside the sheet); `picking.preview.refresh` and `showGhost` (via a scene ref: `refs.drawRef.current = { addPoint(p), ghostAt(p) }`, which the scene sets with the same calls `pointerInput.onDown` makes for area/path/preset).
- Produces:
  - **+ Área** → sheet with `AreaPresetCard`.
    - Choosing a preset → mode `"preset"`: every frame `drawRef.ghostAt(rig target)`, and the bar shows ⟲ (`rotatePreset`), ✓ (`presetRef.current.onPlace(ghost)`) and ✕.
    - "Área livre" (the existing free option, if there is one; otherwise a "Desenhar livre" button) → mode `"draw"` with tool `"area"`.
  - **+ Caminho** → mode `"draw"` with tool `"path"`.
  - In draw mode a tap on the floor → `drawRef.addPoint(snapped)`.
  - `DrawBar`:
    - "Desfazer ponto" (removes the last point and refreshes the preview);
    - "Concluir" (`finishDrawing`; disabled with < 3 points in an area or < 2 in a path);
    - "Cancelar" (`cancelDrawing`);
    - in a path, the type (pessoas | empilhadeira).
  - On finishing or cancelling → mode `"camera"`.
- [ ] **Step 1:** Implement.
- [ ] **Step 2:** `npm test && npm run build`. Expected: PASS.
- [ ] **Step 3:** Browser:
  - + Caminho → tap 3 points (dragging between them doesn't add a point), Desfazer ponto removes the last one, Concluir creates the path;
  - + Área → preset → position it by panning → ✓ places it;
  - an area → bubble Editar → sheet with the adjustments.
- [ ] **Step 4:** Commit `feat(celular): desenhar áreas e caminhos no celular`.

### Task 9: Final check

- [ ] **Step 1:** `npm test` (tap: `fail 0`) and `npm run build`.
- [ ] **Step 2:** Built-in browser on desktop (no parameter): the yard and the hangar identical to before; `git diff cb963c8` of TopBar/pointerInput is empty.
- [ ] **Step 3:** Push to `main` and ask Wel to test on his phone (`npm run dev -- --host`):
  - pan, pinch, twist and tilt;
  - bubbles;
  - content;
  - route;
  - mover arrastando;
  - + Kanban;
  - desenhar caminho;
  - login when tapping Editar while signed out;
  - nothing under the notch.
