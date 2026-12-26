-- Arena Jungle — 0005: confirmação de presença no check-in
-- Aplique no SQL Editor do Supabase DEPOIS do 0004 (e depois de fazer o backup). Pode ser executado mais de uma vez.
-- Só ACRESCENTA duas colunas em reservations. Não altera book_class, índices nem status.
-- Presença confirmada = status 'reservado' com attended_at preenchido.
-- Qualquer mudança de status (falta, abono, cancelamento, remoção) limpa as duas colunas (feito pelo servidor).

begin;

alter table reservations add column if not exists attended_at timestamptz;
alter table reservations add column if not exists attended_by text;

commit;
