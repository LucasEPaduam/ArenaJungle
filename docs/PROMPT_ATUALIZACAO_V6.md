# PROMPT PARA O CLAUDE CODE — Atualização "planilha v6" (Arena Jungle)

Cole tudo abaixo no Claude Code, **em modo plano** (Shift+Tab até "plan mode"). Antes, coloque na raiz do projeto os arquivos `0002_init.sql` (em `supabase/migrations/`) e `HANDOFF_SITE_Arena_Jungle.md` (em `docs/`). Se quiser, anexe também `Scripts_planilha_V_6.txt` e `build_v6.py` em `docs/planilha-v6/` como referência de regra.

---

## Contexto

O site (Next.js 16 + Supabase) já está em produção de teste. A planilha que o inspirou evoluiu para a **v6** e precisamos trazer só o que mudou, **sem quebrar o que funciona e sem mexer no que não foi pedido**. A fonte da verdade das regras é `docs/HANDOFF_SITE_Arena_Jungle.md` (v1.1). Se algo neste prompt conflitar com o handoff, siga o handoff e me avise.

O que mudou na planilha:
1. **Pagador e dependentes:** um responsável paga por vários alunos; a cobrança sai **agrupada** (uma mensagem, valores somados).
2. **Semestral cobrado mês a mês** (R$ 189,90 / R$ 209,90 por mês) com campo **fidelidade (6 meses)** e aviso do desconto.
3. **Mensagens novas** com `{PLANO}`, `{SEMESTRAL}`, `{QUEM}` e aviso semestral como 6º texto.
4. **Pagamento em família:** pagar um aluno aplica o pagamento aos demais que vencem junto (parâmetro liga/desliga).
5. **Formulário novo:** quem preenche é o pagador; escolhe se treina; pode cadastrar até 4 dependentes; semestral exige "Li e estou ciente".
6. **Saíram** Instagram, TikTok, parentesco e os campos de responsável legal do menor.
7. Duplicidade agora é **mesmo nome + mesmo WhatsApp de cobrança**.

## Regras de trabalho (obrigatórias)

- Trabalhe numa branch `feat/planilha-v6` e faça **um commit por fase** (mensagens em português, no imperativo).
- **Não altere:** autenticação por magic link, `ADMIN_EMAILS`, regra de vencimento (`computeDue`), tolerância, inativação, regra da taxa de matrícula, tema claro/escuro, layout geral, rotas existentes, `supabase/migrations/0001_init.sql`. Não crie `middleware`. Nunca defina `ALLOW_DEMO`.
- **Não rode SQL no banco.** O `0002_init.sql` já está pronto e validado; eu aplico no Supabase. O código deve assumir que ele foi aplicado (tabelas `payers`, `payer_private`; colunas `students.payer_id`, `students.loyalty_ack_at`, `plans.loyalty_months`; `settings.data.familyPayment`; colunas de Instagram/TikTok/responsável **removidas**).
- Mantenha o **modo demo** (repositório em memória) funcionando e com dados de exemplo de uma família. Os dois repositórios (`memory.ts` e `supabase.ts`) implementam a mesma interface `Repo`.
- Regras de negócio ficam em funções **puras** em `src/lib` com teste Vitest. Dependência nova só se for indispensável (avise antes).
- Reaproveite componentes e estilos existentes (`ui.tsx`, classes `card`, `btn`, `tbl`, tokens de tema). Textos de interface em português do Brasil.
- Dados sensíveis (CPF, nascimento, endereço, saúde) seguem restritos como hoje. Nunca logar nem exibir para quem não deve.
- Ao terminar cada fase rode `npm run lint`, `npx tsc --noEmit`, `npm test` e, ao final, `npm run build`. Corrija tudo antes de seguir.

## Fase 0 — Plano (não edite nada ainda)

Leia `CLAUDE.md`, `docs/HANDOFF_SITE_Arena_Jungle.md`, `supabase/migrations/0001_init.sql` e `0002_init.sql`, `src/lib/{types,rules,registration,services,session,collect,defaults,validators}.ts`, `src/lib/repo/*`, `src/app/cadastro/*`, `src/app/admin/{cobranca,inativos,configuracoes,actions.ts,alunos/**}`, `src/app/aluno/**`, `src/app/page.tsx`, `src/components/PaymentForm.tsx`. Entregue um plano com a lista de arquivos que pretende alterar/criar, riscos e dúvidas. **Espere meu "ok".**

## Fase 1 — Modelo, regras e testes (sem UI)

**types.ts**
- `Plan`: adicionar `loyaltyMonths: number`.
- `Settings`: adicionar `familyPayment: boolean`. `MessageKey` passa a incluir `"semestral"` (aviso, 6º texto). `MessageType` continua 1–5.
- `Student`: **remover** `instagram`, `tiktok`, `guardianName`, `guardianRelation`, `guardianPhone`; **adicionar** `payerId: string | null` e `loyaltyAckAt: string | null`.
- `StudentPrivate`: remover `guardianCpf`.
- Novos tipos `Payer { id, name, whatsapp, email, createdAt }` e `PayerPrivate { payerId, cpf, birthDate, address }`.
- `EXPERIENCES`: trocar "Avançado (mais de 2 anos)" por "Experiente (mais de 2 anos)". `GOALS`: usar a lista do formulário novo: Emagrecimento, Ganho de massa muscular, Condicionamento físico, Saúde e qualidade de vida, Performance e competição, Reabilitação / retorno ao esporte, Outro.

**defaults.ts**: planos semestrais com `cycleMonths: 1`, `loyaltyMonths: 6` e a descrição nova (igual à do SQL); `familyPayment: true`; mensagens = textos da aba MENSAGEM da planilha (estão em `0002_init.sql`, bloco 3; copie exatamente, incluindo `{SEMESTRAL}`).

**Repo (types, memory, supabase)**: adicionar `listPayers`, `createPayer(p, priv?)`, `updatePayer`, `deletePayer`, `getPayerPrivate`. `students.payer_id` entra no `toRow/fromRow` normalmente. `findStudentByEmail` continua só pelo e-mail do próprio aluno (dependentes ficam com e-mail vazio). Adicionar `findPayerByEmail`. Atualizar `deleteStudent` para impedir (com erro claro) excluir um aluno cujo WhatsApp é a chave de um pagador que ainda tem dependentes; ao excluir o último dependente de um pagador que não treina, remover o pagador órfão (`payer_private` cai em cascata).

**rules.ts** (funções puras + testes):
- `planCharge` continua `monthlyValue × cycleMonths`.
- `renderMessage` passa a aceitar `PLANO`, `SEMESTRAL`, `QUEM`. **`{VALOR}` passa a ser só o número em pt-BR (ex.: `199,90`)**, sem "R$", porque os textos novos já escrevem "R$ {VALOR}". Crie `brNumber()` em `validators.ts`; `brl()` continua para telas.
- `payerKey(student, payersById)`: `phoneKey` do WhatsApp do pagador (se `payerId`) ou do próprio aluno; vazio = sem WhatsApp (nunca agrupa).
- `billingGroups(rows, payersById, settings)`: considera apenas alunos `ATIVO` com mensagem 1–4. Agrupa por `chave + fase` (fase `L` = tipo 1; `V` = tipos 2 e 3; `R` = tipo 4). Sem chave: linha própria "SEM WHATSAPP". Cada grupo devolve: membros (ordem: pagador-aluno primeiro, depois dependentes por `registeredAt`), primeiros nomes, `total` (soma dos `value`), `due` (menor vencimento), `daysLeft` e status calculados **sobre o menor vencimento**, tipo de mensagem = o do primeiro membro, e `hasLoyalty` (algum membro com `plan.loyaltyMonths > 0`).
- `buildGroupMessage(group, settings)`: `{NOME}` = primeiro nome do pagador (ou do aluno, se paga por si); `{PLANO}` = "do seu plano" quando o grupo é 1 aluno que paga por si, senão "do plano de Ana, Pedro e Lia" (vírgulas e " e " antes do último; máximo 6 nomes listados, o valor soma todos); `{VALOR}`, `{VENC}`, `{DIAS}` do grupo; `{SEMESTRAL}` = `"\n\n" + messages.semestral` se `hasLoyalty`, senão vazio; `{PIX}`/`{QR}` como hoje.
- Reativação (tipo 5) continua **por aluno**, enviada ao WhatsApp do pagador: `{NOME}` = primeiro nome do pagador, `{QUEM}` = "você" se paga por si, senão o primeiro nome do aluno.
- `familyTargets(payerStudent, allRows, payersById, settings, date)`: devolve os outros alunos que recebem o mesmo pagamento: mesma `payerKey` não vazia, `situation === "ATIVO"`, `entryDate` preenchida, `due <= date + advanceToleranceDays` e (`lastPaymentDate` nula ou `< date`). Respeita `settings.familyPayment`.
- `dashboard`/`report`: **não mudar**.

**registration.ts**: reescrever `processRegistration` para o fluxo novo (entrada: dados do pagador + `trains: boolean` + dados de treino do pagador + `dependents[]` com até 4: nome, nascimento, CPF, parentesco, saúde, plano, ciência). Saída: lista de alunos a criar + pagador (quando há dependentes) + notas. Regras, iguais às do script `processarResposta_`:
- Campos obrigatórios (pagador, emergência, termos A e B; para quem treina: objetivo, experiência, saúde, plano; para cada dependente: nome, nascimento, CPF, parentesco, saúde, plano). Semestral sem "li e estou ciente" = erro.
- Menor de 18 (pela data de nascimento) → plano `KIDS` com aviso ⚠ se tinha escolhido outro; no pagador que treina sendo menor: aviso ⚠ "exigir responsável legal". Adulto com KIDS → aviso ⚠. Lesão informada fora de ADAPT+/KIDS → aviso 💡. Saúde "nenhuma/não/no/n/a/nada/-" = "Nenhuma".
- CPF inválido, WhatsApp incompleto, nome repetido com telefone diferente (`Nome (2)`) → avisos ⚠ em `notes` (não bloqueiam).
- **Duplicidade = mesmo nome + mesmo WhatsApp de cobrança.** O duplicado é ignorado e os demais são criados; se todos forem duplicados, status `DUPLICADO`.
- Dependentes: `email` vazio, `whatsapp` vazio (nunca invente), `payerId` do pagador. Pagador que treina: aluno com `payerId = null`; ainda assim, havendo dependentes, existe uma linha em `payers` com o mesmo nome/WhatsApp/e-mail dele (reutilize `payers` existente com o mesmo `phoneKey`). Pagador que não treina: sensível (CPF, nascimento, endereço) vai para `payer_private`; se treina, vai para `student_private` como hoje.
- Plano semestral aceito → `loyaltyAckAt = agora`. Sem `Instagram/TikTok/responsável`.
- Imagem: `imageConsent` vale para todos os alunos da ficha.

**Testes (Vitest)**: atualizar `rules.test.ts` (remover campos antigos e `cleanSocial`) e acrescentar, no mínimo: (a) família do exemplo — Marta `SEMESTRAL 3X` com entrada há 2 dias e Enzo e Lia `KIDS` com entrada há 3 e 4 dias, sem pagamento, pagador = WhatsApp da Marta → **um grupo, fase R, total R$ 609,70, "do plano de Marta, Enzo e Lia", mensagem com aviso semestral, menor vencimento = entrada da Lia**; (b) irmão que vence em fase diferente não agrupa; (c) aluno sem WhatsApp não agrupa; (d) `familyTargets` respeita tolerância, situação, `familyPayment=false` e quem já pagou; (e) `{VALOR}` sem "R$"; (f) reativação com `{QUEM}`; (g) registro: só dependentes, eu + 2 dependentes, menor → KIDS, semestral sem ciência = erro, duplicado parcial, nome repetido.

Commit da fase 1 só com tudo verde.

## Fase 2 — Admin

- `services.ts`: `loadAdminData` também carrega `payers` e devolve `payersById`. `recordPayment` mantém a assinatura e passa a, **depois** de registrar o aluno escolhido e se `settings.familyPayment`, aplicar o mesmo pagamento (mesma data e forma) a cada aluno de `familyTargets`, cada um com seu próprio lançamento (`decidePayment` por aluno: taxa de matrícula só no primeiro pagamento de cada um; correção quando aplicável), sem recursão. Retorna também a lista de nomes incluídos. Auditar uma linha por aluno.
- `registerPaymentAction`: mensagem de sucesso lista quem foi incluído ("Pagamento aplicado também a: Enzo, Lia.").
- `admin/cobranca`: trocar a lista por `billingGroups`. Colunas: Aluno(s) (nomes), WhatsApp do pagador, Plano ("3 alunos" quando >1), Valor total, Menor vencimento, Status, Mensagem, botão Cobrar (`wa.me` com `buildGroupMessage`). Os 4 cartões do topo continuam contando **alunos** como hoje. Ordenar pelo menor vencimento.
- `admin/inativos`: continua por aluno; botão Reativar usa o WhatsApp do pagador e `{QUEM}`.
- `collect.ts`: adaptar para receber o contexto de pagador/grupo, sem duplicar lógica.
- `admin/alunos/novo` e `admin/alunos/[id]`: campo **Pagador** ("o próprio aluno" por padrão ou escolher/criar pagador por nome + WhatsApp + e-mail). Na ficha do aluno: mostrar "Pago por …" ou "Dependentes: …" com links; remover "Redes" e "Responsável legal". `saveStudentAction`/`createStudentAction`: tirar os campos removidos. Se o WhatsApp de um aluno-pagador mudar, atualizar também a linha de `payers` que tinha o WhatsApp antigo.
- `admin/configuracoes`: tabela de planos ganha coluna **Fidelidade (meses)** (`loyalty_N`; `savePlansAction` grava `loyaltyMonths`); parâmetros ganham o interruptor **Pagamento em família** (`familyPayment`); mensagens ganham o 6º textarea **Aviso semestral**. Mostrar a lista de placeholders aceitos: `{NOME} {PLANO} {VALOR} {VENC} {DIAS} {PIX} {QR} {SEMESTRAL}` e `{QUEM}` (só reativação).
- `admin/cadastros` e `admin/entradas`: apenas ajustar ao que mudou nos tipos; sem redesenho.

## Fase 3 — Formulário público `/cadastro`

Reescrever `RegistrationForm.tsx` + `actions.ts` seguindo o fluxo do Google Forms (1 página, seções em cartões como hoje):
1. **Seus dados** (pagador): nome, nascimento, CPF, WhatsApp, e-mail, endereço, como conheceu, contato de emergência (nome e telefone; vale para todos) e **"Quem vai treinar?"**: `Eu mesmo(a)` ou `Somente dependente(s)`.
2. **Seu treino e plano** (só se "Eu mesmo(a)"): objetivo (com "Outro"), experiência, saúde, plano adulto (os 5 não-Kids). Escolher semestral exibe o aviso do desconto (texto em `src/config/site.ts`, marcado como modelo a revisar com advogado) e checkbox obrigatório "Li e estou ciente". Depois: "Quer cadastrar dependente(s) também?".
3. **Dependentes** (até 4, adicionar/remover em tela): nome, nascimento, CPF, parentesco, saúde, plano (Kids + adultos) e mesma ciência do semestral.
4. **Termos**: observações, aceite de veracidade, privacidade (LGPD) e uso de imagem (como hoje).
- Remover Instagram, TikTok, "menor de 18?" e todo o bloco de responsável legal.
- Manter anti-robô (`website`), preservação dos valores digitados em caso de erro e a página de sucesso (ajustar texto: "Cadastro recebido… nossa equipe falará com você pelo WhatsApp"). Um registro em `registrations` por aluno criado. E-mail de confirmação ao pagador citando os primeiros nomes (via `sendMail`, como hoje).
- A landing (`src/app/page.tsx`): planos semestrais passam a mostrar "Desconto de fidelidade de 6 meses · cobrado mês a mês" (a linha "Cobrado a cada N meses" já some sozinha com `cycleMonths = 1`; só mantenha-a para ciclos > 1).

## Fase 4 — Área do aluno / responsável

- `session.ts`: além do aluno pelo e-mail próprio (com `entryDate`), aceitar o **e-mail de um pagador** (`findPayerByEmail`) que tenha ao menos um dependente com `entryDate`. A sessão `student` ganha `familyIds: string[]` (todos os alunos do mesmo `payerKey`, já matriculados) e `studentId` continua sendo o aluno "padrão" (o próprio, ou o primeiro dependente) para não quebrar as páginas atuais. Crie `resolveStudentId(session, requested?)` que só aceita ids de `familyIds`. **Não afrouxar** a regra de acesso: ninguém vê aluno fora da própria família.
- `/aluno`: quando `familyIds.length > 1` (ou o usuário é pagador), mostrar o cartão **"Minha família"**: tabela com cada aluno (nome, plano, vencimento, situação amigável, valor) e o destaque **"A pagar agora: R$ X"** = soma dos valores dos membros com vencimento em até `reminderDays` ou em atraso (use `billingGroups`/mesma regra da cobrança). O restante da página (plano, Pix, troca de plano) funciona para o membro selecionado via `?aluno=<id>` (validado por `resolveStudentId`). Substituir o aviso antigo de "menor/responsável legal" por "Pagamento feito por {pagador}" quando o aluno é dependente.
- `historico`, `dados`, `privacidade`, `actions.ts`: usar `resolveStudentId`; remover Instagram/TikTok de "Meus dados". Pedido de troca de plano e de privacidade valem para o membro selecionado.

## Fase 5 — Documentação e fechamento

- Atualizar `README.md` e `CLAUDE.md`: pagador/dependentes, semestral mês a mês, placeholders, regra de agrupamento, ordem de migrações (0001 → 0002), observação de que 0002 remove colunas.
- Atualizar o seed do modo demo com a família Marta/Enzo/Lia e um pagador que só paga.
- Rodar a bateria completa (lint, tsc, test, build). Se o ambiente permitir, testar no navegador em modo demo: cadastro "só dependentes", cadastro "eu + 2 dependentes", cobrança agrupada, pagamento em família (com o interruptor ligado e desligado), reativação e área do pagador.
- Entregar um resumo: o que mudou por arquivo, o que ficou de fora e qualquer divergência do handoff.

## Critérios de aceite

1. Alunos que pagam por si continuam funcionando exatamente como antes (cobrança, status, pagamento, relatório).
2. A família de exemplo gera **uma** linha em Cobrança, **uma** mensagem, valor somado, menor vencimento e aviso semestral.
3. Pagar um membro aplica aos demais que vencem junto (e só a eles), com um lançamento por aluno; desligar `familyPayment` impede isso.
4. Plano semestral cobra o valor mensal todo mês; nenhuma tela mostra "a cada 6 meses".
5. O formulário não pergunta mais Instagram, TikTok nem dados de responsável legal, e exige a ciência do semestral.
6. Nenhum acesso novo a dados sensíveis; pagador só vê a própria família.
7. `lint`, `tsc`, testes e `build` passam; modo demo continua abrindo.

## Perguntas que devo responder antes de você codar (se ainda houver dúvida)

Liste-as no plano da Fase 0. Pontos em aberto do handoff (alinhar vencimentos da família, desconto para irmãos, dependente adulto, ressarcimento do semestral) **não** devem ser implementados agora: apenas mantenha o código preparado para isso.
