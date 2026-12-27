# Arena Jungle — tarefas e histórico

Atualizado em 27/12/2026. Atualizar a cada entrega.

## Onde paramos (27/12)

`fechamentos-v1` publicado e testado em produção. Nada em desenvolvimento.

Antes de 01/01:
- [ ] Perguntar aos donos se o box abre em 31/12 e 01/01. Se fechar, cadastrar em Admin → Fechamentos (check-in de 31/12 abre em 30/12 às 21:00)
- [ ] Cadastrar os coaches reais em Admin → Coaches

Próxima função: contagem mensal (item 2 de presença) e depois o ranking (item 3).

## Prioridade (antes de novas funções)

- [ ] **Segunda cópia do backup.** Feito: CSVs das tabelas com conteúdo, na pasta `Arena Jungle Docs` (ao lado do projeto, fora do Git). Estrutura do banco: `supabase/migrations`. Contas de login não estão nos CSVs

Teste em localhost: o `.env.local` aponta para produção, então usar modo demo (3 variáveis do Supabase comentadas).

## Novas funções (discutir antes de implementar)

- [ ] **Simulador de taxas de cartão**: só para os donos terem noção do desconto, sem mudar o registro de pagamentos. Detalhar na etapa

Ordem entre elas: a definir.

## Em andamento: presença confirmada e ranking (decidido em 26/12)

**Prazo:** a contagem começa em 01/01/2027. A etapa 1 precisa estar publicada antes disso.

- [x] 1. Confirmação de presença pelo admin (migração 0005 aplicada em 26/12) — tag `presenca-v1`
- [ ] 2. Contagem mensal: aluno vê só a própria; admin vê a de todos
- [ ] 3. Ranking só para o admin: geral e por categoria (3X, 5X, Kids, Adapt+)
- [x] 4. Perfil Coach

Regras: só presença confirmada conta; Jungle Aulão conta; nada anterior a 01/01/2027 conta.
Ordem: testar tudo em modo demo, fazer backup, aplicar o SQL no Supabase, publicar e fazer o teste real.

## Clareza da área de check-in (26/12)

- [x] `presenca-v1`: botão de recusar no abono e no "Incluir mesmo assim" (com o nome), confirmação ao remover e ao cancelar, mensagens para a equipe
- [ ] Para depois: indicar vencido/inativo na lista de alunos; avisar quando aluno e visitante forem preenchidos; mensagem de resultado dentro da aula

## Perfil Coach (entregue em 26/12, tag `coach-v1`)

- [x] Tela "Coaches" no admin (tabela nova, migração 0006). Admin mantém tudo o que faz hoje
- [x] Coach: só Aulas, de hoje e do dia de aula anterior; confirma, desfaz, marca e desmarca falta; inclui visitante e aluno sem restrição
- [x] Coach não abona, não remove, não força inclusão; vê só nomes e planos. Coach não treina como aluno

## Fechamentos do box (feito, `fechamentos-v1`)

- [x] Só o admin fecha: dia, período ou aulas específicas, com mensagem (prontas: Feriado, Recesso, Manutenção, ou livre)
- [x] Check-ins afetados são cancelados e o admin vê a lista para avisar
- [x] Lousa com tema Jungle no lugar dos horários; aviso antecipado com dias configuráveis; lousa também no domingo

## Outras pendências

- [ ] Texto "De 4 à 10 anos" e respostas do FAQ: corrigir a crase ("4 a 10", "11 a 17")
- [ ] Revisão jurídica (privacidade, termos, aviso semestral)
- [ ] Direitos das imagens geradas por IA (banner e splash); fotos reais e depoimentos
- [ ] Completar o Google Business Profile
- [ ] Avisar os alunos sobre "Primeiro acesso" e check-in
- [ ] Migrar contas de Supabase, Netlify e GitHub para a empresa
- [ ] Captcha no cadastro; retenção de registros e exclusão da conta de login (LGPD)
- [ ] Testar `/painel` com login sem matrícula ativa
- [ ] Altura do botão "Matricule-se" (28 px)
- [ ] Avaliar o plano Pro do Supabase (backup diário)

## Ao final das implementações

- [ ] **Trocar a chave secreta do Supabase** (foi colada em um chat em 26/12): criar nova, atualizar Netlify e `.env.local`, publicar, testar e só então apagar a antiga

## Adiado pelo dono

- Regra de idade do Kids (o código manda todo menor de 18 para KIDS): não tratar no momento
- Indicador de carregamento e avisos (toast) nas ações: plano pronto, não implementado
- Dica de "instalar o app" dentro do site

## Entregue (em produção)

| Data | Tag | Entrega |
|---|---|---|
| 11/2026 | — | Site, cadastro online, área do aluno e admin; planilha v6 (pagador, dependentes, cobrança agrupada) |
| 30/11 | `splash-v1` | Abertura com olhos na floresta (mantida: os donos gostam) |
| 12/2026 | — | Grade de horários real, banner do topo, rodapé mobile, Comunidade ocultada |
| 03/12 | `checkin-v1` | Check-in de aulas (aluno e admin), migração 0004 |
| 03/12 | `login-v1` | Login por e-mail e senha |
| 06/12 | `seo-v1` | SEO, sitemap, robots, imagem de compartilhamento (conferido em produção) |
| 06/12 | `textos-v1` | Ajustes de texto |
| 06/12 | `menu-v1` | Menu mobile com "Aula experimental" e Instagram |
| 06/12 | `contato-v1` | Contato do rodapé e endereço no mapa |
| 06/12 | `pwa-v1` | PWA instalável (sem offline nem push) e ajuste do `/painel` |
| 26/12 | `presenca-v1` | Confirmação de presença, confirmações mais claras no check-in, migração 0005 |
| 26/12 | `coach-v1` | Perfil Coach e tela Coaches, migração 0006 |
| — | — | Domínio próprio com HTTPS e envio de e-mail pelo Resend |
| 27/12 | `fechamentos-v1` | Fechamentos do box com lousa Jungle, migração 0007 |

## Decisões e descartes

- Next.js + Supabase + Netlify
- Leopardo 3D e animação dos números: testados ou avaliados e descartados
- Desconto de taxa de cartão no registro de pagamento: descartado em favor do simulador
- PWA sem service worker; app nas lojas só se necessário

## Referências

- Regras da planilha: `docs/HANDOFF_SITE_Arena_Jungle.md`
- Detalhe das entregas de 06/12: `docs/referencia-historico-agente.md` (só no computador do dono, ignorado pelo Git)
- `docs/PROMPT_ATUALIZACAO_V6.md` é histórico (fala em login por link, já substituído)
