#!/usr/bin/env python3
"""Gera o Pix "copia e cola" (BR Code estático) e o QR Code do bolão.

Uso:  python3 tools/gerar_pix.py
Requer: pip install segno
Saída: assets/pix-qr.svg  e imprime o código copia-e-cola (cole em data.js > pix.copiaECola)
"""
import segno

CHAVE = "44839391000108"                 # CNPJ, só dígitos
NOME = "LORSHOP COMERCIO VAREJISTA"[:25]  # máx. 25 caracteres
CIDADE = "SAO PAULO"                      # máx. 15 caracteres, sem acento
VALOR = "10.00"


def campo(id_, valor):
    return f"{id_}{len(valor):02d}{valor}"


def crc16(texto):
    crc = 0xFFFF
    for b in texto.encode():
        crc ^= b << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if crc & 0x8000 else (crc << 1)
            crc &= 0xFFFF
    return f"{crc:04X}"


conta = campo("00", "br.gov.bcb.pix") + campo("01", CHAVE)
payload = (
    campo("00", "01")
    + campo("01", "12")
    + campo("26", conta)
    + campo("52", "0000")
    + campo("53", "986")
    + campo("54", VALOR)
    + campo("58", "BR")
    + campo("59", NOME)
    + campo("60", CIDADE)
    + campo("62", campo("05", "***"))
    + "6304"
)
payload += crc16(payload)

segno.make(payload, error="m").save("assets/pix-qr.svg", scale=8, border=2, dark="#111111")
print(payload)
