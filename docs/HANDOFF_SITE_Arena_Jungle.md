# HANDOFF PARA O AGENTE DO SITE/APP – Arena Jungle

> Documento vivo. Atualizado a cada mudança na planilha/formulário. A versão mais recente tem o maior número em "Versão do documento".
> **Versão do documento: 1.1 (planilha v6, revisão de 29/11/2026)**

## 1. Contexto

A Arena Jungle é um box de CrossFit. O controle de alunos e mensalidades roda hoje em **Google Sheets + Apps Script + Google Forms** (planilha v6). O site/app futuro vai substituir ou conversar com essa base. Capacidade: 100 alunos no início, teto de 200 (a planilha comporta 300 linhas em CLIENTES).

Este documento descreve **o modelo de dados e as regras de negócio**, para que o site reproduza o comportamento sem herdar as limitações da planilha.

## 2. Modelo de dados (como está na planilha)

### 2.1 Entidades

| Entidade | Onde está | Observação |
|---|---|---|
| **Aluno** | aba `CLIENTES`, uma linha por aluno | cada pessoa que treina tem a sua linha, inclusive dependentes |
| **Pagador** | colunas `Z` (nome) e `AA` (WhatsApp de cobrança) de `CLIENTES` | quem recebe a cobrança. **Vazio = o próprio aluno paga** |
| **Pagamento** | aba `ENTRADAS`, uma linha por pagamento de um aluno | histórico; cada aluno paga o seu valor, mesmo quando um pagador paga por vários |
| **Plano** | aba `PLANOS` | tabela de preços e parâmetros |
| **Dados sensíveis** | aba de respostas do Forms | CPF, nascimento, endereço, CPF do responsável: **não** vão para `CLIENTES` |

Recomendação para o site: tratar **Pagador** como entidade própria (tabela `payer`), com 1 pagador para N alunos. Na planilha o pagador é identificado pelo **WhatsApp de cobrança** (chave de agrupamento). No banco do site, derivar `payer` dos números únicos e guardar `student.payer_id`.

### 2.2 Colunas de CLIENTES (A..AA)

Digitáveis pela recepção: B nome, C WhatsApp do aluno, D e-mail, E DT ENTRADA, F ÚLTIMO PAG, G FORMA PAG, H PLANO, N CANAL DE VENDA, P OBSERVAÇÕES, **Z PAGADOR (NOME)**, **AA WHATSAPP COBRANÇA**.

Automáticas (fórmulas): I VALOR, J VENCIMENTO, K STATUS, L COBRAR (link wa.me), M SITUAÇÃO (ATIVO/INATIVO), O STATUS PAG, Q DIAS (oculta).

Preenchidas pelo formulário: R CADASTRO EM, S OBJETIVO, T EXPERIÊNCIA, U SAÚDE/LESÕES, V CONTATO EMERGÊNCIA, W TEL. EMERGÊNCIA, **X RESPONSÁVEL (DEPENDENTES)** (texto livre: "Nome – telefone (aluno: parentesco)"), Y USO DE IMAGEM.

Removidas na revisão 1.1: INSTAGRAM, TIKTOK e PARENTESCO (do contato de emergência). O site não deve esperar essas colunas. O formulário também não pergunta mais Instagram/TikTok.

### 2.3 Planos e parâmetros (aba PLANOS)

MENSAL 3X R$199,90; MENSAL 5X R$229,90; SEMESTRAL 3X R$189,90; SEMESTRAL 5X R$209,90; KIDS 2x (ter e qui) R$209,90; ADAPT+ 2x (seg e qua) R$209,90. **Todos os planos são cobrados mês a mês** (o semestral NÃO é mais cobrado ×6).
Menor de 18 anos = KIDS. ADAPT+ = pessoa com dificuldade ou lesão.
Cada plano tem `MESES DO CICLO` (1 para todos) e **`FIDELIDADE (MESES)`** (6 nos semestrais, 0 nos demais). Fidelidade > 0 faz o aviso do desconto entrar nas mensagens de cobrança.
Parâmetros: taxa de matrícula R$30 (só no 1º pagamento **de cada aluno**); lembrete 3 dias antes; mensagem "Regularize" 2 dias após vencer; inativar após 5 dias de atraso; tolerância de pagamento antecipado 10 dias; **pagamento em família SIM/NÃO** (novo, célula C20).

## 3. Regras de negócio

- **Vencimento:** ancorado na DT ENTRADA do aluno, ciclo de 1 mês em todos os planos, mesmo dia do mês. Sem pagamento, vence na própria entrada. Com pagamento: primeiro vencimento posterior ao ÚLTIMO PAG + 10 dias.
- **Situação:** INATIVO se atraso > 5 dias; senão ATIVO. Novo pagamento reativa.
- **Pré-cadastro:** vindo do formulário, sem DT ENTRADA = "AGUARDANDO MATRÍCULA".
- **Mensagens WhatsApp** (links wa.me, envio manual): 1 lembrete (1 a 3 dias antes); 2 vencimento Pix (vence hoje ou 1 dia de atraso); 3 vencimento recepção (dinheiro/crédito/débito); 4 "Regularize seu plano para continuar evoluindo" (≥ 2 dias de atraso); 5 reativação.

## 3.1 Plano semestral (revisão 1.1)

- Valor cobrado por mês = valor da tabela (R$189,90 / R$209,90). ENTRADAS registra esse valor mensal em cada pagamento.
- **Regra do desconto (informar ao aluno):** existe desconto para quem assina o semestral; se a pessoa deixar de pagar ou desistir, será necessário ressarcir o desconto e pagar proporcionalmente o tempo utilizado com o valor cheio. A planilha **não calcula** esse ressarcimento (é tratado pela equipe). O site pode calculá-lo no futuro: (valor mensal cheio − valor semestral) × meses utilizados, ou a regra que os donos definirem.
- **Mensagens:** o texto do aviso fica na aba MENSAGEM (linha 6, "AVISO SEMESTRAL") e é acrescentado às mensagens 1 a 4 quando **qualquer aluno do grupo cobrado** tem plano com fidelidade > 0 (placeholder `{SEMESTRAL}`).
- **Formulário:** ao escolher um plano semestral, abre uma página de aviso com a regra e um checkbox obrigatório "Li e estou ciente". Vale para quem preenche e para cada dependente. Se a resposta tiver plano semestral sem ciência, a integração grava ⚠ em OBSERVAÇÕES.
- Texto jurídico em modelo: revisar com advogado(a).

## 4. Dependentes e cobrança por pagador (v6)

### 4.1 Problema
O responsável legal paga a mensalidade de um ou mais filhos (e às vezes treina também). A recepção não deve mandar uma cobrança por criança.

### 4.2 Decisão
Manter **uma linha por aluno** (histórico, plano e taxa de matrícula por aluno) e adicionar o **pagador** (colunas Z e AA). A cobrança é agrupada pelo WhatsApp de cobrança.

### 4.3 Regra de agrupamento (aba COBRANÇA)
- Só alunos **ATIVOS** entram. Alunos EM DIA aparecem como linhas individuais.
- Alunos **com cobrança pendente** que têm o mesmo WhatsApp de cobrança **e estão na mesma fase** viram **uma linha e uma mensagem**. Fases: `L` lembrete (1), `V` vencimento (2 e 3), `R` regularize (4).
- A linha mostra os nomes ("Marta, Enzo e Lia"), o **valor somado**, o **menor vencimento** do grupo e o status calculado sobre essa data.
- Se os vencimentos forem diferentes, a mensagem usa a menor data. Datas não são alinhadas (decisão em aberto com os donos: alinhar vencimentos da família?).
- Alunos pendentes sem WhatsApp não agrupam (linha própria "SEM WHATSAPP").
- Em CLIENTES, a coluna COBRAR do 1º aluno do grupo traz o botão; os demais mostram "↗ junto com <nome>".
- Máximo de 6 nomes por mensagem (o 7º em diante não aparece na lista, mas entra na soma).
- INATIVOS e reativação continuam **por aluno**, enviados ao WhatsApp do pagador, com `{QUEM}` = "você" ou o nome do aluno.

### 4.4 Placeholders de mensagem
`{NOME}` primeiro nome do pagador; `{PLANO}` = "do seu plano" ou "do plano de Ana e Pedro"; `{VALOR}` soma; `{VENC}` menor vencimento; `{DIAS}` dias até/depois dele; `{PIX}`, `{QR}`; `{QUEM}` (só reativação).

### 4.5 Registro de pagamento em família
Ao digitar o ÚLTIMO PAG de um aluno (script Parte 1), o pagamento é aplicado também aos **outros alunos ATIVOS do mesmo WhatsApp de cobrança** cujo vencimento seja ≤ data do pagamento + tolerância (10 dias) e que ainda não tenham pagamento nessa data. Cada um gera a sua linha em ENTRADAS com a mesma forma de pagamento. Um aviso (toast) lista quem foi incluído. Desligável em PLANOS C20 = NÃO.

Para o site: ao receber um pagamento do pagador, gerar **um lançamento por aluno** (não um lançamento único somado), para manter relatórios por plano e a taxa de matrícula por aluno.

### 4.6 Duplicidade
Antes: mesmo WhatsApp = duplicado. Agora: **mesmo nome + mesmo WhatsApp de cobrança** = duplicado (aquele aluno é ignorado, os demais da resposta são criados). Nome repetido com outro telefone vira "Nome (2)" com aviso.

## 5. Formulário de cadastro (Google Forms)

Fluxo (v6):
1. **Seus dados** (quem preenche = pagador): nome, nascimento, CPF, WhatsApp, e-mail, endereço, canal, contato de emergência (vale para todos os alunos da matrícula) e **"Quem vai treinar?"** → `Eu mesmo(a)` ou `Somente dependente(s)`.
2. **Seu treino e seu plano** (só se "Eu mesmo(a)"): objetivo, experiência (Nunca treinei / Iniciante / Intermediário / Experiente), saúde, plano adulto (se semestral → página de aviso + ciência) e **"Quer cadastrar dependente(s) também?"**.
3. **Dependente 1 a 4** (até 4; cada bloco termina com "cadastrar mais um?"): nome, nascimento, CPF, parentesco com o pagador (usado só no texto da coluna X), saúde, plano (Kids ou adultos; se semestral → aviso + ciência).
4. **Pagamento e termos**: observações, aceites (veracidade; LGPD) e uso de imagem.

Regras na integração (script `aoEnviarFormulario` → `processarResposta_`):
- Uma resposta pode criar várias linhas (quem preencheu + dependentes).
- Dependentes entram com `C` (WhatsApp) vazio, `Z` = nome do pagador, `AA` = WhatsApp do pagador, `X` = "Nome – telefone (aluno: parentesco)".
- Menor de 18 anos (pela data de nascimento) → plano KIDS, com aviso se escolheu outro. Maior de 18 com Kids → aviso.
- Aviso 💡 se informou lesão e não está em ADAPT+/KIDS. Avisos ⚠ em OBSERVAÇÕES (CPF inválido, telefone incompleto, aceite ausente, nome repetido).
- Dados sensíveis (CPF, nascimento, endereço) **não** vão para CLIENTES.
- Títulos das perguntas são a chave da integração. Não renomear no Forms.

## 5.1 Aba ENTRADAS: filtros

A aba ENTRADAS tem filtro no cabeçalho (B5:K5005): dá para filtrar por aluno, mês (coluna MÊS, ex. NOV/26), forma de pagamento, plano etc. Observação: o filtro básico do Google Sheets é compartilhado (quem filtra muda a visão de todos). Para uma visão pessoal usar Dados › Filtros › Criar visualização de filtro. Para o site: previsão de filtros equivalentes (aluno, mês, ano, forma, plano) na tela de entradas.

## 6. Histórico de mudanças

| Versão | Data | Mudança |
|---|---|---|
| 1.1 | 29/11/2026 | **Revisão da v6 (antes da instalação).** (1) Filtro na aba ENTRADAS. (2) Semestral passa a ser cobrado mês a mês (valor mensal), com `FIDELIDADE (MESES)` em PLANOS, aviso do desconto nas mensagens (`{SEMESTRAL}`) e página de aviso + ciência no formulário. (3) Removida a coluna PARENTESCO. (4) Removidos INSTAGRAM e TIKTOK da planilha e do formulário. (5) Removida a opção "Já pratiquei CrossFit" da experiência. Reorganização de colunas: pagador agora em Z/AA, responsável em X, uso de imagem em Y. |
| 1.0 | 29/11/2026 | **Planilha v6.** Pagador/dependentes (colunas Z, AA depois da 1.1; AC, AD na 1.0), COBRANÇA agrupada com soma, mensagens com `{PLANO}`/`{QUEM}`, pagamento em família (PLANOS C20), formulário com dependentes (até 4), duplicidade por nome + telefone de cobrança, correção: saúde "No" reconhecida como "nenhuma", texto de ajuda sem menção a RG. |

## 7. Pendências e decisões em aberto

1. Alinhar vencimentos da família? (hoje não alinha).
2. Desconto para irmãos/família? (hoje não há).
3. Dependente **adulto** (cônjuge): permitido no formulário; confirmar com os donos.
4. Revisão jurídica dos 3 textos de consentimento (são modelos). Os aceites agora valem também pelos dependentes.
5. Menor com lesão pode ir para ADAPT+?
6. Preencher CONFIG do script, logotipo, chave Pix e QR Code.
7. Restringir acesso à aba de respostas (CPF, saúde).
8. Migração para a conta dos donos (copiar, colar scripts, autorizar, reconfigurar gatilho).

## 8. Sugestões para o site/app

- Tabelas: `student`, `payer`, `payment` (1 por aluno), `plan`, `settings`, `form_submission` (dados sensíveis, acesso restrito).
- Cobrança: reproduzir o agrupamento por pagador e fase; manter envio manual de WhatsApp (API paga fora do escopo).
- Área do aluno/responsável: um login por pagador, vendo todos os dependentes e a soma devida.
- Admin: tela de cobrança do dia igual à aba COBRANÇA (ordenada por vencimento).
