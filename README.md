# Bolão Black Friday Topshop 2026

Site estático (sem backend) para o bolão. Tudo que você edita fica em **`data.js`**.

## Publicar no GitHub Pages
1. Crie um repositório (ex.: `bolao-black-friday`) e envie estes arquivos.
2. Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)` → Save.
3. O site fica em `https://SEU-USUARIO.github.io/bolao-black-friday/`.

## Rotina
- **Novo palpite:** adicione uma linha em `palpites` no `data.js` (use "Nome + inicial", ex.: `Lucas O.`, para não expor nome completo).
- **Pix caiu:** `pago: true` e `pagoEm` com o horário do Pix.
- **Apuração (02/12 12:00):** preencha `resultado: 9187`. O site mostra o vencedor (só entre pagos; empate → quem pagou primeiro).
- Repositório público = qualquer pessoa vê os dados. Não coloque nomes completos nem comprovantes.

## Pix
`python3 tools/gerar_pix.py` (precisa de `pip install segno`) regenera `assets/pix-qr.svg` e o copia-e-cola.

## Favicon, imagem do Teams e cartaz
Depois de ativar o Pages e saber a URL do site, rode:

    python3 tools/gerar_midia.py https://SEU-USUARIO.github.io/NOME-DO-REPO/

Isso atualiza as metatags do `index.html` (o Teams exige URL absoluta na imagem), regenera
`assets/og-image.png`, os favicons e o `cartaz-bolao-black-friday.pdf` (agora com o QR do site).
O Teams guarda o preview em cache; se já colou o link antes, use outro `?v=2` no fim do endereço.
