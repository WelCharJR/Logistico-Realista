# Itens pertencem às áreas + estação Bordo de ataque — design curto

Data: 2026-12-15 · Aprovado pelo Wel ("Pode seguir").

## Por quê

Ao olhar o hangar, o Wel quer saber de quem é cada coisa ("este gaveteiro é da estação da asa do
KC"). E quer estações prontas para a confecção do bordo de ataque do Super Tucano e do KC-390.

## Itens da área

- **Pertencer é automático pela posição**: kanban, gaveteiro, quadro, brocário e pescador pertencem à
  área cujo contorno contém o centro deles. Nada é guardado; mover o item muda a área.
- Fora de qualquer área → "Sem área". Áreas sobrepostas → vale a de **menor área** (a mais específica).
- Onde aparece:
  - **card do item** (kanban, gaveteiro/quadro, brocário, pescador): linha "Área: <nome>";
  - **card da área**: "Nesta área" com os itens (tipo e nome); tocar num item leva até ele;
  - **busca**: o resultado mostra a área junto ("K-0123 · Asa KC-390");
  - **cena**: com a área selecionada, os itens dela ficam destacados.
- Não muda banco, contas nem formato salvo.

## Estação Bordo de ataque

- Tipo novo `leading` ("Bordo de ataque", placa "BORDO DE ATAQUE") nas estações prontas, para KC-390 e
  Super Tucano, ao lado de Fuselagem, Asa, Cauda, Montagem final e Gabaritos.
- Tamanho (comprimento × largura, já com plataforma e corredor): KC-390 9 × 5 m, Super Tucano 6 × 3,5 m.
- Modelo 3D em código (como as outras estações): gabarito horizontal segurando o perfil em "D" do bordo
  de ataque; esqueleto = nervuras à mostra, revestimento = painel curvo sendo fixado, completa = peça
  pronta; plataforma de trabalho e carrinho de ferramentas.
- Etapas: Posicionar nervuras no gabarito · Fixar o revestimento · Furação · Rebitagem · Inspeção de
  qualidade. Materiais iniciais: os mesmos da Asa. Gabarito "GAB-BA-390-01" / "GAB-BA-ST-01".

## Abordagens consideradas

- **Pertencer calculado pela posição (escolhida)**: sempre certo depois de mover, sem migração.
- Guardar `areaId` em cada item: fica errado quando o item ou a área mudam; descartada.
- Para o 3D: modelo em código (escolhida, igual às outras estações) vs. GLB do Blender (mais detalhe,
  mas as estações mudam com o progresso, o que é mais simples em código).

## Fica com quem constrói

Cor do tipo novo, forma exata do destaque na cena, textos curtos, ordem das entregas.
