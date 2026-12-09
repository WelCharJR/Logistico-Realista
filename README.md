# Hangar Digital · Logística

Aplicação local para organizar um hangar de fabricação aeronáutica em uma cena 3D. Permite posicionar e girar kanbans, cadastrar materiais por caixa, buscar itens, desenhar áreas e rotas, e salvar os dados no navegador.

## Visual

- Cena 3D clara em estilo maquete: galpão com entradas da logística, letreiro, estantes kanban com cantos arredondados e sombras suaves.
- Enfeites animados (sem função no layout): empilhadeiras, paletes, carregador e rua com tráfego.
- Interface em cards flutuantes: indicadores, detalhes do item selecionado, lista em abas, localização do material e gaveta de materiais.
- Pinos azuis marcam o kanban selecionado e os resultados da busca.

## Salas do hangar

- As salas e as entradas de pessoas ficam **dentro da parede comprida**, num bloco que vai da primeira à última peça daquela parede. Antes e depois do bloco a parede é a normal (fina).
- Adicionar: menu "Adicionar ▾" → Sala ou Entrada no PC, ou "+" no celular (modo Editar). Arraste ao longo da parede para mudar o lugar; passando da metade do hangar, troca de parede.
- Profundidade do bloco: uma por parede (4 a 8 m; 5 a 8 m com entrada), no cartão de qualquer sala ou entrada dela.
- Térreo: as salas abrem para o hangar (porta e janelas na parede de dentro); os vãos entre peças são parede fechada. Entrada: porta na parede de fora, escada (se o bloco tem andar de cima) e catraca na linha da parede de dentro. Todo hangar tem pelo menos uma entrada; os antigos mantêm a porta do meio da frente até ganhar a primeira.
- Andar de cima (exige galpão com 8 m): corredor junto da parede de dentro ligando as salas de cima à escada das entradas. "Separada do corredor": a sala fica fora do corredor e é servida por uma entrada encostada nela. "Escada própria" dá à sala uma escada no chão do hangar.
- Entradas da logística: portas L1, L2… nas paredes dos portões, à esquerda e à direita, por onde os carrinhos abastecem kanbans e pescadores. A faixa tracejada em frente fica livre.

## Fila de reposição

- Qualquer pessoa que entrou na conta pede reposição de uma caixa: na janela do kanban ("Pedir reposição") ou na caixa do armário pescador. Quem pediu pode cancelar enquanto o pedido está aberto.
- Botão "Reposição" no topo (PC e celular), com o número de itens na fila: pedidos das áreas, reposição recorrente e sugestões (caixas acabando ou que acabaram, que não viram pedido sozinhas).
- Editores atendem: no kanban, "Atendido" deixa a caixa cheia e conferida agora; no pescador, "Recolhido" (foi para a logística) e depois "Devolvido".
- Reposição recorrente por caixa ("Repor sempre": toda semana ou todo mês, no dia escolhido). A partir do dia, a caixa entra na fila daquele período; atender ou "Pular" fecha o período.
- Ponto de recolha: tipo de área. As caixas de pescador pedidas aparecem empilhadas no ponto mais perto; no armário, o lugar delas fica translúcido.
- Com a nuvem, a fila fica na tabela `replenish_requests` (ao vivo para todos); sem nuvem, no próprio navegador.

## Carrinho de reposição

- Cada hangar tem os horários do carrinho (painel "Reposição" → "Horários do carrinho", editores; de segunda a sexta por padrão, horário de São Paulo).
- Pedidos e recorrentes entram no próximo carrinho do hangar ("No carrinho das 10:30"). Dá para cancelar até a saída.
- A volta sai da entrada da logística, passa pelos kanbans e pontos de recolha na ordem mais curta (preferindo as rotas desenhadas) e volta. Fim = caminho ÷ 1,5 m/s + 45 s por caixa.
- No fim da volta tudo é dado como reabastecido: kanban cheio e conferido, pescador indo para a logística, ou voltando se estava "Cheia, pronta para voltar". Quem grava é o app de um editor aberto (ou o modo sem nuvem).
- No 3D: "Ver rota do carrinho" mostra a volta com as paradas numeradas; "Ver a volta" repete 20× mais rápido; durante a volta real o rebocador anda e a pessoa desce para repor.

## Requisitos

- Node.js 20 ou superior

## Executar

```bash
npm install
npm run dev
```

Abra o endereço local mostrado pelo Vite.

## Outros comandos

```bash
npm run build
npm run preview
npm test
```

Os dados do layout são armazenados no `localStorage` do navegador. Use as opções de backup na aplicação para exportar ou restaurar um arquivo JSON.
