# Versão realista do pátio — design

Data: 2026-12-03 · Repositório: WelCharJR/Logistico-Realista (cópia do Logistico, separada de propósito)

## Por quê

O Wel apresenta a proposta de mudança dos sistemas logísticos da fábrica de Gavião Peixoto (KC-390 e
Super Tucano) ao vivo, no PC dele. A versão atual é leve e parece um esquema: cores chapadas, árvores de
cone e cilindro. Para a apresentação, a fábrica precisa parecer real vista de cima. O desempenho já não é
uma restrição forte, porque o projeto roda só nessa máquina.

## Objetivos

- O pátio, visto do ângulo de câmera de hoje, deve parecer uma foto aérea viva: chão com textura, luz de
  céu real, sombras, profundidade nos cantos e neblina no horizonte.
- O editor continua funcionando como hoje: mover, criar, redimensionar prédios e desenhar terreno.
- Ter um seletor de qualidade, com escolha automática pela capacidade da máquina.

## Fora do escopo

- Câmera ao nível do chão ou em primeira pessoa. O ângulo e os controles da câmera **ficam como estão**
  (decisão do Wel).
- Interior dos hangares. Fica igual ao de hoje e não recebe o tratamento realista nesta etapa.
- Fachadas detalhadas para ver de perto.
- Trocar o motor gráfico.

## Anti-objetivos (fracasso mesmo que "funcione")

- Uma textura ausente quebra a tela ou deixa o chão preto ou rosa.
- O editor fica travado ou impreciso por causa do visual: arrastar um prédio precisa continuar fluido.
- Um arquivo baixado da internet vai para o git.
- Uma imagem ou marca da Embraer entra no projeto. Só material genérico CC0 é permitido.

## Restrições

- Three.js 0.187, que já está no projeto. Tudo o que é usado vem de `three/examples/jsm`: `EffectComposer`,
  `RenderPass`, `GTAOPass`, `SMAAPass`, `OutputPass`, `RGBELoader`/`HDRLoader`, `GLTFLoader`. **Nenhuma
  dependência nova.**
- As regras do projeto continuam valendo: camadas app → ui → scene → domain, teto de 300 linhas por
  arquivo (`architecture.test.js`) e `npm test` passando.
- Este ambiente de desenvolvimento **não alcança** ambientCG nem Poly Haven. O download dos recursos
  roda no PC do Wel.
- Os recursos baixados ficam em `public/recursos/`, que entra no `.gitignore`. O repositório guarda
  apenas a lista do que baixar.

## Abordagens consideradas

- **A. Melhorar o Three.js existente (escolhida pelo Wel).** Mantém o editor e todo o código; o visual
  sobe com texturas PBR, céu HDRI, pós-processamento e árvores em modelo real.
- B. Trocar de motor (Babylon.js, Unreal). Visual um pouco melhor, mas exige reescrever o pátio, o
  editor e os hangares. São semanas para recuperar o que já existe.
- C. Iluminação pré-calculada no Blender. Fica lindo parado, mas quebra a cada edição, e o editor é o
  ponto forte da demonstração.

## Como funciona hoje (o que muda)

- `scene/site/siteStage.js`: renderizador, céu em degradê feito em canvas, `Fog` linear, luz
  hemisférica, sol com sombra de 4096 restrita aos prédios, luz de preenchimento e tom ACES.
- `scene/site/createSiteLayer.js`: grama plana (cor lisa), paisagem de plantações (`landscape.js`, um
  canvas), árvores (`trees.js`, InstancedMesh de cone e cilindro com vertexColors).
- `scene/site/terrainLayer.js`: todo o terreno (ruas, pista, taxiway, pavimento, estacionamento) numa
  malha só com vertexColors (`terrainGeometry.js`).
- `scene/site/buildShell.js` e `buildOtherShell.js`: prédios com materiais de cor lisa e vertexColors.

## Design

### 1. Recursos (texturas, céu, árvores)

- `recursos.json` na raiz lista cada recurso: id, URL da fonte CC0, arquivos esperados e licença.
  - Texturas PBR do ambientCG (cor, normal, aspereza; AO quando houver), em resolução 2K: grama, asfalto,
    asfalto de pista (mais claro), concreto de pátio, terra batida, telhado metálico ondulado, parede
    metálica, solo de plantação.
  - Um céu HDRI do Poly Haven, de dia limpo com sol a meia altura, em 4K.
  - Dois ou três modelos de árvore de copa larga do Poly Haven, em GLB ou glTF.
- `scripts/baixar-recursos.mjs` (`npm run recursos`): lê a lista, baixa o que falta para
  `public/recursos/<id>/`, extrai os ZIPs e informa o que baixou e o que falhou. Usa só `fetch` do Node
  e um extrator de ZIP mínimo (escrito no script ou com `node:zlib`, sem dependência nova). Roda de novo
  sem baixar outra vez o que já existe.
- `scene/recursos/` carrega tudo com cache. **Cada recurso tem um substituto:** se o arquivo não carregar,
  o material volta à cor atual e a árvore volta ao cone. Um único aviso no console lista o que faltou.

### 2. Materiais do chão e dos prédios

- Grama, plantações e terreno ganham textura PBR com coordenadas de mundo (UV = x, z ÷ tamanho do
  ladrilho, por tipo). Assim a textura não estica com o tamanho da peça.
- O terreno continua numa malha só e com um único material, porque a ordem dos triângulos decide quem
  fica por cima. Cada vértice informa qual textura usar (asfalto, concreto, terra ou nenhuma, para a
  pintura), e o shader escolhe. Ver "Decisões minhas". A seleção e as marcas de rascunho continuam como
  hoje.
- Para disfarçar a repetição da grama, a textura é misturada com uma segunda escala da própria textura
  e com um ruído grande de cor. Pode ser feito com `onBeforeCompile` no `MeshStandardMaterial`.
- Os prédios recebem telhado metálico e parede com textura. A faixa azul continua lisa, porque é a
  identidade visual que o Wel quer manter.

### 3. Luz e céu

- O céu HDRI vira `scene.environment` (luz de ambiente e reflexos) e `scene.background`. O sol direcional
  continua, alinhado ao sol do HDRI, com a sombra restrita aos prédios como hoje.
- A neblina passa a ser exponencial (`FogExp2`), com a cor do horizonte do HDRI.
- O tom passa de ACES para **AgX**, aplicado no `OutputPass`.
- Sem HDRI, a cena volta ao céu em degradê e à luz atual.

### 4. Pós-processamento

`EffectComposer` com `RenderPass` → `GTAOPass` (sombra de contato) → `SMAAPass` → `OutputPass`. Fica em
um arquivo próprio (`scene/site/sitePost.js`), e o `siteStage` chama `composer.render()` no lugar de
`renderer.render()`. Os rótulos e as marcas de seleção (MeshBasic, `toneMapped:false`) não podem sair
escurecidos pelo GTAO. O construtor decide se os desenha numa segunda passada sem AO.

### 5. Árvores

- As fileiras de árvores (`treeSpots.js`) continuam definindo onde cada árvore fica. `trees.js` troca o
  cone pelo modelo GLB: um `InstancedMesh` por malha do modelo, com rotação e escala sorteadas pela mesma
  semente.
- As árvores projetam sombra apenas no nível "ultra".

### 6. Qualidade

- Três níveis: **padrão** (equivale ao visual de hoje com texturas), **alto** (com GTAO e SMAA) e **ultra**
  (com sombra das árvores, mapa de sombra de 8192 e `pixelRatio` até 2).
- **Automático:** ao abrir o pátio, a cena mede o tempo médio de quadro por cerca de 2 s. Acima de 22 ms,
  desce um nível. Abaixo de 10 ms no "alto", sobe para "ultra". O resultado fica salvo em localStorage
  (`logistico:qualidade`).
- Um botão no trilho do pátio permite escolher manualmente e vence o automático.

## Decidido pelo Wel

- Abordagem A, câmera como está hoje, repositório separado, recursos CC0 fora do git e interior dos
  hangares igual.
- **Passagem do pátio para o hangar:** o interior passa a usar o mesmo tom de cor (AgX) e a mesma
  exposição do pátio, para a troca de tela não dar um "pulo". Objetos, kanbans, layout e céu do
  interior não mudam. É a única mudança fora do pátio, e fica em `scene/hangar/createStage.js`.
  Uma constante compartilhada em `scene/core` guarda o tom e a exposição para os dois palcos.
- O telhado que some no voo de entrada continua usando opacidade. Se o material texturizado do telhado
  não aceitar `setRoofOpacity`, o voo troca temporariamente para uma cópia transparente.

## Decisões minhas (podem ser contestadas)

- Download via `npm run recursos` no PC do Wel, porque este ambiente não alcança as fontes.
- Recursos em 2K e HDRI em 4K: bom para a altura da câmera sem pesar demais o carregamento.
- AgX no lugar de ACES, porque mantém cores menos saturadas e mais próximas de foto.
- A faixa azul continua lisa.
- **O terreno mantém as cores por vértice**, mas elas passam a ser multiplicadas pela textura. O tom de
  seleção e as faixas brancas e amarelas continuam saindo de `terrainGeometry.js`. As faixas pintadas
  usam um atributo próprio, que no shader substitui a textura em vez de multiplicar. A ordem dos
  triângulos dentro de cada grupo segue a de hoje.
- **O sol é a referência.** `SUN_DIR` continua fixo, e o HDRI gira (`environmentRotation` e
  `backgroundRotation`) até o sol dele ficar no mesmo azimute. As sombras e o enquadramento de
  `fitBounds` não mudam.
- **O pátio não tem noite.** O modo dia e noite continua existindo só dentro do hangar.
- **Meta de desempenho:** no máximo 16,7 ms por quadro (60 fps) no nível "alto" no PC do Wel. **Enquanto
  um prédio ou peça de terreno é arrastado, o GTAO pausa** e volta ao soltar, para o editor nunca
  travar. O seletor automático mede de novo quando a janela muda de tamanho.
- **Aceitação visual:** o Wel olha com os recursos reais no PC dele. Aqui eu verifico que nada quebra,
  com e sem recursos, e comparo as capturas com as fotos aéreas de referência, que nunca entram no
  repositório.

## Para o construtor decidir

- Quais recursos exatos do ambientCG e do Poly Haven usar, dentro das categorias acima e só CC0.
- Os limites exatos do seletor automático e os parâmetros do GTAO, ajustados em captura.
- Como evitar que o pós-processamento escureça rótulos e marcas.
- Como testar: as partes puras (lista de recursos, UV de mundo, decisão de nível pela média de quadro,
  substituto quando falta arquivo) ganham `node:test`. O visual é verificado por captura no Playwright,
  sem recursos (caminho de substituto) e com recursos de teste gerados localmente.

## Em aberto

- Placa de vídeo do PC do Wel: AMD Radeon RX 6750 XT (12 GB). Folga para o nível "ultra".
