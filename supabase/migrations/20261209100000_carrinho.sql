-- Carrinho de reposição: o pescador cheio espera o carrinho ("pronto") e a baixa guarda a saída do
-- carrinho que levou (round_at) e o fim calculado da volta (delivered_at).
alter table public.replenish_requests drop constraint replenish_requests_status_check;
alter table public.replenish_requests add constraint replenish_requests_status_check
  check (status in ('aberto', 'recolhido', 'pronto', 'atendido', 'cancelado'));
alter table public.replenish_requests add column round_at timestamptz, add column delivered_at timestamptz;
