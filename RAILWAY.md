# Colocar o bolão no Railway

O Railway roda o site + a API e guarda os palpites num Postgres. O código vem do seu repositório do GitHub.

## 1. Subir os arquivos novos no GitHub
Na raiz do repositório (Add file → Upload files), envie, substituindo os antigos:
`server.js`, `package.json`, `package-lock.json`, `.gitignore`, `index.html`, `admin.html`, `api.js`, `data.js`.
(Não envie `node_modules`. Pode apagar a pasta `supabase` e o `SETUP-SUPABASE.md`, não são mais usados.)

## 2. Criar o projeto
1. Entre em https://railway.com com sua conta do GitHub.
2. **New Project → Deploy from GitHub repo** → escolha `bolao-black-26` (autorize o acesso se pedir).
3. O primeiro deploy vai falhar por falta de variáveis. É normal.

## 3. Adicionar o banco
No projeto: **+ New → Database → Add PostgreSQL**. Aparece um serviço "Postgres".

## 4. Variáveis do site
Clique no serviço do site (o do GitHub) → **Variables** → **New Variable**:

| Nome | Valor |
|---|---|
| `DATABASE_URL` | `${{Postgres.DATABASE_URL}}` (referência ao banco; se o serviço do banco tiver outro nome, use o nome dele no lugar de `Postgres`) |
| `ADMIN_PASSWORD` | uma senha forte, só sua (mínimo 6 caracteres) |

Ao salvar, o Railway faz o deploy sozinho.

## 5. Gerar o endereço
Serviço do site → **Settings → Networking → Generate Domain**. Abra o endereço: o site deve carregar com o formulário "Enviar meu palpite". O admin fica em `ENDERECO/admin.html`.

## 6. Depois
- Mande o endereço novo para atualizar a imagem de preview e o QR do cartaz (`python3 tools/gerar_midia.py https://SEU-ENDERECO/`).
- O site antigo do GitHub Pages deixa de ser necessário. Para não ter dois sites: Settings → Pages → desative.
- Os palpites ficam no Postgres do Railway e não se perdem em novos deploys.

## Segurança em resumo
- A senha do admin só existe nas variáveis do Railway (não está no código nem no GitHub).
- Login do admin é limitado a 8 tentativas por 10 minutos e a sessão expira em 12 horas.
- Envio de palpites é limitado por pessoa/IP; prazo e regras são conferidos no servidor.
