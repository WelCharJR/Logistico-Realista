-- Fechamento de turno contra FOD: alguém confere o painel do hangar e confirma. Fica uma foto do que
-- estava fora naquela hora (quantas, quais, atrasadas) e uma observação. Qualquer conta aprovada fecha,
-- no próprio nome; ninguém muda nem apaga depois (histórico).
create table public.shift_closings (
  id uuid primary key default gen_random_uuid(),
  factory_id text not null default 'main',
  building_id text not null check (char_length(building_id) <= 64),
  building_name text not null default '' check (char_length(building_name) <= 120),
  closed_by uuid default auth.uid(),
  closed_by_name text,
  closed_at timestamptz not null default now(),
  out_count integer not null default 0 check (out_count >= 0 and out_count <= 10000),
  overdue_count integer not null default 0 check (overdue_count >= 0 and overdue_count <= out_count),
  items jsonb not null default '[]'::jsonb check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 200 and pg_column_size(items) <= 40000),
  note text check (note is null or char_length(note) <= 500)
);

create index shift_closings_recentes on public.shift_closings (factory_id, closed_at desc);

-- quem e quando vêm do servidor (private.checkout_name: nome da conta, senão o usuário). As contagens
-- nunca ficam abaixo do que a tabela de retiradas tem aberto naquele hangar: ninguém grava "tudo no
-- lugar" com ferramenta fora (as marcações antigas do layout só o app conhece, por isso o maior dos dois).
create or replace function private.stamp_shift_closing() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  open_now integer;
  late_now integer;
begin
  select count(*), count(*) filter (where c.taken_at < now() - interval '12 hours')
    into open_now, late_now
    from public.tool_checkouts c
   where c.factory_id = new.factory_id and c.building_id = new.building_id and c.returned_at is null;
  new.closed_by := auth.uid();
  new.closed_by_name := private.checkout_name();
  new.closed_at := now();
  new.out_count := greatest(coalesce(new.out_count, 0), open_now);
  new.overdue_count := least(greatest(coalesce(new.overdue_count, 0), late_now), new.out_count);
  return new;
end;
$$;
revoke execute on function private.stamp_shift_closing() from public, anon;

create trigger stamp_shift_closing before insert on public.shift_closings
  for each row execute function private.stamp_shift_closing();

alter table public.shift_closings enable row level security;
revoke all on public.shift_closings from anon, authenticated;
grant select, insert on public.shift_closings to authenticated;

create policy "fechamentos: aprovados leem" on public.shift_closings for select to authenticated
  using ((select private.is_approved()));
create policy "fechamentos: aprovado fecha no próprio nome" on public.shift_closings for insert to authenticated
  with check ((select private.is_approved()) and closed_by = (select auth.uid()));

alter publication supabase_realtime add table public.shift_closings;
