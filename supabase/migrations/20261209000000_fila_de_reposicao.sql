-- Fila de reposição: pedidos das áreas e registros dos recorrentes. Separada da fábrica (que só os
-- editores gravam): qualquer pessoa que entrou pede e cancela o próprio pedido; editores atendem.
create table public.replenish_requests (
  id uuid primary key default gen_random_uuid(),
  factory_id text not null default 'main',
  building_id text not null,
  target_kind text not null check (target_kind in ('kanban', 'pescador')),
  target_id text not null,
  box_id text not null,
  source text not null check (source in ('pedido', 'recorrente')),
  period text check (period is null or period ~ '^\d{4}-(W\d{2}|\d{2})$'),
  status text not null check (status in ('aberto', 'recolhido', 'atendido', 'cancelado')),
  label text not null default '' check (char_length(label) <= 200),
  requested_by text,
  requester uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_by text,
  updated_at timestamptz not null default now(),
  check ((source = 'recorrente') = (period is not null))
);

-- um registro por caixa e período (dois editores atendendo o mesmo recorrente: um só grava)
create unique index replenish_recorrente_unico on public.replenish_requests (factory_id, building_id, target_kind, target_id, box_id, period) where period is not null;
create index replenish_abertos on public.replenish_requests (factory_id, status, updated_at);

-- carimbo: quem pediu e quem mexeu por último (nome antes do @); quem não é editor só muda o status
create or replace function public.stamp_replenish_row() returns trigger
language plpgsql set search_path = '' as $$
declare
  who text := nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), '');
begin
  new.updated_at := now();
  new.updated_by := who;
  if tg_op = 'INSERT' then
    new.created_at := now();
    new.requested_by := who;
    new.requester := auth.uid();
  else
    if not private.is_editor() then
      new := old;
      new.status := 'cancelado';
      new.updated_at := now();
      new.updated_by := who;
    end if;
    new.id := old.id;
    new.created_at := old.created_at;
    new.requested_by := old.requested_by;
    new.requester := old.requester;
  end if;
  return new;
end;
$$;

create trigger stamp_replenish before insert or update on public.replenish_requests
  for each row execute function public.stamp_replenish_row();

alter table public.replenish_requests enable row level security;
revoke all on public.replenish_requests from anon;
-- o projeto não dá permissões sozinho: quem entrou lê, pede e muda (nunca apaga); o RLS decide o resto
grant select, insert, update on public.replenish_requests to authenticated;

create policy "reposição: quem entrou lê" on public.replenish_requests for select to authenticated using (true);
create policy "reposição: quem entrou pede" on public.replenish_requests for insert to authenticated
  with check ((source = 'pedido' and status = 'aberto' and requester = (select auth.uid())) or (select private.is_editor()));
create policy "reposição: editores alteram" on public.replenish_requests for update to authenticated
  using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "reposição: quem pediu cancela o próprio" on public.replenish_requests for update to authenticated
  using (requester = (select auth.uid()) and status = 'aberto') with check (requester = (select auth.uid()) and status = 'cancelado');

alter publication supabase_realtime add table public.replenish_requests;
