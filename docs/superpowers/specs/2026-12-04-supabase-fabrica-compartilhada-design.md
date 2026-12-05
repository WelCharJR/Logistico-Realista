# Fábrica compartilhada no Supabase — design

Data: 2026-12-04 · Repositório: WelCharJR/Logistico-Realista · Projeto Supabase: "Logistico"
(`uimjlvxqmdoggnunvlrs`, org WelCharJR's Org, us-east-1)

## Por quê

Hoje a fábrica (prédios, kanbans, gaveteiros, ferramentas, ruas, terrenos) fica salva só no navegador
(`localStorage`, chave `logistica-fabrica-v2`) e no arquivo de backup. O Wel quer:

1. **abrir a mesma fábrica no PC dele e em outro computador**;
2. **várias pessoas editando juntas**, vendo na hora o que a outra muda.

## Decidido pelo Wel

- **Mudança feita sem rede que encontra outra mais nova na nuvem: a da nuvem vale.** Cada prédio tem
  um número de revisão; ao reconectar, um prédio pendente que mudou na nuvem enquanto se estava sem
  conexão não é enviado. O app avisa ("O H-01 foi alterado por Fulano enquanto você estava sem conexão;
  suas mudanças nele foram guardadas num backup") e baixa um arquivo de backup com a versão local
  daquele prédio. Prédios pendentes que ninguém mexeu sobem normalmente. Ao vivo (com rede) continua
  valendo a última mudança, com aviso.
- **Login por e-mail (link mágico, sem senha).** Só quem o Wel cadastrar edita; quem abre sem entrar só
  vê (o app já tem modo visualização, somente leitura).
- **Uma linha por prédio, mais uma do pátio** (abordagem B, abaixo). A abordagem C (uma linha por
  objeto) fica para o futuro, se for preciso.

## Abordagens consideradas

- A. Fábrica inteira numa linha (~430 KB): simples, mas quem salva por último apaga a mudança do outro,
  mesmo em hangares diferentes. Descartada.
- **B. Uma linha por prédio + uma do pátio (escolhida).** Quem mexe num hangar manda só aquele prédio
  (o maior tem ~140 KB; a maioria quase nada). Pessoas em prédios diferentes nunca se atrapalham; no
  mesmo prédio ao mesmo tempo vale a última mudança, com aviso. Combina com o desfazer, que já é por
  hangar e do pátio.
- C. Uma linha por objeto (kanban, caixa, gaveteiro, ferramenta): sem conflito nem dentro do mesmo
  hangar, mas reescreve todo o jeito como o app guarda e desfaz. Fica para depois.

## Objetivos

- A mesma fábrica em qualquer computador que abra o app, com quem estiver logado podendo editar.
- Mudança de outra pessoa aparece em poucos segundos sem recarregar (Supabase Realtime).
- A apresentação no PC do Wel **nunca depende da internet**: sem rede, o app abre com a última cópia
  salva no navegador e continua editável; as mudanças sobem quando a rede voltar.
- Ninguém de fora consegue alterar ou apagar a fábrica.

## Fora do escopo

- Uma linha por objeto (abordagem C), edição simultânea fina dentro do mesmo hangar.
- Histórico de versões no servidor, lixeira, "quem mudou o quê" além do último autor de cada prédio.
- Várias fábricas por conta; tela de administração de usuários dentro do app.
- Publicar o app num endereço público (deploy) — o design funciona em qualquer endereço, mas pôr no ar
  é outro passo.
- Preferências locais (qualidade gráfica, ajuda vista, buscas recentes, favoritos) continuam só no
  navegador.

## Anti-objetivos

- O app parar de abrir ou travar quando o Supabase estiver fora do ar ou sem rede.
- Uma pessoa apagar sem querer a fábrica de todos (ex.: trocar para os dados de teste do modo
  desenvolvimento, importar backup sem querer).
- Chave secreta do Supabase no código do navegador (só a chave pública vai para o app).
- Mudança de outra pessoa sumir em silêncio.

## Dados no Supabase

O projeto "Logistico" já existe com uma tabela `public.factory_state` (linha `main` vazia, leitura e
escrita liberadas para qualquer um, inclusive sem login). Ela é **substituída** pelo esquema abaixo (a
linha está vazia; nada se perde).

- `factory_site` — uma linha (`id = 'main'`): o que é do pátio e não de um prédio (versão, ruas,
  terrenos, calçadas, ordem dos prédios). `data jsonb`, `updated_at`, `updated_by` (e-mail).
- `factory_buildings` — uma linha por prédio: `factory_id = 'main'`, `building_id` (o id do prédio),
  `data jsonb` (o prédio inteiro, como no backup: posição, giro, tamanho, conteúdo do hangar),
  `updated_at`, `updated_by`. Chave: (`factory_id`, `building_id`). Apagar o prédio apaga a linha.
- `editors` — e-mails de quem pode editar. O Wel acrescenta ou tira pessoas (pelo painel do Supabase ou
  pedindo para mim).
- **Regras de acesso (RLS):** ler `factory_site` e `factory_buildings` é liberado para todos (a fábrica
  usa só informação pública e quem não entra precisa ver); inserir, alterar e apagar só para usuário
  logado cujo e-mail está em `editors`. `editors` não é legível por quem não está logado.
- Realtime ligado nas duas tabelas da fábrica.

## Como o app usa

- **Local primeiro.** O app continua carregando e salvando no navegador como hoje; o Supabase é uma
  camada por cima: ao abrir, busca a fábrica da nuvem e, se for diferente da cópia local, usa a da
  nuvem. Sem configuração do Supabase (sem as variáveis de ambiente), o app funciona exatamente como
  hoje.
- **Envio por prédio.** Depois de uma mudança, o app compara a fábrica nova com a anterior e manda só
  os prédios alterados (e o pátio, se mudou), com uma espera curta para juntar mudanças seguidas
  (arrastar um kanban não vira centenas de envios).
- **Recebimento.** Mudança de outra pessoa num prédio substitui aquele prédio na tela. Se for o hangar
  aberto, aparece o aviso "Fulano alterou este hangar". Mudanças que a própria pessoa enviou não voltam
  como aviso.
- **Desfazer.** Quando chega uma mudança de outra pessoa num prédio, o desfazer daquele prédio é
  zerado (senão o Ctrl+Z voltaria por cima da mudança do outro).
- **Sem rede.** Edições ficam marcadas como pendentes no navegador e sobem quando a conexão voltar; um
  indicador discreto mostra "salvo na nuvem", "salvando…" ou "sem conexão — salvo neste computador".
- **Sem login.** Quem não está logado vê a fábrica da nuvem em modo visualização. Entrar: botão no topo,
  campo de e-mail, link mágico; depois de entrar o botão mostra o e-mail e "Sair".
- **Primeira vez.** Se a nuvem estiver vazia e um editor abrir o app, a fábrica local dele (ou a planta
  padrão) sobe como fábrica inicial, com confirmação.
- **Dados de teste e backup.** Os dados de teste do modo desenvolvimento (`?data=...`) nunca são
  enviados. Importar um backup substitui a fábrica de todos: pede confirmação dizendo isso.

## Decisões da revisão (minhas, contestáveis)

- **Ordem dos prédios:** sai das próprias linhas (coluna `ord` em `factory_buildings`), não do pátio.
  Criar ou apagar um prédio é uma escrita só, sem risco de pátio e prédios ficarem desencontrados.
- **Criar e apagar:** criar um prédio só insere (nunca sobrescreve); se dois editores criarem `H-02` ao
  mesmo tempo, o segundo recebe o próximo código livre e a tela atualiza. Alterar um prédio só altera
  linha que existe: se outra pessoa o apagou, a mudança não o recria e aparece o aviso "H-02 foi
  removido por Fulano". Os códigos continuam no formato de hoje (H-02, G-1350…).
- **Casca e conteúdo do prédio na mesma linha:** quem move um prédio no pátio e quem mexe dentro dele ao
  mesmo tempo disputam a mesma linha (aceito pela abordagem B).
- **Mudança remota no hangar aberto:** se a pessoa estiver no meio de um gesto (arrastando, digitando),
  a mudança remota espera o gesto terminar; depois vale a regra da última mudança.
- **Logado mas fora de `editors`:** fica no modo visualização, com o aviso "Seu e-mail não tem permissão
  para editar". O link mágico não cria conta nova (`shouldCreateUser: false`): só quem o Wel convidou
  consegue entrar.
- **Cópia local:** todos (inclusive quem só vê) guardam a última cópia da nuvem no navegador, para abrir
  sem rede. O que ainda não subiu fica marcado à parte como pendente, por prédio; ao abrir, prédio sem
  pendência sempre pega a versão da nuvem.

## Restrições

- Mesmas regras do projeto: camadas app → ui → scene → domain, 300 linhas por arquivo, `npm test` e
  `npm run build` passando.
- Dependência nova: `@supabase/supabase-js` (necessária).
- Configuração em `.env.local` (fora do git): `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY` (chave
  pública). Um `.env.example` no repositório mostra os nomes.
- O Wel precisa, no painel do Supabase: pôr os endereços onde o app roda (ex.: `http://localhost:5173`)
  na lista de redirecionamento do login, e convidar as pessoas (ou eu acrescento os e-mails em
  `editors` e ele envia os convites).

## Para o construtor decidir

- Formato exato do que vai em `factory_site` (tudo da fábrica menos `buildings`, mais a ordem dos ids).
- Tempo da espera para juntar mudanças (algo entre 0,5 s e 1,5 s).
- Como evitar que o próprio envio volte como mudança remota (id da sessão no registro, ou comparar).
- Onde ficam os arquivos novos (sugestão: `app/cloud/` para cliente, sincronização e login; diferença
  entre fábricas em `domain/factory/`).
