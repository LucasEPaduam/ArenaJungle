-- Arena Jungle — 0006: coaches
-- Aplique no SQL Editor do Supabase DEPOIS do 0005. Pode ser executado mais de uma vez.
-- Enquanto não for aplicada, o login de admin e alunos continua igual; só a tela "Coaches" mostra aviso de indisponibilidade.
-- O app acessa o banco SOMENTE pelo servidor (service_role). RLS ligado e sem políticas, como nas demais tabelas.

begin;

create table if not exists coaches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  email text not null unique check (email = lower(btrim(email)) and email <> ''),
  created_at timestamptz not null default now()
);

alter table coaches enable row level security;

commit;
