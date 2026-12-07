-- A fábrica e a lista de modelos de peças deixam de ser lidas sem login (anon).
-- Os arquivos dos modelos continuam no depósito público part-models: sem a tabela, não há como
-- descobrir os caminhos.
drop policy "fábrica: todos leem" on public.factory_site;
drop policy "prédios: todos leem" on public.factory_buildings;
drop policy "todos leem os modelos" on public.part_models;

create policy "fábrica: logados leem" on public.factory_site for select to authenticated using (true);
create policy "prédios: logados leem" on public.factory_buildings for select to authenticated using (true);
create policy "modelos: logados leem" on public.part_models for select to authenticated using (true);

revoke select on public.factory_site, public.factory_buildings, public.part_models from anon;

-- O projeto não dá permissões sozinho: sem isto, um banco novo recusaria a leitura até de quem entrou.
grant select on public.factory_site, public.factory_buildings, public.part_models to authenticated;
