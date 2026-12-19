# Caixa com gavetas e chapinhas — desenho

Data: 2026-12-18 · Pedido do Wel, com duas fotos de referência (caixa com gavetas e caixa sanfonada). Ele
escolheu **com gavetas**. Muda a aparência da caixa de `2026-12-18-caixa-de-ferramentas-design.md` e
acrescenta as chapinhas; tudo o que não está aqui continua como naquele desenho.

## Por quê

- A caixa de hoje é uma bandeja só, e as outras ficam escondidas atrás de bolinhas. Não parece uma caixa de
  verdade.
- Na fábrica, cada pessoa tem **15 chapinhas de identificação**, que dizem quem pegou cada ferramenta. Então o
  normal é pegar até 15. De vez em quando faltam, e se usa a chapinha de outra pessoa. O app não sabe disso.

## Metas

- Uma caixa vermelha e preta, com gavetas que abrem e fecham sozinhas conforme as ferramentas chegam.
- 15 ferramentas cabem na caixa no uso normal.
- Saber num olhar quantas chapinhas restam e, passando de 15, de quem é a emprestada.

## Fora do escopo

- Marca da foto. Escolher em qual gaveta cada ferramenta vai. Mudar a quantidade de chapinhas por pessoa.
- Descontar a chapinha emprestada da conta do dono: ela só aparece com o nome dele.
- Desenhar a chapinha no lugar vazio da gaveta do hangar (o selo "Na sua caixa" e o "Falta" continuam).

## Anti-metas

- Bloquear a retirada por causa de chapinha: a regra real permite emprestar, e bloquear faria a pessoa pegar
  sem registrar.
- Ferramentas menores que hoje a ponto de atrapalhar o toque, ou a caixa tapar a gaveta do hangar.

## Abordagens

Medida: 200 sorteios de 15 ferramentas entre os 17 tamanhos que existem no app.

1. **Com gavetas (escolhida pelo Wel).** 5 gavetas de 60 × 36 cm guardam as 15 em 96% dos sorteios. Mostra
   uma gaveta por vez.
2. Sanfonada: mostra tudo junto, mas com bandejas estreitas como as reais (até 22 a 26 cm) só 5% couberam.
   Alargar as bandejas encolheria muito as ferramentas na tela.

## Como funciona

### A caixa

- Corpo vermelho com laterais e tampa pretas, alça, duas travas e puxadores claros de ponta a ponta.
- No alto da frente, um painel com as 15 chapinhas. Embaixo, **5 gavetas iguais** (na conversa eram 4 mais o
  compartimento de cima; 5 iguais guardam o mesmo e funcionam todas do mesmo jeito).
- Cada frente mostra quantas ferramentas tem dentro. Se as 5 não bastarem, aparece mais uma gaveta embaixo.

### Duas vistas

- **Caixa inteira:** de frente, com todas as gavetas fechadas e as contagens. Tocar numa frente a abre.
- **Gaveta aberta:** a gaveta sai, desce e se inclina para quem olha, na frente do corpo. Ficam visíveis a
  gaveta, com a espuma e as ferramentas, e o painel das chapinhas acima dela. As outras frentes ficam atrás;
  para elas não ficarem escondidas, a barra troca as bolinhas por botões numerados com a contagem (1·3, 2·4…).
- Mostrar a gaveta e todas as frentes juntas deixaria as ferramentas com cerca de metade do tamanho de hoje.
  Assim elas ficam perto do tamanho atual.
- Tocar na frente da gaveta aberta a recolhe e mostra a caixa inteira.

### Pegar, levar e devolver

- Chegou uma ferramenta: a gaveta que tem lugar abre sozinha, e a ferramenta voa para o recorte dela. Se ela vai
  para outra gaveta, a atual fecha e a nova abre durante o voo. A animação não trava o toque.
- Levar e devolver seguem as regras atuais. No fim, em vez de baixar a tampa, a gaveta fecha, as travas batem
  e a caixa recolhe.
- Com "reduzir movimento", as gavetas trocam sem deslizar.

### Chapinhas

- São 15 por pessoa. Cada ferramenta separada ou com você ocupa uma, e devolver a libera. Na barra:
  **"9 de 15 chapinhas"**.
- No painel: livre = chapinha de metal; separada, ainda não registrada = amarela; com você = gancho vazio.
- Contam todas as retiradas abertas da conta, também as de outro hangar, porque as 15 são da pessoa. No app
  local (sem nuvem), contam as do hangar aberto.
- **Passou de 15:** o aviso aparece ao separar ("2 acima das suas 15"). Ao levar, uma janela lista as que
  passaram (as últimas separadas) com o campo "Chapinha de quem?" em cada uma. O primeiro nome preenche os
  outros, e cada um pode ser trocado. Sugere nomes já vistos nas retiradas.
- O nome pode ficar em branco: grava como "chapinha emprestada, sem nome". Cancelar a janela não leva nada.
- A emprestada não ocupa uma das suas 15 e continua emprestada até voltar, mesmo que uma sua fique livre.
- A ferramenta fica **no nome de quem pegou**, com "chapinha de Fulano" junto: no cartão da ferramenta, na
  Conferência FOD e no fechamento de turno.
- O botão Retirar do cartão segue a mesma conta e faz a mesma pergunta.

## Banco (só com o ok do Wel)

- Uma coluna nova em `tool_checkouts`: `badge_owner_name`, texto de até 120 letras. Vazia (null) = chapinha
  própria; texto em branco = emprestada sem nome. As retiradas antigas contam como chapinha própria.
- Não muda quem pode ler ou gravar. O carimbo do servidor (quem e quando) continua igual e a devolução não
  altera a coluna.
- Aplicar antes de publicar o app. O app só envia a coluna quando há emprestada.
- App local: o mesmo dado vai dentro do campo `out` da ferramenta.

## Restrições

- Regras (conta das chapinhas, quais são emprestadas, gaveta a mostrar) no domínio, testáveis no Node.
- scene não importa ui nem app; arquivos de produção até 300 linhas; cores da interface só pelas variáveis.
- A arrumação por bandeja (`packTrays`, 60 × 36 × 8 cm) já serve: cada bandeja passa a ser uma gaveta.
- A caixa continua desenhada por cima da cena, sem custo quando recolhida.

## Deixado para quem constrói

Medidas do corpo, curvas e tempos das gavetas, desenho da chapinha, textos curtos, nomes de arquivos.

## Como saber que deu certo

- Separar 15 ferramentas variadas no PC e no celular: cada uma cai na gaveta que abre, e nenhuma se perde.
- A 16ª pergunta de quem é a chapinha, e o nome aparece na Conferência FOD de outro aparelho.
- Devolver uma das 15 e pegar outra: sem pergunta.
- Com a gaveta aberta no PC, a espuma tem pelo menos 85% da largura que tem hoje; no celular, a mesma largura.
