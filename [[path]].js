// API da Rota UNEB — Cloudflare Pages Functions + D1 (binding: DB)
const enc = new TextEncoder();
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const rand = n => hex(crypto.getRandomValues(new Uint8Array(n)));
const sha = async t => hex(await crypto.subtle.digest("SHA-256", enc.encode(t)));
const DAY = 864e5, SESSION_DAYS = 30;

async function pbkdf2(pw, salt) {
  const k = await crypto.subtle.importKey("raw", enc.encode(pw), "PBKDF2", false, ["deriveBits"]);
  return hex(await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: enc.encode(salt), iterations: 100000 }, k, 256));
}
const json = (o, status = 200, headers = {}) =>
  new Response(JSON.stringify(o), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...headers } });
const setCookie = (v, age) => `rt=${v}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=${age}`;

async function sessionUser(env, req) {
  const m = (req.headers.get("Cookie") || "").match(/(?:^|;\s*)rt=([a-f0-9]{64})/);
  if (!m) return null;
  return await env.DB.prepare(
    "SELECT u.id, u.username FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires>?"
  ).bind(await sha(m[1]), Date.now()).first();
}
async function loadData(env, uid) {
  const since = new Date(Date.now() - 30 * DAY).toISOString().slice(0, 10);
  const [p, st, lg] = await env.DB.batch([
    env.DB.prepare("SELECT qid,n,c,ease,iv,due FROM progress WHERE user_id=?").bind(uid),
    env.DB.prepare("SELECT xp,streak,last FROM stats WHERE user_id=?").bind(uid),
    env.DB.prepare("SELECT day,count FROM daily_log WHERE user_id=? AND day>=?").bind(uid, since),
  ]);
  const s = {}; p.results.forEach(r => (s[r.qid] = { n: r.n, c: r.c, ease: r.ease, iv: r.iv, due: r.due }));
  const log = {}; lg.results.forEach(r => (log[r.day] = r.count));
  const x = st.results[0] || { xp: 0, streak: 0, last: "" };
  return { s, xp: x.xp, streak: x.streak, last: x.last, log };
}
async function startSession(env, uid) {
  const token = rand(32);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires<?").bind(Date.now()),
    env.DB.prepare("INSERT INTO sessions(token_hash,user_id,expires) VALUES(?,?,?)")
      .bind(await sha(token), uid, Date.now() + SESSION_DAYS * DAY),
  ]);
  return setCookie(token, SESSION_DAYS * 86400);
}
const num = (v, min, max) => Number.isFinite(v) && v >= min && v <= max;

export async function onRequest({ request, env }) {
  if (!env.DB) return json({ error: "Banco D1 não conectado (binding DB)." }, 500);
  const route = new URL(request.url).pathname.replace(/^\/api\//, "").replace(/\/$/, "");
  const post = request.method === "POST";
  let body = {};
  if (post) { try { body = await request.json(); } catch { return json({ error: "Requisição inválida." }, 400); } }

  try {
    if (route === "register" && post) {
      const u = String(body.u || "").toLowerCase(), p = String(body.p || "");
      if (!/^[a-z0-9_.-]{3,30}$/.test(u) || p.length < 6 || p.length > 100)
        return json({ error: "Usuário ou senha em formato inválido." }, 400);
      if (await env.DB.prepare("SELECT 1 FROM users WHERE username=?").bind(u).first())
        return json({ error: "Esse usuário já existe. Escolha outro ou entre." }, 409);
      const salt = rand(16), h = await pbkdf2(p, salt);
      const r = await env.DB.prepare("INSERT INTO users(username,salt,pass_hash,created) VALUES(?,?,?,?)")
        .bind(u, salt, h, Date.now()).run();
      const uid = r.meta.last_row_id;
      return json({ user: u, d: await loadData(env, uid) }, 200, { "Set-Cookie": await startSession(env, uid) });
    }
    if (route === "login" && post) {
      const u = String(body.u || "").toLowerCase(), p = String(body.p || "");
      const row = await env.DB.prepare("SELECT id,salt,pass_hash FROM users WHERE username=?").bind(u).first();
      if (!row || (await pbkdf2(p, row.salt)) !== row.pass_hash)
        return json({ error: "Usuário ou senha incorretos." }, 401);
      return json({ user: u, d: await loadData(env, row.id) }, 200, { "Set-Cookie": await startSession(env, row.id) });
    }
    if (route === "logout" && post) {
      const m = (request.headers.get("Cookie") || "").match(/rt=([a-f0-9]{64})/);
      if (m) await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?").bind(await sha(m[1])).run();
      return json({}, 200, { "Set-Cookie": setCookie("", 0) });
    }

    const me = await sessionUser(env, request);
    if (!me) return json({ error: "Sessão expirada. Entre novamente." }, 401);

    if (route === "me") return json({ user: me.username, d: await loadData(env, me.id) });

    if (route === "sync" && post) {
      const { qid, rec: r, xp, streak, last, day, count } = body;
      if (typeof qid !== "string" || qid.length > 30 || !r || typeof day !== "string" || day.length !== 10 ||
          !num(r.n, 0, 1e6) || !num(r.c, 0, 1e6) || !num(r.ease, 1, 5) || !num(r.iv, 0, 4000) || !num(r.due, 0, 4e12) ||
          !num(xp, 0, 1e9) || !num(streak, 0, 5000) || !num(count, 0, 1e5) || typeof last !== "string" || last.length > 10)
        return json({ error: "Dados inválidos." }, 400);
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO progress(user_id,qid,n,c,ease,iv,due) VALUES(?,?,?,?,?,?,?)
          ON CONFLICT(user_id,qid) DO UPDATE SET n=excluded.n,c=excluded.c,ease=excluded.ease,iv=excluded.iv,due=excluded.due`)
          .bind(me.id, qid, r.n, r.c, r.ease, r.iv, r.due),
        env.DB.prepare(`INSERT INTO stats(user_id,xp,streak,last) VALUES(?,?,?,?)
          ON CONFLICT(user_id) DO UPDATE SET xp=excluded.xp,streak=excluded.streak,last=excluded.last`)
          .bind(me.id, xp, streak, last),
        env.DB.prepare(`INSERT INTO daily_log(user_id,day,count) VALUES(?,?,?)
          ON CONFLICT(user_id,day) DO UPDATE SET count=excluded.count`)
          .bind(me.id, day, count),
      ]);
      return json({ saved: true });
    }
    return json({ error: "Rota não encontrada." }, 404);
  } catch (e) {
    return json({ error: "Erro no servidor. Tente de novo." }, 500);
  }
}
