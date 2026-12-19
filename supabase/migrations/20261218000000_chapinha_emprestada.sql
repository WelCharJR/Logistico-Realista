-- Chapinha emprestada: cada pessoa tem 15 chapinhas de identificação; quando faltam, usa a de outra. A
-- ferramenta segue no nome de quem pegou (taken_by). null = chapinha própria (e tudo o que já existia);
-- '' = emprestada, sem nome; texto = de quem é. O carimbo não muda: ao retirar ele não toca nesta coluna
-- e ao devolver a linha antiga é mantida.
alter table public.tool_checkouts
  add column badge_owner_name text check (badge_owner_name is null or char_length(badge_owner_name) <= 120);
