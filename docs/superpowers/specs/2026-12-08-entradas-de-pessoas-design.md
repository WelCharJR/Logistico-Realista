# Entradas de pessoas e corredor do andar de cima — design

Aprovado em conversa com o Wel (08/12/2026). Constrói em cima das salas do hangar
(`docs/superpowers/specs/2026-12-07-salas-do-hangar-design.md`).

## Por que

Nos hangares reais o número de entradas de pessoas e a posição delas mudam de prédio para prédio. Hoje
o app tem uma porta de pessoal fixa no meio da parede da frente de todo hangar. O Wel quer o hangar mais
perto do real.

Como é no real (palavras do Wel):

- Antes de entrar há um **corredor curto** e, no fim dele, uma **catraca**.
- **Dentro do corredor há uma escada** que sobe para o andar de cima, onde ficam as salas de cima.
- Um hangar tem **2, 4…** desses corredores, depende de cada um.
- Lá em cima, um **corredor liga as salas**, e você passa de uma sala para a outra.
- **Alguns** hangares têm salas com escada própria, mas a maioria é pelo corredor de entrada.

## Objetivos

- Cada hangar tem o próprio número de entradas, cada uma na posição real ao longo das paredes compridas.
- Cada entrada mostra porta, corredor, catraca e escada.
- O andar de cima é alcançado pela escada das entradas, por um corredor de cima que liga as salas de cima
  da mesma parede.
- Uma sala de cima pode ter, opcionalmente, a escada própria de hoje.

## Fora do escopo

- Entradas nas pontas (paredes dos portões). Fica para depois. Seria a abordagem 2.
- Entrada no andar de cima. Entrada é só no térreo.
- Conteúdo interno das salas, pessoas ou animação da catraca.
- Portas de tamanhos diferentes (simples e dupla).

## O que não pode acontecer

- Um hangar que já existe perder a porta de hoje ou mudar de aparência sem o Wel mexer.
- Uma sala de cima que já existe perder a escada (e com isso o acesso) só por atualizar o app.
- O corredor de cima atravessar o hangar, passar por cima de um portão ou de uma entrada da logística.

## Abordagens consideradas

1. **Entrada como um tipo de sala** (escolhida pelo Wel). "Entrada" vira mais um tipo na lista `rooms`,
   só no térreo e com desenho próprio. Aproveita encaixe, arrasto, cartão, busca, lista e celular das
   salas. O corredor de cima é calculado a partir das salas e entradas. Troca: entradas só nas paredes
   compridas, as mesmas das salas, onde fica o andar de cima que a escada atende.
2. **Lista própria `entrances`.** Permitiria entradas nas pontas, mas repete toda a ligação das salas
   (a parte mais trabalhosa das salas). Cerca de duas vezes o trabalho.
3. **"Peças de parede" genéricas.** É a mais flexível, mas refaz as salas recém-entregues sem ganho
   visível agora.

## Como fica

### A entrada (tipo de sala `entrada`)

- **Tipo novo em `ROOM_TYPES`:** `entrada`, rótulo "Entrada de pessoas", nome padrão "Entrada", cor
  azul dos detalhes do hangar. Só térreo: o cartão não oferece "Andar de cima" para ela, e normalizar
  força `floor: 0`.
- **Por dentro da parede** (confirmado pelo Wel): a entrada ocupa o piso do hangar, encostada na parede,
  como as salas. Por fora a parede fica reta: de fora, a entrada é só um vão com a porta, e o contorno
  do prédio no pátio não muda.
- **Tamanho:** padrão 3 m ao longo da parede por 5 m para dentro. Mínimo 3 m de comprimento (corredor
  mais a escada de 1,2 m) e 5 m de profundidade (a escada sobe 3,5 m em 5 m, o `STAIR_RUN` de hoje).
  Máximo de comprimento 8 m e de profundidade 8 m.
- **Regras:** as mesmas de uma sala do térreo. Não cobre outra sala, portão ou faixa livre da entrada
  da logística, nem móveis e estações.
- **Desenho**, no lugar da caixa da sala:
  - porta na parede (moldura azul, folha cinza, placa verde de saída, igual à porta de hoje), com o vão
    aberto na parede do hangar;
  - duas paredes laterais baixas (altura do andar, 3,5 m) formando o corredor;
  - no fim do corredor, do lado do hangar, uma linha de catracas;
  - a escada encostada numa das paredes laterais, subindo do fundo do corredor em direção à parede;
  - faixa de pedestres branca no piso, saindo da catraca para o hangar.
- **Escada só quando precisa:** a escada aparece só se houver alguma sala de cima na mesma parede.
  Sem andar de cima, a entrada tem porta, corredor e catraca.
- **Cartão:** igual ao de uma sala (nome, tipo, comprimento, profundidade, Mover, Apagar), sem o andar.
- **Adicionar:**
  - no PC, o botão de adicionar sala ganha a escolha "Entrada";
  - no celular, o "+" ganha o item "Entrada", ao lado de "Sala".
- **Mínimo de uma:** quando o hangar tem uma só entrada, o Apagar dela fica bloqueado, com a dica
  "O hangar precisa de pelo menos uma entrada".

### Hangares que já existem (sem nenhuma entrada)

- Continuam com a porta fixa de hoje no meio da frente, desenhada como hoje, com as mesmas regras: as
  salas não a cobrem e a câmera entra por ela quando não há portão.
- Nada é gravado no layout só por abrir.
- **Ao adicionar a primeira entrada**, a porta fixa deixa de existir: o vão, o desenho e a faixa de
  pedestres dela saem da parede, e as regras passam a valer só para as entradas.
- **Planta de exemplo (Gavião Peixoto):** cada hangar dela ganha uma entrada no meio da frente, no
  lugar da porta fixa.

### Andar de cima e corredor de cima

- **Escada própria das salas de cima:** a sala ganha o campo `ownStair` (sim ou não), com o switch
  "Escada própria" no cartão das salas de cima.
  - Sala de cima nova: `ownStair: false`.
  - Sala de cima já salva sem o campo: lida como `ownStair: true`, então nada muda para quem já montou.
  - Só a escada própria segue as regras de chão de hoje: `stairRect`, a exigência de lugar para a
    escada e o aviso "Sala sem lugar para a escada". Sem escada própria, não há esse retângulo nem
    essas regras.
- **Acesso:** uma sala de cima tem acesso se tiver escada própria ou se houver ao menos uma entrada na
  mesma parede. Sem acesso, o cartão avisa "Sem acesso: adicione uma entrada nesta parede ou ligue a
  escada própria". É um aviso e não impede salvar, como os outros avisos das salas.
- **Corredor de cima (calculado, não editável):** em cada parede comprida que tem salas de cima e
  entradas, uma passarela de 1,2 m de largura na altura do andar (3,5 m):
  - vai da escada da entrada mais distante de um lado até a escada da mais distante do outro,
    passando na frente de todas as salas de cima daquela parede, do lado do hangar (onde hoje fica a
    varanda);
  - liga as escadas das entradas e as salas de cima no caminho;
  - tem guarda-corpo do lado do hangar;
  - é apoiada em colunas onde não há sala do térreo embaixo;
  - nas salas de cima, substitui a varanda de hoje no trecho em que passa.
- **Profundidade da passarela:** fica na frente da sala de cima mais funda da parede, para todas as
  salas daquela parede ficarem atrás dela.
- **As colunas da passarela** contam como obstáculo no chão, como a escada das salas de cima hoje. Um
  móvel ou estação no caminho gera o aviso "Sala em cima de outro item" na entrada ou sala que criou o
  trecho, e não bloqueia.

### O que muda em outros lugares

- **Parede do hangar** (`buildHall`) e casca do pátio (`buildShell`): os vãos de porta na parede vêm
  das entradas, e a porta fixa só aparece sem entradas.
- **Câmera ao entrar** (`entryPoint`): sem portões, entra pela entrada mais perto. Sem entradas, entra
  pela porta fixa (como hoje).
- **Busca e lista:** a entrada aparece como as salas (grupo "Salas"), com o nome dela.
- **Tamanho mínimo do hangar** (`minHallFor`): já conta as salas, e as entradas entram por serem salas.

## Restrições

- As mesmas do projeto: camadas app → ui → scene → domain, no máximo 300 linhas por arquivo, cores CSS
  só por tokens.
- O formato salvo continua compatível: `rooms[]` só ganha o tipo `entrada` e o campo opcional
  `ownStair`. Backups antigos abrem; backups novos com `entrada`, abertos numa versão antiga, viram sala
  genérica (aceitável).

## Deixado para quem constrói

- Medidas finas do desenho: número de catracas, altura das paredes laterais, degraus, colunas.
- O lado da escada dentro da entrada (o de menor x, como as salas, se não houver motivo para outro).
- Como desenhar a passarela onde ela passa por cima de uma sala do térreo (apoiada no teto da sala).
- Texto exato das dicas, seguindo o tom das salas.

## Decisões tomadas depois da revisão do construtor (escolhas do Claude, o Wel pode corrigir)

1. **Subir da entrada para o corredor de cima.**
   - A escada da entrada sobe **da parede em direção ao hangar**, como a escada das salas de cima hoje:
     começa no chão junto da porta e chega a 3,5 m na ponta de dentro do corredor de entrada.
   - A entrada tem **laje de teto** na altura do andar (3,5 m) sempre que há escada, e o corredor de
     cima passa por cima dessa laje.
   - O corredor de cima fica na profundidade da sala de cima mais funda da parede **ou** da entrada
     mais funda, o que for maior, para a escada sempre chegar nele. Onde a sala é mais rasa, o piso de
     cima se estende até o corredor.
2. **Sala de cima em cima de uma entrada: não pode.** O vão da escada precisa ficar livre.
   `roomProblem` ganha o bloqueio `{ kind: "entrance-below" }`, com o texto "Em cima de uma entrada:
   a escada dela precisa de espaço".
3. **O corredor de cima nunca bloqueia nem é cortado.** Ele é calculado, e as regras ficam nas peças:
   - **Profundidade:** numa parede com entradas, a sala de cima e a entrada contam a passarela.
     `profundidade + 1,2 m` tem de caber em `metade da profundidade do hangar − 1`, o que evita que as
     passarelas das duas paredes se encontrem no meio. Se não couber, é o bloqueio "wall" de hoje.
   - **Portões e entradas da logística:** ficam nas pontas, e o corredor vai só entre as entradas e
     salas da parede, que já respeitam a folga das pontas. Ele passa por cima (3,5 m), e as colunas
     dele não ficam nas faixas livres das entradas da logística (são puladas ali).
   - **Colunas em cima de móvel ou estação:** só aviso (como o design já dizia).
4. **Hangar criado depois** ("Adicionar prédio" no pátio) já nasce com uma entrada no meio da frente.
   A porta fixa fica só como modo de compatibilidade para layouts sem entradas. Quem tem a planta de
   exemplo salva continua com a porta fixa até adicionar a primeira entrada (nada é gravado só por
   abrir).
