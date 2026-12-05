# Logistico — app instalável que funciona sem internet (PWA)

Data: 2026-12-05 · Aprovação: pendente (Wel)

## Por quê

No local de trabalho do Wel a internet é instável, e lá já existem sistemas que param quando ela cai. Ele não quer que o Logistico seja mais um. O app precisa:

- ser **fácil de acessar** no celular;
- **continuar funcionando sem internet**;
- **mandar as mudanças para a nuvem e trazer as dos outros de tempos em tempos**, quando a conexão aparece.

Hoje o celular só abre o app se o PC dele estiver rodando o `npm run dev` na mesma rede.

O Wel escolheu o caminho do **app instalável pelo navegador (PWA)**.

## Como funciona hoje (ponto de partida)

- O app guarda uma cópia local da fábrica no aparelho (`localStorage`). Edições feitas sem internet ficam como **pendentes** (chave `logistico-nuvem-pendentes`) e sobem quando a conexão volta (evento `online` em `useCloudFactory`).
- Com internet, as mudanças dos outros chegam na hora (Realtime). Ao reconectar, o app relê a nuvem.
- **Conflito:** se a nuvem tem uma versão mais nova do mesmo prédio, a da nuvem vale e a local é baixada como arquivo de backup.
- A sessão de login (e-mail) e o "é editor?" ficam guardados no aparelho.
- **O que falta:**
  - o app existir num endereço público;
  - abrir sem internet: hoje, sem rede, o navegador não carrega a página;
  - mostrar no celular se está sincronizado ou com pendências (o status da nuvem só aparece na barra do PC).

## Metas

1. **Hospedado e atualizado sozinho.** O app fica num endereço público (Vercel, decisão do Claude) e é publicado a cada envio para a `main`.
2. **Instalável.** No celular, abrir o link → "Adicionar à tela inicial". Ele abre pelo ícone, em tela cheia, com nome "Hangar Digital", ícone e cor do tema.
3. **Abre e funciona sem internet.**
   - O app (código, estilos, fontes) e as texturas usadas **dentro do hangar** ficam guardados no aparelho na primeira abertura com internet.
   - Daí em diante ele abre offline, com a última fábrica conhecida, e todas as funções do celular funcionam: busca, conteúdo, mover, criar, desenhar.
4. **Sincronização:**
   - as edições sobem assim que houver conexão (já existe);
   - o app **puxa da nuvem** ao abrir, ao voltar para a frente da tela (`visibilitychange`) e **a cada 5 minutos** enquanto está aberto, além do Realtime quando há rede.
5. **Status sempre visível no celular.** Um indicador pequeno mostra um destes estados:
   - "Sincronizado";
   - "Sem internet · N mudanças guardadas";
   - "Enviando…";
   - "Conflito: backup baixado".
   
   Quem usa sabe que pode continuar trabalhando e que nada se perdeu.
6. **Dados que não somem.** O app pede ao navegador armazenamento persistente (`navigator.storage.persist()`), para a cópia local e as pendências não serem apagadas pelo sistema.
7. **Atualização sem atrapalhar.**
   - Uma versão nova baixa em segundo plano.
   - O app avisa "Nova versão disponível · Atualizar" e só recarrega quando a pessoa toca, nunca no meio de uma edição.
   - Se houver pendências, ele atualiza depois de enviá-las, ou mantém as pendências guardadas: elas sobrevivem à recarga.

## Fora do escopo

- **App nativo / lojas** (abordagem 2 descartada).
- **Sincronizar com o app fechado** (sincronização em segundo plano do sistema): o iPhone não garante isso. A sincronização acontece com o app aberto.
- **Mesclar edições conflitantes campo a campo:** a regra de conflito atual continua valendo.
- **Texturas do pátio no modo offline do celular.** O celular não mostra o pátio, então elas não são guardadas para uso offline (≈100 MB a menos). No PC, elas continuam vindo da internet.

## O que não pode acontecer

- O app não abrir sem internet, depois de já ter sido aberto uma vez.
- Uma edição feita sem internet se perder (recarga, atualização, fechar o app, ficar dias offline).
- Recarregar sozinho no meio de uma edição.
- O PC mudar de comportamento: no PC tudo continua igual, só que ele também passa a abrir offline.

## Abordagens consideradas

1. **PWA hospedada — escolhida pelo Wel.** Basta um link para instalar, as atualizações são automáticas e funciona no Android e no iPhone.
2. **App nativo com Capacitor.** Exige distribuir um arquivo de instalação, reinstalar a cada versão e uma conta paga da Apple no iPhone.
3. **O PC servindo pela rede local.** Depende do PC e do Wi-Fi, que é exatamente o que falha.

## Decisões do Claude (o Wel pode trocar)

- **Hospedagem na Vercel** (gratuita), ligada ao repositório do GitHub, publicando a cada envio para a `main`. Netlify serve igual; GitHub Pages só se o repositório for público.
- **Service worker escrito à mão** (um arquivo pequeno), sem `vite-plugin-pwa`/Workbox: evita uma dependência nova, e o comportamento fica todo à vista.
  - Um pequeno plugin no `vite.config` gera a lista de arquivos a guardar no build.
  - Guarda o app inteiro e as texturas do interior do hangar e das ferramentas.
  - O resto vem da rede, com cópia guardada depois do primeiro uso.
- **Intervalo da busca periódica: 5 minutos.**
- **O indicador de status no celular** fica no chip do hangar (embaixo), como um ponto colorido com texto curto ao tocar. O topo continua só com busca e Ver | Editar.

## O que o Wel precisa fazer (só ele pode)

1. **Criar a conta na Vercel** (pode ser com o login do GitHub) e importar o repositório `WelCharJR/Logistico-Realista`.
2. **Na Vercel, cadastrar as variáveis** `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` e `VITE_DEV_EMAIL` (as mesmas do `.env.local`).
3. **No Supabase**, em Authentication → URL Configuration, acrescentar o endereço da Vercel nas URLs de redirecionamento. Sem isso, o link mágico do e-mail volta para o endereço errado.

O guia (`docs/nuvem.md`) ganha esses passos.

## Restrições

- Camadas app → ui → scene → domain e no máximo 300 linhas por arquivo de produção (`architecture.test.js`).
- A lógica que dá para testar puro tem testes `node --test`:
  - o que entra na lista de arquivos guardados;
  - quando puxar da nuvem (ao abrir, ao voltar e a cada 5 min, sem puxar em cima de um envio pendente);
  - o texto do indicador de status.
- Conferir de verdade:
  - no navegador do app, com o modo offline das ferramentas, que a página recarregada sem rede abre e edita;
  - no celular do Wel: instalar, pôr em modo avião, editar, voltar a rede e ver a mudança chegar no PC.

## Fica para o construtor

Os nomes e versões do cache, os ícones (gerados a partir do logo atual), o texto exato dos avisos, a ordem das tarefas e como o plugin do Vite monta a lista.
