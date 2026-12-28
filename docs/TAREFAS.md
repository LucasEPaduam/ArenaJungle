# Arena Jungle — tarefas e histórico

Atualizado em 27/12/2026. Atualizar a cada entrega.

## Onde paramos (27/12)

`checkins-v1` (histórico de check-ins e ranking) publicado e testado em produção em 27/12. Sem migração.

`abertura-off-v1` (abertura da página inicial desligada) publicado e testado em 27/12.

`galeria-v1` (galeria de álbuns, migração 0008) publicado em 27/12; em produção a home mostra os álbuns com as fotos enviadas.

`vagas-v1` (vagas por aula configuráveis, sem migração) publicado em 27/12.

`taxas-v1` (taxas da maquininha e líquido em Entradas, sem migração) publicado e testado em produção em 27/12. Os donos cadastram as taxas em Admin → Configurações.

`maps-v1` (mapa e link abrindo a ficha da Arena Jungle no Google Maps): testado em modo demo; em publicação.

Antes de 01/01:
- [ ] Perguntar aos donos se o box abre em 31/12 e 01/01. Se fechar, cadastrar em Admin → Fechamentos (check-in de 31/12 abre em 30/12 às 21:00)
- [ ] Cadastrar os coaches reais em Admin → Coaches
- [ ] Confirmar que as vagas por aula foram ajustadas para 10

Próxima função: a definir.

## Prioridade (antes de novas funções)

- [ ] **Segunda cópia do backup.** Feito: CSVs das tabelas com conteúdo, na pasta `Arena Jungle Docs` (ao lado do projeto, fora do Git). Estrutura do banco: `supabase/migrations`. Contas de login não estão nos CSVs

- [x] **Paginar a lista de pagamentos** (`listPayments`) — junto com `taxas-v1`

Teste em localhost: o `.env.local` aponta para produção, então usar modo demo (3 variáveis do Supabase comentadas).

## Novas funções (discutir antes de implementar)

Nenhuma na fila.

## Presença confirmada e ranking (decidido em 26/12, revisto em 27/12)

**Contagem a partir de 01/01/2027** (no modo demo, 01/01/2026, para testar). A equipe precisa marcar **Presente** desde o primeiro dia de aula.

- [x] 1. Confirmação de presença pelo admin (migração 0005 aplicada em 26/12) — tag `presenca-v1`
- [x] 2. Aluno: aba "Meus check-ins", por mês, com dia, hora e modalidade — `checkins-v1`
- [x] 3. Admin: aba "Check-ins" com ranking mensal e anual, geral e por categoria (pelo plano atual) — `checkins-v1`
- [x] 4. Perfil Coach

Regras: só presença confirmada conta; Jungle Aulão conta; nada anterior a 01/01/2027 conta.
Ordem: testar tudo em modo demo, fazer backup, aplicar o SQL no Supabase, publicar e fazer o teste real.

Depois, se os donos quiserem: lista de quem está sem treinar há alguns dias.

Se o ranking anual ficar lento no fim do ano (lê todos os check-ins do ano), otimizar sem mudar a tela.

Descartado: a primeira versão (tela "Presença" e cartão na tela Aulas) ficou confusa. Está em um stash local e pode ser apagada.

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

- [ ] Galeria: incluir as fotos publicadas na página de privacidade (junto da revisão jurídica) e combinar como pedir a retirada de uma foto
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

- Tema claro: o dono acha claro demais. Teste "areia" descartado em 27/12; fica como está
- Regra de idade do Kids (o código manda todo menor de 18 para KIDS): não tratar no momento
- Indicador de carregamento e avisos (toast) nas ações: plano pronto, não implementado
- Dica de "instalar o app" dentro do site
- Seção "Depoimentos" (`SHOW_TESTIMONIALS` em `app/page.tsx`): adiada em 27/12; só com depoimentos reais autorizados por escrito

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
| 27/12 | `checkins-v1` | Histórico de check-ins do aluno e ranking mensal/anual do admin |
| 27/12 | `abertura-off-v1` | Abertura desligada; para religar, `SPLASH_ENABLED = true` em `config/site.ts` |
| 27/12 | `galeria-v1` | Galeria de álbuns com moldura Jungle, migração 0008 |
| 27/12 | `vagas-v1` | Vagas por aula definidas pelo admin em Configurações |
| 27/12 | `taxas-v1` | Taxas da maquininha e líquido estimado em Entradas |
| 27/12 | `maps-v1` | Mapa e link do site abrindo a ficha da Arena Jungle |

## Decisões e descartes

- Next.js + Supabase + Netlify
- Leopardo 3D e animação dos números: testados ou avaliados e descartados
- Desconto de taxa de cartão no registro de pagamento: descartado em favor do simulador
- PWA sem service worker; app nas lojas só se necessário

## Referências

- Regras da planilha: `docs/HANDOFF_SITE_Arena_Jungle.md`
- Detalhe das entregas de 06/12: `docs/referencia-historico-agente.md` (só no computador do dono, ignorado pelo Git)
- `docs/PROMPT_ATUALIZACAO_V6.md` é histórico (fala em login por link, já substituído)
