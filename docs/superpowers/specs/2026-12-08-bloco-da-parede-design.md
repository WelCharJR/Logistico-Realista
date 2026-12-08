# Bloco da parede (salas e entradas dentro da parede) — design

Aprovado pelo Wel em 08/12/2026, depois de ver o protótipo 3D ("Protótipo: bloco da parede", artifact
ede3e321…). Substitui a parte "como fica" de `2026-12-08-entradas-de-pessoas-design.md`: o tipo
`entrada`, o mínimo de uma entrada, a porta antiga e a câmera continuam como lá.

## Por que

Nos hangares reais, as salas e as entradas não são caixas soltas no piso: ficam **dentro da parede**,
num bloco ao longo da parede comprida. Quem chega passa pela porta, fica na seção de entrada (com a
escada para o andar de cima) e só depois da catraca está no hangar. Onde não há nada, a parede volta a
ser fina. A primeira versão das entradas (caixas no piso com passarela externa) não era isso.

## Como é (palavras e escolhas do Wel)

- Bloco só onde há salas ou entradas; onde acaba, a parede volta ao normal (fina).
- Salas do térreo: entra-se **pelo hangar** (porta e janelas na parede de dentro).
- Corredores **só no andar de cima**, ligando as salas de cima e a escada das entradas.
- Raro: um trecho de cima que **não se liga** ao corredor; chega-se a ele por **outra entrada**.
- A posição das entradas e das salas é o Wel quem define (adicionar e arrastar, como hoje).
- Abordagem escolhida: **bloco calculado** a partir das salas e entradas (não uma peça própria).

## Objetivos

- Um bloco por parede comprida, da primeira à última peça (sala ou entrada) dessa parede.
- Profundidade do bloco: uma por parede, escolhida no cartão de qualquer peça dessa parede.
- Térreo: cada sala abre para o hangar; cada entrada tem porta na parede de fora, escada (se o bloco
  tem andar de cima) e catraca na linha da parede de dentro; vãos entre peças são parede fechada.
- Andar de cima (o bloco todo, quando a parede tem alguma sala de cima): corredor de 1,5 m junto da
  parede de dentro, faixa de janelas para o hangar, salas de cima contra a parede de fora.
- Sala de cima "Separada do corredor": ocupa o fundo todo do bloco, fora do corredor; o acesso é por
  uma entrada encostada nela (a escada sobe direto para ela) ou por escada própria.

## Fora do escopo

- Dois blocos separados por parede fina na mesma parede.
- Blocos nas pontas (paredes dos portões).
- Conteúdo interno das salas.

## O que não pode acontecer

- Hangar salvo antes perder salas ou entradas, ou abrir com erro.
- Peça do bloco atravessar outra, sair do hangar ou cobrir portão ou faixa livre da logística (regras
  de hoje).
- Móvel novo ser posto dentro do bloco (vãos fechados inclusive).

## Abordagens consideradas

1. **Bloco calculado das salas** (escolhida): nada novo para montar; o app desenha o bloco.
2. Bloco como peça própria: mais controle (dois blocos por parede), um passo a mais sempre e uma peça
   nova inteira.
3. Só ligar as caixas de hoje com uma parede de dentro: barata, mas não é o que o Wel descreveu.

## Como fica

- **Profundidade do bloco:** todas as peças de uma parede têm a mesma profundidade (`depth`), de 4 a
  8 m (5 a 8 se a parede tem entrada: a escada sobe 3,5 m em 5 m). Padrão 6 m.
  - Mudar a profundidade no cartão muda a de todas as peças da parede; recusa se alguma não couber.
  - Peça nova, ou que muda de parede, assume a profundidade do bloco de lá (se houver peça lá).
  - Layout salvo antes: cada parede fica com a maior profundidade das suas peças (ao abrir).
- **Andar de cima:** o bloco inteiro tem dois andares (3,5 m cada) se a parede tem sala de cima; senão,
  um. A sala de cima ocupa `depth − 1,5` a partir da parede (o corredor fica na frente); a separada
  ocupa `depth`.
- **Corredor de cima:** trechos ao longo da parede de dentro. Um trecho junta salas de cima não
  separadas e entradas, em ordem de x; uma sala separada no meio corta o corredor em dois. Entrada
  **encostada** numa sala separada serve a ela (a escada sobe para dentro dela) e não ao corredor.
- **Acesso:** sala de cima não separada tem acesso se o trecho de corredor dela tem uma entrada, ou se
  tem escada própria; a separada, se uma entrada encosta nela, ou se tem escada própria. Sem acesso:
  o aviso de hoje.
- **Chão do hangar:** o bloco inteiro (de ponta a ponta, na profundidade) é obstáculo para móveis
  novos, mais a escada própria de salas de cima que a tenham. Some a passarela externa com colunas e a
  varanda.
- **Desenho:** parede de dentro com portas e janelas das salas e o vão das catracas; divisórias; laje
  entre os andares com o vão das escadas; teto do bloco; paredes nas pontas do bloco; faixa de janelas
  no andar de cima; placas com os nomes na parede de dentro. Por fora, só as portas das entradas.
- **Cartão:** "Profundidade do bloco" no lugar de "Profundidade"; switch "Separada do corredor" nas
  salas de cima (junto de "Escada própria").

## Restrições

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo; cores CSS só por tokens.
- Formato salvo: `rooms[]` ganha o campo opcional `separate` (salas de cima). Nada mais muda.

## Deixado para quem constrói

- Medidas finas: portas (1 m), janelas, altura da faixa de janelas, espessuras.
- Desenho do vão fechado e da área atrás do corredor nos vãos do andar de cima.
