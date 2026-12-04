# Gaveteiro de ferramentas no hangar — design

Data: 2026-12-04 · Repositório: WelCharJR/Logistico-Realista

## Por quê

O Wel é montador de sistemas de aeronaves (KC-390, Super Tucano). Na proposta de mudança dos sistemas
logísticos, além do material nos kanbans, ele quer mostrar o **controle de ferramentas** da linha:
onde cada ferramenta fica, se está no lugar, com quem está quando saiu, e quando vence a calibração
(torquímetro). Na aviação isso é também **controle de FOD**: cada gaveta tem espuma recortada no
formato de cada ferramenta, e um recorte vazio mostra na hora que falta alguma.

## O que é

Um **gaveteiro de ferramentas** como objeto do hangar, do mesmo jeito que as estantes de kanban:
fica numa posição do hangar, pode ser colocado, movido, girado e removido, e é interativo.

- Clicar no gaveteiro seleciona; abrir uma gaveta faz ela deslizar para fora e a câmera descer sobre ela
  (vista **B**, escolhida pelo Wel na página de ângulos): a gaveta aberta em 3D e, ao lado, um cartão
  como o do kanban com a lista das ferramentas daquela gaveta (código, nome, estado).
- Dentro da gaveta, as ferramentas aparecem em 3D, cada uma num recorte da espuma. Ferramenta que saiu
  deixa o recorte vazio, com selo vermelho ("falta").
- Gaveteiro maior que o da foto de referência: cabem **10 a 15 ferramentas por gaveta**.

## Objetivos

- Mostrar, para cada gaveta: o que deveria estar ali, o que está, o que saiu e com quem, e as calibrações.
- Editar como o kanban: cadastrar, trocar, marcar saída/devolução e calibração, pelo cartão.
- A busca do topo também acha ferramenta pelo código e leva até o gaveteiro e a gaveta.
- **Leve**: fora da gaveta aberta, o gaveteiro é um objeto só; os modelos das ferramentas carregam só
  quando uma gaveta abre (ideia do Wel) e são descartados ao fechar.

## Fora do escopo

- Ferramentas dentro dos kanbans ou soltas pelo hangar.
- Histórico de empréstimos, login de quem pega a ferramenta, integração com sistemas reais.
- Animação de gente pegando ferramenta.
- Gaveteiros fora dos hangares (no pátio).
- **Quadro de ferramentas** (painel de parede com as silhuetas): outra forma de guardar ferramentas, que o
  Wel quer fazer depois. Este design deixa isso preparado: os tipos, os modelos e o estado de cada
  ferramenta ficam separados do gaveteiro, para o quadro reaproveitá-los.

## Anti-objetivos

- Pesar o hangar: um hangar com vários gaveteiros não pode ficar mais lento que com o mesmo número de
  estantes de kanban.
- Ferramentas ilegíveis na gaveta (selos tapando tudo, modelos indistinguíveis).
- Logotipo ou marca real (Tramontina etc.) no gaveteiro ou nas ferramentas.
- Quebrar fábricas salvas e backups antigos (sem o campo novo, o hangar abre igual).

## Decidido pelo Wel

- Vista **B**: gaveta aberta em 3D + cartão com a lista ao lado.
- Gaveteiro maior, 10 a 15 ferramentas por gaveta.
- Tipos iniciais: **furadeira**, **martelete** (rebitadeira pneumática), **parafusadeira**, **torquímetro**
  (raro: só alguns gaveteiros), **chave de mandril** (para trocar a broca). Mais tipos virão depois.
- Modelos carregados só ao abrir a gaveta.
- Abordagem **C** para os modelos (abaixo).

## Abordagens para os modelos das ferramentas

- A. Só no código (formas simples, estilo dos outros objetos do hangar): leve, sempre disponível; nível
  de maquete; tipo novo depende de mim.
- B. Só arquivos GLB (IA de 3D do Wel ou CC0): mais realista e o Wel acrescenta tipos; sem o arquivo a
  ferramenta não aparece; modelos de IA costumam ser pesados.
- **C. Os dois (escolhida).** Cada tipo tem uma versão no código, que funciona desde já; se existir um GLB
  daquele tipo em `public/recursos/ferramentas/<tipo>.glb` (fora do git, como os outros recursos), ele
  substitui a versão do código, ajustado ao tamanho do recorte — como as árvores. O projeto já tem o
  encaixe de modelos GLB (`scene/models/`, `domain/models/fitModel.js`), que deve ser reaproveitado.

## Modelo de dados (decisões minhas, contestáveis)

No conteúdo de cada hangar (`building.content`), ao lado de `kanbans`, `areas` e `paths`:

```
cabinets: [{
  id: "G-01",               // código do gaveteiro (G-NN)
  name: "Gaveteiro linha 3",
  x, z, rotation,           // como os kanbans
  drawers: [{               // de cima para baixo; 7 gavetas por padrão (5 rasas, 2 fundas)
    id: "1",
    depth: "rasa" | "funda",
    tools: [{
      id: "1-03",           // gaveta-posição
      type: "furadeira" | "martelete" | "parafusadeira" | "torquimetro" | "chave-mandril" | ...,
      code: "FER-0187",
      name: "Furadeira pneumática 1/4\"",
      out: null | { who: "J. Silva", since: <timestamp> },   // fora do lugar
      calibratedAt: null | <timestamp>,                      // só para quem calibra
      calibrationDays: null | <número>                      // validade (ex.: 180)
    }]
  }]
}]
```

- Estado de cada ferramenta (puro, em `domain/`, como `slotStatus`): **no lugar**, **fora** (com quem e há
  quanto tempo), **calibrar em N dias** (aviso a partir de 15 dias), **calibração vencida**. Uma ferramenta
  vencida e no lugar mostra as duas coisas.
- Fábrica salva sem `cabinets` abre com lista vazia; backup antigo continua válido; backup com gaveteiro
  malformado é recusado como hoje acontece com kanban malformado.
- A posição de cada ferramenta na gaveta (o recorte) é calculada, não guardada: as ferramentas da gaveta
  são distribuídas em grade conforme o tamanho de cada tipo, em ordem; a espuma é recortada nesse layout.

## Gaveteiro em 3D (decisões minhas)

- Feito no código, estilo do gaveteiro de oficina da foto: corpo laranja, gavetas cinza-escuro com
  puxador, pés. Medidas: **1,1 m de largura × 0,6 m de fundo × 1,0 m de altura**; 7 gavetas (5 rasas de
  7 cm úteis, 2 fundas de 14 cm). Sem logotipo; uma etiqueta com o código do gaveteiro.
- Fechado, é uma malha só (como as estantes longe da câmera), com sombra e com selo como o kanban.
- Aberto: só a gaveta aberta ganha espuma recortada e os modelos das ferramentas; ao fechar, são
  descartados.
- Indicação de problema sem abrir: um ponto de cor no selo do gaveteiro se alguma ferramenta está fora
  ou com calibração vencida (como as cores de estado do kanban).

## Interação (decisões minhas, sobre a escolha B)

- Clique no gaveteiro: seleciona e abre o cartão do gaveteiro com a lista de gavetas (número, quantas
  ferramentas, quantas fora/vencendo).
- Clique numa gaveta (no 3D ou no cartão): a gaveta desliza (~0,6 s), a câmera desce sobre ela de modo
  que a gaveta ocupe o lado esquerdo da tela, e o cartão ao lado passa a listar as ferramentas dela.
- Clique numa ferramenta (3D ou lista): destaca as duas e abre os campos dela no cartão (código, nome,
  tipo, saída/devolução com nome, calibração).
- Selos de código só da ferramenta destacada e das que faltam (para não tapar a gaveta).
- Esc ou "fechar gaveta": a gaveta volta e a câmera volta à vista anterior.
- Modo visualização: tudo somente leitura, como no kanban.
- `prefers-reduced-motion`: gaveta e câmera vão direto, sem animação.

## Busca

- A busca do topo procura também em `cabinets[].drawers[].tools[]` (código e nome), no hangar e na
  fábrica inteira, como já faz com as caixas dos kanbans.
- Escolher um resultado leva ao gaveteiro, abre a gaveta e destaca a ferramenta.

## Edição

- Botão para adicionar gaveteiro no hangar, ao lado de "Kanban"; colocar, mover e girar como o kanban
  (mesmas regras de colisão e de encaixe; o gaveteiro ocupa 1,1 × 0,6 m).
- No cartão: renomear gaveteiro, adicionar ferramenta numa gaveta (escolhendo o tipo), editar, remover.
- Desfazer e refazer funcionam como nas outras edições do hangar.

## Exemplos

- A planta padrão de Gavião Peixoto e os dados de exemplo ganham alguns gaveteiros com ferramentas
  fictícias (códigos FER-NNNN, TQ-NNNN), algumas fora e um torquímetro perto de vencer, para a
  apresentação mostrar todos os estados.

## Restrições

- Mesmas regras do projeto: camadas app → ui → scene → domain, 300 linhas por arquivo, `npm test` e
  `npm run build` passando, sem dependência nova.
- GLB de ferramenta é opcional e fica em `public/recursos/ferramentas/` (fora do git); sem ele, a versão do
  código.

## Decisões da revisão (minhas, contestáveis)

- **Gavetas fixas:** 7 por gaveteiro (5 rasas, 2 fundas), sem editar quantidade ou profundidade agora.
  Backup exige exatamente 7 gavetas, como o kanban exige 60 caixas.
- **Cabe ou não cabe é pelo tamanho, não pelo tipo** (Wel: "depende do tamanho do martelete ou da
  furadeira"). Cada ferramenta tem largura, fundo e altura, dados pelo tipo e pelo **tamanho** dela.
  Furadeira, martelete e parafusadeira podem ser "compacta" ou "grande"; os outros tipos têm um tamanho
  só. Os modelos 3D, tanto o do código quanto o GLB, são ajustados a essas medidas. Ela entra numa gaveta quando a altura cabe na altura útil da gaveta e a pegada
  cabe no espaço que sobra na grade. Assim, uma furadeira compacta pode ir numa gaveta rasa e uma grande
  só numa funda. Quando a gaveta está cheia ou a ferramenta é alta demais, o cartão não deixa adicionar e
  diz por quê; nada fica por cima de outra coisa. Na prática: rasa com até ~15 itens pequenos, funda com
  ~4 a 6 ferramentas grandes.
- **Tipo desconhecido** (vindo de um backup de uma versão futura): não invalida o backup; aparece com uma
  forma genérica (caixa com o código). Inválido é só a estrutura: sem `id`, `drawers` fora de 7, ids
  repetidos, `out` sem `who`.
- **Tempo:** datas em texto ISO, como o `checkedAt` do kanban; o relógio é injetável nas funções de estado
  e no backup. Os exemplos guardam deslocamentos relativos (ex.: calibrado há 170 dias) e viram datas na
  hora de montar, para o torquímetro "perto de vencer" nunca envelhecer.
- **Calibração:** qualquer ferramenta pode ter; o torquímetro já nasce com validade de 180 dias, os outros
  tipos sem calibração até alguém preencher.
- **Busca:** os resultados ganham um campo `kind` ("material" ou "ferramenta") e vêm na mesma lista,
  ordenada e distribuída por hangar como hoje; a parte de materiais não muda de formato.
- **Ids:** `G-NN` único por hangar, como os kanbans.
- **Posição:** gaveteiro e kanban se bloqueiam (mesma `collisionAt`), e gaveteiro pode ficar dentro de
  áreas, como o kanban.
- **Tela estreita:** abaixo de ~720 px, o cartão vai para baixo da cena, e a gaveta ocupa a largura toda.

## Para o construtor decidir

- O formato exato de cada ferramenta no código (reconhecível de cima e de lado, poucas centenas de
  triângulos).
- O algoritmo de distribuição na gaveta (grade simples basta; 15 chaves de mandril cabem numa rasa, 4
  furadeiras numa funda).
- Onde ficam os arquivos novos, seguindo o padrão do kanban (domain/cabinet, scene/hangar, ui/hangar).
- Como a busca devolve resultados de ferramenta sem quebrar a de materiais.
