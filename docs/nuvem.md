# Fábrica na nuvem (Supabase)

A fábrica fica no projeto Supabase **Logistico** (`uimjlvxqmdoggnunvlrs`): uma linha do pátio e uma
linha por prédio. Quem entra com um e-mail da lista de editores edita; quem não entra só vê.
Sem a configuração abaixo o app funciona como antes (só no navegador).

## 1. Ligar o app à nuvem

Crie o arquivo `.env.local` na raiz do projeto (ele não vai para o git) com:

```
VITE_SUPABASE_URL=https://uimjlvxqmdoggnunvlrs.supabase.co
VITE_SUPABASE_ANON_KEY=sb_publishable_mhIBpHLPjpFIkCuiNL_vpA_dKYiITc4
```

Para ver as ferramentas de desenvolvedor (a barra de dados de teste: Demo, Pior caso, Planta…) com a
nuvem ligada, acrescente o seu e-mail; só quem entrar com ele as vê:

```
VITE_DEV_EMAIL=seu@email.com
```

A chave é a **pública** do projeto (feita para ficar no navegador); quem grava ou não é decidido pelas
regras do banco. Reinicie o `npm run dev` depois de criar o arquivo.

## 2. Endereços do login

No painel do Supabase: **Authentication → URL Configuration**

- **Site URL:** `http://localhost:5173`
- **Redirect URLs:** `http://localhost:5173/**` e qualquer outro endereço onde o app rodar
  (outro computador na rede, site publicado…).

O link que chega no e-mail só funciona para endereços dessa lista.

## 3. Quem pode editar

Duas coisas para cada pessoa:

1. **Convidar** (cria a conta): **Authentication → Users → Invite user** com o e-mail dela.
   O app não cria contas sozinho: sem convite, o "Entrar" responde que o e-mail não foi convidado.
2. **Pôr na lista de editores** (SQL Editor):

   ```sql
   insert into public.editors (email) values ('pessoa@exemplo.com');
   ```

   Para tirar: `delete from public.editors where email = 'pessoa@exemplo.com';`

Quem entrou mas não está na lista vê a fábrica com o aviso "Seu e-mail não tem permissão para editar".

## 4. Publicar (Vercel) e instalar no celular

O app fica publicado em **https://logistico-realista-slu4.vercel.app** (projeto `logistico-realista-slu4`
na Vercel, ligado ao repositório `WelCharJR/Logistico-Realista`). **Cada envio para a `main` publica
sozinho**, em menos de um minuto.

- **Variáveis na Vercel** (Settings → Environment Variables): `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` e `VITE_DEV_EMAIL`, as mesmas do `.env.local`. Mudou alguma? Publique de novo
  (Deployments → Redeploy): elas entram no app na hora da publicação.
- **No Supabase** (Authentication → URL Configuration): `https://logistico-realista-slu4.vercel.app` como
  **Site URL** e `https://logistico-realista-slu4.vercel.app/**` em **Redirect URLs**. Sem isso o link do
  e-mail volta para o endereço errado.

**Instalar no celular** (vira um ícone "Hangar" que abre em tela cheia):

- **Android:** abrir o endereço no Chrome → menu ⋮ → **Instalar app**.
- **iPhone:** abrir no **Safari** → Compartilhar → **Adicionar à Tela de Início**.
  Atenção: no iPhone o app da tela de início tem um armazenamento separado do Safari, e o link do
  e-mail abre no Safari, então **o login para editar pode não chegar ao app instalado** (ver funciona).
  Quem precisa editar no iPhone usa o endereço direto no Safari, que também abre sem internet depois
  da primeira visita.

**Sem internet:** abra o app **uma vez com internet** depois de instalar (ou depois de uma versão nova):
é aí que ele se guarda no aparelho. Daí em diante abre e edita sem rede; o ponto no chip do hangar
mostra o estado (verde: sincronizado · amarelo: sem internet, com quantas mudanças estão guardadas ·
azul: enviando · vermelho: conflito, backup baixado). Com o app aberto ele busca as mudanças dos
outros ao voltar para a tela e a cada 5 minutos. Versão nova aparece como "Nova versão disponível ·
Atualizar": ele só recarrega quando você toca, e as mudanças guardadas continuam lá.

As texturas realistas do pátio (`npm run recursos`) ainda não vão para a publicação: lá o pátio
aparece com cores lisas.

## 5. Modelos de peças ("Conferir peça")

O botão **Conferir peça** (no editor da caixa do kanban e na caixinha do pescador) mostra uma unidade da peça para conferir se o produto guardado é o certo.

- **Peça padrão** (AN960, NAS1149, NAS1611, MS21042, AN365, AN310, HL70, MS20470, MS20426, NAS1097, CR3213, AN3–AN8, MS24693 e brocas `DR-1/4` / `DR-3.2`): o app desenha pela tabela da norma, sem precisar de arquivo. Tamanho fora da tabela aparece como "tamanho fora da tabela": o app nunca inventa medida.
- **Peça com medida própria**: um editor cadastra o modelo 3D do código na própria janela ("Cadastrar modelo"). O modelo cadastrado vale mais que o da norma.

Quem pode cadastrar: só quem está na lista de editores (seção 3), logado.

Arquivos aceitos: **.glb** ou **.stl**, até **5 MB** cada; o total fica abaixo de **950 MB** (o plano grátis do Supabase tem 1 GB). Informe a unidade do arquivo (mm ou m), o acabamento e, para STL (que não tem cor), a cor.

**Converter um STEP**: o desenho da engenharia costuma vir em STEP. No FreeCAD: *Arquivo → Abrir* o STEP → selecione a peça → *Arquivo → Exportar* → *STL Mesh (\*.stl)*. Exporte em milímetros e escolha "mm" no cadastro. Se ficar acima de 5 MB, reduza a malha (no FreeCAD: *Malha → Malha a partir da forma*, com desvio maior) ou use GLB.

Sem internet: o modelo que já foi aberto neste aparelho fica guardado. Um modelo cadastrado que nunca foi baixado aqui mostra o aviso e o botão "Ver a peça padrão da norma" (quando existe), sem trocar um pelo outro sozinho.

**Tamanho real**: na primeira vez, o app pede para encostar um cartão de crédito na tela e ajustar o retângulo; a calibração fica guardada no aparelho.

## Como funciona

- Cada computador guarda uma cópia da fábrica no navegador: **sem internet o app abre e edita
  normalmente**; o que mudou sobe quando a conexão voltar.
- Mudanças de outras pessoas aparecem em poucos segundos ("Fulano alterou este hangar").
- Duas pessoas no mesmo hangar ao mesmo tempo: vale a última mudança.
- Mudança feita **sem internet** num hangar que outra pessoa mudou nesse meio-tempo: a da nuvem vale, e
  a sua cópia da fábrica é baixada como `backup-conflito-<código>-<data>.json`, para consultar e refazer
  à mão o que faltar. **Não importe esse arquivo inteiro**: importar troca a fábrica de todos por essa
  cópia antiga.
- Nos avisos ("Fulano alterou este hangar") aparece só o nome antes do @ do e-mail de quem mudou.
- Importar backup ou restaurar a planta padrão **troca a fábrica de todos**: o app pede confirmação.
- Esquema do banco: `supabase/migrations/20261205000000_fabrica_compartilhada.sql`.
