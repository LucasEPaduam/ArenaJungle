# Arena Jungle — site + área do aluno + admin

## Stack
Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 · Supabase (Postgres) · Vitest

## Comandos
- `npm run dev` — local (porta 3000). Sem variáveis do Supabase roda em MODO DEMO (dados fictícios em memória)
- `npm run typecheck` e `npm test` — DEVEM passar antes de qualquer commit
- `npm run build` — deve passar antes de finalizar uma tarefa
- Produção sem Supabase só abre o login demo com `ALLOW_DEMO=1` (nunca em produção real)

## Arquitetura (respeite)
- `src/lib/rules.ts` = regras de negócio PURAS (vencimento, status, cobrança, pagamentos). Qualquer regra nova entra aqui COM teste em `rules.test.ts`
- `src/lib/registration.ts` = regras do cadastro online (puras, testadas)
- `src/lib/repo/*` = acesso a dados (memory = demo, supabase = produção). Mesma interface `Repo`
- Todo acesso a dados é no servidor; autorização em `requireAdmin()` / `requireStudent()` ANTES de tocar no repo
- Dados sensíveis (CPF, nascimento, endereço, saúde) só admin e o próprio aluno
- Planos, valores, prazos e mensagens vêm da configuração (banco), nunca fixos no código
- Textos/contatos do site público ficam em `src/config/site.ts` (marcadores [PREENCHER])

## Design
- Paleta dos logos: oliva #4C5A3A, areia #D9C7A2, amarelo #F5B500, preto. Tokens em `globals.css` (tema via `data-theme`)
- Use classes existentes (`btn`, `card`, `input`, `badge`); nunca cores hardcoded
- Após mudar UI: conferir claro/escuro e 375px de largura

## Regras que já causaram bug
- Datas são strings ISO `yyyy-mm-dd`; use `lib/dates.ts` (nunca `new Date()` direto para vencimentos)
- `fieldset` + `legend` flutuante precisa de `clear-both` no irmão seguinte
