# Arena Jungle

Site público + matrícula online + área do aluno + painel do administrador.

## Rodar agora (modo demo)
```
npm install
npm run dev     # http://localhost:3000 → Entrar → "Entrar como administrador"
npm test
```

No modo demo, a tela Entrar também permite acessar como aluno ou responsável (família Marta/Enzo/Lia e uma pagadora que só paga).

## Pagador, dependentes e cobrança
- Cada pessoa que treina é um aluno. Quem paga por outros é um **pagador** (`payers`); `students.payer_id` vazio = o próprio aluno paga.
- **Cobrança agrupada:** alunos ativos com cobrança pendente, mesmo WhatsApp de cobrança e mesma fase (lembrete, vencimento, regularize) viram uma linha e uma mensagem, com os valores somados e o menor vencimento. Sem WhatsApp, não agrupa.
- **Pagamento em família** (liga/desliga em Configurações): registrar o pagamento de um aluno aplica a mesma data e forma aos do mesmo pagador que vencem junto, com um lançamento por aluno.
- **Semestral** é cobrado mês a mês; `plans.loyalty_months` > 0 exige ciência no cadastro e leva o aviso do desconto às mensagens.
- **Mensagens:** `{NOME} {PLANO} {VALOR} {VENC} {DIAS} {PIX} {QR} {SEMESTRAL}` e `{QUEM}` (só reativação). `{VALOR}` é só o número.
- **Área do responsável:** o login pelo e-mail do pagador mostra apenas os alunos vinculados a ele (`payer_id`). Coincidência de WhatsApp não dá acesso.
- **Exclusão (LGPD):** quem ainda paga por outros não pode ser excluído antes de trocar o pagador dos dependentes; o pagador que fica órfão é removido junto.

## Colocar no ar com dados reais
1. Crie um projeto no Supabase e rode no SQL Editor, **nesta ordem**: `supabase/migrations/0001_init.sql`, `0002_init.sql` e `0003_registrations_cascade.sql`.
   - O `0002` **apaga colunas** (Instagram, TikTok e responsável legal) e, se rodado de novo, sobrescreve as mensagens editadas. Aplique-o junto com a publicação do código: um não funciona sem o outro.
   - O `0003` **apaga e reescreve dados sem volta** (registros órfãos e nomes na auditoria). Aplique depois de o código novo estar no ar.
2. Copie `.env.example` para `.env.local` e preencha URL, anon key, service role key, `ADMIN_EMAILS` e `NEXT_PUBLIC_SITE_URL`.
3. No Supabase › Authentication › URL Configuration, adicione `<SITE_URL>/auth/callback` como Redirect URL.
4. Deploy na Vercel com as mesmas variáveis. A chave service_role NUNCA vai para o navegador.
5. Edite `src/config/site.ts` (WhatsApp, endereço, CNPJ, horários, depoimentos) e Admin › Configurações (Pix, mensagens).

Login: e-mail e senha. No "Primeiro acesso" e no "Esqueci minha senha" o sistema envia um e-mail para a pessoa criar a senha. Admin = e-mails em `ADMIN_EMAILS`. Aluno = e-mail igual ao cadastrado, depois que a matrícula é confirmada.

## Ainda falta (ver resposta no chat)
Revisão jurídica dos termos, fotos reais, teste contra um projeto Supabase real, captcha no cadastro, envio de e-mail (Resend).
