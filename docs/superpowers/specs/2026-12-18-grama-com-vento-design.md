# Grama baixa com vento no pátio — desenho

Data: 2026-12-18. Aprovado pelo Wel no chat ("Pode seguir").

## Por quê
Dar mais uma animação viva ao cenário do pátio: uma grama bem baixa que se mexe com o vento,
no mesmo ritmo das árvores, que já balançam.

## Objetivos
1. **Ondas no gramado (todos os aparelhos):** faixas levemente mais claras correm pelo gramado na
   direção do vento, no mesmo compasso das rajadas das árvores. Visíveis de qualquer altura,
   custo quase zero (só no shader do chão).
2. **Folhas de grama (só perto da câmera, níveis Alto e Ultra):** um tapete de folhinhas baixas
   (≈ 18–30 cm; 10–18 cm sumia na câmera do pátio, que fica a 30 m ou mais — ajustado após ver no navegador) em volta do ponto que a câmera olha, balançando com a mesma rajada. Só em cima
   do gramado (nunca em rua, pista, pavimento ou prédio); somem aos poucos com a distância e
   desligam quando a câmera está longe demais para vê-las.
3. **Movimento reduzido:** com `prefers-reduced-motion`, ondas e folhas param (como as árvores).

## Fora do escopo
- Grama dentro do hangar ou na vista do hangar (o pátio em volta do hangar só ganha as ondas).
- Grama na paisagem de fora do gramado do pátio.
- Interação (grama que deita quando algo passa).

## Antiobjetivos
- Deixar o pátio mais lento: no nível Padrão não há folhas; o medidor de quadros do app deve
  continuar escolhendo o mesmo nível que escolhia antes em máquinas médias.
- Grama atravessando ruas, pista ou prédios.
- Cor do gramado visivelmente diferente parado (as ondas são sutis, ±6–8% de brilho).

## Restrições do projeto
- Camadas: o novo código é de `scene/` (pode usar `domain/`, nunca `ui`/`app`).
- Arquivos de produção ≤ 300 linhas; textos e comentários em português.
- Reaproveitar o vento existente (`scene/site/treeWind.js`: `createWind`, uniforms `uTreeTime`,
  `uTreeWind`, `uTreeDir`), para a rajada passar na grama e nas árvores juntas.
- Three.js 0.187, WebGL2.

## Abordagens consideradas
- **A. Só folhas de grama:** bonito de perto, mas do alto (câmera ≥ 30 m) quase não aparece e pesa.
- **B. Só ondas no chão:** barato e visível de longe, mas não tem "grama de verdade".
- **C. As duas (escolhida):** ondas sempre + folhas perto da câmera em Alto/Ultra. Wel aprovou.

## Como (decisões)
- **Ondas:** patch no material do gramado (`grassMat` em `createSiteLayer`), encadeado com o
  `patchGroundDetail` já existente (onBeforeCompile em cadeia, cache key própria). Usa a posição
  de mundo, `uTreeDir`, `uTreeTime` e a mesma onda de rajada das árvores
  (`0.55 + 0.45·sin(dot(xz, dir)·0.012 − t·0.9)`) mais uma faixa curta; amplitude escalada por
  `uTreeWind / WIND.strength` (zero com movimento reduzido).
- **Folhas:** uma `InstancedMesh` de tufos (3 folhas finas cruzadas, poucas faces) numa grade fixa
  de ~90 × 90 m que "segue" o alvo da câmera no shader (posição = alvo encaixado na grade + deslocamento
  com módulo), sem CPU por quadro. Cada tufo tem altura, giro e tom variados (atributos por instância).
  Vento no vertex shader: dobra ao quadrado da altura, mesma rajada, mais um tremor rápido.
- **Máscara do gramado:** função pura que, para uma janela quadrada em volta do alvo, marca cada
  célula (≈ 0,5 m) como gramado ou não, usando `surfaceAt` e o retângulo dos prédios (com folga).
  Vira uma `DataTexture` lida no vertex shader; recalculada quando o alvo anda mais que ~1/4 da
  janela ou quando a fábrica muda. Fora do gramado, o tufo some (escala 0).
- **Distância:** tufos encolhem até sumir na borda da janela; a malha inteira é escondida quando o
  raio da câmera passa de ~150 m.
- **Qualidade:** novo campo `grassBlades` em `QUALITY` (padrão: false; alto e ultra: true), ligado
  pelo `siteRender` como já é feito com `treeShadows`. As folhas não projetam sombra.

## Fica a cargo de quem constrói
Formato exato do tufo, cores (partindo de `GRASS_COLOR`), densidade fina (alvo ≤ ~100 mil tufos),
constantes de tremor, desde que respeitem o acima.
