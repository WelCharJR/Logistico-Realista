# Armário pescador — design

Data: 2026-12-05 · Aprovação: pendente (Wel) · Lido por um revisor; perguntas respondidas

## Por quê

Na fábrica, além do kanban e do gaveteiro de ferramentas, o pessoal decidiu usar **caixas pescador**. O Wel acha o formato ruim, mas ele foi adotado, então o app precisa representá-lo.

- **A caixa:** tem várias caixinhas, normalmente 5 de cada lado. Na tampa de cada caixinha vem o **nome do conteúdo** e o **código** do material, o mesmo código usado no kanban.
- **O conteúdo:** às vezes vem de um kanban, às vezes o material **só existe** na caixa pescador.
- **Onde ficam:** empilhadas num **armário pequeno** junto da produção, para ficar ao lado de quem está produzindo (daí o nome).

O que as pessoas querem saber no app: **onde a caixa está** e **o que tem dentro**.

## Metas

1. **Móvel novo no hangar: "Armário pescador".** Criar, mover, girar, renomear e apagar como o gaveteiro, no PC e no celular (incluindo o "+" e o arrastar do celular). Código próprio `PE-NN` (o próximo livre no hangar, como o `G-NN` do gaveteiro; `P-NN` já é usado pelos prédios do pátio) e um nome.
2. **Caixas empilhadas.**
   - O armário nasce com **10 caixas**, numeradas de baixo para cima (Caixa 1 é a de baixo).
   - No modo Editar dá para **pôr e tirar caixas**: a quantidade varia muito de área para área.
   - *(decisão do Claude)* Pôr e tirar caixas acontece sempre **no topo da pilha**, como numa pilha de verdade, então as caixas de baixo nunca mudam de número e "Caixa 3" continua sendo a mesma caixa. Para esvaziar uma caixa do meio, limpam-se as caixinhas dela.
   - Tirar a caixa de cima com conteúdo pede confirmação, dizendo quantas caixinhas preenchidas se perdem.
3. **Caixinhas.**
   - Cada caixa nasce no formato **2 × 5**: lado A (A1–A5) e lado B (B1–B5).
   - O formato muda raramente. No modo Editar dá para trocar o formato **de uma caixa**: 2 lados × 3 a 8 caixinhas por lado.
   - Diminuir o formato quando alguma caixinha que sairia tem conteúdo pede confirmação.
   - Cada caixinha guarda só o que está na tampa: **nome** e **código**. Uma caixinha sem nome e sem código é uma caixinha vazia.
4. **Busca.**
   - Digitar um código ou um nome encontra as caixinhas, ao lado dos kanbans e das ferramentas, neste hangar e nos outros, como já acontece hoje.
   - O resultado mostra "Pescador P-01 · Caixa 3 · A2".
   - Escolher o resultado leva até o armário (entrando no outro hangar, se for o caso), puxa a caixa para fora e destaca a caixinha.
   - O mesmo código no kanban e no pescador aparece nos dois grupos.
   - *(decisão do Claude)* A comparação é **a mesma da busca de kanban** (`matchSlots`): o código escolhido precisa ser igual (sem diferenciar maiúsculas), e o texto digitado é procurado dentro de "código + nome". Não é a regra `sameMaterial` das estações, para que o mesmo código apareça sempre nos dois grupos.
   - *(decisão do Claude)* Uma caixinha **só com nome** (sem código) também aparece na busca por texto. Escolhê-la leva até a caixinha sem travar a busca num código.
5. **3D.**
   - Um armário baixo e aberto na frente, com as caixas empilhadas em prateleiras (o formato do armário acompanha a quantidade de caixas).
   - Tocar/clicar numa caixa a puxa para fora e abre a tampa, como acontece com a caixa do kanban. As caixinhas mostram o nome em cima. Fora do modo aproximado, um clique no armário o seleciona.
6. **Cartão de conteúdo**, no estilo do cartão do gaveteiro:
   - lista as caixas, e cada caixa mostra a grade das caixinhas com nome e código;
   - no modo Editar dá para preencher ou limpar uma caixinha, pôr ou tirar caixas e trocar o formato de uma caixa;
   - no celular, abre na folha de conteúdo.
7. **As estações consideram as caixas pescador** (decisão do Wel).
   - Hoje uma estação marca como "Não encontrado" (`missing`) o material que nenhum kanban tem, e isso pode pô-la em "aguardando material".
   - Com o pescador: material que **não está em kanban** mas está numa caixinha passa a ter um estado próprio, `pescador`. O cartão da área mostra "No pescador PE-01 · Caixa 3 · A2".
   - Esse estado **não** bloqueia a estação nem gera aviso de estoque: sem quantidade, o app só sabe que o material tem lugar.
   - Se o material está **também** num kanban, vale o estado do kanban, como hoje, e o pescador aparece como lugar a mais.
   - Para casar o código da estação com o da caixinha, usa-se a mesma regra das estações com kanban (`sameMaterial`, que aceita sufixo).
8. **Funciona com tudo o que já existe:** nuvem (sincronização por prédio), sem internet (fila de pendentes), desfazer e refazer, backup exportado e importado (normalizado e validado como o gaveteiro), lista "Objetos do hangar" e "Ir até" do celular.

## Não metas

- **Quantidade, mínimo, alertas de estoque, "conferido em":** ninguém atualizaria isso no dia a dia, e o número ficaria errado. As caixinhas **não entram** nos números de estoque nem nos alertas do hangar.
- **Registrar "saiu para o posto X":** o Wel decidiu que as pessoas dificilmente marcariam, então o lugar mostrado é sempre o armário.
- **Ligar uma caixinha a um kanban específico:** a relação existe só pelo código igual, e a busca mostra os dois.
- **Mudar o kanban ou o gaveteiro:** nada no comportamento deles muda. A única mudança fora do pescador é a das estações (meta 7).

## O que não pode acontecer

- Apagar uma caixa ou diminuir um formato e perder conteúdo sem aviso.
- As caixinhas aparecerem como "estoque desconhecido" nos alertas ou nos números do hangar.
- Uma fábrica salva antes desta mudança (sem a lista de pescadores) quebrar ao abrir, ou um backup com pescador malformado derrubar o app: o backup é normalizado e validado.

## Abordagens consideradas

1. **Móvel novo no molde do gaveteiro — escolhida pelo Wel.** Tem os próprios dados (armário → caixas → caixinhas), o próprio 3D, o próprio cartão e a própria busca, seguindo os padrões do gaveteiro. Dá mais trabalho, mas o kanban e o gaveteiro ficam intactos.
2. **Reaproveitar o kanban:** descartada. As caixinhas virariam compartimentos com quantidade e alertas ("estoque desconhecido"), e toda mudança no kanban afetaria as caixas.
3. **Gaveteiro genérico ("móvel de guardar"):** descartada por agora. Mexeria em ferramentas, calibração e "saiu com", que funcionam hoje, e atrasaria a entrega.

## Como (decidido)

- **Dados no layout do hangar:** nova lista `pescadores`, ao lado de `kanbans` e `cabinets`.
  ```
  { id: "P-01", name, x, z, rotation,
    boxes: [{ id: "1", sides: 2, perSide: 5, cells: [{ id: "A1", name, code }] }] }
  ```
  - As caixinhas são identificadas por lado e posição: "A1".."A5" e "B1".."B5".
  - Uma fábrica sem a lista abre com `pescadores: []`.
- **Código numa camada própria do domínio**, `domain/pescador/`, como `domain/tools/` para o gaveteiro: medidas, criação, normalização e validação, edições, e busca.
- **Mesmos pontos de ligação do gaveteiro**, que o Graphify mostrou:
  - `useCabinet` → `usePescador`;
  - `cabinetLayer`/`buildCabinet` → camada e modelo do armário;
  - `drawerControl` → caixa que sai e abre;
  - `CabinetCard` → `PescadorCard`;
  - `matchTools` → `matchPescador` em `searchFactory`;
  - no celular: `items.js` (`LISTS`, `addPescadorAt`), as bolhas (`actionsFor`) e o menu "+".
- **Busca:** a mesma regra de comparação de `matchSlots` (ver meta 4).
- **Colisões e arrastar:** `placement.js` e `dragItem.js` ganham a nova lista, como o gaveteiro.

## Restrições

- Camadas app → ui → scene → domain, no máximo 300 linhas por arquivo de produção, cores só por tokens (testes de arquitetura, cores e contraste).
- Tema claro e escuro, PC e celular.
- Testes `node --test` para:
  - criação, normalização e validação;
  - o estado do material na estação: só no pescador, no kanban e no pescador, e em nenhum;
  - pôr e tirar caixas, trocar formato e preencher caixinha, incluindo o aviso de perda;
  - busca;
  - os itens do celular (criar, apagar e desfazer).
- Conferir de verdade no navegador:
  - PC e celular;
  - criar um armário;
  - preencher uma caixinha;
  - buscar pelo código e chegar à caixinha;
  - sem internet, editar e ver o envio quando a conexão voltar.

## Fica para o construtor

- As medidas exatas do armário e das caixas, e o visual do 3D.
- O texto exato dos avisos.
- Como a grade aparece no cartão no PC e no celular.
- O limite de caixas por armário (mínimo 1, sugestão de máximo 20).
- O ícone e a cor do móvel na lista e no "+".
- A ordem das tarefas.

## Ajuste do visual (Wel, 2026-12-05, com fotos)

O 3D da primeira versão não correspondia ao real. O que vale agora (dados, cartão, busca e estações não mudam):

- **Armário:** móvel baixo **branco**, mais largo que alto, com **duas portas** de puxador e **rodízios**. As caixas ficam dentro, atrás das portas. Código em cima.
- **Caixa pescador:** **bandeja rasa e larga** de base escura, com as caixinhas em **duas fileiras** (A na frente, B atrás), uma de cada lado de uma **espinha central**. **Cada caixinha tem a própria tampa transparente**, com dobradiça na espinha; o nome (ou o código) fica na tampa.
- **Abrir uma caixa:** as **portas abrem**, a caixa desliza para fora deitada, e as caixinhas e tampas aparecem. A caixinha destacada (pela busca ou pelo toque) **abre a própria tampa**. Fechar: a caixa volta e as portas fecham.
- **Clique:**
  - com as portas fechadas, clicar no armário só o seleciona;
  - as caixas se abrem pelo cartão ("Ver caixas" no celular);
  - com as portas abertas, clicar noutra caixa a abre.
- **Medidas (decisão do Claude):**
  - armário com 0,90 m de largura e 0,45 m de profundidade;
  - caixa de 6 cm de altura;
  - a altura do armário acompanha o número de caixas (10 caixas ≈ 0,83 m).
