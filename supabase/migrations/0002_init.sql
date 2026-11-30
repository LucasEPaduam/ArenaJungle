-- Arena Jungle — 0002: atualização "planilha v6" (pagador/dependentes, semestral mês a mês, mensagens)
-- Aplique no SQL Editor do Supabase DEPOIS do 0001 e logo ANTES de publicar o código novo.
-- É idempotente: pode ser executado mais de uma vez sem efeito colateral.
-- ATENÇÃO: o bloco 6 APAGA colunas (Instagram, TikTok e responsável legal). Dados dessas colunas serão perdidos.

-- ============================================================
-- 1. Planos: fidelidade (semestral passa a ser cobrado mês a mês)
-- ============================================================
alter table plans add column if not exists loyalty_months int not null default 0 check (loyalty_months >= 0);

update plans
   set cycle_months = 1,
       loyalty_months = 6,
       description = case
         when description in ('3x por semana com 6 meses de compromisso.', '5x por semana com 6 meses de compromisso.')
           then replace(description, 'com 6 meses de compromisso.', 'com desconto de fidelidade (6 meses), cobrado mês a mês.')
         else description end
 where id in ('SEMESTRAL 3X', 'SEMESTRAL 5X');

-- ============================================================
-- 2. Pagadores (quem paga por um ou mais alunos)
--    students.payer_id NULL = o próprio aluno paga (comportamento atual).
--    Chave de agrupamento da cobrança = WhatsApp do pagador (ou do próprio aluno).
-- ============================================================
create table if not exists payers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  whatsapp text not null,
  email text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists payers_whatsapp_idx on payers (whatsapp);
create index if not exists payers_email_idx on payers (lower(email));

-- Dados sensíveis do pagador que NÃO treina (se ele treina, ficam em student_private).
create table if not exists payer_private (
  payer_id uuid primary key references payers(id) on delete cascade,
  cpf text not null default '',
  birth_date date,
  address text not null default ''
);

alter table students add column if not exists payer_id uuid references payers(id) on delete restrict;
create index if not exists students_payer_idx on students (payer_id);

-- Registro de ciência da regra do desconto do plano semestral (evidência).
alter table students add column if not exists loyalty_ack_at timestamptz;

alter table payers enable row level security;
alter table payer_private enable row level security;
-- RLS ligado e sem políticas: só a service_role (servidor) acessa, como nas demais tabelas.

-- ============================================================
-- 3. Configurações: pagamento em família + mensagens novas da planilha
--    (substitui os 5 textos atuais e acrescenta o aviso do semestral).
-- ============================================================
insert into settings (id, data) values (1, '{}'::jsonb) on conflict (id) do nothing;

update settings
   set data = jsonb_set(
         jsonb_set(coalesce(data, '{}'::jsonb), '{familyPayment}', coalesce(data -> 'familyPayment', 'true'::jsonb), true),
         '{messages}',
         $json${
  "lembrete": "Olá, {NOME}! 🌿 Passando para lembrar que o vencimento {PLANO} na Arena Jungle é em {DIAS} dia(s), no dia {VENC}. Valor: R$ {VALOR}. Qualquer dúvida, estamos por aqui! 💪{SEMESTRAL}",
  "vencimentoPix": "Olá, {NOME}! 💪 O vencimento {PLANO} na Arena Jungle é {VENC} (R$ {VALOR}). Pague pelo Pix:\nQR Code: {QR}\nChave Pix: {PIX}\nDepois é só nos enviar o comprovante. Obrigado! 🌿{SEMESTRAL}",
  "vencimentoRecepcao": "Olá, {NOME}! 💪 O vencimento {PLANO} na Arena Jungle é {VENC} (R$ {VALOR}). Para pagar no cartão ou em dinheiro, é só passar na recepção. Esperamos você! 🌿{SEMESTRAL}",
  "regularize": "Olá, {NOME}! Regularize seu plano para continuar evoluindo 🚀 Vencimento {PLANO}: {VENC} (R$ {VALOR}).\nPix: {PIX}\nQR Code: {QR}\nSe já pagou, desconsidere e nos envie o comprovante. 💚{SEMESTRAL}",
  "reativacao": "Olá, {NOME}! Sentimos a falta de {QUEM} na Arena Jungle 🌿 Que tal voltar a treinar com a gente? Fale conosco para reativar o plano. 💪",
  "semestral": "ℹ️ Plano semestral: existe um desconto para quem assina o plano semestral. Se a pessoa deixar de pagar ou desistir, será necessário ressarcir o desconto e pagar proporcionalmente o tempo utilizado com o valor cheio."
}$json$::jsonb,
         true)
 where id = 1;

-- ============================================================
-- 4. (reservado) Nada a migrar em payments: o semestral passa a gerar um lançamento
--    por mês com o valor mensal. Pagamentos antigos de semestral (se houver, valor x6) ficam como estão.
-- ============================================================

-- ============================================================
-- 5. Conferência rápida (opcional, rode separado):
--    select id, cycle_months, loyalty_months, monthly_value from plans order by sort_order;
--    select data -> 'familyPayment' as family, jsonb_object_keys(data -> 'messages') as msg from settings;
-- ============================================================

-- ============================================================
-- 6. Remoção dos campos que saíram da planilha/formulário (DESTRUTIVO)
-- ============================================================
alter table students drop column if exists instagram;
alter table students drop column if exists tiktok;
alter table students drop column if exists guardian_name;
alter table students drop column if exists guardian_relation;
alter table students drop column if exists guardian_phone;
alter table student_private drop column if exists guardian_cpf;
