// Cliente da API do bolão (mesmo endereço do site).
(function () {
  async function call(method, path, body, token) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = "Bearer " + token;
    const r = await fetch(path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
    const txt = await r.text();
    let data = null;
    try { data = txt ? JSON.parse(txt) : null; } catch (e) { throw Object.assign(new Error("resposta inválida"), { status: r.status }); }
    if (!r.ok) throw Object.assign(new Error((data && data.erro) || "HTTP " + r.status), { status: r.status, code: data && data.erro });
    return data;
  }
  window.BolaoAPI = { call };
})();
