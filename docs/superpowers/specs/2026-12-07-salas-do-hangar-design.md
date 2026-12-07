# Salas do hangar e entradas da logística — design

Aprovado pelo Wel em 2026-12-07 (conversa), antes do documento: abordagem 1 (cada sala é uma peça própria presa à parede) e o desenho resumido abaixo.

## Intenção

Deixar o hangar digital parecido com os hangares reais da Embraer:
- **Salas:** colocar a faixa de salas encostada nas paredes compridas — copa (cafezinho), sala dos supervisores, sala de máquinas, ferramentaria (manutenção das ferramentas), vestiário/banheiro — e o auditório, que costuma ficar no andar de cima.
- **Entradas da logística:** corrigir as "docas de caminhão". Elas existiam só porque não tinham uso no começo do projeto. Na verdade são as entradas dos **carrinhos da logística**, que trazem o material que enche os kanbans e as caixas pescador. Ficam nas paredes das pontas, ao lado do portão grande.

Por enquanto é só visual (realismo). No futuro talvez as salas guardem coisas dentro, então cada sala já nasce como um objeto com identidade (id, tipo, nome), igual aos móveis.

## Objetivos

1. **Adicionar salas:** pelo mesmo caminho dos outros móveis (botão "Sala" ao lado de kanban/gaveteiro/pescador no PC; "+" no celular).
2. **Sala sempre presa a uma parede comprida:** frente (`maxZ`) ou fundo (`minZ`), com o fundo encostado na parede. Ela desliza ao longo da parede, troca de parede e tem comprimento e profundidade editáveis.
3. **Tipos e nome:** copa, supervisores, máquinas, ferramentaria, auditório, vestiário/banheiro e genérica. O nome é editável, e a placa com o nome fica na fachada.
4. **Andares:** térreo ou andar de cima. O auditório já começa em cima. Sala de cima tem escada e guarda-corpo; onde não há sala embaixo, apoia-se em colunas.
5. **Entradas da logística:** substituem as docas. Ficam nas paredes das pontas, ao lado do portão grande, com 0, 1 ou 2 por portão (2 = uma de cada lado).
6. **Busca acha as salas** pelo nome ou pelo tipo ("copa" leva até ela).
7. **Funciona em toda parte:** PC e celular, nuvem, backup, sem internet, tema claro e escuro.

## Fora do escopo agora

- Móveis ou conteúdo dentro das salas.
- Rota dos carrinhos saindo das entradas.
- Salas soltas no meio do chão.
- Mais de dois andares.
- Entrar na sala (câmera dentro).

## O que não pode acontecer (anti-objetivos)

- Uma sala cobrir estação, kanban, gaveteiro, pescador, porta de pessoas ou outra sala do mesmo andar sem avisar.
- Uma fábrica salva antes desta mudança abrir com coisas faltando ou quebradas: hangares antigos sem `rooms` abrem iguais, e as docas antigas viram entradas da logística.
- O hangar ficar mais lento de forma perceptível: as salas são caixas simples, e as do mesmo tipo de material compartilham material.

## Restrições do projeto

- Camadas app → ui → scene → domain; no máximo 300 linhas por arquivo de produção; cores da interface só por tokens; testes com `node --test`.
- Siga o padrão do armário pescador (domínio puro + edits + camada de cena + card + integração em busca/placement/tapMove/items).

## Abordagens consideradas

1. **Cada sala é uma peça própria presa à parede — escolhida.** Liberdade de lugar e tamanho por sala, e cada sala tem identidade para receber conteúdo depois.
2. **Uma fileira por parede (lista de tipos e larguras):** mais rápida de montar, mas o lugar de cada sala depende das outras e não dá para deixar parede livre no meio.
3. **Salas soltas no chão:** mais livre, mas foge do pedido e complica as colisões.

## Desenho

### Dados

`layout.rooms: Room[]`:

```
Room = { id: "SL-NN", type, name, wall: "front"|"back", x, length, depth, floor: 0|1 }
```

- `x` é o centro ao longo da parede, em metros. A sala ocupa `[x − length/2, x + length/2]` em x e, em z, a faixa de `depth` metros a partir da parede para dentro.
- Limites:
  - `length`: 2 a 20 m, passo 0,5;
  - `depth`: 2 a 8 m, passo 0,5;
  - `x` fica dentro da parede com 0,5 m de folga das pontas.
- Padrões por tipo:

  | Tipo | Comprimento × profundidade | Andar |
  |---|---|---|
  | copa | 6 × 4 m | térreo |
  | supervisores | 8 × 5 m | térreo |
  | máquinas | 6 × 5 m | térreo |
  | ferramentaria | 10 × 5 m | térreo |
  | vestiário/banheiro | 6 × 4 m | térreo |
  | auditório | 14 × 6 m | andar de cima |
  | genérica | 6 × 4 m | térreo |

- `normalizeRoom` corrige valores fora dos limites; `layout.js` normaliza `rooms` (ausente → `[]`), e o backup valida.
- Ids no formato `SL-01`, `SL-02`…, como o PE-NN do pescador.
- **Pé-direito:** 3,5 m por andar. O andar de cima só é permitido se a altura do hangar for ≥ 8 m. Os hangares começam em 8,5 m, e o mínimo do sistema é 6.

### Regras de lugar

- **Mesmo andar:** salas do mesmo andar e da mesma parede não se sobrepõem.
- **Só no térreo:** a sala não cobre a porta de pessoas (parede da frente, no centro, a mesma abertura do `buildHall`) nem o vão dos portões das pontas. O vão das pontas é garantido pela folga das pontas.
- **Sala de cima:** não bate em sala de cima. Pode ficar sobre qualquer coisa, porque está a 3,5 m de altura; a escada é que precisa de chão livre.
- **Escada:** encostada na lateral da sala de cima, do lado onde couber, com 1,2 m de largura e o comprimento que pede 3,5 m de altura. A escada ocupa chão e entra nas colisões do térreo.
- **Sala do térreo contra o resto do chão:** não cobre kanban, gaveteiro, pescador nem área desenhada. Usar `collisionAt` com um novo tipo `room` de meia-medida variável; a área usa o retângulo orientado.
- **Aviso:** onde não couber, aparece "Não cabe aqui", como nos móveis, e a sala volta ao lugar anterior. Isso vale ao arrastar, ao mudar tamanho e ao trocar de parede.
- **Hangar diminuído:** se o hangar for diminuído, `minHallFor` passa a considerar as salas.

### Edição

- **PC:**
  - clicar na sala seleciona e abre o **cartão da sala**: tipo, nome, comprimento, profundidade, parede (frente/fundo), andar (térreo/cima) e apagar segurando 2 s, como os outros;
  - arrastar desliza ao longo da parede: só muda `x`, e a sala não sai da parede;
  - trocar de parede é pelo cartão, ou arrastando para a outra metade do hangar.
- **Celular:** o mesmo cartão na folha, e o "Mover" segue o fluxo de `tapMove`, restrito ao longo da parede. As salas aparecem na lista de itens.
- **Desfazer/refazer:** funcionam como nos móveis.

### Visual (cena)

- **Caixa:** paredes claras de divisória (tom de gesso/painel), teto plano e um rodapé.
- **Fachada:** porta e uma ou duas janelas, conforme o comprimento.
- **Placa:** com o nome em cima da porta. Reusar o jeito das placas de kanban/pescador; o texto vem de canvas, como já é feito.
- **Corte:** a parede da sala virada para a câmera some, como as paredes do galpão (`wallCutaway`). Dá para ver que é uma sala vazia por dentro.
- **Cor por tipo:** só num detalhe (faixa da placa e porta). Cores da cena podem ser hex; tokens são só para CSS.
- **Sala de cima:**
  - piso (laje) e as mesmas paredes;
  - guarda-corpo na frente;
  - escada metálica (degraus + corrimão) até o chão;
  - colunas finas embaixo dos cantos que não estão sobre sala do térreo.
- **Desempenho:** materiais compartilhados entre as salas; geometria refeita só da sala que mudou, no padrão de `furniture.js` / `pescadorLayer.js`.

### Entradas da logística

- `hallBounds` deixa de ter `docks` no fundo e passa a ter `logisticsDoors`: para cada portão ligado (`gates.start`/`gates.end`), N entradas (`docks` agora significa "por portão", 0–2).
  - Elas ficam na parede da ponta, a 1,5 m da borda do portão, para fora.
  - Com N=1, fica do lado de z negativo.
  - Formato: `{ wall: "left"|"right", z, w: 3, h: 3 }`.
- **Medida:** 3 × 3 m, com porta de enrolar, moldura azul e faixa de segurança tracejada no chão à frente. Saem o nivelador, as vagas, o caminhão e os paletes (`buildProps`).
- **Fábricas antigas:** o número de docas antigo (0–2) vira o número por portão sem conversão (2 → 2 por portão).
- **Textos:** o cartão do hangar no pátio troca para "Entradas da logística (por portão)". O pátio (`buildShell`) desenha as entradas nas pontas.
- **Hangar muito curto:** se não couber (parede curta: portão + 2 entradas + folgas > profundidade), as entradas que não cabem não aparecem. É raro: no padrão de 44 m sobra cerca de 7,5 m de cada lado do portão.

### Busca

- `searchFactory` ganha o tipo "sala": casa com nome e tipo (sem acento e sem diferenciar maiúsculas).
- O resultado leva até a sala: foca a câmera e seleciona, como o pescador.

### Celular

- Item "Sala" no "+".
- Cartão na folha.
- O foco da câmera usa `fitRadius`.

## Fica a critério do construtor

- Proporções exatas de porta, janela, escada, colunas e cores.
- Como desenhar o texto da placa (reusar o que existir).
- Arquivos e nomes, desde que sigam o padrão do pescador e o limite de linhas.
- Como o arrasto se prende à parede (projeção do ponteiro no eixo x).

## Decisões tomadas depois da revisão do construtor (chamadas minhas, para o Wel conferir)

1. **Pontas livres:**
   - Na frente de cada portão ligado e de cada entrada da logística há uma faixa de 5 m a partir da parede da ponta que nenhuma sala do térreo (nem escada) pode ocupar. A faixa cobre a largura do vão, mais 1 m de cada lado.
   - Isso substitui a frase "garantido pela folga das pontas", que estava errada: num hangar de 60 × 44 m, o portão de 30 m chega perto das paredes compridas.
   - Se alguém ligar um portão ou aumentar as entradas no pátio e uma sala já estiver na faixa, a mudança é aceita e o cartão da sala mostra "Esta sala bloqueia uma entrada", sem mover nada.
2. **Salas também são obstáculo:**
   - Kanban, gaveteiro e pescador não podem ser colocados ou arrastados para dentro de uma sala do térreo ou de uma escada; aparece "Não cabe aqui".
   - Áreas e rotas desenhadas não são checadas contra salas, como hoje elas não são contra móveis.
   - Sala pode ficar sobre rota desenhada; o tipo `room` não testa rotas.
3. **Mudar o tamanho do hangar:**
   - Altura abaixo de 8 m com sala no andar de cima é recusada com o aviso "Há salas no andar de cima: mude-as para o térreo antes".
   - Largura e profundidade mínimas (`minHallFor`) garantem que cada sala caiba na parede com as folgas.
   - Sobreposições que surgirem ao diminuir o hangar são toleradas e o cartão da sala avisa "Sala em cima de outro item", sem mover nada.
   - Vale também para o desfazer do pátio.
4. **Colunas da sala de cima:** são só visuais (finas) e não entram nas colisões. Só a escada ocupa chão.
5. **Enfeites fixos:**
   - Saem o caminhão, os paletes, as vagas e o nivelador.
   - O canto de recarga e as empilhadeiras passam a ser posicionados fora das salas e das faixas das pontas: são reconstruídos quando as salas mudam, e se não houver lugar, não aparecem.
   - O letreiro "HANGAR DIGITAL" sobe para acima da sala mais alta na parede do fundo; se não couber, vai para a parede da frente.
6. **Hangar sem portões:** não tem entradas da logística, porque elas ficam ao lado dos portões. As docas antigas desse hangar somem. Isso é aceito.
