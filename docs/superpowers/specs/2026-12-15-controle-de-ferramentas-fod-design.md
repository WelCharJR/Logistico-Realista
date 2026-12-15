# Controle de ferramentas contra FOD — desenho

Data: 2026-12-15 · Decisões do Wel: o próprio mecânico registra a retirada, pelo celular, com a conta dele
("O próprio mecânico"); desenho aprovado ("Pode escrever").

## Por quê

FOD (Foreign Object Debris/Damage): uma ferramenta esquecida dentro da aeronave é risco sério. Na linha,
ninguém pode encerrar o turno de uma estação com ferramenta faltando. Hoje o app só marca "Saída" com um
nome digitado à mão, só no modo editar (só editores), sem histórico: quando a ferramenta volta, some quem
pegou e por quanto tempo. O objetivo: ao fim do turno, alguém olha uma tela e tem certeza de que nenhuma
ferramenta ficou perdida na estação; se faltar, o app diz qual, com quem e de que área.

## Metas

- Qualquer conta aprovada (Leitor, Editor, Administrador) retira e devolve ferramentas do gaveteiro e do
  quadro, no PC e no celular, **sem estar no modo editar** e sem digitar o nome.
- Cada retirada fica registrada: ferramenta, quem, quando saiu, para qual área, quando voltou e quem devolveu.
- Painel **Conferência FOD**: ferramentas fora, por área, com quem e há quanto tempo; cada área mostra
  "Tudo de volta" (verde) ou quantas faltam (vermelho).
- Alertas: ferramenta fora há mais de **12 h** fica vermelha (alerta do topo, card, gaveta em 3D).
- Calibração vencida bloqueia a retirada (com o aviso).

## Fora do escopo (agora)

- Brocas do brocário (o brocário já tem estado próprio de furo: falta/quebrada).
- Registro formal da conferência ("turno fechado por X às Y"), relatórios e exportação.
- Retirada offline (fila para quando voltar a internet).
- Leitor de QR code / crachá.

## Anti-metas

- Registro "fantasma": o app dizer que a ferramenta saiu/voltou sem o servidor ter gravado. Sem conexão,
  a ação é recusada com aviso; nunca otimista.
- Duas pessoas retirando a mesma ferramenta ao mesmo tempo e as duas "conseguindo".
- Um Leitor conseguir mudar o hangar (gaveteiros, nomes, posições) por causa desta função.

## Abordagens consideradas

1. **Tabela própria de retiradas na nuvem (escolhida).** Uma linha por retirada; o Leitor só mexe nas
   próprias linhas; o histórico vem de graça; tempo real como a fila de reposição.
2. Deixar o Leitor mudar só o campo `out` dentro do hangar: sem histórico, e o hangar é salvo inteiro
   (duas retiradas simultâneas podem se apagar). Descartada.
3. Função no servidor (Edge Function) que faz a retirada: funciona, mais complexa, sem vantagem. Descartada.

## Como funciona

### Dados (Supabase)

Tabela `public.tool_checkouts`, no mesmo molde de `replenish_requests`:

- `id uuid`, `factory_id text default 'main'`, `building_id`, `cabinet_id`, `tool_id` (a chave da
  ferramenta no layout), `tool_label` (código + nome no momento da retirada, para o histórico sobreviver a
  renomear/apagar), `area_id` e `area_name` (para onde foi; podem ser nulos),
  `taken_by uuid default auth.uid()`, `taken_by_name` (nome mostrado da conta no momento),
  `taken_at timestamptz`, `returned_at timestamptz null`, `returned_by uuid null`, `returned_by_name`.
- **Uma retirada aberta por ferramenta**: índice único parcial em (factory_id, building_id, cabinet_id,
  tool_id) where returned_at is null. A segunda pessoa recebe "Esta ferramenta já foi retirada por X".
- Carimbo por gatilho (como `stamp_replenish_row`): na inserção, `taken_by`, `taken_by_name` (de
  `profiles.display_name`, senão o usuário) e `taken_at = now()` vêm do servidor; na atualização só
  `returned_at`/`returned_by`/`returned_by_name` mudam, preenchidos pelo servidor; o resto volta ao valor antigo.
- RLS (só aprovados, `private.is_approved()`):
  - ler: aprovados;
  - inserir: aprovado, com `taken_by = auth.uid()`;
  - devolver (update que fecha): a própria retirada, ou qualquer uma se `private.is_editor()` (admin conta
    como editor);
  - nunca apagar.
- Tempo real (publicação `supabase_realtime`) para todos verem na hora.
- A migração só é aplicada no projeto real com o "sim" do Wel no chat.

### Regras (domínio, testáveis no Node)

- `openCheckouts` → mapa ferramenta → retirada aberta.
- Estado da ferramenta: no lugar · fora (com quem, área, há quanto tempo) · **atrasada** (fora > 12 h).
- Pode retirar? Não se já está fora; não se a calibração está vencida ("Calibração vencida — não retire").
- Pode devolver? Quem retirou, ou editor/admin.
- Conferência por área: agrupa as retiradas abertas pela `area_id` (sem área → grupo "Sem área"), conta e
  marca atrasadas; área sem nada fora = "Tudo de volta".
- Área sugerida na retirada: a área do gaveteiro (regra de "itens da área" já existente); dá para trocar
  por outra área do hangar ou "Sem área".

### O que o usuário vê

- **Card da ferramenta** (PC e celular, também fora do modo editar):
  - no lugar: botão **Retirar** + escolha da área (sugerida);
  - fora: "Com Fulano · Asa KC-390 · há 2 h" e botão **Devolver** (para quem pode); atrasada em vermelho.
  - o formulário antigo "Quem pegou?" sai (a conta substitui o nome digitado).
- **Gaveta / quadro em 3D**: o "Falta" que já existe passa a vir das retiradas abertas.
- **Conferência FOD**: botão no topo (PC) e no menu do celular, abre um painel com as áreas do hangar
  aberto e as ferramentas fora de cada uma; tocar numa ferramenta leva até o gaveteiro dela.
- **Alerta do topo**: soma as ferramentas atrasadas.
- **Histórico**: no card da ferramenta, as últimas retiradas (quem, quando, quanto tempo ficou fora).

### Sem nuvem (app local) e o `out` antigo (decisão de quem constrói)

- Sem nuvem não há conta: o app local continua usando o campo `out` do layout como hoje ("Quem pegou?" +
  "Saída"/"Devolvida", e o app local já é sempre editor).
- O domínio junta as duas fontes num estado só: uma ferramenta com `out` (local, ou marcação antiga na
  nuvem) vira uma retirada "registro antigo" com quem = `out.who`, desde = `out.since`, área = área do
  gaveteiro. Ela aparece no card, no "Falta" do 3D, na Conferência e conta para atrasadas (> 12 h).
- Na nuvem, só editor/administrador devolve um registro antigo (limpa o `out` do layout, que só eles gravam);
  quem não é editor vê "Registro antigo — um editor devolve". Nada é migrado automaticamente.

### Ferramenta apagada ou com retirada órfã (decisão de quem constrói)

- Não dá para remover uma ferramenta que está fora, nem um gaveteiro/quadro com alguma ferramenta fora:
  o botão avisa "Devolva as ferramentas antes de remover" (FOD: o registro não pode sumir).
- Se mesmo assim aparecer uma retirada aberta cuja ferramenta não existe mais no layout (apagada por outro
  editor em versão antiga, desfazer, outro aparelho), a Conferência a mostra como "Ferramenta removida",
  com o `tool_label` guardado, e editor/administrador a encerra ("Encerrar registro").

### Escopo e confiança (decisões de quem constrói)

- Conferência e alerta do topo olham o **hangar aberto** (o mesmo escopo dos outros indicadores do topo).
- As áreas listadas são as do layout atual; retiradas com área que não existe mais aparecem num grupo com o
  `area_name` guardado e a marca "(área removida)"; retirada sem área cai em "Sem área".
- A calibração vencida é bloqueada só no app (o servidor não conhece a calibração). O servidor não valida
  se a ferramenta existe: contas aprovadas são de confiança, e uma retirada sem ferramenta cai no caso
  "Ferramenta removida" acima.

## Decidido por quem constrói

Nomes exatos de componentes e arquivos, as decisões marcadas "decisão de quem constrói" acima, onde o botão da Conferência fica no topo, textos curtos, a forma
do histórico (quantas linhas), ordem das entregas, e se a área da retirada é escolhida num select ou numa
lista de botões.
