# Entrar no hangar pelo teto — desenho curto

## Por quê
No pátio a vista já é de cima. Hoje a entrada desce até o portão (na altura do chão, olhando para dentro) e, já no hangar,
sobe de novo até a vista de cima: um caminho em "V" que não combina com a vista do pátio. Wel quer que a câmera vá até o
prédio por cima, o teto abra e ela desça por ali.

## Abordagens
- A) Metades do telhado deslizando para os lados (teto retrátil): mais "abrir", mas o telhado teria de virar duas peças.
- **B) Telhado sobe e some (escolhida por Wel):** o telhado se levanta enquanto fica transparente. Lê como abrir, e o
  telhado continua uma peça só.
- C) Telhado só fica transparente, com a câmera vindo de cima: mais barato, mas não parece abrir.

## Como fica
- **Entrar (pátio → hangar):** em 900 ms (o mesmo voo e a mesma curva de hoje), a câmera vai de onde está até ficar
  sobre o centro do hangar. Ela mantém a direção atual, para não girar à toa, e para numa distância em que o galpão
  inteiro cabe na tela, um pouco mais longe que a vista padrão do hangar. Ao mesmo tempo, o telhado sobe 6 m e
  fica transparente (opacidade de 1 a 0). No fim, a tela do hangar aparece nessa mesma vista e termina o voo descendo
  até a vista padrão, como a chegada já faz hoje.
- **Sair (hangar → pátio):** a câmera do hangar sobe até essa mesma vista em cima do teto. O pátio abre ali, e o
  telhado desce dos 6 m de volta ao lugar enquanto reaparece. Depois a câmera recua até a vista do pátio de antes
  da entrada.
- O portão deixa de ser usado na entrada e na saída.
- O "Ir até" da busca, o pulo de um hangar para outro e o "reduzir movimento" (que entra direto, sem voo)
  continuam iguais.
- PC e celular funcionam igual.

## Não é
- Não mexe no modelo 3D do prédio: durante o voo já aparece a casca desenhada em código, e é o telhado dela que sobe.
- Não muda nada dentro do hangar além do ponto de partida da chegada e do ponto final da saída.

## Fica para quem constrói
- A distância exata da vista em cima do teto. A regra é que o galpão inteiro caiba e que a câmera fique um pouco
  mais longe que a vista padrão, para a chegada ainda descer.
- O que fazer com `entryView` e `entryPoint` se ninguém mais usar.
