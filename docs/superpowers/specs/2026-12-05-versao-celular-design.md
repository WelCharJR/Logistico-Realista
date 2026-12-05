# Logistico — versão própria para celular

Data: 2026-12-05 · Aprovação: Wel aprovou, pedindo para incluir criar/apagar móveis e desenhar áreas e caminhos · Substitui a "camada de celular" de `2026-12-04-celular-design.md`

## Por quê

A primeira tentativa adaptou a tela do PC: encaixou os mesmos cards numa folha. No celular do Wel continuou "bem difícil ver e mexer nas coisas". Os motivos:

- A cena 3D fica pequena demais para interagir.
- O app abre no pátio, que continuou com o layout antigo: cena espremida, lista de prédios e um card cheio de controles.
- A câmera é "presa": um dedo só gira.

O Wel quer uma **versão própria para o celular**, com a cena em tela cheia como no esboço "A + B" que ele aprovou, e a interação 3D inspirada no **The Sims Mobile**.

O uso continua o mesmo do design anterior: alguém andando pelo hangar **acha as coisas** (busca e rota) e, quando vê um **móvel inteiro** fora do lugar, **corrige a posição** na hora.

## Metas

- **Abrir direto no hangar.** O celular entra no **hangar da Estrutura (H-02)**, sem passar pelo pátio nem pelo voo de entrada.
- **Topo enxuto.** Só a busca de produtos e o seletor **Ver | Editar**, e mais nada.
- **Cena em tela cheia, com câmera livre (estilo Sims):**
  - 1 dedo arrastando: desliza pelo chão (pan);
  - pinça: zoom;
  - 2 dedos girando: gira em volta;
  - 2 dedos subindo ou descendo juntos: inclina (de cima ↔ mais deitada).
  
  O movimento tem embalo ao soltar e limites para não sair do hangar nem atravessar o chão.
- **Toque num objeto mostra bolhas de ação ao lado dele**, presas ao objeto na tela:
  - kanban: **Ver conteúdo**, **Ir até**, e **Mover** em Editar;
  - gaveteiro: **Ver ferramentas**, **Ir até**, e **Mover** em Editar;
  - estação: **Ir até**.
  
  Tocar no vazio fecha as bolhas.
- **Conteúdo sob demanda.** "Ver conteúdo" e "Ver ferramentas" abrem uma folha que sobe de baixo com o conteúdo, usando os mesmos dados e as mesmas edições de conteúdo que já existem. A cena continua visível em cima, com o objeto enquadrado acima da folha.
- **Busca.** O resultado leva a câmera até o kanban e a caixa e mostra as bolhas dele. Se o material estiver em outro hangar, troca de hangar direto.
- **Ir até e duplo toque (ajuste do Wel depois do primeiro teste).** "Ir até" leva a câmera para a vista aproximada do objeto, a mesma do duplo clique do PC (kanban, gaveteiro e estação), sem fazer rota. Dois toques num objeto fazem o mesmo.
- **Mover estilo Sims, só em Editar:**
  - tocar em **Mover** faz o móvel subir um pouco;
  - **arrastar com o dedo** leva ele pelo chão, alinhado como no PC;
  - em volta dele aparecem **⟲ girar 90°**, **✓ Pronto** e **✕ Cancelar**;
  - lugar inválido deixa o móvel vermelho e o ✓ desligado.
  
  O arrasto só vale depois de tocar em Mover. Fora disso, um dedo sempre move a câmera.
- **Criar e apagar, só em Editar (pedido do Wel na aprovação).** Um botão **+** flutuante (canto de baixo, à direita) abre: **Kanban**, **Gaveteiro**, **Área**, **Caminho**.
  - Kanban ou gaveteiro novo nasce no centro da tela e já entra no **Mover**: arrasta, ✓ grava e ✕ desiste e o novo some.
  - **Apagar** é uma bolha a mais, em Editar, para kanban, gaveteiro, área e caminho. Pede confirmação ("Apagar K-12?") e pode ser desfeita.
- **Desenhar áreas e caminhos dentro do hangar (pedido do Wel na aprovação), só em Editar.**
  - **Estação pronta:** escolher o tipo e o tamanho numa folha (os mesmos presets do PC). Um contorno acompanha o centro da tela; arrastar a cena posiciona, ⟲ gira e ✓ coloca.
  - **Área livre e caminho:** cada **toque** no chão marca um ponto (arrastar continua movendo a câmera). Uma barra embaixo tem **Desfazer ponto**, **Concluir** e **Cancelar**. No caminho, ela também tem o tipo (pessoas ou empilhadeira).
  - **Área ou caminho tocado:** bolha **Editar**, que abre na folha os mesmos ajustes do PC (nome, tipo, largura, girar, ajustar), e **Apagar**.

## Fora do escopo (por enquanto)

- **Pátio no celular:** não aparece, e não se edita a planta da fábrica (prédios, ruas, terrenos). "No futuro talvez mude isso."
- **Mudar o tamanho do hangar:** fica fora (é parte da planta da fábrica).
- **GPS real e bússola:** fora, como antes.

## O que não pode acontecer

- O PC mudar. A versão de PC (tela larga) continua idêntica, com o mesmo endereço.
- Mover sem querer: arrastar só move a câmera, a menos que o Mover esteja ativo.
- Editar em Ver, ou sendo visitante sem permissão de editor da nuvem (o Ver | Editar nem aparece para quem não pode editar).
- Esconder o objeto de que se está falando atrás de uma folha ou de um botão.

## Abordagens consideradas

1. **Telas próprias para celular no mesmo app — escolhida.** Ao abrir num celular, o app monta outra tela (`MobileApp`) feita para o toque. Reaproveita o palco 3D e as construções, a busca, a rota, a nuvem, o login e a lógica pura do mover (`domain/hangar/tapMove.js`, `domain/mobile/sheet.js`). O controle de toque da câmera é novo e próprio do celular.
2. **Endereço separado (`/m`).** As mesmas telas, mas com dois links e redirecionamento. Não traz ganho.
3. **App nativo (React Native).** Exigiria refazer o 3D e a nuvem. Meses de trabalho.

O Wel deixou a escolha com o Claude.

## Como fica

```
┌─────────────────────────────┐
│ [🔍 buscar produto…][Ver|Editar] │  ← só isso no topo (respeita o notch)
│                             │
│            ┌──────────────┐ │
│            │Ver conteúdo  │ │  ← bolhas presas ao objeto tocado
│     ▣ K-12 │Ir até  Mover │ │
│            └──────────────┘ │
│        cena 3D cheia        │
│                             │
│ [H-02 Estrutura ▾]          │  ← chip do hangar (canto de baixo)
└─────────────────────────────┘
```

- **Chip do hangar** (decisão do Claude): mostra em qual hangar você está. Tocar nele abre a lista de hangares para trocar, entrando direto. É o único jeito de trocar fora da busca. O hangar inicial é sempre o H-02 "por enquanto". Se ele não existir, abre o primeiro hangar.
- **Folha de conteúdo:** só existe quando aberta, por "Ver conteúdo" ou "Ver ferramentas". Ela abre na metade e pode ser puxada para cheia ou fechada arrastando para baixo. Dentro dela:
  - **kanban:** as caixas e o conteúdo, com edição em Editar, como no KanbanModal de hoje;
  - **gaveteiro:** gavetas e ferramentas, como no CabinetCard.
- **Notificações curtas** (ex.: "Posição salva.", "Não cabe aqui"): aparecem como um aviso pequeno que some sozinho. Hoje, no celular, os avisos da barra do PC não aparecem.

## Restrições

- Arquitetura em camadas app → ui → scene → domain e no máximo 300 linhas por arquivo de produção (`architecture.test.js`).
- **Qual tela aparece:** é decidido na abertura por `matchMedia("(max-width: 820px) and (pointer: coarse)")` (celular de verdade, não uma janela estreita do PC). Também dá para forçar com `?celular=1` / `?celular=0`, para testar.
- A nuvem, o login, as permissões de editor e o `guardedUpdate` valem igual. O mover grava uma vez, como um passo do desfazer.
- Regras do mobile-native: campos de 16px, `:active`, áreas seguras, sem `:hover` solto, `touch-action: none` só no canvas.
- A camada de celular da tentativa anterior sai do HangarScreen e do CSS do hangar (a tela do PC volta a ser só PC). A lógica pura dela fica.
- Testes `node --test` para a lógica pura nova: gestos (de toques para pan, zoom, giro e inclinação), limites da câmera, posição das bolhas na tela e escolha do hangar inicial.
- Conferir no celular de verdade antes de dar por pronto.

## Decisões do Claude (o Wel pode trocar)

- **Como trocar de hangar:** pelo chip do hangar embaixo, e não pelo topo, para o topo ficar só com a busca e o Ver | Editar.
- **Como se decide que é celular:** largura e dedo (`pointer: coarse`). Um tablet em pé também cai na versão celular. Uma janela estreita no PC continua PC.
- **No Mover, o arrasto é com o dedo,** como no Sims, em vez de "tocar no chão" com setas. As setas saem.
- **Inclinação:** vai de quase de cima até uns 30° do chão.

## Fica para o construtor

As curvas, a sensibilidade dos gestos, o visual das bolhas e do chip, como dividir os arquivos e o enquadramento técnico.
