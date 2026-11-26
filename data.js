// ============================================================
//  ARQUIVO QUE VOCÊ EDITA — Bolão Black Friday Topshop 2026
// ============================================================

window.BOLAO = {
  // Preencha com os dados do seu projeto Supabase (Settings > API).
  // Enquanto estiver vazio, o site funciona em "modo arquivo" (lista abaixo).
  supabase: {
    url: "",     // ex.: "https://abcdxyz.supabase.co"
    anonKey: "", // chave "anon public" / "publishable" (pode ficar pública)
  },

  config: {
    valorPalpite: 10, // R$ por palpite
    // Datas com fuso de São Paulo (-03:00)
    prazoPalpites: "2026-11-26T23:59:00-03:00",
    inicioContagem: "2026-11-27T00:01:00-03:00",
    fimContagem: "2026-11-27T23:59:00-03:00",
    apuracao: "2026-12-02T12:00:00-03:00",
    pix: {
      favorecido: "LORSHOP COMERCIO VAREJISTA",
      chave: "44.839.391/0001-08",
      copiaECola:
        "00020101021226360014br.gov.bcb.pix011444839391000108520400005303986540510.005802BR5925LORSHOP COMERCIO VAREJIST6009SAO PAULO62070503***63045C04",
    },
  },

  // Histórico (só totais de pedidos, para servir de norte)
  historico: [
    { ano: 2024, pedidos: 5241 },
    { ano: 2025, pedidos: 9187 },
  ],

  // Depois da apuração no Tiny, coloque o total de pedidos válidos aqui.
  // Ex.: resultado: 9187   (deixe null enquanto não apurado)
  resultado: null,

  // MODO ARQUIVO (só usado se o Supabase acima estiver vazio).
  // Um item por palpite. "nome" = primeiro nome + inicial do sobrenome (ex.: "Lucas O.")
  // para NÃO expor nome completo no site público.
  // "pago": true quando o Pix cair.  "pagoEm": horário do Pix (desempata números/empates).
  palpites: [
    // { nome: "Lucas O.", palpite: 8100, pago: true, pagoEm: "2026-11-26T09:15:00-03:00" },
  ],
};
