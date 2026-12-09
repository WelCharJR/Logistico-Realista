# Carrinho de reposição (volta dentro do hangar) — design

Conversa com o Wel em 08–09/12/2026. Continua a fila de reposição
(`2026-12-09-fila-de-reposicao-design.md`). A parte do pátio, com o rebocador indo de hangar em hangar,
fica para um projeto seguinte ("quando o projeto tiver mais pronto").

## Por que

Na fábrica, o pedido de reposição não é atendido na hora. Ele vai para o **carrinho**, que passa em
**horários fixos**. É um carrinho só, um rebocador com vários reboques indo de um hangar para o outro,
por isso os horários mudam de hangar para hangar. Quem passa lê os códigos dos kanbans com uma máquina,
e isso já libera a entrega no sistema. No app, isso vira uma regra: **depois do fim da volta do
carrinho, tudo o que estava nele é considerado reabastecido.**

## Como é (palavras e escolhas do Wel)

- O pedido vai para o carrinho; o carrinho passa nos horários fixos e reabastece.
- No fim da volta, tudo que estava nela é considerado reabastecido, sem confirmação.
- Horários diferentes por hangar; um carrinho só (rebocador com reboques).
- Pescador: as caixas são levadas e trazidas de volta quando estiverem cheias, no mesmo dia ou não.
- O pedido pode ser cancelado até a hora de saída do carrinho.
- Agora só a volta dentro de cada hangar (opção 1). O pátio vem depois.
- A baixa é dada pelo app de um editor (abordagem 1 abaixo).
- Ideia do Wel ("seria legal"): alguém desce do carrinho, pega a caixa, enche e põe de volta no lugar.

## Objetivos

- Horários de passagem do carrinho por hangar, que editores cadastram.
- Pedidos e recorrentes abertos entram no **próximo carrinho** daquele hangar. O painel mostra
  "No carrinho das 10:00".
- Cancelar o pedido até a saída do carrinho; depois disso, não.
- A volta: sai da entrada da logística (L1, L2…), passa por cada parada, que é um kanban com caixa
  pedida ou o ponto de recolha com caixa de pescador, e volta. As paradas vão na ordem que dá o caminho
  mais curto. O caminho desvia de estantes e estações, como o botão "Rota", e prefere as rotas
  logísticas desenhadas.
- Fim da volta = saída + tempo de caminho + tempo por caixa. No fim:
  - caixa de kanban: atendida, cheia e conferida agora;
  - caixa de pescador que estava no ponto: vai para a logística ("Na logística");
  - caixa de pescador marcada "Cheia, pronta para voltar": volta para o armário ("Devolvida").
- "Cheia, pronta para voltar": editores marcam no painel uma caixa que está na logística, e ela entra
  no próximo carrinho daquele hangar.
- 3D: "Ver rota do carrinho" desenha a volta com as paradas numeradas. Durante a volta, o carrinho
  (rebocador com reboque) anda pelo caminho. Em cada parada, uma pessoa desce, pega a caixa, enche,
  põe de volta e sobe. "Ver a volta" repete a volta acelerada a qualquer hora, para ver como fica.
- Aviso quando os horários de dois hangares se atropelam: um começa antes de outro terminar, contando
  o tempo da volta.

## Fora do escopo

- O caminho do rebocador pelo pátio entre hangares e a agenda do dia da fábrica (projeto seguinte).
- Leitor de código de verdade e integração com o sistema da fábrica.
- Mais de um carrinho.

## O que não pode acontecer

- Caixa enchida duas vezes pela mesma volta (dois editores com o app aberto).
- Pedido cancelado depois que o carrinho saiu.
- Quem não é editor mudar a fábrica.
- Volta "fantasma": horário sem nenhuma caixa não desenha nem anima nada, e só aparece como
  "sem pedidos".
- Hangar sem horários cadastrados: a fila funciona como hoje (atendimento manual) e o painel diz
  "Sem horário de carrinho".

## Abordagens consideradas

1. **O app de um editor dá a baixa** (escolhida). Horários, rota e fim da volta são calculados no app.
   Depois do fim, o primeiro app de editor aberto grava a baixa (pedidos e caixas). A gravação
   condicionada ao status impede baixa em dobro. Quem não é editor já vê "Entregue às 10:24" pelo
   cálculo. Sem nuvem, funciona igual.
   - *Custo:* se nenhum editor abrir o app, as caixas só ficam verdes quando alguém abrir.
2. **O banco dá a baixa sozinho** (tarefa a cada minuto). A regra do estoque e o tempo da volta ficariam
   duplicados em SQL, em cima de um layout que só o app entende.
3. **Sem baixa automática** (botão "Concluir volta"). Contraria o que o Wel descreveu.

## Como fica

- **Horários:** ficam no hangar (layout), assim `cart: { times: ["08:00", "10:30", "14:00"], days:
  [1..5] }`. Editores editam no painel "Reposição" ("Horários do carrinho deste hangar"), e os dias da
  semana vêm marcados de segunda a sexta. *(Chamada minha: a fábrica parece rodar em dias úteis; dá para
  marcar sábado.)*
- **Em qual carrinho cada item cai:** o primeiro horário de saída igual ou depois de quando ele ficou
  pronto para ir:
  - pedido: quando foi pedido;
  - recorrente: quando venceu;
  - pescador pronto: quando foi marcado pronto.

  Se o app ficar dias fechado, itens de carrinhos que já terminaram são baixados ao abrir.
- **Cancelar depois da saída:** o botão some e a ação recusa. *(O banco não conhece os horários; quem
  não é editor ainda conseguiria cancelar direto pela API. Aceito: é a mesma confiança de hoje.)*
- **Estado novo:** `pronto` (pescador cheio esperando o carrinho). Entra na tabela; só editores marcam.
- **Tempo da volta:** caminho ÷ velocidade do carrinho, mais um tempo por caixa. *(Chamada minha:
  1,5 m/s e 45 s por caixa, ajustáveis em constantes.)*
- **Entrada da logística:** a que dá a volta mais curta. Se o hangar não tem entrada da logística, sai
  do portão principal.
- **Relógio:** horários no fuso da fábrica (America/Sao_Paulo), qualquer que seja o aparelho. Saída e
  fim são calculados com o relógio do aparelho. *(Chamada minha.)*
- **O que a baixa grava:** cada pedido baixado guarda a saída do carrinho que o levou (`round_at`) e o
  fim calculado da volta (`delivered_at`). A caixa fica "conferida" nesse fim calculado, não na hora em
  que o editor abriu o app. Depois da baixa, a volta fica congelada. Antes dela, mudar horários,
  constantes ou o lugar de kanbans muda o cálculo das voltas que ainda não tiveram baixa. *(Chamada
  minha: basta para um app sem servidor rodando.)*
- **Pescador:** "Devolvida" é o fim: a caixa voltou ao armário e um pedido novo começa outro ciclo. Na
  mesma volta o carrinho pode trazer uma caixa cheia e levar outra vazia. *(Chamada minha.)*
- **Parada sem caminho** (kanban cercado): entra na volta em linha reta e conta como entregue, porque na
  vida real o carrinho dá um jeito. *(Chamada minha.)*
- **Dia sem carrinho** (fora dos dias marcados): o item vai para o primeiro horário do próximo dia
  válido. *(Chamada minha.)*
- **Aviso de horários atropelados:** usa o tempo da volta com os itens que estão na fila agora para
  aquele horário. Sem itens, não há volta nem aviso. *(Chamada minha.)*

## Restrições

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo; cores CSS por tokens.
- Graphify para consultas de estrutura; Haiku para buscas grandes; Sonnet para visuais e protótipos
  (preferência do Wel).

## Deixado para quem constrói

- Visual do rebocador, do reboque e da pessoa, e o ritmo da animação.
- Texto exato dos rótulos, no tom do app.
- Como a ordem das paradas é calculada (vizinho mais perto com melhoria local basta; são poucas
  paradas).
