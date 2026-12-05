-- Fábrica compartilhada: uma linha do pátio + uma linha por prédio; só editores gravam, todos leem.
-- Substitui public.factory_state (linha única vazia, liberada para escrita sem login).

drop table if exists public.factory_state;

create table public.factory_site (
  id text primary key default 'main',
  rev int not null default 1,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text,
  session_id text
);

create table public.factory_buildings (
  factory_id text not null default 'main',
  building_id text not null,
  ord int not null,
  rev int not null default 1,
  data jsonb not null,
  updated_at timestamptz not null default now(),
  updated_by text,
  session_id text,
  primary key (factory_id, building_id)
);

create table public.editors (
  email text primary key check (email = lower(email))
);

-- quem gravou, quando, e a revisão (o cliente não escolhe nenhum dos três)
create or replace function public.stamp_factory_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := auth.jwt() ->> 'email';
  if tg_op = 'UPDATE' then
    new.rev := old.rev + 1;
  else
    new.rev := 1;
  end if;
  return new;
end;
$$;

create trigger stamp_factory_site before insert or update on public.factory_site
  for each row execute function public.stamp_factory_row();
create trigger stamp_factory_buildings before insert or update on public.factory_buildings
  for each row execute function public.stamp_factory_row();

create or replace function public.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.editors where email = lower(auth.jwt() ->> 'email'));
$$;
revoke execute on function public.is_editor() from public;
grant execute on function public.is_editor() to anon, authenticated;

alter table public.factory_site enable row level security;
alter table public.factory_buildings enable row level security;
alter table public.editors enable row level security;

create policy "fábrica: todos leem" on public.factory_site for select to anon, authenticated using (true);
create policy "fábrica: editores inserem" on public.factory_site for insert to authenticated with check ((select public.is_editor()));
create policy "fábrica: editores alteram" on public.factory_site for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "fábrica: editores apagam" on public.factory_site for delete to authenticated using ((select public.is_editor()));

create policy "prédios: todos leem" on public.factory_buildings for select to anon, authenticated using (true);
create policy "prédios: editores inserem" on public.factory_buildings for insert to authenticated with check ((select public.is_editor()));
create policy "prédios: editores alteram" on public.factory_buildings for update to authenticated using ((select public.is_editor())) with check ((select public.is_editor()));
create policy "prédios: editores apagam" on public.factory_buildings for delete to authenticated using ((select public.is_editor()));

create policy "editores: cada um vê o próprio e-mail" on public.editors for select to authenticated
  using (email = lower((select auth.jwt()) ->> 'email'));

alter publication supabase_realtime add table public.factory_site, public.factory_buildings;

-- migração fabrica_compartilhada_permissoes: o projeto não concede privilégios automáticos em
-- tabelas novas; leitura para todos, escrita só para logados (as políticas exigem estar em editors).
grant select on public.factory_site, public.factory_buildings to anon, authenticated;
grant insert, update, delete on public.factory_site, public.factory_buildings to authenticated;
grant select on public.editors to authenticated;

-- migração fabrica_is_editor_privado: is_editor fora do schema exposto pela API (alerta de
-- segurança do Supabase); as políticas guardam a função pelo OID e continuam valendo.
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;
alter function public.is_editor() set schema private;
revoke execute on function private.is_editor() from public, anon;
grant execute on function private.is_editor() to authenticated;

-- dados (fora da migração): insert into public.editors(email) values ('<e-mail do editor>');

-- migração fabrica_autor_sem_email: updated_by é legível por qualquer um (leitura pública da fábrica);
-- guarda só o nome antes do @, para não expor a lista de e-mails dos editores.
create or replace function public.stamp_factory_row() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), '');
  if tg_op = 'UPDATE' then
    new.rev := old.rev + 1;
  else
    new.rev := 1;
  end if;
  return new;
end;
$$;
