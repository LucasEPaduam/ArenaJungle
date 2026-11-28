# Arena Jungle

Site público + matrícula online + área do aluno + painel do administrador.

## Rodar agora (modo demo)
```
npm install
npm run dev     # http://localhost:3000 → Entrar → "Entrar como administrador"
npm test
```

## Colocar no ar com dados reais
1. Crie um projeto no Supabase e rode `supabase/migrations/0001_init.sql` no SQL Editor.
2. Copie `.env.example` para `.env.local` e preencha URL, anon key, service role key, `ADMIN_EMAILS` e `NEXT_PUBLIC_SITE_URL`.
3. No Supabase › Authentication › URL Configuration, adicione `<SITE_URL>/auth/callback` como Redirect URL.
4. Deploy na Vercel com as mesmas variáveis. A chave service_role NUNCA vai para o navegador.
5. Edite `src/config/site.ts` (WhatsApp, endereço, CNPJ, horários, depoimentos) e Admin › Configurações (Pix, mensagens).

Login: link mágico por e-mail (sem senha). Admin = e-mails em `ADMIN_EMAILS`. Aluno = e-mail igual ao cadastrado, depois que a matrícula é confirmada.

## Ainda falta (ver resposta no chat)
Revisão jurídica dos termos, fotos reais, teste contra um projeto Supabase real, captcha no cadastro, envio de e-mail (Resend).
