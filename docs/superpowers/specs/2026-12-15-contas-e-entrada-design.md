# Tela de entrada e sistema de contas — design

Data: 2026-12-15 · Repositório: WelCharJR/Logistico-Realista · Projeto Supabase "Logistico"
(`uimjlvxqmdoggnunvlrs`)

## Por quê

Hoje entrar no Hangar Digital é um popup no canto ("Entrar" → link mágico no e-mail), só para quem o
Wel convidou pelo painel do Supabase, e quem edita é decidido por uma lista (`public.editors`) que o
Wel mantém com SQL. O Wel quer apresentar o site para outras pessoas da equipe com a ideia de que
**entrar é simples**:

- muita gente não quer pôr e-mail: para essas, um jeito **rápido** — nome de usuário e senha;
- quem preferir tem o jeito **mais lento**, pelo e-mail (código), que se recupera sozinho;
- **nos dois, o Wel aprova (ou recusa) o acesso**, para o site não ficar aberto para todo mundo;
- o Wel cuida das contas por uma tela do próprio site, sem abrir o Supabase.

Sucesso: uma pessoa nova abre o endereço, cria a conta em segundos, o Wel aprova pelo celular ou PC e
ela já vê a fábrica; o Wel nunca mais precisa do SQL Editor para dar ou tirar acesso.

## Decidido pelo Wel

- **Dois caminhos de entrada na mesma tela**: usuário + senha (sem e-mail) e e-mail com código.
- **Os dois passam pela aprovação do Wel.** Conta nova nasce pendente e não vê nada da fábrica.
- Quem entrou por usuário e senha e esqueceu a senha: o Wel redefine pelo painel.
- Construção sobre o login do Supabase que o app já usa (abaixo), não um login próprio.
- **O caminho por e-mail com código fica para a etapa 2.** O e-mail nativo do Supabase só entrega
  para a equipe do projeto e com poucos envios por hora; abrir o e-mail para todos pede um serviço de
  e-mail próprio (ex.: Resend), que o Wel configura depois. **Esta entrega é usuário + senha.** As
  contas de e-mail que já existem (o Wel e os editores de hoje) continuam entrando pelo link mágico
  de hoje (`shouldCreateUser: false`), num link discreto da tela de entrada.

## Objetivos

1. Tela de entrada própria (página inteira, marca Hangar Digital) no lugar do popup.
2. Criar conta com usuário + senha, sem e-mail. Entrar com usuário + senha.
3. Contas antigas (de e-mail) continuam entrando pelo link mágico, sem criar conta nova por ali.
4. Conta nova = **pendente** → tela "Aguardando aprovação". Recusada → tela "Acesso não liberado".
5. Papéis: **administrador** (o Wel; pode haver mais de um), **editor** (edita a fábrica, como os
   editores de hoje), **leitor** (vê a fábrica e faz pedidos de reposição, como quem "entrou mas não
   é editor" hoje).
6. Painel **Contas** (só administrador): pedidos de acesso no topo (aprovar escolhendo o papel, ou
   recusar), lista de pessoas com papel, situação e último acesso; trocar papel; tirar o acesso;
   redefinir a senha de conta de usuário.
7. **Minha conta** (todos): nome de exibição, usuário ou e-mail, papel, trocar a própria senha (conta
   de usuário), sair.
8. O banco garante tudo isso (RLS): conta pendente/recusada não lê nem grava nada, mesmo mexendo no
   site.

## Não-objetivos (fora desta entrega)

- **Etapa 2:** criar conta e entrar com e-mail + código de 6 dígitos (funciona no celular e no app
  instalado no iPhone), depois de ligar um serviço de e-mail. O desenho abaixo já prevê as peças
  (`kind = email`, `sendEmailCode`/`verifyEmailCode`, modelos de e-mail), marcadas *(etapa 2)*.

- Acrescentar um e-mail de recuperação numa conta de usuário depois (fica para uma segunda etapa; a
  conta de usuário se recupera pelo Wel).
- Senha para quem entrou por e-mail (essas entram sempre por código).
- Login com Google/Microsoft, 2 fatores, convites por link.
- Permissões por hangar ou por prédio.
- Notificação por e-mail/push ao Wel quando chega um pedido (o pedido aparece no site; ver abaixo).

## Anti-objetivos (seria um fracasso mesmo funcionando)

- Conta pendente conseguir ler a fábrica, a fila de reposição ou a lista de modelos por qualquer
  caminho (API direta incluída).
- Alguém conseguir se dar papel ou aprovação sozinho.
- Os editores de hoje perderem o acesso na troca.
- O app parar de abrir/editar sem internet para quem já estava aprovado.
- Senhas guardadas fora do Supabase Auth, ou a chave de serviço (service role) no navegador.
- Claude digitar chaves, senhas ou tokens: os logins e os ajustes do painel do Supabase são do Wel.

## Abordagens consideradas

- **A. Login do Supabase + tabela de perfis (escolhida).** Usuário e senha viram um e-mail interno
  invisível (`<usuario>@<domínio-interno>`) no Supabase Auth, que guarda a senha (hash) e a sessão como
  já faz hoje; uma tabela `profiles` guarda usuário, nome, situação e papel; as regras do banco olham
  o perfil. Ações que exigem a chave de serviço (redefinir senha, apagar conta) ficam numa Edge
  Function que confere se quem chama é administrador. Reaproveita sessão, offline e RLS que já existem.
- B. Login próprio com senhas numa tabela nossa: reinventa guarda de senha e sessão; mais código e
  mais risco. Descartada.
- C. Serviço de fora (Clerk, Auth0): mais uma conta e um custo, e teria de conversar com o Supabase,
  que já faz isso. Descartada.

## Como funciona

### Banco (uma migração nova)

- `public.profiles`: `id uuid` (= `auth.users.id`, apaga junto), `username text unique` (nulo em conta
  de e-mail), `display_name text`, `kind` (`usuario` | `email`), `status` (`pendente` | `aprovado` |
  `recusado`), `role` (`admin` | `editor` | `leitor`, nulo até aprovar), `created_at`, `decided_at`,
  `decided_by`, `last_seen_at`.
- Gatilho em `auth.users` (insert, security definer): cria o perfil **pendente**. Conta de usuário
  traz `username` e `display_name` em `raw_user_meta_data`; conta de e-mail fica com `kind = email`.
  O gatilho valida o usuário (mesma regra do app) e recusa repetido.
- Funções no schema `private` (como `private.is_editor` hoje): `is_approved()`, `is_admin()`, e
  `is_editor()` **redefinida** = aprovado e papel `editor` ou `admin` — assim as políticas atuais da
  fábrica, modelos, arquivos de peças e reposição continuam valendo sem reescrever.
- Trocar todo `to authenticated using (true)` de leitura (fábrica, prédios, modelos, reposição) e o
  "quem entrou pede" da reposição por `private.is_approved()`.
- `profiles`: cada um lê o próprio perfil e altera só `display_name` (e `last_seen_at`); administrador
  lê todos e altera `status`, `role`, `decided_*`. Ninguém muda o próprio `status`/`role` (nem o
  administrador se rebaixar se for o último administrador — guarda no banco).
- Migração dos editores atuais: cada e-mail de `public.editors` que tem conta vira perfil aprovado,
  papel `editor`, `kind = email`; contas existentes sem perfil viram aprovadas como `leitor` (hoje já
  leem). O primeiro administrador é o Wel: um `update` de dados feito por ele no SQL Editor (fora da
  migração, como hoje com `editors`), documentado em `docs/nuvem.md`. Depois a tabela `editors` sai.
- Carimbos (`updated_by`, `requested_by`): continuam com o nome antes do `@` — numa conta de usuário
  isso já é o próprio usuário.

### Edge Function `contas-admin`

Recebe o JWT de quem chama, confere `is_admin` no banco e faz, com a chave de serviço (que só existe
no servidor): redefinir a senha de uma conta de usuário; banir/desbanir no Auth junto com tirar ou
devolver o acesso (a sessão aberta da pessoa para de valer). Aprovar, recusar e trocar papel são
`update` direto em `profiles` pelas regras do banco (não precisam da função).

*Decisão de quem escreveu (pode corrigir):* **não há "apagar conta"** nesta entrega. "Tirar o acesso"
= situação `recusado` + banido no Auth; a conta e o nome de usuário continuam reservados, então
ninguém herda os carimbos `updated_by`/`requested_by` de outra pessoa, e quem foi recusado não
consegue pedir de novo com o mesmo usuário. O administrador pode "devolver o acesso".

*Decisão de quem escreveu:* papéis no painel = Leitor, Editor, Administrador. Um administrador pode
dar ou tirar o papel de administrador de **outra** pessoa; ninguém muda o próprio papel nem a própria
situação; o banco impede ficar sem nenhum administrador aprovado.

### App

- Camadas como hoje (app → ui → domain); arquivos de até 300 linhas; textos em português.
- `domain/accounts/`: regra do nome de usuário (3–20, letras minúsculas, números, `.` `_` `-`, sem
  acento; o que a pessoa digita é normalizado para minúsculas), usuário → e-mail interno, regras de
  senha, texto de papel/situação. Testes com `node --test`.
- `useAuth`: além da sessão, lê o **próprio perfil** (no lugar da consulta a `editors`) e guarda
  situação e papel no navegador para abrir sem rede (como o `logistico:editor:` de hoje). Ganha
  `signUpWithUsername`, `signInWithUsername` (vira `signInWithPassword` com o e-mail interno),
  o link mágico de hoje para contas antigas, e *(etapa 2)* `sendEmailCode` (`signInWithOtp`
  criando a conta) e `verifyEmailCode` (`verifyOtp`).
- `editState` ganha `pending`, `rejected` e `admin`; `canEdit` = local, editor, admin; `cloudOpen` só
  para aprovados. Os testes de `editState` acompanham.
- **Com a nuvem configurada, sem sessão, o app mostra só a tela de entrada** (hoje quem não entrou vê o
  app vazio em modo só ver; como a nuvem já não é lida sem login, isso não tira nada de ninguém). Sem
  nuvem (`.env.local` vazio), tudo como sempre. Pendente/recusado: tela de espera, com "Sair" e "Já
  fui aprovado? Conferir de novo".
- Tela de entrada (PC e celular, mesmo componente responsivo):

  ```
  ┌──────────────────────────────┐
  │        Hangar Digital        │
  │  Usuário  [____________]     │
  │  Senha    [____________] 👁   │
  │  [ Entrar ]                  │
  │  Não tem conta? Criar conta  │
  │  Conta antiga? Entrar com    │
  │  link no e-mail              │
  └──────────────────────────────┘
  ```

  Criar conta: nome de exibição, usuário, senha, repetir senha → "Pedido enviado, aguarde a
  aprovação". Conta antiga: digita o e-mail → recebe o link, como hoje. *(Etapa 2: código de 6
  dígitos.)* Erros em português: usuário já existe, senha errada, código vencido.
- Botão da conta (onde hoje está o "Entrar"): nome de exibição; menu com **Minha conta**, **Contas**
  (só administrador, com um número de pedidos pendentes) e **Sair** (mantém o `flush` de hoje antes de
  sair).
- Painel Contas: pedidos pendentes primeiro (nome, usuário ou e-mail, quando pediu, se o e-mail foi
  confirmado por código; botões Aprovar como Leitor / Aprovar como Editor / Recusar), depois as contas
  aprovadas e as recusadas. O contador do administrador atualiza ao abrir o app, ao voltar para a tela
  e em tempo real (Realtime em `profiles`, como a fila de reposição).
- Conta que perde o acesso (bloqueada/apagada) com o app aberto: na próxima leitura do perfil (ao
  voltar para a tela, Realtime ou a cada 5 min como a nuvem) o app limpa a cópia da fábrica do aparelho
  como já faz ao sair (`closedNow`).

### Ajustes no painel do Supabase (o Wel faz)

1. Authentication → Sign In / Providers → **permitir cadastro** (hoje fechado, só convite).
2. **Desligar a confirmação de e-mail** (o e-mail interno não recebe mensagem; quem entra por e-mail
   já confirma ao digitar o código).
3. *(Etapa 2)* Modelos de e-mail **Magic Link e Confirm signup**: incluir o código (`{{ .Token }}`) além do link
   (conta nova por código pode receber o de Confirm signup). Conferir que o código tem 6 dígitos.
4. Publicar a migração e a Edge Function (Claude prepara e pede confirmação antes de aplicar no
   projeto de verdade).

## Riscos e cuidados

- **E-mail que ninguém confirmou.** Com a confirmação de e-mail desligada, alguém pode criar pela API
  uma conta com senha usando o e-mail de outra pessoa. O painel mostra se o e-mail foi confirmado por
  código e o gatilho marca como `email` só a conta criada pelo código; contas de senha com e-mail
  real (fora do domínio interno) são recusadas pelo gatilho.
- Tentativas de senha: valem os limites do Supabase Auth; senha mínima de 8 caracteres.
- Cadastro aberto pode encher a lista de pedidos pela API. *Decisão de quem escreveu:* sem CAPTCHA
  nesta entrega (mais um ajuste e um serviço); o painel recusa pedidos em lote se precisar, e o CAPTCHA
  do Supabase entra depois se aparecer abuso.
- Perdeu o acesso estando sem internet: a cópia guardada continua abrindo, mas ao voltar a rede o
  banco recusa o envio; as mudanças guardadas vão para um arquivo de backup com aviso (o mesmo caminho
  do conflito de hoje) e a cópia da fábrica sai do aparelho.
- O domínio interno precisa ser aceito pelo Supabase Auth (testar no começo; se recusar, usar outro
  domínio de formato válido que não receba e-mail).

## Fica com quem constrói

Nomes de arquivos e componentes, estilo visual dentro do tema atual (claro/escuro), forma exata das
mensagens, como o painel cabe no celular, ordem das etapas de entrega, e o domínio interno exato.
