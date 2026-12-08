# Hangar Digital · Logística

Aplicação local para organizar um hangar de fabricação aeronáutica em uma cena 3D. Permite posicionar e girar kanbans, cadastrar materiais por caixa, buscar itens, desenhar áreas e rotas, e salvar os dados no navegador.

## Visual

- Cena 3D clara em estilo maquete: galpão com entradas da logística, letreiro, estantes kanban com cantos arredondados e sombras suaves.
- Enfeites animados (sem função no layout): empilhadeiras, paletes, carregador e rua com tráfego.
- Interface em cards flutuantes: indicadores, detalhes do item selecionado, lista em abas, localização do material e gaveta de materiais.
- Pinos azuis marcam o kanban selecionado e os resultados da busca.

## Salas do hangar

- Salas ao longo das paredes compridas: copa, supervisores, sala de máquinas, ferramentaria, vestiário, auditório e sala genérica.
- Adicionar: menu "Adicionar ▾" → Sala no PC, ou "+" → Sala no celular (modo Editar). A sala nasce no trecho de parede livre mais perto da vista.
- Editar: nome, tipo, comprimento (2 a 20 m), profundidade (2 a 8 m) e andar. Arraste a sala ao longo da parede; arrastar até a outra metade troca de parede.
- Andar de cima: a sala ganha laje e colunas. Exige galpão com pelo menos 8 m de altura. Sobe-se pela escada das entradas da mesma parede; a opção "Escada própria" dá à sala a escada e a varanda dela.
- Entradas de pessoas: "Adicionar ▾" → Entrada (ou "+" → Entrada no celular). Cada uma tem porta na parede, corredor, catraca e, se houver sala de cima na parede, escada. Ficam por dentro da parede (de fora, só a porta). Todo hangar tem pelo menos uma; os antigos mantêm a porta do meio da frente até ganhar a primeira.
- Passarela de cima: aparece sozinha nas paredes com entrada e sala de cima, ligando a escada das entradas às salas.
- Entradas da logística: portas L1, L2… nas paredes dos portões, à esquerda e à direita, por onde os carrinhos abastecem kanbans e pescadores. A faixa tracejada em frente fica livre.

## Requisitos

- Node.js 20 ou superior

## Executar

```bash
npm install
npm run dev
```

Abra o endereço local mostrado pelo Vite.

## Outros comandos

```bash
npm run build
npm run preview
npm test
```

Os dados do layout são armazenados no `localStorage` do navegador. Use as opções de backup na aplicação para exportar ou restaurar um arquivo JSON.
