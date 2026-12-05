# Logistico no celular — cena cheia, folha e "mover por toque"

Data: 2026-12-04 · Aprovação: pendente (Wel)

## Por quê

O Wel abriu o app no celular e não dá para usar no dia a dia. Quem abre o app no celular está andando pelo hangar e faz duas coisas:

1. **Acha as coisas.** Busca um material ou ferramenta e é levado até o kanban ou a gaveta. Hoje os cards empilhados cobrem a cena e "não dá para ver aonde ele está te indicando".
2. **Corrige o que mudou.** Ele vê que um **móvel inteiro** (estante/kanban ou gaveteiro) mudou de lugar no chão e quer corrigir a posição na hora, pelo celular.

O usuário alterna entre os dois com um seletor visível **Ver / Editar** (é o modo visualização que já existe, `viewOnly`). Quem não é editor da nuvem fica sempre em Ver, como hoje.

## Metas

- Celular (largura ≤ 820px, o breakpoint que já existe): a cena 3D ocupa a tela toda. As informações ficam numa **folha que se puxa de baixo** e mostra só o resumo quando está baixa.
- **Navegação:** ao pedir a rota, a folha encolhe sozinha para uma **etiqueta** pequena com a próxima instrução e a distância. Ao chegar, a folha sobe com o conteúdo do kanban ou da gaveta.
- **O destino nunca fica escondido:** a câmera enquadra o alvo na área visível, acima da folha.
- **Mover por toque (modo Editar):** selecionar o móvel, tocar em "Mover" e depois tocar no chão onde ele está agora. Em seguida há botões grandes para girar 90°, empurrar um passo com as setas, "Pronto" e "Cancelar".

## Fora do escopo (por enquanto)

- A tela do pátio (fica para depois, no mesmo padrão).
- Desenhar áreas e caminhos pelo celular. As ferramentas de desenho somem no celular.
- GPS real e bússola. A "minha posição" continua simulada, como hoje.
- Mover itens entre caixas ou gavetas por um fluxo novo. As edições de conteúdo que já existem continuam disponíveis.

## O que não pode acontecer

- Mudar qualquer coisa no PC (acima de 820px). O desktop fica idêntico.
- Editar sem querer em Ver. No modo Ver, nenhum toque move ou altera nada.
- A folha brigar com os gestos da cena: arrastar a folha não gira a câmera, e girar a câmera não puxa a folha.

## Abordagens consideradas

1. **Reaproveitar os cards dentro de uma folha só — escolhida.** No celular, os mesmos componentes (DetailCard, TrackCard, CabinetCard, ListCard, NavCard) são renderizados dentro de um componente de folha, e a cena fica em tela cheia. Uma funcionalidade só, nos dois tamanhos de tela.
2. **Tela própria para celular** com cards simplificados. Descartada: cria duas interfaces para manter.
3. **Biblioteca de folha pronta (Vaul).** Descartada: é feita para janelas modais e briga com o canvas por baixo. A folha própria é pequena e usa pointer events, como a cena.

O Wel aprovou a direção "A + B" dos esboços: cena cheia com folha, que encolhe para uma etiqueta durante a rota. A abordagem 1 é decisão do Claude.

## Como fica

### Tela (celular, modo Ver)

```
┌───────────────────────────┐
│ [🔍 buscar…    ] [Ver|Editar] [⋯] │  ← barra do topo enxuta, respeita o notch
│                           │
│        cena 3D cheia      │
│                           │
│╭─────────────────────────╮│
││  ───  (alça)            ││  ← folha baixa: resumo do selecionado
││  Kanban K-12 · Corr. B  ││     ou "Lista · 12 kanbans" sem seleção
│╰─────────────────────────╯│
└───────────────────────────┘
```

- **Barra do topo no celular:** busca, seletor **Ver | Editar** (segmentado, com rótulo; só aparece para quem pode editar) e um botão **⋯** que reúne o resto das ações do TopBar (grade, estrutura, dia/noite, inventário, rota, ajuda, conta e nuvem; em Editar também adicionar kanban ou gaveteiro). Os KPIs saem do topo e vão para a folha quando nada está selecionado.
- **A folha tem 3 alturas:** baixa (só o resumo, ~96px mais a área segura), meia (~45% da altura) e cheia (~88%). Ela é arrastada pela alça ou pelo cabeçalho, com encaixe pela posição e velocidade ao soltar. Tocar no resumo sobe para meia. O conteúdo rola por dentro (`overscroll-behavior: contain`) só na altura cheia.
- **O que a folha mostra (em ordem de prioridade):** rota em andamento (NavCard), depois o selecionado (DetailCard + TrackCard ou CabinetCard), depois a lista com os KPIs.
- **Ficam como estão:** o KanbanModal e o InventoryDrawer (já ocupam a tela no celular), o pedido de login e os avisos.
- **Selecionar algo na cena ou na busca** abre a folha na altura meia e enquadra o alvo acima dela.

### Enquadrar acima da folha

Com a folha numa altura `h`, o alvo da câmera (foco de busca, rota, seleção) fica centrado na área visível acima da folha, e não no meio da tela. Ao mudar a altura da folha, o enquadramento acompanha sem pulo. O construtor escolhe como fazer (por exemplo, deslocar o centro da projeção pela metade de `h`).

### Rota (B)

- Começar a rota (ou "Ir até" no resumo de um resultado da busca) baixa a folha para a **etiqueta**: próxima instrução das `routeSteps` que já existem, distância restante e um ✕ para parar.
- Tocar na etiqueta abre o NavCard na altura meia.
- Na chegada (quando a caminhada termina, como hoje), a folha sobe para meia com o conteúdo do destino: a caixa do kanban ou a gaveta e a ferramenta.

### Mover por toque (modo Editar)

1. Com um kanban ou gaveteiro selecionado, o resumo da folha mostra o botão **Mover**.
2. Ao tocar em Mover, a folha vira uma barra: "Toque no chão onde ele está agora" e "Cancelar".
3. Ao tocar no chão, o móvel vai direto para o ponto (alinhado à grade como o arrasto do PC) e aparece a barra de ajuste: **⟲ 90°**, **setas ← ↑ → ↓** (um passo da grade, relativas à tela), **Pronto** e **Cancelar**. Tocar no chão de novo reposiciona.
4. Se o lugar for inválido (colide ou sai do hangar), ele fica vermelho como o fantasma do arrasto, e "Pronto" fica desligado.
5. "Pronto" grava uma vez, como um só passo do desfazer, e sincroniza com a nuvem como qualquer edição. "Cancelar" volta à posição original.
6. Arrastar o móvel com o dedo fica desligado no celular, para não mover sem querer enquanto gira a câmera.

No modo Ver, o botão Mover não existe.

## Restrições

- Arquitetura em camadas app → ui → scene → domain (`architecture.test.js`), máximo de 300 linhas por arquivo de produção (o `HangarScreen.jsx` já está com 300: a parte do celular sai para componentes ou hooks próprios).
- Mesmas regras de validação do arrasto do PC para a posição: não duplicar a regra, reusar.
- Guardas de nuvem e de leitura (`guardedUpdate` / `readOnly`) valem no mover por toque.
- Regras do mobile-native já aplicadas (16px nos campos, `:active`, áreas seguras) continuam valendo nos componentes novos.
- Testes com `node --test`: a lógica pura (encaixe da folha, passo das setas relativo à câmera, máquina de estados do mover) tem testes.
- Conferir no celular de verdade antes de dar por pronto.

## Decisões do Claude (o Wel pode trocar)

- O breakpoint é 820px, o mesmo de hoje.
- O passo das setas é um passo da grade de encaixe, e as direções são relativas à tela, porque no celular ninguém sabe onde fica o "norte" do hangar.
- A etiqueta mostra o texto da próxima instrução, e não uma seta de bússola, porque não há bússola.
- As ferramentas de desenho e o tamanho do hangar ficam fora do celular.

## Fica para o construtor

As alturas exatas, as curvas e durações (seguir os tokens `--ease-out` do projeto), os ícones, como dividir em componentes e hooks e o enquadramento técnico.
