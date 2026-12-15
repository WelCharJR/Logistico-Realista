-- Retiradas de ferramentas (controle contra FOD): uma linha por retirada, com quem, para qual área,
-- quando saiu e quando voltou. Separada da fábrica (que só os editores gravam): qualquer conta aprovada
-- retira e devolve a própria; editores e administradores devolvem qualquer uma. Nunca se apaga (histórico).
create table public.tool_checkouts (
  id uuid primary key default gen_random_uuid(),
  factory_id text not null default 'main',
  building_id text not null check (char_length(building_id) <= 64),
  cabinet_id text not null check (char_length(cabinet_id) <= 64),
  tool_id text not null check (char_length(tool_id) <= 64),
  tool_label text not null default '' check (char_length(tool_label) <= 200),
  area_id text check (char_length(area_id) <= 64),
  area_name text check (area_name is null or char_length(area_name) <= 120),
  taken_by uuid default auth.uid(),
  taken_by_name text,
  taken_at timestamptz not null default now(),
  returned_at timestamptz,
  returned_by uuid,
  returned_by_name text
);

-- uma retirada aberta por ferramenta: dois aparelhos ao mesmo tempo, só um consegue
create unique index tool_checkouts_uma_aberta on public.tool_checkouts (factory_id, building_id, cabinet_id, tool_id) where returned_at is null;
create index tool_checkouts_recentes on public.tool_checkouts (factory_id, returned_at, taken_at);

-- nome mostrado de quem está logado: o nome da conta, senão o usuário, senão o e-mail antes do @
create or replace function private.checkout_name() returns text
language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select coalesce(nullif(trim(p.display_name), ''), p.username) from public.profiles p where p.id = auth.uid()),
    nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), '')
  );
$$;

-- carimbo: quem e quando vêm do servidor. Retirar grava só a ferramenta e a área; devolver só fecha
-- (uma retirada já devolvida não muda mais).
create or replace function private.stamp_tool_checkout() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    new.taken_by := auth.uid();
    new.taken_by_name := private.checkout_name();
    new.taken_at := now();
    new.returned_at := null;
    new.returned_by := null;
    new.returned_by_name := null;
  elsif old.returned_at is not null then
    new := old;
  else
    new := old;
    new.returned_at := now();
    new.returned_by := auth.uid();
    new.returned_by_name := private.checkout_name();
  end if;
  return new;
end;
$$;
revoke execute on function private.checkout_name(), private.stamp_tool_checkout() from public, anon;

create trigger stamp_tool_checkout before insert or update on public.tool_checkouts
  for each row execute function private.stamp_tool_checkout();

alter table public.tool_checkouts enable row level security;
revoke all on public.tool_checkouts from anon, authenticated;
grant select, insert, update on public.tool_checkouts to authenticated;

create policy "retiradas: aprovados leem" on public.tool_checkouts for select to authenticated
  using ((select private.is_approved()));
create policy "retiradas: aprovado retira no próprio nome" on public.tool_checkouts for insert to authenticated
  with check ((select private.is_approved()) and taken_by = (select auth.uid()));
create policy "retiradas: devolve a própria ou, sendo editor, qualquer uma" on public.tool_checkouts for update to authenticated
  using ((select private.is_approved()) and returned_at is null and (taken_by = (select auth.uid()) or (select private.is_editor())))
  with check ((select private.is_approved()));

alter publication supabase_realtime add table public.tool_checkouts;
