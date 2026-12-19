# Caixa de ferramentas — desenho

Data: 2026-12-18 · Ideia do Wel: uma forma rápida, interativa e animada de pegar as ferramentas do
trabalho, com "uma mochila ou caixa de ferramentas aonde as coisas vão ficando". Ele escolheu a opção A
(caixa 3D na frente da câmera).

## Por quê

Hoje cada ferramenta pede: abrir a gaveta, tocar nela, escolher a área, tocar em Retirar. Para 8
ferramentas são 8 voltas, e a devolução também é uma por uma. O objetivo é registrar tudo em segundos,
de um jeito gostoso de usar, sem afrouxar o controle contra FOD
(`2026-12-15-controle-de-ferramentas-fod-design.md`). (O porquê é leitura nossa; o Wel não corrigiu.)

Sobre o uso, nas palavras dele: se a operação é recorrente, a lista já é conhecida, mas "muitas vezes são
feitas coisas diferentes". Então montar a caixa na hora é o centro, e os kits nascem de caixas já montadas.

## Entregas

1. **Este desenho:** a caixa, o voo das ferramentas, levar e devolver.
2. Depois: "Guardar como kit" e "Repetir a última caixa" (kits precisam de tabela nova na nuvem).
3. Depois: gavetas que acendem com o que falta da lista, e passar a caixa para o colega.

As entregas 2 e 3 ganham desenho próprio. A 1 funciona sozinha e **não muda o banco**.

## Metas

- Um toque por ferramenta; a área é escolhida uma vez para a caixa toda.
- A ferramenta 3D sai da gaveta (ou do quadro) e pousa no recorte dela na espuma da caixa.
- A animação nunca trava o toque: cinco toques seguidos, cinco ferramentas voando juntas.
- Funciona no PC e no celular, para qualquer conta aprovada, fora do modo editar.

## Fora do escopo

- Kits, repetir caixa, gavetas acesas, passar a caixa (entregas 2 e 3).
- Brocas do brocário, rebites e peças.
- Registrar sem internet. Sons.

## Anti-metas

- O app dizer que a ferramenta saiu ou voltou sem o servidor ter gravado.
- A pessoa sair com ferramentas na caixa achando que já registrou.
- Devolver no automático uma ferramenta que não está ali.
- A caixa tapar a gaveta no celular.

## Abordagens

1. **Caixa 3D na frente da câmera (escolhida pelo Wel).** Acompanha de gaveta em gaveta; usa os modelos
   que já existem. Dá mais trabalho e pede cuidado no celular.
2. Bandeja 2D com silhuetas: mais simples e leve, sem a sensação de guardar a ferramenta.
3. Caixa no chão ao lado do gaveteiro: mais realista, mas a câmera vai e volta, e fica lenta.

## Como funciona

### Dois estados, sempre visíveis

- **Separada:** está na caixa, mas ainda não foi registrada. Vive só neste aparelho e não reserva nada.
- **Com você:** retirada gravada no servidor. Vem das retiradas abertas da conta neste hangar, também as
  feitas pelo botão Retirar de hoje ou em outro aparelho. A caixa não guarda cópia disso.

### Abrir

- Botão **Caixa** na tela do hangar e no cartão do gaveteiro e do quadro, com a contagem.
- Com a caixa aberta, tocar numa ferramenta a separa. Com a caixa recolhida, tudo é como hoje (abre o
  cartão da ferramenta, com Retirar).
- No modo editar a caixa não abre: ali o toque edita.
- A gaveta sobe na tela para não ficar atrás da caixa.

### Pegar

- A ferramenta voa em arco até a caixa, e o recorte com a silhueta dela aparece na espuma.
- O lugar na gaveta fica com o selo **"Na sua caixa"** (só para você; "Falta" continua sendo para retirada
  registrada).
- Tocar de novo, na caixa ou no recorte da gaveta, devolve. As outras não mudam de lugar.
- Calibração vencida: a ferramenta balança, não sai, e o motivo aparece.
- Se outra pessoa retirar uma ferramenta separada, ela sai da caixa com o aviso "Fulano acabou de retirar".
- Encheu a espuma: abre outra bandeja, e dá para trocar entre elas. Não há limite de ferramentas.
- Caixa de estampos e caixa do squeezer entram inteiras.

### Levar

- A área sugerida é a do gaveteiro da primeira ferramenta; dá para trocar, e vale para todas as separadas.
- **"Levar 5"** registra cada ferramenta no servidor. As confirmadas passam a "com você". A que outra
  pessoa já pegou volta para a gaveta com o aviso. Sem conexão, as que falharam continuam separadas.
- A tampa só fecha se todas foram confirmadas. Depois a caixa recolhe: "5 com você · Asa KC-390".

### Não esquecer de registrar

- A caixa recolhida com ferramentas separadas fica amarela: **"5 ainda não registradas"**.
- Sair do hangar com ferramentas separadas pergunta: Levar agora, Esvaziar ou Continuar depois.
- As separadas sobrevivem a fechar o app (por conta e hangar). Ao voltar, o aviso amarelo está lá, e as que
  não podem mais ser retiradas saem da lista, com aviso.

### Devolver

- **"Devolver"** abre a caixa com as ferramentas que estão com você. Você **toca em cada uma que está na
  sua mão** e ela fica verde. "Devolver 4 de 5" registra as marcadas.
- A marcada parte na hora (para a gaveta aberta; senão, na direção do gaveteiro), espera logo acima do lugar
  e só pousa quando o servidor registra. Recusada, volta para a caixa. Enquanto isso dá para devolver outras.
- A não marcada continua na caixa, à vista, e na conta: "5 com você". A caixa não fecha como completa
  enquanto sobrar alguma. (Mudança pedida pelo uso: o recorte vermelho de "falta" escondia as outras.)
- Não há "marcar todas": contra FOD, o toque em cada uma é a conferência.

### No celular

- A caixa fica recolhida numa faixa embaixo, com a contagem; abre um pouco quando chega uma ferramenta e
  recolhe. Tocar na faixa abre a caixa inteira.
- A faixa e a folha do celular não aparecem uma em cima da outra: com a caixa aberta, a folha recolhe.

### Movimento

- Voo de cerca de 0,45 s; várias em sequência saem com 60 ms entre elas; tampa de cerca de 0,35 s.
- Com "reduzir movimento" no aparelho, nada voa: a ferramenta some de um lado e aparece no outro.

### Sem nuvem (app local)

- A caixa pergunta "Quem está pegando?" uma vez e grava no campo `out` do layout, como hoje. "Com você" são
  as ferramentas com esse nome.
- Com a nuvem carregando ou sem conexão, dá para separar, mas Levar e Devolver ficam desligados, com o motivo.

## Restrições

- A caixa é desenhada por cima da cena (móveis e paredes nunca a cortam) e some do custo quando recolhida.
- As regras (separadas, bandejas, o que pode levar) ficam no domínio, testáveis no Node.
- scene não importa ui nem app; arquivos de produção até 300 linhas (`drawerView.js` e `pointerInput.js` já
  estão no limite, então a caixa nasce em arquivos próprios).
- Reaproveitar: `createToolModels`, `toolSilhouette`, `buildFoam`, `packDrawer`, `useToolCheckouts`, e o
  recuo da câmera que a folha do celular já usa.
- Registrar em lote = uma gravação por ferramenta, em paralelo: uma recusada não derruba as outras.

## Deixado para quem constrói

Medidas e cor da caixa, curva do arco, textos curtos, lugar exato do botão Caixa, nomes de arquivos.

## Como saber que deu certo

- Pegar 5 ferramentas de 2 gavetas e levar com 5 toques nelas, mais abrir a caixa, abrir as gavetas e Levar.
- Dois aparelhos disputando a mesma ferramenta: um leva, o outro vê a ferramenta voltar e o aviso.
- A Conferência FOD mostra o mesmo que a caixa, sem mudança nela.
- No celular, a gaveta inteira continua visível com a faixa recolhida.
