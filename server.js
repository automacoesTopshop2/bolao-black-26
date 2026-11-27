// Bolão Black Friday Topshop 2026 — servidor (Express + Postgres)
// Serve o site, recebe palpites e tem a API do admin.
const express = require("express");
const crypto = require("crypto");
const path = require("path");
const { Pool } = require("pg");

const PORT = process.env.PORT || 3000;
const DATABASE_URL = process.env.DATABASE_URL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
const PRAZO_INICIAL = process.env.PRAZO_INICIAL || "2026-11-26T23:59:00-03:00";

if (!DATABASE_URL) { console.error("Falta a variável DATABASE_URL."); process.exit(1); }
if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 6) {
  console.error("Defina ADMIN_PASSWORD com pelo menos 6 caracteres."); process.exit(1);
}
const SECRET = process.env.SESSION_SECRET ||
  crypto.createHash("sha256").update("bolao:" + ADMIN_PASSWORD).digest("hex");

const pool = new Pool({
  connectionString: DATABASE_URL,
  max: Number(process.env.PGPOOL_MAX) || 5,
  ssl: /rlwy\.net|railway\.app/.test(DATABASE_URL) && !/railway\.internal/.test(DATABASE_URL)
    ? { rejectUnauthorized: false } : undefined,
});
const q = (text, params) => pool.query(text, params);

// ------------------------------------------------------------ banco
async function iniciarBanco() {
  await q(`create table if not exists config (
    id int primary key default 1 check (id = 1),
    prazo timestamptz not null,
    resultado int)`);
  await q("insert into config (id, prazo) values (1, $1) on conflict do nothing", [PRAZO_INICIAL]);
  await q(`create table if not exists palpites (
    id uuid primary key default gen_random_uuid(),
    nome text not null check (char_length(nome) between 1 and 40),
    nome_informado text not null check (char_length(nome_informado) between 2 and 80),
    palpite int not null check (palpite between 0 and 999999),
    status text not null default 'pendente' check (status in ('pendente','aprovado','recusado')),
    pago_em timestamptz,
    criado_em timestamptz not null default now())`);
  // só um palpite aprovado por número
  await q(`create unique index if not exists palpites_um_aprovado_por_numero
           on palpites (palpite) where status = 'aprovado'`);
}

// "lucas de oliveira rosa" -> "Lucas R."
function nomeCurto(nome) {
  const p = String(nome).trim().replace(/\s+/g, " ").split(" ");
  let c = p[0].charAt(0).toUpperCase() + p[0].slice(1).toLowerCase();
  if (p.length > 1) c += " " + p[p.length - 1].charAt(0).toUpperCase() + ".";
  return c;
}
const limparNome = n => String(n == null ? "" : n).trim().replace(/\s+/g, " ");

// ------------------------------------------------------------ segurança
function assinar(exp) {
  return crypto.createHmac("sha256", SECRET).update(String(exp)).digest("base64url");
}
function novoToken() { const exp = Date.now() + 12 * 3600 * 1000; return exp + "." + assinar(exp); }
function tokenValido(t) {
  if (!t || typeof t !== "string") return false;
  const [exp, sig] = t.split(".");
  if (!exp || !sig || !(Number(exp) > Date.now())) return false;
  const a = Buffer.from(sig), b = Buffer.from(assinar(exp));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function senhaCorreta(s) {
  const h = x => crypto.createHash("sha256").update(String(x)).digest();
  return crypto.timingSafeEqual(h(s), h(ADMIN_PASSWORD));
}
function limite(max, janelaMs) {
  const hits = new Map();
  setInterval(() => hits.clear(), 15 * 60 * 1000).unref();
  return (req, res, next) => {
    const agora = Date.now();
    const arr = (hits.get(req.ip) || []).filter(t => agora - t < janelaMs);
    if (arr.length >= max) return res.status(429).json({ ok: false, erro: "muitas_tentativas" });
    arr.push(agora); hits.set(req.ip, arr); next();
  };
}
function exigeAdmin(req, res, next) {
  const m = /^Bearer (.+)$/.exec(req.headers.authorization || "");
  if (m && tokenValido(m[1])) return next();
  res.status(401).json({ erro: "nao_autorizado" });
}
const rota = fn => (req, res) => fn(req, res).catch(e => {
  console.error(e); res.status(500).json({ ok: false, erro: "erro_interno" });
});
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// ------------------------------------------------------------ app
const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set("X-Content-Type-Options", "nosniff");
  res.set("Referrer-Policy", "same-origin");
  next();
});
app.use(express.json({ limit: "10kb" }));

// ---- público
app.get("/api/public", rota(async (req, res) => {
  const c = (await q("select prazo, resultado from config where id = 1")).rows[0];
  const p = (await q(`select nome, palpite, status, pago_em, criado_em from palpites
                      where status in ('pendente','aprovado') order by criado_em`)).rows;
  res.set("Cache-Control", "no-store");
  res.json({ prazo: c.prazo, resultado: c.resultado, palpites: p });
}));

app.post("/api/palpites", limite(20, 10 * 60 * 1000), rota(async (req, res) => {
  const erro = e => res.json({ ok: false, erro: e });
  const nome = limparNome(req.body && req.body.nome);
  const num = Number(req.body && req.body.palpite);

  const prazo = (await q("select prazo from config where id = 1")).rows[0].prazo;
  if (new Date() > new Date(prazo)) return erro("prazo_encerrado");
  if (nome.length < 2 || nome.length > 80) return erro("nome_invalido");
  if (!Number.isInteger(num) || num < 1 || num > 999999) return erro("palpite_invalido");

  if ((await q("select 1 from palpites where palpite = $1 and status = 'aprovado'", [num])).rowCount)
    return erro("numero_ocupado");
  if ((await q(`select 1 from palpites where palpite = $1 and status = 'pendente'
                and lower(nome_informado) = lower($2)`, [num, nome])).rowCount)
    return erro("ja_enviado");
  const pend = await q(`select count(*)::int c from palpites where status = 'pendente'
                        and lower(nome_informado) = lower($1)`, [nome]);
  if (pend.rows[0].c >= 10) return erro("muitos_pendentes");

  const curto = nomeCurto(nome);
  await q("insert into palpites (nome, nome_informado, palpite) values ($1, $2, $3)", [curto, nome, num]);
  res.json({ ok: true, nome: curto });
}));

// ---- admin
app.post("/api/admin/login", limite(8, 10 * 60 * 1000), rota(async (req, res) => {
  if (!senhaCorreta(req.body && req.body.senha)) return res.status(401).json({ erro: "senha_incorreta" });
  res.json({ token: novoToken() });
}));

app.get("/api/admin/palpites", exigeAdmin, rota(async (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json((await q("select * from palpites order by criado_em")).rows);
}));

app.post("/api/admin/palpites", exigeAdmin, rota(async (req, res) => {
  const nome = limparNome(req.body.nome_informado), num = Number(req.body.palpite);
  const pago = new Date(req.body.pago_em);
  if (nome.length < 2 || nome.length > 80 || !Number.isInteger(num) || num < 1 || num > 999999 || isNaN(pago))
    return res.status(400).json({ erro: "dados_invalidos" });
  const client = await pool.connect();
  try {
    await client.query("begin");
    const r = await client.query(`insert into palpites (nome, nome_informado, palpite, status, pago_em)
      values ($1, $2, $3, 'aprovado', $4) returning *`, [nomeCurto(nome), nome, num, pago.toISOString()]);
    await client.query(`update palpites set status = 'recusado'
      where palpite = $1 and id <> $2 and status = 'pendente'`, [num, r.rows[0].id]);
    await client.query("commit");
    res.status(201).json(r.rows[0]);
  } catch (e) {
    await client.query("rollback");
    if (e.code === "23505") return res.status(409).json({ erro: "numero_ja_aprovado" });
    throw e;
  } finally { client.release(); }
}));

app.patch("/api/admin/palpites/:id", exigeAdmin, rota(async (req, res) => {
  const { id } = req.params, status = req.body.status;
  if (!UUID.test(id) || !["pendente", "aprovado", "recusado"].includes(status))
    return res.status(400).json({ erro: "dados_invalidos" });
  let pago = null;
  if (status === "aprovado") {
    pago = new Date(req.body.pago_em);
    if (isNaN(pago)) return res.status(400).json({ erro: "horario_invalido" });
  }
  const client = await pool.connect();
  try {
    await client.query("begin");
    const r = await client.query("update palpites set status = $2, pago_em = $3 where id = $1 returning *",
      [id, status, pago && pago.toISOString()]);
    if (!r.rowCount) { await client.query("rollback"); return res.status(404).json({ erro: "nao_encontrado" }); }
    if (status === "aprovado") {
      await client.query(`update palpites set status = 'recusado'
        where palpite = $1 and id <> $2 and status = 'pendente'`, [r.rows[0].palpite, id]);
    }
    await client.query("commit");
    res.json(r.rows[0]);
  } catch (e) {
    await client.query("rollback");
    if (e.code === "23505") return res.status(409).json({ erro: "numero_ja_aprovado" });
    throw e;
  } finally { client.release(); }
}));

app.delete("/api/admin/palpites/:id", exigeAdmin, rota(async (req, res) => {
  if (!UUID.test(req.params.id)) return res.status(400).json({ erro: "dados_invalidos" });
  await q("delete from palpites where id = $1", [req.params.id]);
  res.json({ ok: true });
}));

app.get("/api/admin/config", exigeAdmin, rota(async (req, res) => {
  res.json((await q("select prazo, resultado from config where id = 1")).rows[0]);
}));

app.patch("/api/admin/config", exigeAdmin, rota(async (req, res) => {
  if ("prazo" in req.body) {
    const d = new Date(req.body.prazo);
    if (isNaN(d)) return res.status(400).json({ erro: "prazo_invalido" });
    await q("update config set prazo = $1 where id = 1", [d.toISOString()]);
  }
  if ("resultado" in req.body) {
    const r = req.body.resultado;
    if (r !== null && !(Number.isInteger(r) && r >= 0)) return res.status(400).json({ erro: "resultado_invalido" });
    await q("update config set resultado = $1 where id = 1", [r]);
  }
  res.json((await q("select prazo, resultado from config where id = 1")).rows[0]);
}));

app.use("/api", (req, res) => res.status(404).json({ erro: "nao_encontrado" }));

// ---- arquivos do site (lista fixa: server.js, package.json etc. NÃO são servidos)
const raiz = __dirname;
["index.html", "admin.html", "api.js", "data.js", "cartaz-bolao-black-friday.pdf"].forEach(f =>
  app.get("/" + f, (req, res) => res.sendFile(path.join(raiz, f))));
app.get("/", (req, res) => res.sendFile(path.join(raiz, "index.html")));
app.use("/assets", express.static(path.join(raiz, "assets"), { maxAge: "1h" }));
app.use((req, res) => res.status(404).send("Não encontrado"));

if (require.main === module) {
  iniciarBanco()
    .then(() => app.listen(PORT, () => console.log("Bolão no ar na porta " + PORT)))
    .catch(e => { console.error("Falha ao iniciar o banco:", e.message); process.exit(1); });
}
module.exports = { app, iniciarBanco, pool };
