-- Arena Jungle — 0003: exclusão LGPD sem resíduos de dados pessoais
-- Aplique no SQL Editor do Supabase DEPOIS do 0002 e com o código novo já publicado
-- (senão o código antigo volta a gravar nomes na auditoria).
-- ATENÇÃO: apaga e reescreve dados SEM VOLTA. Pode ser executado mais de uma vez.

begin;

-- 1. Excluir o aluno passa a excluir também os registros do cadastro online dele.
alter table registrations
  drop constraint registrations_student_id_fkey,
  add constraint registrations_student_id_fkey foreign key (student_id) references students(id) on delete cascade;

-- 2. Órfãos de exclusões anteriores. 'OK' e 'DUPLICADO' sempre nascem com student_id;
--    nulo significa que o aluno foi excluído. ('ERRO' nunca tem vínculo e fica.)
delete from registrations where student_id is null and status in ('OK', 'DUPLICADO');

-- 3. Auditoria antiga: nomes viram id. O nome só é convertido quando há exatamente
--    um aluno com ele; caso contrário (excluído, renomeado ou homônimo) vira '[removido]'.
--    Linhas que já começam com um id ou '[removido]' não são tocadas.

update audit_log
   set detail = coalesce(substring(detail from '\(([0-9a-f-]{36})\)$'), '[removido]')
 where action = 'aluno.excluido_lgpd'
   and detail !~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\[removido\])';

update audit_log a
   set detail = coalesce((select min(s.id::text) from students s where s.name = a.detail having count(*) = 1), '[removido]')
 where a.action in ('aluno.criado', 'aluno.editado', 'aluno.dados_atualizados')
   and a.detail !~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\[removido\])';

-- 'Nome: autoriza' / 'Nome: não autoriza'
update audit_log a
   set detail = coalesce(
         (select min(s.id::text) from students s where s.name = regexp_replace(a.detail, ': (não )?autoriza$', '') having count(*) = 1),
         '[removido]') || coalesce(substring(a.detail from ': (?:não )?autoriza$'), '')
 where a.action = 'aluno.consentimento_imagem'
   and a.detail !~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\[removido\])';

-- 'Nome · aaaa-mm-dd · FORMA'
update audit_log a
   set detail = coalesce(
         (select min(s.id::text) from students s
           where s.name = regexp_replace(a.detail, ' · [0-9]{4}-[0-9]{2}-[0-9]{2} · [^·]*$', '') having count(*) = 1),
         '[removido]') || coalesce(substring(a.detail from ' · [0-9]{4}-[0-9]{2}-[0-9]{2} · [^·]*$'), '')
 where a.action in ('pagamento.registrado', 'pagamento.corrigido')
   and a.detail !~ '^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\[removido\])';

-- 'aluno:email' -> 'aluno:id' (usa o id que ficou em detail no passo anterior)
update audit_log
   set actor = 'aluno:' || coalesce(substring(detail from '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'), '[removido]')
 where actor like 'aluno:%'
   and actor !~ '^aluno:([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\[removido\])$';

commit;
