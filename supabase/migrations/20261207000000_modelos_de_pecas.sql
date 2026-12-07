-- Modelos de peças para o "Conferir peça": um arquivo GLB/STL por código, no depósito público
-- part-models, e uma linha em part_models. Todos leem; só editores (private.is_editor) cadastram.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('part-models', 'part-models', true, 5242880, null)
on conflict (id) do update set public = true, file_size_limit = 5242880;

create table public.part_models (
  code text primary key check (code = upper(code) and code <> ''),
  path text not null,
  unit text not null default 'mm' check (unit in ('mm', 'm')),
  finish text not null default '',
  color text check (color is null or color ~ '^#[0-9a-fA-F]{6}$'),
  size_bytes int not null check (size_bytes > 0 and size_bytes <= 5242880),
  updated_by text,
  updated_at timestamptz not null default now()
);

create or replace function public.stamp_part_model() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := nullif(split_part(coalesce(auth.jwt() ->> 'email', ''), '@', 1), ''); -- só o nome, sem o e-mail
  return new;
end;
$$;

create trigger stamp_part_model before insert or update on public.part_models
  for each row execute function public.stamp_part_model();

alter table public.part_models enable row level security;

create policy "todos leem os modelos" on public.part_models for select using (true);
create policy "editores cadastram modelos" on public.part_models for insert to authenticated with check ((select private.is_editor()));
create policy "editores trocam modelos" on public.part_models for update to authenticated using ((select private.is_editor())) with check ((select private.is_editor()));
create policy "editores apagam modelos" on public.part_models for delete to authenticated using ((select private.is_editor()));

create policy "editores enviam arquivos de peças" on storage.objects for insert to authenticated
  with check (bucket_id = 'part-models' and (select private.is_editor()));
create policy "editores trocam arquivos de peças" on storage.objects for update to authenticated
  using (bucket_id = 'part-models' and (select private.is_editor()));
create policy "editores apagam arquivos de peças" on storage.objects for delete to authenticated
  using (bucket_id = 'part-models' and (select private.is_editor()));
-- apagar um arquivo pela API do Storage também exige poder vê-lo
create policy "editores veem arquivos de peças" on storage.objects for select to authenticated
  using (bucket_id = 'part-models' and (select private.is_editor()));
