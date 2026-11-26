// Cliente mínimo para o Supabase (só fetch, sem bibliotecas).
(function () {
  const SB = (window.BOLAO && window.BOLAO.supabase) || {};
  const configured = !!(SB.url && SB.anonKey);

  async function call(method, path, body, token) {
    const headers = { apikey: SB.anonKey, "Content-Type": "application/json", Prefer: "return=representation" };
    if (token) headers.Authorization = "Bearer " + token;
    const r = await fetch(SB.url.replace(/\/$/, "") + path, {
      method, headers, body: body === undefined ? undefined : JSON.stringify(body),
    });
    const txt = await r.text();
    let data = null;
    try { data = txt ? JSON.parse(txt) : null; } catch (e) {}
    if (!r.ok) {
      const err = new Error((data && (data.message || data.msg || data.error_description)) || "HTTP " + r.status);
      err.status = r.status; err.code = data && data.code;
      throw err;
    }
    return data;
  }

  // "lucas de oliveira rosa" -> "Lucas R."  (mesma regra do banco)
  function nomeCurto(nome) {
    const p = String(nome).trim().replace(/\s+/g, " ").split(" ");
    let c = p[0].charAt(0).toUpperCase() + p[0].slice(1).toLowerCase();
    if (p.length > 1) c += " " + p[p.length - 1].charAt(0).toUpperCase() + ".";
    return c;
  }

  window.BolaoAPI = { configured, call, nomeCurto };
})();
