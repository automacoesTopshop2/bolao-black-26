#!/usr/bin/env python3
"""Gera favicon, imagem de compartilhamento (Teams/WhatsApp) e cartaz A4 em PDF.

Uso:  python3 tools/gerar_midia.py https://SEU-USUARIO.github.io/NOME-DO-REPO/
Requer: pip install segno playwright   (e: playwright install chromium)
"""
import pathlib, re, sys
import segno
from playwright.sync_api import sync_playwright

RAIZ = pathlib.Path(__file__).resolve().parent.parent
PLACEHOLDER = "https://SEU-USUARIO.github.io/bolao-black-friday/"
PIX_COPIA_COLA = ("00020101021226360014br.gov.bcb.pix011444839391000108520400005303986540510.005802BR5925"
                  "LORSHOP COMERCIO VAREJIST6009SAO PAULO62070503***63045C04")
ARQ_URL = RAIZ / "tools" / "site-url.txt"

url_antiga = ARQ_URL.read_text().strip() if ARQ_URL.exists() else PLACEHOLDER
url = (sys.argv[1] if len(sys.argv) > 1 else url_antiga).strip()
if not url.endswith("/"):
    url += "/"
tem_url = "SEU-USUARIO" not in url
ARQ_URL.write_text(url + "\n")

# ---- atualiza URL nas metatags do index.html ----
idx = RAIZ / "index.html"
html = idx.read_text()
html = html.replace(url_antiga, url) if url_antiga in html else html
idx.write_text(html)

# ---- QR codes ----
import base64
def qr_img(texto):
    # <img> com data URI: escala certinho (svg inline sem viewBox ficava cortado)
    uri = segno.make(texto, error="m").svg_data_uri(scale=8, border=4, dark="#111111", light="#ffffff")
    return f'<img src="{uri}" alt="QR Code">'
pix_svg = qr_img(PIX_COPIA_COLA)
site_svg = qr_img(url) if tem_url else ""

# ---- favicon ----
(RAIZ / "assets" / "favicon.svg").write_text(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
    '<rect width="64" height="64" rx="14" fill="#0c0c0e"/>'
    '<circle cx="32" cy="32" r="25" fill="#ffd400"/><circle cx="32" cy="32" r="18" fill="#0c0c0e"/>'
    '<circle cx="32" cy="32" r="11" fill="#ffd400"/><circle cx="32" cy="32" r="4.5" fill="#0c0c0e"/></svg>'
)
fav_svg = (RAIZ / "assets" / "favicon.svg").read_text()

OG = f"""<html><body style="margin:0;width:1200px;height:630px;background:#0c0c0e;color:#f4f4f6;
font-family:system-ui,'Segoe UI',Arial,sans-serif;position:relative;overflow:hidden">
<div style="position:absolute;inset:0;background:radial-gradient(700px 380px at 15% 0%,rgba(255,212,0,.28),transparent 70%)"></div>
<div style="position:absolute;left:70px;top:64px;right:70px">
 <span style="background:#ffd400;color:#141400;font-weight:800;letter-spacing:.1em;font-size:26px;padding:8px 22px;border-radius:99px">TOPSHOP · BLACK FRIDAY 2026</span>
 <div style="font-size:92px;font-weight:900;line-height:1.04;margin-top:36px;letter-spacing:-2px">Bolão:<br><span style="color:#ffd400">quantos pedidos</span><br>vão cair?</div>
</div>
<div style="position:absolute;left:70px;bottom:52px;font-size:34px;color:#c7c7d1">Palpite de <b style="color:#fff">R$ 10</b> · quem chegar mais perto leva tudo</div>
<div style="position:absolute;right:60px;top:200px;width:230px;height:230px;">{fav_svg.replace('<svg ','<svg width="230" height="230" ')}</div>
</body></html>"""

passos = [
    ("1", "Envie seu palpite no site", "Escaneie o QR, confira se o número está livre e envie."),
    ("2", "Pague o Pix de R$ 10", "Quem paga primeiro garante o número."),
    ("3", "Mande o comprovante no Teams", "O palpite fica pendente até ser aprovado."),
]
passos_html = "".join(
    f'<div class="step"><i>{n}</i><div><b>{t}</b><span>{d}</span></div></div>' for n, t, d in passos
)
bloco_site = (
    f'<div class="qrbox"><div class="qr">{site_svg}</div><b>Site do bolão</b><span>Palpites, regras e resultado</span></div>'
    if tem_url
    else '<div class="qrbox"><div class="qr nolink">Link do site<br>no grupo<br>do Teams</div><b>Site do bolão</b><span>Palpites, regras e resultado</span></div>'
)

CARTAZ = f"""<html><head><meta charset="utf-8"><style>
@page{{size:A4;margin:0}}
*{{box-sizing:border-box}}
body{{margin:0;width:210mm;height:297mm;font-family:system-ui,'Segoe UI',Arial,sans-serif;color:#111;background:#fff;position:relative}}
.top{{background:#ffd400;padding:8mm 14mm 6mm;text-align:center}}
.tag{{display:inline-block;background:#111;color:#ffd400;font-weight:800;letter-spacing:.12em;font-size:13pt;padding:2mm 6mm;border-radius:99px}}
h1{{font-size:40pt;line-height:1.02;margin:4mm 0 0;letter-spacing:-1px;font-weight:900}}
.sub{{font-size:16pt;margin-top:4mm;font-weight:600}}
.main{{padding:6mm 14mm 0}}
.prazo{{border:2.5mm solid #111;border-radius:6mm;text-align:center;padding:3mm;margin-bottom:5mm}}
.prazo small{{display:block;font-size:12pt;letter-spacing:.1em;text-transform:uppercase;font-weight:700;color:#555}}
.prazo b{{font-size:22pt}}
.steps{{display:grid;grid-template-columns:repeat(3,1fr);gap:5mm;margin-bottom:5mm}}
.step{{background:#f4f4f6;border-radius:5mm;padding:4mm;display:flex;gap:3mm;align-items:flex-start}}
.step i{{flex:none;width:9mm;height:9mm;border-radius:50%;background:#111;color:#ffd400;font-style:normal;font-weight:900;font-size:15pt;display:grid;place-items:center}}
.step b{{display:block;font-size:12.5pt;line-height:1.15}}
.step span{{display:block;font-size:10pt;color:#444;margin-top:1mm}}
.qrs{{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-bottom:5mm}}
.qrbox{{border:.6mm solid #ddd;border-radius:6mm;text-align:center;padding:4mm}}
.qr{{width:46mm;height:46mm;margin:0 auto 3mm}}
.qr img{{width:100%;height:100%;display:block}}
.qr.nolink{{border:.5mm dashed #999;display:grid;place-items:center;font-size:14pt;color:#666;font-weight:700}}
.qrbox b{{display:block;font-size:15pt}}
.qrbox span{{font-size:10.5pt;color:#555}}
.info{{font-size:10.5pt;line-height:1.4;display:grid;grid-template-columns:1fr 1fr;gap:6mm}}
.info h3{{margin:0 0 1.5mm;font-size:12pt;text-transform:uppercase;letter-spacing:.06em}}
.info ul{{margin:0;padding-left:5mm}}
.foot{{position:absolute;left:0;right:0;bottom:0;background:#111;color:#fff;padding:5mm 14mm;display:flex;justify-content:space-between;font-size:11pt}}
.foot b{{color:#ffd400}}
</style></head><body>
<div class="top"><span class="tag">TOPSHOP · BLACK FRIDAY 2026</span>
<h1>Bolão: quantos pedidos vão cair?</h1>
<div class="sub">Cravou o número, pagou o Pix, garantiu a vaga. Quem chegar mais perto leva tudo!</div></div>
<div class="main">
<div class="prazo"><small>Palpites e pagamentos até</small><b>26/11 (quinta) às 23:59</b></div>
<div class="steps">{passos_html}</div>
<div class="qrs">
 <div class="qrbox"><div class="qr">{pix_svg}</div><b>Pix · R$ 10,00</b><span>LORSHOP COMERCIO VAREJISTA<br>CNPJ 44.839.391/0001-08</span></div>
 {bloco_site}
</div>
<div class="info">
 <div><h3>Regras</h3><ul><li>Cada palpite é único, sem repetir.</li><li>Vale o horário do pagamento, não o de falar o número.</li><li>Passou do prazo: Pix devolvido.</li></ul></div>
 <div><h3>Apuração</h3><ul><li>Pedidos de 27/11, das 00:01 às 23:59.</li><li>Cancelados até a manhã da apuração não contam.</li><li>Resultado pelo Tiny na quarta, 02/12, às 12:00.</li></ul></div>
</div>
</div>
<div class="foot"><span>De olho: <b>2024 → 5.241</b> pedidos · <b>2025 → 9.187</b> pedidos</span><span>Boa sorte! 🎯</span></div>
</body></html>"""

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page(viewport={"width": 1200, "height": 630})
    pg.set_content(OG)
    pg.screenshot(path=str(RAIZ / "assets" / "og-image.png"))
    for nome, tam in (("favicon-32.png", 32), ("apple-touch-icon.png", 180)):
        q = b.new_page(viewport={"width": tam, "height": tam})
        q.set_content(f'<body style="margin:0">{fav_svg.replace("<svg ", f"<svg width=\"{tam}\" height=\"{tam}\" ")}</body>')
        q.screenshot(path=str(RAIZ / "assets" / nome), omit_background=True)
    pg = b.new_page()
    pg.set_content(CARTAZ)
    pg.pdf(path=str(RAIZ / "cartaz-bolao-black-friday.pdf"), format="A4", print_background=True, prefer_css_page_size=True)
    b.close()
print("ok ->", url, "(QR do site:", "sim" if tem_url else "não, falta a URL", ")")
