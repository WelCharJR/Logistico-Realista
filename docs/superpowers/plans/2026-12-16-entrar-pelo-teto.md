# Entrar pelo teto: plano de implementação

> **Para agentes:** sub-skill obrigatória: superpowers:executing-plans. Os passos usam caixinhas (`- [ ]`).

**Objetivo:** a entrada no hangar e a saída dele passam a ser por cima. O telhado sobe 6 m e some no voo do pátio, em vez de a câmera descer até o portão.

**Arquitetura:** a vista de destino do voo do pátio deixa de ser `entryView` (portão) e passa a ser a nova `roofView`, montada a partir de `overviewFor` do hangar. A saída do hangar (`doorRef.depart`) voa até essa mesma vista. `setRoofOpacity` também levanta o telhado. A troca pátio↔hangar em `useHangarTransition` continua igual.

**Tecnologia:** Three.js e React 18, com testes em `node --test`.

**Desenho:** `docs/superpowers/specs/2026-12-16-entrar-pelo-teto-design.md`

## Regras gerais
- Código em `src/projects/logistica`. Arquivos de produção com no máximo 300 linhas. Comentários e textos em português.
- O voo continua com 900 ms (`SITE_FLIGHT_MS`) e a curva `easeInOut`.
- O telhado sobe `ROOF_LIFT = 6` m com opacidade de 1 a 0 (de 0 a 1 na saída).
- Com prefers-reduced-motion, nada muda (a entrada continua direta).

## Pontos para a revisão
1. Prédio girado (`rotation` ≠ 0): a vista em cima do teto precisa ficar no centro do galpão, e a chegada no hangar não pode dar um giro grande.
2. Prédio com modelo 3D (GLB): no voo aparece a casca em código e o telhado dela sobe. Com a = 1, o telhado volta para y = 0, inclusive se o voo for cortado pela guarda de 5 s.
3. Sair e entrar de novo logo em seguida, ou "Ir até" outro hangar pela busca (sai e entra): o telhado não pode ficar suspenso no ar.
4. Celular em pé: a vista padrão do hangar é 1,6× mais longe (`overview` do cameraRig). A chegada pode afastar um pouco em vez de descer. Isso é aceito, mas sem pulo de câmera.
5. Hangar sem portões: antes ele usava a porta de pessoal; agora o teto vale para qualquer hangar.

---

### Tarefa 1: vista em cima do teto e voo de entrada

**Arquivos:** modificar `scene/site/flyIn.js` e `scene/site/flyIn.test.js`.

**Interfaces:**
- Produz `roofView(building, angle) -> { x, z, angle, radius }`, em coordenadas do pátio.
  - x, z: `toWorld(building, overviewFor(hall))` do centro da vista padrão, com `hall = { width, depth, height }` do prédio.
  - angle: o mesmo `angle` recebido, que é o ângulo atual da câmera do pátio.
  - radius: `overviewFor(hall).radius * ROOF_VIEW_FACTOR`, exportando `ROOF_VIEW_FACTOR = 1.25`.
- `flyIn(stage, layer, building, { onDone })` passa a voar até `roofView(building, stage.controls.angle)`.
- `entryView` e `ENTRY_RADIUS` saem, porque ninguém mais usa depois da tarefa 3. `entryPoint` em `domain/factory/pose.js` fica.

- [ ] **Passo 1: testes que falham.** Trocar os testes de `entryView` e de `flyIn` por estes:
  - `"roofView: centro da vista padrão do hangar, mesmo ângulo, um pouco mais longe"`. Para o `hangar` do teste (60×44, sem rotação), `v.angle === 2` quando o ângulo recebido é 2. `v.radius` fica perto de `overviewFor({width:60,depth:44,height:hangar.height}).radius * 1.25`. `v.x` e `v.z` ficam iguais ao `x` e `z` de `overviewFor`.
  - `"roofView: prédio girado leva o centro junto"`. Com `{ ...hangar, x: 100, z: 50, rotation: 90 }`, `v.x` e `v.z` batem com `toWorld(b, overview)`.
  - `"flyIn: 900 ms até em cima do teto, sem girar, telhado de 1 a 0"`. Igual ao teste atual, mas no fim `controls.radius` fica perto de `roofView(hangar, 0.63).radius`, `controls.angle` fica perto de 0.63 e `done.radius` é igual a esse raio.
- [ ] **Passo 2:** rodar `node --test src/projects/logistica/scene/site/flyIn.test.js`. Esperado: FALHA, porque `roofView` ainda não é exportado.
- [ ] **Passo 3:** implementar em `flyIn.js`, importando `overviewFor` de `../hangar/createStage.js` e `toWorld` de `../../domain/factory/pose.js`. Atualizar o comentário do topo.
- [ ] **Passo 4:** rodar de novo. Esperado: PASSA.
- [ ] **Passo 5:** commit "Entrada pelo teto: voo do pátio até em cima do hangar".

### Tarefa 2: telhado sobe e some

**Arquivos:** modificar `scene/site/siteShells.js` e `scene/site/flyIn.js`. Criar o teste junto do helper.

**Interfaces:**
- Produz `roofLift(opacity) -> metros` e `ROOF_LIFT = 6`, exportados de `scene/site/flyIn.js` (puro). Fórmula: `(1 - clamp(a, 0, 1)) * ROOF_LIFT`.
- `applyRoof(id)` em `siteShells.js` passa a fazer `roof.position.y = roofLift(a)`. Com a = 1, y volta a 0.

- [ ] **Passo 1: teste que falha** em `flyIn.test.js`: `"roofLift: 0 m com o telhado inteiro, 6 m sumido, 3 m na metade"`, além de `roofLift(1.5) === 0` e `roofLift(-1) === 6`.
- [ ] **Passo 2:** rodar. Esperado: FALHA, porque falta o export.
- [ ] **Passo 3:** implementar `roofLift` e usar em `applyRoof`.
- [ ] **Passo 4:** rodar `node --test src/projects/logistica/scene/site`. Esperado: PASSA.
- [ ] **Passo 5:** commit "Entrada pelo teto: telhado sobe enquanto some".

### Tarefa 3: saída subindo pelo teto

**Arquivos:** modificar `scene/hangar/useHangarScene.js` (o `doorRef.depart`) e os comentários de `app/useHangarTransition.js` que falam em portão.

**Interfaces:**
- Consome `roofView` da tarefa 1.
- `depart(onDone)` faz `world = roofView(b, viewToWorld(b, rig.view()).angle)` e depois `rig.depart(viewToLocal(b, world), () => onDone(world))`.

- [ ] **Passo 1:** não há teste de unidade, porque o hook da cena não é testado no repositório. A verificação fica no passo 3, no navegador.
- [ ] **Passo 2:** implementar. Atualizar os comentários ("portão" vira "em cima do teto").
- [ ] **Passo 3:** no navegador (dev-local, modo local), entrar e sair de H-01 e de um prédio girado:
  - o telhado sobe e some na entrada;
  - a câmera não desce até o portão;
  - na saída o telhado desce e reaparece;
  - nenhum erro no console;
  - com "reduzir movimento" a troca é direta.
- [ ] **Passo 4:** suíte completa, `npx.cmd eslint .` e `npm.cmd run build`. Esperado: tudo verde, a não ser o `baixar-recursos`, que é instável.
- [ ] **Passo 5:** commit "Entrada pelo teto: saída sobe pelo teto".
