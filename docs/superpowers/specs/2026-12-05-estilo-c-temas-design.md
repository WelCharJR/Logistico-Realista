# Logistico — estilo novo "C · minimalista premium", com tema claro e escuro

Data: 2026-12-05 · Aprovação: pendente (Wel)

## Por quê

O Wel quer o painel do PC com um visual mais moderno e bonito, "trocar o estilo mas mantendo a opção de ser claro, com algumas animações novas". Dos três esboços (A centro de controle, B industrial, C minimalista premium), ele escolheu o **C**: quase preto ou quase branco, bordas finas, tipografia apertada e cor só para status. A cena 3D é a estrela. O estilo vale **no PC e no celular juntos**, para o app ter cara de um produto só.

O app é uma demonstração para propor a mudança dos sistemas logísticos. O visual faz parte do convencimento.

## Metas

- **Estilo C em todas as telas**, nos dois temas:
  - PC: pátio, hangar, todos os cards, janela do kanban, gaveta de materiais, gaveteiro, menus, login e avisos;
  - celular: topo, bolhas, folhas, chip, botões.
- **Tema claro e escuro.** Na primeira vez, o app segue o tema do sistema (`prefers-color-scheme`); depois lembra a escolha naquele aparelho.
  - PC: botão de tema na barra do topo.
  - Celular: item "Tema" no menu do chip do hangar.
- **Cores com nome, num lugar só.** Uns 20 tokens semânticos, cada um com valor claro e escuro, em um arquivo de tokens. As cores soltas espalhadas pelos estilos saem.
- **Animações novas**, em todos os estilos de card:
  - cards entram com escala leve + desfoque rápido (≈200–250 ms, `--ease-out`);
  - indicadores em cascata (30–60 ms entre eles);
  - barra de ocupação crescendo;
  - selo de status pulsando devagar;
  - botões afundam ao clicar (`scale(.97)`, 100–160 ms);
  - troca de tema suave (só cor de fundo, texto e borda, ~200 ms).
  
  Tudo respeita "reduzir movimento" (fica só o fade).
- **As caixas do kanban continuam azuis** (padrão da empresa), na cena e nos cards, nos dois temas.

## Fora do escopo

- Mudar a disposição das telas ou o que cada card faz. É só o visual e as animações.
- Funcionalidades novas.
- A cena 3D do pátio realista (céu, grama, prédios). Ela continua igual nos dois temas.

## O que não pode acontecer

- Texto sem contraste: o texto principal precisa de pelo menos 4,5:1 contra o fundo, nos dois temas.
- Caixas do kanban perderem o azul.
- Mudar o comportamento do app. Os testes de hoje continuam passando.
- Animação em ação repetida o tempo todo: digitar na busca, navegar com o teclado, atalhos.

## Abordagens consideradas

1. **Tokens semânticos + `data-theme` — escolhida (decisão do Claude).** Uns 280 códigos de cor soltos em 19 arquivos viram nomes como fundo, painel, linha, texto, texto-2, destaque, ok, alerta, problema e caixa-azul, definidos para claro e escuro. O tema troca um atributo no `<html>`. Toda tela nova já nasce com os dois temas.
2. **Camada escura por cima.** Começa mais rápido, mas cada card é pintado duas vezes e o escuro desatualiza com o tempo.
3. **Biblioteca de componentes (Tailwind/shadcn).** Reescreveria todas as telas e traria uma dependência nova, sem ganho visual sobre a 1.

## Como fica

- **Paleta** (dos esboços aprovados):
  - **escuro:** fundo #0a0a0b, painel rgba(20,20,22,.88), linha #26262a, texto #ededee, texto-2 #8b8b93, destaque #6d8bff;
  - **claro:** fundo #fafafa, painel rgba(255,255,255,.92), linha #ececee, texto #111113, texto-2 #707079, destaque #2f55e4;
  - **status:** ok #3dd68c / #18794e, alerta #f5a524 / #b45309, problema #e5484d / #cd2b31.
- **Forma:**
  - cantos de 12 px nos cards e 8–10 px nos controles;
  - borda de 1 px;
  - sombra suave no claro; no escuro, contorno fino + sombra profunda;
  - painéis com leve desfoque de fundo (vidro discreto).
- **Tipografia:**
  - Inter (já usada), títulos com `letter-spacing: -0.025em`;
  - códigos (H-01, K-12, A-1) em fonte mono, num chip neutro. As etiquetas amarelas de hoje somem: decisão do Claude, porque no C a cor fica só para status.
- **Ícones:** os mesmos (lucide), com traço uniforme.
- **Botão de tema (PC):** ícone sol/lua na barra do topo, ao lado das ações; alterna entre claro e escuro.
- **Celular:**
  - no menu do chip, o item "Tema: Claro / Escuro";
  - a barra de status do celular (`theme-color`) acompanha o tema.

## Restrições

- Camadas app → ui → scene → domain, no máximo 300 linhas por arquivo de produção (`architecture.test.js`).
- **Tokens:** num arquivo de estilos só (`styles/00-tokens.css`, ampliado). Um teste garante que nenhum outro arquivo de estilo usa cor solta (hex/rgb). Ficam de fora, de propósito: o azul das caixas, as cores de status e as sombras, que viram tokens também.
- O tema é decidido antes do primeiro desenho (sem piscar claro → escuro): um script pequeno no `index.html` aplica o tema guardado ou o do sistema.
- O que guarda o tema é pequeno e testado: escolher o tema (salvo, sistema, padrão) e alternar.
- Mobile-native de antes continua valendo: hover só com mouse, `:active` no toque, campos ≥16px no toque.
- Conferir os dois temas no navegador do app (PC e `?celular=1`) antes de dar por pronto.

## Decisões do Claude (o Wel pode trocar)

- Na primeira vez segue o tema do sistema; depois, a escolha fica guardada por aparelho.
- As etiquetas amarelas dos códigos viram chips neutros em mono.
- A cena 3D fica igual nos dois temas por agora. Se no escuro ficar estranho (painel preto sobre cena clara), dá para escurecer de leve o interior do hangar numa segunda rodada.
- No celular, o tema fica no menu do chip, porque o topo é só busca e Ver | Editar.

## Fica para o construtor

Os valores finos de cada token intermediário (hover, fundo de campo, faixas), as durações exatas dentro das faixas acima, a ordem de migração dos arquivos e onde cada animação entra em cada card.
