-- Arena Jungle — 0007: fechamentos do box
-- Aplique no SQL Editor do Supabase DEPOIS do 0006. Pode ser executado mais de uma vez. Só acrescenta.
-- Enquanto não for aplicada, login e check-in continuam iguais; só a tela "Fechamentos" mostra aviso de indisponibilidade.
-- O app acessa o banco SOMENTE pelo servidor (service_role). RLS ligado e sem políticas, como nas demais tabelas.

begin;

create table if not exists closures (
  id uuid primary key default gen_random_uuid(),
  start_date date not null,
  end_date date not null check (end_date >= start_date),
  -- nulo = dia inteiro
  times text[] check (times is null or cardinality(times) > 0),
  message text not null check (btrim(message) <> '' and char_length(message) <= 200),
  created_at timestamptz not null default now()
);

alter table closures enable row level security;

-- check-in cancelado por um fechamento (sem chave estrangeira: continua identificado depois de reabrir)
alter table reservations add column if not exists closure_id uuid;

commit;
