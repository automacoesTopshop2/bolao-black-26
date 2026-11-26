# Bolão Black Friday Topshop 2026

Site + API (Node/Express) com banco Postgres. Roda no Railway: veja **RAILWAY.md**.

- `index.html`: página pública (regras, Pix, envio de palpite, lista, resultado)
- `admin.html`: tela do organizador (aprovar/recusar, adicionar manual, prazo e resultado)
- `server.js`: servidor e API; `api.js`: cliente no navegador
- `data.js`: textos/datas/Pix/histórico (e "modo arquivo" para rodar sem servidor)

## Rodar localmente
    npm install
    DATABASE_URL=postgres://... ADMIN_PASSWORD=sua-senha npm start

## Pix, imagens e cartaz
`python3 tools/gerar_pix.py` e `python3 tools/gerar_midia.py https://SEU-ENDERECO/`
(precisam de `pip install segno playwright`).
