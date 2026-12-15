-- Contas com aprovação: cada conta do Supabase Auth ganha um perfil (usuário, nome, situação, papel).
-- Conta nova nasce pendente e não lê nada; um administrador aprova como leitor, editor ou administrador.
-- Quem entra por usuário e senha tem um e-mail interno (<usuario>@usuarios.hangar-digital.invalid) que
-- ninguém vê. A lista public.editors deixa de existir: os editores de hoje viram perfis aprovados.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text unique check (username ~ '^[a-z0-9._-]{3,20}$'),
  display_name text check (char_length(display_name) <= 40),
  kind text not null check (kind in ('usuario', 'email')),
  status text not null default 'pendente' check (status in ('pendente', 'aprovado', 'recusado')),
  role text check (role in ('admin', 'editor', 'leitor')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  decided_by uuid,
  last_seen_at timestamptz
);

-- quem pode o quê (fora do schema exposto pela API, como o is_editor de antes)
create or replace function private.is_approved() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'aprovado');
$$;
create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'aprovado' and role = 'admin');
$$;
-- mesma assinatura de antes: as políticas que já usam is_editor continuam valendo
create or replace function private.is_editor() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and status = 'aprovado' and role in ('editor', 'admin'));
$$;
revoke execute on function private.is_approved(), private.is_admin(), private.is_editor() from public, anon;
grant execute on function private.is_approved(), private.is_admin(), private.is_editor() to authenticated;

-- conta nova: perfil pendente. Usuário (e-mail interno) ou conta de e-mail sem senha (convite do painel,
-- link/código no e-mail: só entra quem abre o e-mail). Cadastro com senha usando um e-mail de verdade é
-- recusado (ninguém confirmou o e-mail; seria pedir acesso no nome de outra pessoa).
create or replace function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  email text := lower(coalesce(new.email, ''));
  name text := lower(trim(coalesce(new.raw_user_meta_data ->> 'username', '')));
begin
  if email like '%@usuarios.hangar-digital.invalid' then
    if name !~ '^[a-z0-9._-]{3,20}$' or email <> name || '@usuarios.hangar-digital.invalid' then
      raise exception 'Nome de usuário inválido.';
    end if;
    insert into public.profiles (id, username, display_name, kind)
    values (new.id, name, nullif(left(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), 40), ''), 'usuario');
  elsif coalesce(new.encrypted_password, '') = '' then
    insert into public.profiles (id, display_name, kind) values (new.id, nullif(left(split_part(email, '@', 1), 40), ''), 'email');
  else
    raise exception 'Cadastro só por usuário.';
  end if;
  return new;
end;
$$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
grant usage on schema private to supabase_auth_admin;
grant execute on function private.handle_new_user() to supabase_auth_admin;
grant insert on public.profiles to supabase_auth_admin;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

-- guarda das mudanças no perfil: cada um muda só o próprio nome (e o último acesso); o administrador
-- decide situação e papel dos outros; nunca o próprio; nunca fica sem administrador aprovado. Sem
-- usuário (SQL Editor, chave de serviço da função contas-admin) passa direto.
create or replace function private.guard_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then return new; end if;
  new.id := old.id;
  new.username := old.username;
  new.kind := old.kind;
  new.created_at := old.created_at;
  if not private.is_admin() then
    new.status := old.status;
    new.role := old.role;
    new.decided_at := old.decided_at;
    new.decided_by := old.decided_by;
    return new;
  end if;
  if new.status is distinct from old.status or new.role is distinct from old.role then
    if new.id = auth.uid() then
      raise exception 'Você não pode mudar o próprio acesso.';
    end if;
    if old.status = 'aprovado' and old.role = 'admin' and (new.status <> 'aprovado' or new.role is distinct from 'admin')
       and not exists (select 1 from public.profiles where id <> old.id and status = 'aprovado' and role = 'admin') then
      raise exception 'Precisa ficar pelo menos um administrador.';
    end if;
    new.decided_at := now();
    new.decided_by := auth.uid();
  else
    new.decided_at := old.decided_at;
    new.decided_by := old.decided_by;
  end if;
  return new;
end;
$$;
revoke execute on function private.guard_profile() from public, anon, authenticated;
create trigger guard_profile before update on public.profiles
  for each row execute function private.guard_profile();

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name, last_seen_at, status, role) on public.profiles to authenticated;
-- a função contas-admin usa a chave de serviço (o projeto não dá permissões sozinho)
grant select, update on public.profiles to service_role;
create policy "perfis: cada um vê o próprio, o administrador vê todos" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()));
create policy "perfis: cada um muda o próprio, o administrador muda todos" on public.profiles for update to authenticated
  using (id = (select auth.uid()) or (select private.is_admin()))
  with check (id = (select auth.uid()) or (select private.is_admin()));
alter publication supabase_realtime add table public.profiles;

-- contas que já existem: aprovadas; quem estava na lista de editores vira editor, o resto leitor
insert into public.profiles (id, display_name, kind, status, role, decided_at)
select u.id, nullif(left(split_part(lower(u.email), '@', 1), 40), ''), 'email', 'aprovado',
  case when exists (select 1 from public.editors e where e.email = lower(u.email)) then 'editor' else 'leitor' end,
  now()
from auth.users u
on conflict (id) do nothing;

-- leitura e pedidos só para contas aprovadas
drop policy "fábrica: logados leem" on public.factory_site;
drop policy "prédios: logados leem" on public.factory_buildings;
drop policy "modelos: logados leem" on public.part_models;
drop policy "reposição: quem entrou lê" on public.replenish_requests;
drop policy "reposição: quem entrou pede" on public.replenish_requests;
drop policy "reposição: quem pediu cancela o próprio" on public.replenish_requests;

create policy "fábrica: aprovados leem" on public.factory_site for select to authenticated using ((select private.is_approved()));
create policy "prédios: aprovados leem" on public.factory_buildings for select to authenticated using ((select private.is_approved()));
create policy "modelos: aprovados leem" on public.part_models for select to authenticated using ((select private.is_approved()));
create policy "reposição: aprovados leem" on public.replenish_requests for select to authenticated using ((select private.is_approved()));
create policy "reposição: aprovados pedem" on public.replenish_requests for insert to authenticated
  with check ((select private.is_approved()) and ((source = 'pedido' and status = 'aberto' and requester = (select auth.uid())) or (select private.is_editor())));
create policy "reposição: quem pediu cancela o próprio" on public.replenish_requests for update to authenticated
  using ((select private.is_approved()) and requester = (select auth.uid()) and status = 'aberto')
  with check ((select private.is_approved()) and requester = (select auth.uid()) and status = 'cancelado');

drop table public.editors;

-- Primeiro administrador (dados, fora da migração; o Wel roda no SQL Editor com o e-mail dele):
--   update public.profiles set role = 'admin' where id = (select id from auth.users where email = '<seu e-mail>');
