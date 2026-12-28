# Arena Jungle — site + área do aluno + admin

> Leia também `docs/TAREFAS.md` (pendências e histórico) antes de começar. Se este arquivo divergir do código, vale o código (é o que está em produção): avise.

## Produção e cuidado
- Site **em uso por alunos reais**: https://www.arenajunglecross.com.br (Netlify publica a cada push na `main`; plano Free, cada deploy de produção gasta créditos)
- Toda alteração é testada antes em localhost, **sempre em todos os cenários**. Fluxo do dono: modo demo → backup → SQL no Supabase → publicar → teste real (sem projeto de teste separado)
- **Atenção:** o `.env.local` aponta para o Supabase de **produção**. Antes de qualquer teste, **lembrar o dono** de comentar as 3 variáveis do Supabase (modo demo) e confirmar que o site abriu em modo demo
- Supabase no plano Free, sem backup automático: fazer backup antes de qualquer migração. Nunca reexecutar migração já aplicada

## Como trabalhar com o dono do projeto
- Português do Brasil, respostas objetivas
- Claude no chat: discute, planeja, escreve o prompt e revisa o código do agente antes do teste do dono. Agente do VS Code: implementa. Claude pode editar `CLAUDE.md` e `docs/TAREFAS.md` e os atualiza a cada entrega
- Publicação: passar o roteiro completo de todas as etapas, com os comandos, para o dono seguir e avisar se der erro (backup → SQL → `npm test` e `npm run build` → commit → merge e tag → push → teste real)
- Visual novo: mostrar um esboço antes do prompt
- Commit, tag e push: **somente o dono faz**. Uma branch por assunto (`feat/...`), um commit, `git merge --ff-only` na `main`, tag (`assunto-v1`)
- Durante os testes o agente não faz build, commit, tag nem push; não instala dependências; não mexe em `.env.local` nem em `docs/referencia*`
- Cenários de teste: o agente os deixa **prontos nos dados do modo demo** e **o dono testa**. O agente não testa no navegador, salvo pedido (demora muito)
- `next.config.ts` existe só para testar no celular (`allowedDevOrigins`): não vai para o Git (ignorado em `.git/info/exclude`). Se o projeto precisar de configuração real do Next, tirar dessa lista
- Comandos de terminal: **um por bloco de código**, separados para copiar e colar; não encadear com `&&`
- Formato do pedido: Tarefa (versão N) · Antes de escrever código · O que fazer · O que NÃO fazer · Garantia de que nada quebrou · AO TERMINAR, PARE e informe
- Em conflito entre o pedido e o código, parar e perguntar
- Nunca pedir nem registrar senhas, chaves ou dados de alunos
- Se o `git status` rodado fora do Windows mostrar muitos arquivos modificados, conferir com `git diff --ignore-space-at-eol` (diferença só de fim de linha)

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · Supabase (Postgres) · Vitest

Esta versão do Next.js tem mudanças: consultar `node_modules/next/dist/docs/` antes de escrever código.

## Comandos
- `npm run dev` — local (porta 3000). Sem variáveis do Supabase roda em MODO DEMO (dados fictícios em memória)
- `npm run typecheck` e `npm test` — DEVEM passar antes de qualquer commit
- `npm run build` — deve passar antes de publicar (o agente não roda build durante os testes)
- No Windows, rode os testes pelo PowerShell: pelo Git Bash o Vitest pode falhar com `reading 'config'`
- Produção sem Supabase só abre o login demo com `ALLOW_DEMO=1` (nunca em produção real)

## Arquitetura (respeite)
- `src/lib/rules.ts` = regras de negócio PURAS (vencimento, status, cobrança, pagamentos). Regra nova entra aqui COM teste em `rules.test.ts`; regras de check-in, presença e ranking ficam em `lib/booking.ts`, com teste em `booking.test.ts`
- `src/lib/registration.ts` = regras do cadastro online (puras, testadas)
- `src/lib/repo/*` = acesso a dados (memory = demo, supabase = produção). Mesma interface `Repo`
- Todo acesso a dados é no servidor; autorização em `requireAdmin()` / `requireStudent()` ANTES de tocar no repo
- Dados sensíveis (CPF, nascimento, endereço, saúde) só admin, o próprio aluno e o pagador vinculado a ele
- Planos, valores, prazos e mensagens vêm da configuração (banco), nunca fixos no código
- Pagador x aluno: `students.payer_id` nulo = paga por si. Agrupamento de cobrança e pagamento em família usam o WhatsApp de cobrança (`payerKey`); **acesso** usa só vínculo explícito (`lib/access.ts`), nunca o WhatsApp
- Dependente não tem WhatsApp nem e-mail obrigatórios: nunca inventar
- Duplicidade = mesmo nome + mesmo WhatsApp de cobrança
- Semestral é mensal (`cycleMonths = 1`) com `loyaltyMonths = 6`
- Auditoria grava só ids, nunca nome ou e-mail de aluno
- Migrações em ordem: 0001 → 0002 (remove colunas) → 0003 → 0004 (reservas) → 0005 (presença) → 0006 (coaches) → 0007 (fechamentos) → 0008 (galeria), todas já aplicadas. Quem aplica no banco é o dono do projeto
- Regras da planilha: `docs/HANDOFF_SITE_Arena_Jungle.md` (o formulário do site não pergunta parentesco)
- Textos/contatos do site público ficam em `src/config/site.ts` (marcadores [PREENCHER])

## Login
- E-mail e senha. "Primeiro acesso" e "Esqueci minha senha" enviam e-mail para criar a senha (`/auth/definir-senha`), via Resend no Supabase. `/auth/callback` atende links antigos
- Admin = e-mails em `ADMIN_EMAILS` (tem prioridade). Aluno = e-mail do cadastro com data de entrada. Pagador também entra
- `src/proxy.ts` renova a sessão
- Perfis: admin, coach e aluno (o responsável usa a área do aluno). Prioridade no login: admin > coach > aluno
- Coaches são cadastrados em Admin → Coaches (tabela `coaches`). `/coach` mostra só Aulas, com nomes e planos; altera hoje e o dia de aula anterior; não abona, não remove e não força inclusão (`lib/coach.ts`, `lib/coachService.ts`)
- Toda página e ação confere o perfil no servidor (`requireAdmin` / `requireCoach` / `requireStudent`)

## Check-in de aulas
- Configuração em `src/config/booking.ts`, regras em `src/lib/booking.ts`, reserva atômica pela função SQL `book_class`
- Vagas por aula: Admin → Configurações (`classCapacity`, 1 a 30, padrão 12), vale também para o admin; baixar o número não cancela check-ins; hoje e amanhã (amanhã abre às 21:00, Manaus); fecha 5 min antes; 1 check-in por dia
- Limite semanal: 3X = 3, 5X = 5, Kids = 2, Adapt+ = 2. Jungle Aulão não conta e vale para todos
- Bloqueia a partir do 6º dia de atraso; inativo sempre bloqueado
- Fechamentos (Admin → Fechamentos, só admin; tabela `closures`): dia, período ou aulas. Aula fechada bloqueia todos os perfis e cancela os check-ins sem presença; "Reabrir" apaga o fechamento e não restaura check-ins (`lib/closures.ts`, `lib/closureService.ts`)
- Feriados não são automáticos: o admin cadastra. Domingo mostra a lousa de descanso (`components/Lousa.tsx`)

## Histórico de check-ins e ranking
- Treino = presença confirmada (`isAttended`). Jungle Aulão conta; visitante não
- Início da contagem em `config/booking.ts`: Supabase 01/01/2027; demo 01/01/2026
- Aluno: `/aluno/checkins` (a própria família). Admin: `/admin/checkins` (ranking por mês e ano; categoria pelo plano atual; empate divide a posição). Coach não acessa
- Regras puras em `lib/booking.ts`
- `listReservations` e `listPayments` são paginados (`lib/repo/paginate.ts`); as outras listas ainda não

## Galeria de álbuns
- Só admin cria, edita (nome até 30 caracteres e data do evento), envia fotos, publica, oculta e exclui: `/admin/galeria`. Público: seção `#galeria` da home (4 álbuns) e `/galeria`
- Publicar exige marcar a autorização das pessoas (menores: do responsável). Até 50 fotos por álbum, sem vídeos
- Fotos reduzidas no navegador (sem metadados); Supabase Storage, bucket público `galeria`: arquivo de rascunho abre para quem tiver o endereço exato
- Regras em `lib/gallery.ts` e `lib/galleryService.ts`; limites em `config/gallery.ts`
- Capa: foto grande sob `public/moldura/moldura.webp` (imagem gerada por IA, sem onça nem cobra)

## Taxas da maquininha (InfinitePay)
- Admin → Configurações: uma taxa em % por forma de pagamento (0 a 20, até 2 casas, padrão 0; `paymentFees`, sem migração). Não há crédito parcelado
- Admin → Entradas: blocos "Este mês" e "Este ano" (recebido, taxas, líquido) e colunas Taxa e Líquido
- É estimativa com as taxas atuais: nada é gravado no pagamento. Clientes e Relatório seguem pelo valor cheio
- Regras em `lib/rules.ts` (`paymentNet`, `netTotals`, `parseFeeRate`)

## Menores
- Todo menor é cadastrado por um responsável. 4 a 10 anos: turma Kids. 11 a 17: treinam com os adultos
- O código manda todo menor de 18 para KIDS. O dono decidiu não tratar isso agora: não mexer sem pedido

## Marca
- Não há afiliação à CrossFit: escrever só "Cross Training"

## Design
- Paleta dos logos: oliva #4C5A3A, areia #D9C7A2, amarelo #F5B500, preto. Tokens em `globals.css` (tema via `data-theme`)
- Use classes existentes (`btn`, `card`, `input`, `badge`); nunca cores hardcoded
- Após mudar UI: conferir claro/escuro e 375px de largura

## Regras que já causaram bug
- Datas são strings ISO `yyyy-mm-dd`; use `lib/dates.ts` (nunca `new Date()` direto para vencimentos)
- `fieldset` + `legend` flutuante precisa de `clear-both` no irmão seguinte
