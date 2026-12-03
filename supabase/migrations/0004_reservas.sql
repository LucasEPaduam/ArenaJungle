-- Arena Jungle — 0004: reserva de aulas (check-in)
-- Aplique no SQL Editor do Supabase DEPOIS do 0003. Pode ser executado mais de uma vez.
-- Enquanto não for aplicada, o site continua igual; só a página "Aulas" mostra aviso de indisponibilidade.
-- O app acessa o banco SOMENTE pelo servidor (service_role). RLS ligado e sem políticas, como nas demais tabelas.

begin;

create table if not exists reservations (
  id uuid primary key default gen_random_uuid(),
  -- aluno cadastrado; excluir o aluno (LGPD) exclui as reservas dele. Nulo = visitante / aula experimental.
  student_id uuid references students(id) on delete cascade,
  guest_name text,
  class_date date not null,
  class_time text not null check (class_time ~ '^[0-2][0-9]:[0-5][0-9]$'),
  modality text not null,
  status text not null default 'reservado'
    check (status in ('reservado', 'faltou', 'falta_abonada', 'cancelado', 'removido')),
  origin text not null check (origin in ('aluno', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (student_id is not null or coalesce(btrim(guest_name), '') <> '')
);

-- Dois check-ins ativos do mesmo aluno na mesma aula nunca existem (nem em acessos simultâneos).
create unique index if not exists reservations_one_active_per_class
  on reservations (student_id, class_date, class_time)
  where student_id is not null and status in ('reservado', 'faltou', 'falta_abonada');

create index if not exists reservations_by_class on reservations (class_date, class_time);
create index if not exists reservations_by_student on reservations (student_id, class_date);

alter table reservations enable row level security;

-- Cria a reserva de forma atômica: trava por aula (vagas e duplicidade) e por aluno (limites),
-- sempre nesta ordem para não haver impasse. Os números vêm do servidor (src/config/booking.ts).
-- p_daily_limit / p_weekly_limit nulos = sem limite (o admin confirmou ignorá-los).
-- p_weekly_exempt = modalidades que não contam no limite semanal nem são barradas por ele (Jungle Aulão).
-- Ocupam vaga: reservado, faltou, falta_abonada. Contam nos limites: reservado, faltou.
-- Abertura (21:00) e fechamento (5 min antes) são conferidos pelo servidor antes de chamar a função.
-- Devolve {"ok": true, "id": "..."} ou {"ok": false, "code": "cheia|duplicada|limite_diario|limite_semanal"}.
create or replace function book_class(
  p_student uuid,
  p_guest text,
  p_date date,
  p_time text,
  p_modality text,
  p_origin text,
  p_capacity int,
  p_daily_limit int,
  p_weekly_limit int,
  p_week_start date,
  p_week_end date,
  p_weekly_exempt text[]
) returns jsonb
language plpgsql
as $$
declare
  v_seats int;
  v_used_day int;
  v_used_week int;
  v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended('class:' || p_date::text || ' ' || p_time, 0));
  if p_student is not null then
    perform pg_advisory_xact_lock(hashtextextended('student:' || p_student::text, 0));
  end if;

  select count(*) into v_seats
    from reservations
   where class_date = p_date and class_time = p_time and status in ('reservado', 'faltou', 'falta_abonada');
  if v_seats >= p_capacity then
    return jsonb_build_object('ok', false, 'code', 'cheia');
  end if;

  if p_student is not null then
    if exists (
      select 1 from reservations
       where student_id = p_student and class_date = p_date and class_time = p_time and status in ('reservado', 'faltou', 'falta_abonada')
    ) then
      return jsonb_build_object('ok', false, 'code', 'duplicada');
    end if;

    select count(*) into v_used_day
      from reservations
     where student_id = p_student and class_date = p_date
       and status in ('reservado', 'faltou');
    if p_daily_limit is not null and v_used_day >= p_daily_limit then
      return jsonb_build_object('ok', false, 'code', 'limite_diario');
    end if;

    select count(*) into v_used_week
      from reservations
     where student_id = p_student and class_date between p_week_start and p_week_end
       and status in ('reservado', 'faltou')
       and not (modality = any(coalesce(p_weekly_exempt, '{}')));
    if p_weekly_limit is not null and not (p_modality = any(coalesce(p_weekly_exempt, '{}'))) and v_used_week >= p_weekly_limit then
      return jsonb_build_object('ok', false, 'code', 'limite_semanal');
    end if;
  end if;

  insert into reservations (student_id, guest_name, class_date, class_time, modality, origin)
  values (p_student, case when p_student is null then nullif(btrim(p_guest), '') end, p_date, p_time, p_modality, p_origin)
  returning id into v_id;

  return jsonb_build_object('ok', true, 'id', v_id);
end;
$$;

-- Só o servidor (service_role) executa.
revoke all on function book_class(uuid, text, date, text, text, text, int, int, int, date, date, text[]) from public, anon, authenticated;
grant execute on function book_class(uuid, text, date, text, text, text, int, int, int, date, date, text[]) to service_role;

commit;
