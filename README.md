<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="public/brand/logo-dark.png">
  <img src="public/brand/logo-light.png" alt="Arena Jungle — Treino, Foco, Evolução" width="260">
</picture>

### A plataforma de um box de Cross Training: do site à gestão do dia a dia

**[arenajunglecross.com.br](https://www.arenajunglecross.com.br)**

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-0F172A?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8)
![Supabase](https://img.shields.io/badge/Supabase-1C1C1C?style=for-the-badge&logo=supabase&logoColor=3ECF8E)
![Vitest](https://img.shields.io/badge/Vitest-252529?style=for-the-badge&logo=vitest&logoColor=FCC72B)
![Netlify](https://img.shields.io/badge/Netlify-0E1E25?style=for-the-badge&logo=netlify&logoColor=00C7B7)
![Resend](https://img.shields.io/badge/Resend-000000?style=for-the-badge&logo=resend&logoColor=white)
![PWA](https://img.shields.io/badge/PWA-5A0FC8?style=for-the-badge&logo=pwa&logoColor=white)

</div>

---

## 🌿 Sobre o projeto

A Arena Jungle é um box de Cross Training, e este é o sistema que ele usa **com alunos reais**. Em um só lugar, reúne o site de divulgação, a matrícula online, a área do aluno, o painel de administração e a visão do coach.

## ✨ Funcionalidades

### 🌐 Site público

- Apresentação do box, modalidades, planos, grade de horários e perguntas frequentes
- **Matrícula online**, inclusive de menores e dependentes cadastrados por um responsável
- **Galeria de álbuns** com as fotos dos eventos
- Página de privacidade e recursos de SEO (sitemap, dados estruturados e imagem de compartilhamento)
- Instalável na tela inicial do celular

### 🏋️ Área do aluno

- Situação do plano, vencimento, histórico de pagamentos e dados para pagar por Pix
- **Check-in nas aulas**, com vagas, janela de horário e limites conforme o plano
- Histórico dos próprios treinos
- Pedido de troca de plano e atualização dos dados pessoais
- Autorização de uso de imagem e pedidos relacionados à LGPD
- Visão de família para o responsável que paga por outras pessoas

### 🛠️ Administração

- Gestão de clientes, matrículas, vencimentos e inativos
- **Cobrança agrupada por pagador**, com a mensagem pronta para o WhatsApp
- Entradas com taxas da maquininha e valor líquido estimado, além de relatórios de receita e da base de alunos
- Aulas, presença, ranking de treinos e fechamentos (feriado, recesso ou manutenção)
- Galeria: envio de fotos, capa e publicação mediante autorização
- Coaches, solicitações dos alunos, configurações (planos, valores, mensagens e vagas) e auditoria

### 📋 Coach

- Aulas do dia e do último dia de aula, em tela pensada para o celular
- Confirmação de presença, marcação de falta e inclusão de alunos ou visitantes
- Acesso restrito: apenas nomes e planos

## 🧰 Tecnologias

| Tecnologia | Para que é usada |
|---|---|
| **Next.js** (App Router) | Páginas renderizadas no servidor, rotas e Server Actions |
| **React** | Interface e componentes interativos |
| **TypeScript** | Tipagem de todo o código |
| **Tailwind CSS** | Estilos e identidade visual nos temas claro e escuro |
| **Supabase** | Banco Postgres, autenticação por e-mail e senha e armazenamento das fotos |
| **Vitest** | Testes automatizados das regras de negócio |
| **Netlify** | Hospedagem e publicação do site |
| **Resend** | E-mails transacionais, como a confirmação de cadastro e a criação de senha |
| **PWA** | Manifesto e ícones para instalar o site como aplicativo |

## 🔍 Destaques técnicos

- **Regras de negócio puras e testadas:** vencimento, cobrança, pagamentos e check-in são funções sem banco nem I/O.
- **Autorização no servidor por perfil:** administrador, coach e aluno são conferidos em cada página e ação antes de acessar os dados.
- **Reserva de vaga atômica:** uma função no banco confere vagas e limites e grava na mesma transação, sem risco de lotar além do permitido.
- **Uma interface, duas implementações:** o mesmo contrato de acesso a dados atende o Supabase e um **modo demo** com dados fictícios em memória.
- **Privacidade desde o projeto:** a auditoria registra apenas identificadores, e as fotos são redimensionadas no navegador, sem metadados.
- **Tema claro e escuro** em toda a aplicação.
- **Pensado para o celular:** layout responsivo, do site ao painel.
