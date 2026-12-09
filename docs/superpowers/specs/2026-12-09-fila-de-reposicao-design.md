# Fila de reposição — design

Aprovado pelo Wel em 09/12/2026 ("1 e pode fazer tudo de uma vez"). A rota do carrinho fica para um
projeto seguinte, em cima desta fila.

## Por que

Hoje a logística fica sabendo do que repor de dois jeitos: o **monitor da área** avisa, ou há uma
**reposição recorrente** (semana ou mês) que acontece com ou sem pedido. O app já sabe quantidade,
capacidade, mínimo e conferência de cada caixa de kanban (acabando/acabou), mas não tem onde pedir nem
uma fila para a logística atender.

## Como é (palavras e escolhas do Wel)

- Qualquer pessoa que trabalha no hangar (entrou na conta) pode pedir reposição.
- O pedido pode ser cancelado se foi feito errado ou sem querer (por quem pediu).
- Reposição recorrente por **caixas específicas** de um kanban (combinado no kanban).
- Pescador: as caixas são colocadas num lugar da área onde ficam **empilhadas até alguém levar**; a
  logística enche e devolve.
- Abordagem: **tabela própria** para os pedidos (a fábrica continua só dos editores).

## Objetivos

- Pedir reposição de uma caixa de kanban ou de uma caixa de pescador, no PC e no celular.
- Cancelar o próprio pedido (editores cancelam qualquer um).
- Combinados recorrentes no kanban e no pescador: caixas escolhidas, "toda semana" (dia da semana)
  ou "todo mês" (dia do mês). No dia, elas aparecem na fila daquele período.
- Fila única (pedidos, recorrentes e sugestões), por hangar, ao vivo para todos.
- Editores atendem:
  - kanban: "Atendido" deixa a caixa cheia (qty = capacidade) e conferida agora;
  - pescador: "Recolhido" (foi para a logística) → "Devolvido" (voltou; conferida agora).
- Ponto de recolha: um tipo de área ("Ponto de recolha"). No 3D, mostra a pilha das caixas de
  pescador esperando. A caixa fora (esperando ou na logística) aparece "fantasma" no pescador.
- Número de itens abertos no topo.

## Fora do escopo

- Rota do carrinho (próximo projeto).
- Notificação no celular (push).
- Histórico/relatórios além da própria fila (itens fechados ficam na tabela).

## O que não pode acontecer

- Quem não é editor conseguir mexer na fábrica.
- Recorrente aparecer duas vezes no mesmo período.
- Pedido de outra pessoa ser cancelado por quem não é editor.
- App sem nuvem quebrar: sem conta configurada, a fila fica no próprio navegador.

## Abordagens consideradas

1. **Tabela própria `replenish_requests`** (escolhida): todos os logados inserem pedidos e cancelam
   os seus; editores atualizam tudo; ao vivo pelo Realtime.
2. Pedidos dentro da fábrica: abriria a fábrica para gravação de todos.
3. Servidor próprio: a mesma coisa que a 1, com uma camada a mais.

## Como fica

- **Tabela** (`public.replenish_requests`):
  - `id` uuid; `factory_id` ('main'); `building_id`; `target_kind` ('kanban'|'pescador');
    `target_id`; `box_id` (caixa do kanban "A-1" ou caixa do pescador "3");
  - `source` ('pedido'|'recorrente'); `period` (recorrente: "2026-W50" ou "2026-12");
  - `status` ('aberto'|'recolhido'|'atendido'|'cancelado');
  - `requested_by`, `requester` (uid), `created_at`, `updated_by`, `updated_at`.
  - Único: (building, alvo, caixa, período) para recorrentes.
- **Quem pode o quê (RLS):**
  - ler: logados;
  - inserir: logados, só `source = 'pedido'` e `status = 'aberto'` (o `requester` é o próprio uid);
    editores inserem qualquer coisa (recorrentes atendidos);
  - atualizar: editores tudo; quem pediu só de `aberto` para `cancelado`.
  - Sem apagar.
- **Recorrente calculado:** o combinado fica na fábrica (`recurring` no kanban e no pescador:
  `[{ id, boxes: [ids], every: 'week'|'month', day }]`). No período atual, se já passou do dia, cada
  caixa do combinado sem registro naquele período aparece na fila. Atender ou cancelar cria o registro.
  - Semana: segunda a domingo, `day` 1 (segunda) a 7 (domingo), chave ISO "AAAA-Www".
  - Mês: `day` 1 a 28, chave "AAAA-MM".
- **Sugestões:** caixas de kanban "acabando" ou "acabou" sem pedido aberto nem recorrente na fila.
  Não viram pedido sozinhas: têm o botão "Pedir".
- **Sem nuvem:** a mesma fila guardada no navegador (`localStorage`). Quem pede é "você"; todos os
  papéis liberados (é o modo local de hoje).
- **Sem login com nuvem:** a fila não aparece (a fábrica também não).

## Restrições

- Camadas app → ui → scene → domain; ≤ 300 linhas por arquivo; cores CSS só por tokens.
- `editState` atual: `editor` atende e combina; `not-editor` pede e cancela os próprios.

## Deixado para quem constrói

- Visual do painel, do fantasma e da pilha; texto exato dos botões no tom do app.
