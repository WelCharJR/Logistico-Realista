# Conferir peça — design

Data: 2026-12-07 · Aprovação: pendente (Wel) · Lido por um revisor; perguntas respondidas

## Por quê

Num kanban ou numa caixinha do armário pescador, alguém pode ter guardado o produto errado, ou ter trocado sem querer. Quem está na frente da caixa precisa conferir se a peça que está ali é mesmo a do código. O monte de peças que aparece hoje nas caixas é só **ilustrativo**: quatro formas genéricas, todas do mesmo tamanho. Uma `AN960-10` e uma `AN960-416` aparecem iguais, então não servem para conferir nada.

A conferência é feita de dois jeitos, conforme a pressa (palavras do Wel):

- **Com tempo:** a pessoa pega o paquímetro e compara com as medidas.
- **Com pressa:** compara no olho.

## Metas

1. **Botão "Conferir peça"** no conteúdo de uma caixa de kanban e no de uma caixinha do pescador (PC e celular). Ele abre uma janela com **uma unidade** do produto, o mais fiel possível ao real em formato, tamanho e cor.
2. **Na janela:**
   - a peça em 3D, para girar com o mouse ou o dedo;
   - as **medidas em milímetros** (as que importam para a família: diâmetro interno e externo, espessura, comprimento, rosca, cabeça…);
   - **material e acabamento** em texto (ex.: "aço cadmiado", "alumínio 2117-T4"), com a cor do 3D batendo com o acabamento;
   - o código e o nome do produto;
   - uma **régua em mm** junto da peça, para dar noção de escala.
3. **Tamanho real:** uma chave na janela mostra a peça na tela no tamanho de verdade, de frente e de lado, para encostar a peça física e comparar.
   - Cada aparelho é **calibrado uma vez**: a pessoa encosta um cartão de crédito (85,60 × 53,98 mm) na tela e ajusta um retângulo até bater. O app guarda quantos pixels tem 1 mm naquele aparelho.
   - Sem calibração, a chave pede para calibrar primeiro.
   - Peça maior que a tela: mostra a parte que cabe e avisa.
4. **Peças padrão: modelo gerado pelo código.** Cada família tem a sua tabela de medidas da norma, e o código (com o dash number) dá a peça exata. Famílias desta primeira versão (Wel: "pode ser assim por enquanto; no futuro vou atualizar essa lista"):
   - **Arruelas:** AN960, NAS1149
   - **O-ring:** NAS1611
   - **Porcas:** MS21042, AN365, AN310
   - **Colar Hi-Lok:** HL70
   - **Rebites:** MS20470, MS20426, NAS1097, CR3213 (Cherry)
   - **Parafusos e pinos:** AN3 a AN8, NAS6xxx (família NAS6203 a NAS6208), MS24693, MS27039, pino Hi-Lok HL10
   - **Ferramentas (Wel, 2026-12-07):**
     - **Brocas são por fração e por milímetro.** O diâmetro sai do próprio código: `DR-1/4` = 1/4" = 6,35 mm; `DR-3.2` ou `DR-3,2MM` = 3,2 mm.
     - O resto da broca (comprimento, ponta 118°) segue um padrão genérico, marcado como aproximado na janela.
     - Códigos de broca numerados (ex.: `DR-30`, dos dados de exemplo) não são reconhecidos e caem em "tamanho não está na tabela".
     - **Cleco fica para depois:** o Wel vai passar as medidas exatas ("depois eu passo todas as medidas exatas"). Até lá, `CL-` cai no caminho de modelo cadastrado ou "sem modelo".

   *(decisão do Claude)* **Material e acabamento pelas letras do código:**
   - As letras que a norma define no código (ex.: `AN960C10` = aço inox; `MS20470AD4-5` = alumínio 2117) são lidas pela tabela da família, e a cor do 3D segue o acabamento.
   - Sem letra, vale o padrão que a própria norma define.
   - Letra que a tabela não conhece, ou norma sem padrão: "acabamento não identificado", em cinza neutro. Nunca chuta uma cor.

   Código de uma família conhecida com um dash number que a tabela não tem: a janela diz que aquele tamanho não está na tabela e mostra a família. **Nunca inventa** uma medida.
5. **Peças próprias: modelo 3D cadastrado.**
   - Quem edita sobe um arquivo **GLB ou STL** para um código, pelo próprio app (botão na janela "Conferir peça" quando não há modelo, ou "Trocar modelo").
   - O arquivo informa em que unidade está: mm por padrão, com a opção de metros.
   - Também se cadastra o material/acabamento em texto e, opcionalmente, a cor.
   - O modelo vale para a **fábrica inteira**: o mesmo código em vários kanbans usa o mesmo arquivo.
   - Arquivo acima de **5 MB** é recusado, com a orientação de exportar mais leve.
   - STEP não é aceito; o guia explica como converter.
   - *(decisão do Claude)* **Medidas do modelo cadastrado:** a janela mostra o tamanho total da peça (comprimento × largura × altura em mm), medido do próprio arquivo na unidade informada. Nunca mostra as medidas da norma junto de um modelo cadastrado, que pode ser justamente a correção de uma peça especial.
   - *(decisão do Claude)* **Orientação:** para o tamanho real, o app deita a peça pelo eixo mais comprido ("frente" = vista de cima com o eixo mais longo na horizontal; "lado" = girada 90°). Não há passo extra no cadastro.
   - *(decisão do Claude)* **Espaço da nuvem:** o formulário de cadastro mostra quanto do 1 GB já foi usado (soma de `size_bytes`) e recusa o envio que passaria de 950 MB.
6. **Ordem de prioridade:** modelo cadastrado para o código, depois o gerado pela norma, e por último "sem modelo". O cadastrado vence o gerado, para permitir corrigir uma peça padrão especial.
7. **Sem internet:** os modelos cadastrados já abertos ficam guardados no aparelho (service worker) e abrem sem rede. Os gerados não precisam de rede. Abrir um modelo nunca aberto sem internet mostra "sem internet: este modelo ainda não foi baixado neste aparelho".
   - *(decisão do Claude)* O app guarda no aparelho uma cópia da **lista** de modelos cadastrados (código → arquivo), atualizada a cada sincronização com a nuvem. Sem internet, ele sabe que o código tem modelo cadastrado mesmo sem o arquivo.
   - Se o arquivo ainda não foi baixado, a janela avisa e **não mostra a peça da norma no lugar**, porque o cadastrado pode ser a correção dela. Ela só oferece um botão "Ver a peça padrão da norma", marcado como tal.
8. **Quem pode o quê:** todos veem; só editores (a mesma regra da fábrica, `is_editor()`) cadastram, trocam e apagam modelos.

## Não metas

- O monte genérico dentro das caixas **não muda** (Wel: "pode continuar sendo genérico como é hoje").
- Não abre STEP/IGES no navegador.
- Não reconhece a peça pela câmera do celular.
- Não registra a conferência (quem conferiu, quando, se estava certo). Pode vir depois.
- Não gera modelo para famílias fora da lista: elas entram pelo cadastro, ou numa versão futura.

## O que não pode acontecer

- **Medida errada ou inventada na peça gerada:** é pior do que não mostrar, porque leva a aceitar a peça errada. Toda tabela vem de uma fonte da norma citada no código, e um dash number desconhecido não gera peça.
- **"Tamanho real" num aparelho não calibrado parecendo verdadeiro:** sem calibração, a chave não mostra a peça em tamanho real.
- **Um modelo pesado travando o celular**, ou estourando o armazenamento grátis (1 GB).
- **A janela de conferência atrapalhando a cena:** abrir e fechar não pode recriar a cena do hangar.

## Abordagens consideradas

1. **Gerado pela norma + modelo cadastrado na nuvem — escolhida pelo Wel** ("o 3 seria o melhor").
2. **Só gerado pela norma:** não cobre as peças com medidas próprias, que o Wel disse existirem.
3. **Só cadastrado:** daria trabalho cadastrar cada peça padrão, que são a maioria.

**Onde guardar os modelos cadastrados:**
- **Escolhido:** depósito de arquivos do Supabase + tabela, pelo app.
- **Descartado:** pasta do projeto, porque ninguém da fábrica conseguiria cadastrar.
- **Descartado:** dentro dos dados do hangar, porque deixaria a sincronização pesada.

## Como (decidido)

- **Nuvem.** Migração nova:
  - bucket `part-models` com leitura pública;
  - tabela `part_models (code text primary key, path text, unit text check in ('mm','m'), finish text, color text, size_bytes int, updated_by text, updated_at timestamptz)`;
  - RLS igual à da fábrica: todos leem, `is_editor()` insere, altera e apaga, na tabela e no bucket;
  - o código é guardado normalizado (maiúsculas, sem espaços).
- **Formatos:**
  - GLB pelo `GLTFLoader` que o app já carrega sob demanda;
  - STL pelo `STLLoader` do Three, também sob demanda;
  - nada novo no `package.json`.
- **Peças geradas:**
  - parte pura em `domain/parts/`: reconhecer família e dash number pelo código, e ler as tabelas de medidas;
  - geometria em `scene/parts/`, com uma função por família (cilindros, hexágonos, roscas simplificadas);
  - unidade interna em metros, como o resto da cena.
- **Janela:** uma cena Three.js pequena e própria (renderizador separado, criado ao abrir e descartado ao fechar), no padrão de modais do app (tema claro e escuro, folha no celular).
- **Calibração:** guardada no aparelho (`localStorage`, chave `logistico:mm-px`), num cartão de calibração dentro da própria janela.
- **Service worker:** uma regra nova guarda os GETs ao bucket `part-models` (cache primeiro, `logistico-models`). Hoje tudo do Supabase passa direto.

## Restrições

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo; cores só por tokens na interface; testes `node --test`.
- Funciona sem internet para o que já foi visto.
- PC e celular, tema claro e escuro.
- Plano gratuito do Supabase: 1 GB de arquivos, 5 MB por modelo pela regra do app.

## Fica para o construtor

- As medidas de cada família, pesquisadas em fonte da norma (citar a fonte no arquivo da tabela).
- O nível de detalhe da geometria (rosca de verdade ou só indicada).
- As cores exatas de cada acabamento.
- O visual da janela e do cartão de calibração.
- Como mostrar peça maior que a tela no tamanho real.
- O texto do guia de conversão de STEP.
