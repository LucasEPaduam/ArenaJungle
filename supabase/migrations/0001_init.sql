-- Arena Jungle — esquema inicial
-- Aplique no SQL Editor do Supabase (ou `supabase db push`).
-- O app acessa o banco SOMENTE pelo servidor, com a chave service_role.
-- O RLS fica ligado SEM políticas: a chave pública (anon) não lê nem grava nada.

create extension if not exists "pgcrypto";

create table if not exists plans (
  id text primary key,                       -- nome do plano, ex.: 'MENSAL 3X'
  frequency text not null default '',
  cycle_months int not null check (cycle_months >= 1),
  monthly_value numeric(10,2) not null check (monthly_value >= 0),
  description text not null default '',
  sort_order int not null default 0
);

create table if not exists settings (
  id int primary key check (id = 1),
  data jsonb not null default '{}'::jsonb
);

create table if not exists students (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null,
  email text not null default '',
  entry_date date,                           -- âncora do vencimento; null = aguardando matrícula
  last_payment_date date,
  payment_method text check (payment_method in ('PIX','DINHEIRO','CRÉDITO','DÉBITO','TRANSFERÊNCIA','OUTRO')),
  plan_id text not null references plans(id) on update cascade,
  channel text not null default 'OUTRO',
  notes text not null default '',
  registered_at timestamptz,
  instagram text not null default '',
  tiktok text not null default '',
  goal text not null default '',
  experience text not null default '',
  health text not null default '',           -- dado sensível (LGPD)
  emergency_name text not null default '',
  emergency_phone text not null default '',
  guardian_name text not null default '',
  guardian_relation text not null default '',
  guardian_phone text not null default '',
  image_consent boolean
);
create index if not exists students_email_idx on students (lower(email));
create index if not exists students_whatsapp_idx on students (whatsapp);

-- Dados sensíveis separados dos dados operacionais
create table if not exists student_private (
  student_id uuid primary key references students(id) on delete cascade,
  cpf text not null default '',
  birth_date date,
  address text not null default '',
  guardian_cpf text not null default ''
);

create table if not exists payments (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  date date not null,
  method text not null,
  plan_id text not null default '',
  plan_value numeric(10,2) not null default 0,
  enrollment_fee numeric(10,2) not null default 0,
  total numeric(10,2) not null default 0,
  month text not null,                       -- 'jan/26'
  created_at timestamptz not null default now()
);
create index if not exists payments_student_idx on payments (student_id, date);
create index if not exists payments_date_idx on payments (date);

create table if not exists registrations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  status text not null check (status in ('OK','DUPLICADO','ERRO')),
  student_id uuid references students(id) on delete set null,
  name text not null default '',
  whatsapp text not null default '',
  note text not null default ''
);

create table if not exists plan_change_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  requested_plan_id text not null references plans(id) on update cascade,
  reason text not null default '',
  status text not null default 'PENDENTE' check (status in ('PENDENTE','APROVADO','RECUSADO')),
  created_at timestamptz not null default now()
);

create table if not exists privacy_requests (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references students(id) on delete cascade,
  kind text not null check (kind in ('ACESSO','CORREÇÃO','EXCLUSÃO','RETIRAR IMAGEM')),
  message text not null default '',
  status text not null default 'PENDENTE' check (status in ('PENDENTE','ATENDIDO')),
  created_at timestamptz not null default now()
);

create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  at timestamptz not null default now(),
  actor text not null,
  action text not null,
  detail text not null default ''
);

-- RLS ligado e sem políticas: só a service_role (servidor) acessa.
alter table plans enable row level security;
alter table settings enable row level security;
alter table students enable row level security;
alter table student_private enable row level security;
alter table payments enable row level security;
alter table registrations enable row level security;
alter table plan_change_requests enable row level security;
alter table privacy_requests enable row level security;
alter table audit_log enable row level security;

-- Planos iniciais
insert into plans (id, frequency, cycle_months, monthly_value, description, sort_order) values
  ('MENSAL 3X',    '3x por semana', 1, 199.90, 'Treino em grupo, 3x por semana.', 1),
  ('MENSAL 5X',    '5x por semana', 1, 229.90, 'Treino em grupo, 5x por semana.', 2),
  ('SEMESTRAL 3X', '3x por semana', 6, 189.90, '3x por semana com 6 meses de compromisso.', 3),
  ('SEMESTRAL 5X', '5x por semana', 6, 209.90, '5x por semana com 6 meses de compromisso.', 4),
  ('KIDS',         '2x (ter e qui), menores de 18', 1, 209.90, 'Turma para menores de 18 anos.', 5),
  ('ADAPT+',       '2x (seg e qua)', 1, 209.90, 'Para quem tem dificuldade ou lesão.', 6)
on conflict (id) do nothing;
