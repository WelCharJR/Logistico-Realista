# Várias estações por área, arrastáveis — desenho

## Intenção

Hoje cada área desenhada no hangar **é** uma estação: o tipo de peça, a aeronave, o andamento, o
status, os materiais e o gabarito ficam guardados na própria área, e a estação 3D é posta no centro,
encolhida para caber. Wel quer montar o hangar parecido com o chão de fábrica de verdade: uma célula
de trabalho (a área) com **várias estações**, arrumadas onde ele quiser **arrastando**. Exemplo:
a área "Asa KC-390" com a estação da asa e a do bordo de ataque lado a lado.

Decisão do Wel: a estação fica **presa à área** — não sai dela e anda junto quando a área se move ou gira.

## Objetivos

- A área vira a célula: tem nome, cor/tipo e uma **lista de estações**.
- "+ Estação" no card da área: escolher tipo de peça (asa, bordo de ataque, fuselagem, cauda,
  montagem final, depósito de gabaritos) e aeronave (KC-390 / Super Tucano). A estação nova aparece num
  espaço livre da área.
- No modo editar, arrastar a estação (mouse no PC; "Mover" no celular, como os outros itens) e girar
  de 15° em 15°. Ela não sai da área e não encosta em outra estação (aviso "Não cabe aí").
- Mover ou girar a área leva as estações junto.
- Cada estação tem o próprio card (tocar nela no 3D): andamento, status, materiais, gabarito,
  timelapse, remover. O card da área mostra as estações dela (em "Nesta área", com o status de cada uma).
- Tamanho real; só vira maquete (encolhida) se não couber na área nem sozinha — como hoje.

## Fora do escopo

- Estação solta fora de área (decidido: presa à área).
- Mudar o desenho 3D das estações, as etapas, os materiais padrão ou o cálculo de status.
- Copiar/colar estação entre áreas.

## Anti-objetivos (seria falha mesmo "funcionando")

- Um layout salvo hoje (nuvem ou aparelho) abrir diferente, perder andamento/status/materiais/gabarito
  de alguma estação, ou parar de abrir.
- Kanbans, gaveteiros e salas passarem por cima de uma estação, ou o GPS/carrinho atravessarem estações
  (hoje eles desviam da estação da área; precisam desviar de todas).
- Arrastar uma estação no modo consulta (só no modo editar, como o resto).

## Restrições

- Mesma pilha e regras do projeto: React 18 + Three.js, Supabase (layout da fábrica salvo como JSON —
  não precisa de migração no banco), arquivos de produção com até 300 linhas, textos em português,
  cores só por tokens, camadas app → ui → domain, testes no Node para as regras.
- Layouts antigos são lidos como estão: uma área com tipo de estação e sem lista de estações vale como
  **uma estação** com os campos de hoje (tipo, aeronave, etapa, andamento, status, materiais, gabarito),
  no mesmo lugar e escala de hoje. A conversão acontece na leitura; a lista é gravada na primeira edição.
- Funciona no PC e no celular.

## Abordagens consideradas

1. **Estações dentro da área (escolhida).** `área.estações = [{ id, tipo, aeronave, etapa, andamento,
   status, materiais, gabarito, x, z, rotação }]`. Mover/girar a área aplica o mesmo deslocamento/giro
   às estações. Combina com a decisão "presa à área" e mantém área = célula.
2. Estações como itens soltos do hangar (como gaveteiros), pertencendo à área pela posição. Mais
   flexível, mas Wel decidiu que a estação não sai da área; e mover a área não levaria as estações.
3. Manter uma estação por área e só permitir arrastar. Não atende "colocar outras estações na área".

## Decisões de como (do Wel e minhas)

- Do Wel: estação presa à área, anda junto com ela.
- Minhas (pode corrigir):
  - Posição da estação guardada em coordenadas do hangar (x, z, rotação em graus, como os outros
    itens). Mover/girar a área move/gira as estações junto (mesmo centro de giro da área).
  - Editar os vértices da área não mexe nas estações; se uma ficar parcialmente fora, o card dela avisa
    "Fora da área — arraste para dentro" (nada some).
  - A área continua com o próprio tipo (cor, rótulo, "Ponto de recolha", "Área genérica"). Uma área
    criada pelos modelos prontos ("station-wing" etc.) nasce com o tipo e **uma** estação desse tipo,
    como hoje.
  - Ids de estação próprios e únicos no hangar ("E-01", "E-02"…), para seleção, busca e card.
  - Setas de fluxo (fuselagem/asa/cauda → montagem final) passam a ligar estações, não áreas.
  - "Remover estação" pede confirmação; a área fica (vazia, só piso e placa).
  - Escala: cada estação usa o tamanho real (FOOTPRINT) se couber na área; se não couber nem sozinha,
    encolhe como hoje (mínimo 0,12).

## Aparelhos com a versão antiga do app

Resposta do Wel: por enquanto só ele usa o app. Fica aceito o risco: o formato novo (lista de estações
na área) não precisa ser respeitado por versões antigas; Wel atualiza os aparelhos dele depois do
envio. A conversão de área antiga em uma estação é feita na leitura e gravada na primeira edição.

## Decisões da revisão do construtor (minhas, marcadas para o Wel conferir)

- **Totem, placa e situação da área com várias estações:** sem desenho 3D novo. O totem da área acende
  o **pior** status entre as estações dela (parada > aguardando material > em montagem > livre) e
  escreve "N estações · pior situação". A lista do hangar, a busca e o resumo da área mostram o mesmo.
  Área sem estação: totem apagado, como uma área genérica hoje.
- **O que o tipo da área passa a controlar:** só cor, rótulo do piso e a sugestão do "+ Estação".
  - Trocar o tipo da área no card **não** cria nem apaga estações (estações entram e saem só por
    "+ Estação" e "Remover estação").
  - Qualquer área pode ter estações de qualquer tipo, menos "Ponto de recolha".
  - Rótulo do piso: o tipo da área; a aeronave aparece só se todas as estações forem da mesma.
  - Kanbans, gaveteiros, pescadores e salas passam a ser barrados pelas **estações** (não mais pelo tipo
    da área), e o GPS e o carrinho desviam de todas as estações.
- **Colisão nos dois sentidos:** criar, arrastar ou girar uma estação confere a área, as outras estações
  e os itens do hangar (kanbans, gaveteiros, pescadores, brocários, salas) com as regras de encaixe de
  hoje; mover ou girar a área inteira também é recusado ("Não cabe aí") se alguma estação cairia em cima
  de um item. Caminhos desenhados não bloqueiam (como hoje).

## Fica para o construtor

- Como reaproveitar o 3D: a dica é tratar cada estação como uma "área virtual" (retângulo do tamanho da
  estação em x, z, rotação) para os construtores de hoje (`stationFit`, `buildStationModel`, timelapse,
  trabalhadores) quase sem mudança.
- Onde nasce a estação nova (primeiro espaço livre; se não houver, avisa "Área sem espaço livre").
- Arrastar no PC: reaproveitar o arraste de itens (dragItem) com a regra "dentro da área, sem encostar";
  no celular, o "Mover" por toque (tapMove).
- Organização dos arquivos e os testes.
- Todos os lugares que hoje leem "a estação da área" (status, card, lista, GPS, carrinho, salas, kanbans,
  fluxo, trabalhadores, timelapse, busca) passam a ler "as estações da área".
