# Ativar envio de palpites + tela de admin (Supabase)

Tempo: ~10 minutos. Tudo grátis.

## 1. Criar o projeto
1. Entre em https://supabase.com e crie uma conta (pode ser com o GitHub).
2. **New project** → nome `bolao-black-26`, defina uma senha do banco (guarde) e escolha a região **South America (São Paulo)**.

## 2. Criar o banco
1. Abra `supabase/schema.sql` deste projeto num editor de texto.
2. Na função `is_admin`, troque `COLOQUE-SEU-EMAIL-AQUI` pelo e-mail que vai usar no admin.
3. No Supabase: **SQL Editor → New query**, cole TODO o arquivo e clique em **Run**. Deve aparecer "Success".
   - **Não suba esse arquivo editado para o GitHub público** (ele tem seu e-mail). Se subir, suba a versão original.

## 3. Criar seu usuário admin
1. **Authentication → Users → Add user → Create new user**.
2. Use o MESMO e-mail do passo 2, escolha uma senha e marque **Auto Confirm User**.
3. **Authentication → Sign In / Providers** → desligue **Allow new users to sign up**.
   (Assim ninguém mais consegue criar conta. Mesmo que criasse, o banco só libera o seu e-mail.)

## 4. Conectar o site
1. **Project Settings → API**: copie a **Project URL** e a chave **anon public** (ou **publishable**).
2. No `data.js`, preencha:

       supabase: {
         url: "https://xxxx.supabase.co",
         anonKey: "eyJ...",
       },

   Essa chave pode ficar pública: quem protege os dados é o banco (RLS).
3. Suba para o GitHub (Add file → Upload files, na raiz): `index.html`, `admin.html`, `api.js` e `data.js`.

## 5. Usar
- Colaboradores: abrem o site, preenchem nome + palpite → fica **pendente**.
- Você: abre `.../admin.html`, entra com e-mail e senha, confere o Pix no extrato e clica **Aprovar** (informe o horário do Pix).
- Dois pedidos para o mesmo número: aprovando um, o outro é recusado automaticamente.
- Na apuração: no admin, preencha **Resultado**. O vencedor aparece no site.
- Para estender o prazo: mude em **Prazo e resultado** (vale na hora, sem mexer em arquivo).
