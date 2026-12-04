// Rota UNEB — Cloudflare Pages Functions + D1
// Local: functions/api/[[path]].js
// Requer: binding D1 chamado DB. O banco de questões é importado do arquivo raiz.

import QUESTIONS from "../../questoes.json";
import HISTORICAL from "../../historico_questoes.json";
import VIDEO_CATALOG from "../../catalogo_videoaulas.json";

const DAY = 86400000;
const SESSION_DAYS = 30;
const PBKDF2_ITERATIONS = 100000;
const encoder = new TextEncoder();

const hex = (buffer) =>
  [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, "0")).join("");

const randomHex = (bytes) => hex(crypto.getRandomValues(new Uint8Array(bytes)));

const sha256 = async (value) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));

async function passwordHash(password, salt, iterations = PBKDF2_ITERATIONS) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveBits"]
  );

  const result = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: encoder.encode(salt), iterations },
    key,
    256
  );

  return hex(result);
}

function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}

function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store, no-cache, must-revalidate",
      "Pragma": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "same-origin",
      "X-Frame-Options": "DENY",
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-DNS-Prefetch-Control": "off",
      "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
      ...extraHeaders
    }
  });
}

function cookie(token, maxAge) {
  return `rt=${token}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=${maxAge}`;
}

function clearCookie() {
  return cookie("", 0);
}

function getCookie(request, name) {
  const raw = request.headers.get("Cookie") || "";
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = raw.match(new RegExp(`(?:^|;\\s*)${escaped}=([a-f0-9]{64})(?:;|$)`));
  return match ? match[1] : null;
}

function localDay(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bahia",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function previousDay(day) {
  const [year, month, date] = day.split("-").map(Number);
  const d = new Date(Date.UTC(year, month - 1, date) - DAY);
  return d.toISOString().slice(0, 10);
}

function validUsername(value) {
  return typeof value === "string" && /^[a-z0-9_.-]{3,30}$/.test(value);
}

function validPassword(value) {
  return typeof value === "string" && value.length >= 10 && value.length <= 128;
}

async function readBody(request) {
  const declared = Number(request.headers.get("Content-Length") || 0);
  if (declared > 8192) throw new Error("BODY_TOO_LARGE");

  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().includes("application/json")) throw new Error("BAD_CONTENT_TYPE");

  const text = await request.text();
  if (text.length > 8192) throw new Error("BODY_TOO_LARGE");

  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new Error("BAD_JSON");
  }
}

function sameOrigin(request) {
  const origin = request.headers.get("Origin");
  if (!origin) return false;
  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}

async function rateLimit(env, request, route, limit, windowMs) {
  const ip = request.headers.get("CF-Connecting-IP") || "unknown";
  const secret = env.RATE_LIMIT_SECRET || "rota-uneb-rate-limit-v1";
  const key = await sha256(`${secret}|${ip}|${route}`);
  const now = Date.now();
  const windowStart = now - windowMs;

  await env.DB.prepare(`
    INSERT INTO auth_rate_limits(bucket, hits, window_start)
    VALUES(?, 1, ?)
    ON CONFLICT(bucket) DO UPDATE SET
      hits = CASE
        WHEN auth_rate_limits.window_start <= ? THEN 1
        ELSE auth_rate_limits.hits + 1
      END,
      window_start = CASE
        WHEN auth_rate_limits.window_start <= ? THEN excluded.window_start
        ELSE auth_rate_limits.window_start
      END
  `).bind(key, now, windowStart, windowStart).run();

  const row = await env.DB.prepare(
    "SELECT hits, window_start FROM auth_rate_limits WHERE bucket=?"
  ).bind(key).first();

  return {
    allowed: !!row && row.hits <= limit,
    retryAfter: row ? Math.max(1, Math.ceil((row.window_start + windowMs - now) / 1000)) : 60
  };
}

async function getSessionUser(env, request) {
  const token = getCookie(request, "rt");
  if (!token) return null;

  return await env.DB.prepare(`
    SELECT u.id, u.username
    FROM sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ? AND s.expires > ?
  `).bind(await sha256(token), Date.now()).first();
}

async function loadData(env, userId) {
  const today = localDay();
  const sinceDate = new Date(Date.now() - 30 * DAY);
  const since = localDay(sinceDate);

  const [progress, stats, daily, timing] = await env.DB.batch([
    env.DB.prepare(
      "SELECT qid,n,c,ease,iv,due FROM progress WHERE user_id=?"
    ).bind(userId),
    env.DB.prepare(
      "SELECT xp,streak,last FROM stats WHERE user_id=?"
    ).bind(userId),
    env.DB.prepare(
      "SELECT day,count FROM daily_log WHERE user_id=? AND day>=? ORDER BY day"
    ).bind(userId, since),
    env.DB.prepare(
      "SELECT qid,COUNT(*) AS attempts,SUM(elapsed_ms) AS total_ms FROM answer_history WHERE user_id=? GROUP BY qid"
    ).bind(userId)
  ]);

  const s = {};
  for (const row of progress.results || []) {
    s[row.qid] = {
      n: row.n,
      c: row.c,
      ease: row.ease,
      iv: row.iv,
      due: row.due
    };
  }

  const log = {};
  for (const row of daily.results || []) log[row.day] = row.count;

  const timeByQuestion = {};
  for (const row of timing.results || []) {
    timeByQuestion[row.qid] = {
      attempts: Number(row.attempts) || 0,
      totalMs: Number(row.total_ms) || 0
    };
  }

  const summary = (stats.results || [])[0] || { xp: 0, streak: 0, last: "" };
  return {
    s,
    timing: timeByQuestion,
    xp: summary.xp,
    streak: summary.streak,
    last: summary.last,
    log,
    today
  };
}

async function createSession(env, userId, credentials = null) {
  const token = randomHex(32);
  const now = Date.now();

  const insert=credentials
    ?env.DB.prepare(`
      INSERT INTO sessions(token_hash,user_id,expires)
      SELECT ?,id,? FROM users WHERE id=? AND salt=? AND pass_hash=?
    `).bind(await sha256(token),now+SESSION_DAYS*DAY,userId,credentials.salt,credentials.pass_hash)
    :env.DB.prepare(`
      INSERT INTO sessions(token_hash,user_id,expires)
      VALUES(?,?,?)
    `).bind(await sha256(token), userId, now + SESSION_DAYS * DAY);
  const [,created]=await env.DB.batch([
    env.DB.prepare("DELETE FROM sessions WHERE expires < ?").bind(now),
    insert,
    env.DB.prepare(`
      DELETE FROM sessions
      WHERE user_id = ?
        AND token_hash NOT IN (
          SELECT token_hash FROM sessions
          WHERE user_id = ?
          ORDER BY expires DESC
          LIMIT 5
        )
    `).bind(userId, userId)
  ]);

  if(created.meta.changes!==1)return null;
  return cookie(token, SESSION_DAYS * 86400);
}

function questionById(id) {
  if (typeof id !== "string" || id.length < 1 || id.length > 40) return null;
  return QUESTIONS.find((question) => question && question.id === id) || null;
}

function validateQuestionBank() {
  if (!Array.isArray(QUESTIONS)) throw new Error("Banco de questões indisponível.");
  const ids = new Set();

  for (const q of QUESTIONS) {
    if (
      !q ||
      typeof q.id !== "string" ||
      ids.has(q.id) ||
      !Array.isArray(q.o) ||
      q.o.length < 2 ||
      !Number.isInteger(q.a) ||
      q.a < 0 ||
      q.a >= q.o.length
    ) {
      throw new Error("Banco de questões inválido.");
    }
    ids.add(q.id);
  }
}

async function handleRegister(env, request, body) {
  const username = String(body.u || "").trim().toLowerCase();
  const password = body.p;

  if (!validUsername(username) || !validPassword(password)) {
    return json({
      error: "Usuário inválido ou senha fora do padrão. Use 3–30 caracteres no usuário e senha de 10–128 caracteres."
    }, 400);
  }

  const limit = await rateLimit(env, request, "register", 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return json({ error: "Muitas tentativas de cadastro. Tente novamente mais tarde." }, 429, {
      "Retry-After": String(limit.retryAfter)
    });
  }

  const salt = randomHex(16);
  const hash = await passwordHash(password, salt, PBKDF2_ITERATIONS);

  try {
    const result = await env.DB.prepare(`
      INSERT INTO users(username,salt,pass_hash,created)
      VALUES(?,?,?,?)
    `).bind(username, salt, hash, Date.now()).run();

    const userId = result.meta.last_row_id;
    const sessionCookie = await createSession(env, userId);
    return json(
      { user: username, d: await loadData(env, userId) },
      200,
      { "Set-Cookie": sessionCookie }
    );
  } catch (error) {
    const message = String(error && error.message || "");
    if (/unique|constraint/i.test(message)) {
      return json({ error: "Esse usuário já existe. Escolha outro ou entre." }, 409);
    }
    throw error;
  }
}

async function handleLogin(env, request, body) {
  const username = String(body.u || "").trim().toLowerCase();
  const password = typeof body.p === "string" ? body.p : "";

  if (!validUsername(username) || password.length < 1 || password.length > 128) {
    return json({ error: "Usuário ou senha incorretos." }, 401);
  }

  const limit = await rateLimit(env, request, "login", 10, 15 * 60 * 1000);
  if (!limit.allowed) {
    return json({ error: "Muitas tentativas de acesso. Aguarde antes de tentar novamente." }, 429, {
      "Retry-After": String(limit.retryAfter)
    });
  }

  const user = await env.DB.prepare(
    "SELECT id,username,salt,pass_hash FROM users WHERE username=?"
  ).bind(username).first();

  if (!user) {
    await passwordHash(password, "rota-uneb-dummy-salt", PBKDF2_ITERATIONS);
    return json({ error: "Usuário ou senha incorretos." }, 401);
  }

  // O WebCrypto do Cloudflare Workers limita PBKDF2 a 100 mil iterações.
  const hash = await passwordHash(password, user.salt, PBKDF2_ITERATIONS);
  if (!safeEqual(hash, user.pass_hash)) {
    return json({ error: "Usuário ou senha incorretos." }, 401);
  }

  const sessionCookie = await createSession(env, user.id, user);
  if(!sessionCookie)return json({error:"A senha foi alterada. Entre novamente."},401);
  return json(
    { user: user.username, d: await loadData(env, user.id) },
    200,
    { "Set-Cookie": sessionCookie }
  );
}

async function handleAnswer(env, user, body) {
  // The authenticated cookie remains the only source of account identity.
  // This value is a guard against stale tabs, never authorization.
  if (body.expectedUser !== user.username) {
    return json({ code: "ACCOUNT_MISMATCH", error: "A sessão mudou. Recarregue a página e entre na conta correta para sincronizar." }, 409);
  }
  const question = questionById(body.qid);
  const selected = body.selected;
  const elapsedMs = body.elapsedMs;
  const attemptId = body.attemptId;
  const mode = ["study", "review", "sim"].includes(body.mode) ? body.mode : "study";

  if (
    !question ||
    !Number.isInteger(selected) ||
    selected < 0 ||
    selected >= question.o.length ||
    !Number.isInteger(elapsedMs) ||
    elapsedMs < 0 ||
    elapsedMs > 3600000 ||
    typeof attemptId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(attemptId)
  ) {
    return json({ code: "INVALID_ANSWER", error: "Resposta inválida. Atualize a página e tente novamente." }, 400);
  }

  const prior = await env.DB.prepare(
    "SELECT attempt_id FROM answer_history WHERE attempt_id=? AND user_id=?"
  ).bind(attemptId, user.id).first();

  if (prior) {
    return json({ saved: true, user: user.username, duplicate: true, d: await loadData(env, user.id) });
  }

  // Legacy pending answers have no revision; keep their existing compatibility.
  // New submissions must match the exact version presented to the student.
  if (body.questionRevision !== undefined && body.questionRevision !== question.revision) {
    return json({ code: "QUESTION_REVISION_MISMATCH", error: "A versão da questão mudou. A resposta foi preservada para revisão." }, 409);
  }
  const now = Date.now();
  const day = localDay(new Date(now));
  const yesterday = previousDay(day);
  const correct = selected === question.a ? 1 : 0;

  // Seed a first attempt. On conflict, SQLite computes the next review
  // from the current row within the same transaction as the answer.
  const interval = correct ? 1 : 0;
  const ease = correct ? 2.4 : 2.1;
  const due = correct ? now + DAY : now + 10 * 60 * 1000;
  const xp = correct ? 10 : 2;

  try {
    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO answer_history(
          attempt_id,user_id,qid,selected,correct,elapsed_ms,created,mode
        ) VALUES(?,?,?,?,?,?,?,?)
      `).bind(attemptId, user.id, question.id, selected, correct, elapsedMs, now, mode),

      env.DB.prepare(`
        INSERT INTO progress(user_id,qid,n,c,ease,iv,due)
        VALUES(?,?,1,?,?,?,?)
        ON CONFLICT(user_id,qid) DO UPDATE SET
          n=progress.n+1,
          c=progress.c+excluded.c,
          ease=CASE WHEN excluded.c=1 THEN MIN(3,progress.ease+0.1)
                    ELSE MAX(1.3,progress.ease-0.2) END,
          iv=CASE WHEN excluded.c=1 THEN MAX(1,CAST(ROUND(progress.iv*progress.ease) AS INTEGER))
                  ELSE 0 END,
          due=CASE WHEN excluded.c=1 THEN excluded.due+
                    (MAX(1,CAST(ROUND(progress.iv*progress.ease) AS INTEGER))-1)*86400000
                   ELSE excluded.due END
      `).bind(user.id, question.id, correct, ease, interval, due),

      env.DB.prepare(`
        INSERT INTO stats(user_id,xp,streak,last)
        VALUES(?,?,1,?)
        ON CONFLICT(user_id) DO UPDATE SET
          xp=stats.xp+excluded.xp,
          streak=CASE
            WHEN stats.last=excluded.last THEN stats.streak
            WHEN stats.last=? THEN stats.streak+1
            WHEN stats.last<excluded.last THEN 1
            ELSE stats.streak
          END,
          last=CASE
            WHEN stats.last<excluded.last THEN excluded.last
            ELSE stats.last
          END
      `).bind(user.id, xp, day, yesterday),

      env.DB.prepare(`
        INSERT INTO daily_log(user_id,day,count)
        VALUES(?,?,1)
        ON CONFLICT(user_id,day) DO UPDATE SET count=daily_log.count+1
      `).bind(user.id, day)
    ]);
  } catch (error) {
    // Uma repetição do mesmo attemptId não deve pontuar duas vezes.
    const duplicate = await env.DB.prepare(
      "SELECT attempt_id FROM answer_history WHERE attempt_id=? AND user_id=?"
    ).bind(attemptId, user.id).first();

    if (!duplicate) throw error;
    return json({ saved: true, user: user.username, duplicate: true, d: await loadData(env, user.id) });
  }

  return json({ saved: true, user: user.username, correct: !!correct, gainedXp: xp, d: await loadData(env, user.id) });
}

function officialQuestion(paperId,number) {
  if(typeof paperId!=="string"||!Number.isInteger(number)||number<1||number>45)return null;
  const sources=[...HISTORICAL.editions,...(HISTORICAL.pendingSources||[])];
  const paper=sources.find(p=>"uneb-"+(p.year===2022?"2022-2":p.year)+":day"+p.day===paperId);
  return paper?.questions?.find(q=>q.number===number)||null;
}

async function loadOfficialFields(env,user) {
  const {results}=await env.DB.prepare(
    "SELECT paper_id,question_number,field,value,version FROM official_exam_fields WHERE user_id=? ORDER BY paper_id,question_number,field"
  ).bind(user.id).all();
  return json({user:user.username,fields:results});
}

async function saveOfficialField(env,user,body) {
  if(body.expectedUser!==user.username)return json({code:"ACCOUNT_MISMATCH",error:"A sessão mudou. Recarregue a página."},409);
  const {paperId,number,field,value,expectedVersion}=body;
  const q=officialQuestion(paperId,number);
  if(!q||q.status==="anulada"||!["answer","key"].includes(field)||!["","A","B","C","D","E"].includes(value)||!Number.isSafeInteger(expectedVersion)||expectedVersion<0||(field==="key"&&/^[A-E]$/.test(q.officialAnswer||""))) {
    return json({code:"INVALID_OFFICIAL_FIELD",error:"Resposta ou campo do caderno inválido."},400);
  }
  const now=Date.now();
  if(expectedVersion===0) {
    await env.DB.prepare(`
      INSERT INTO official_exam_fields(user_id,paper_id,question_number,field,value,version,updated)
      VALUES(?,?,?,?,?,1,?) ON CONFLICT(user_id,paper_id,question_number,field) DO NOTHING
    `).bind(user.id,paperId,number,field,value,now).run();
  }else{
    await env.DB.prepare(`
      UPDATE official_exam_fields SET value=?,version=version+1,updated=?
      WHERE user_id=? AND paper_id=? AND question_number=? AND field=? AND version=? AND value<>?
    `).bind(value,now,user.id,paperId,number,field,expectedVersion,value).run();
  }
  const current=await env.DB.prepare(
    "SELECT paper_id,question_number,field,value,version FROM official_exam_fields WHERE user_id=? AND paper_id=? AND question_number=? AND field=?"
  ).bind(user.id,paperId,number,field).first();
  // A retry of a previously accepted value is safe; a different remote value is a conflict.
  if(!current||current.value!==value)return json({code:"OFFICIAL_CONFLICT",user:user.username,current:current||null},409);
  return json({saved:true,user:user.username,current});
}

function allowedVideoId(id) {
  if(typeof id!=="string"||!/^[A-Za-z0-9_-]{11}$/.test(id))return false;
  return [...VIDEO_CATALOG.topics,...(VIDEO_CATALOG.literaryReading?.works??[])].some(t=>t.videos.some(v=>v.youtubeId===id&&v.status==="verified"&&v.free===true));
}
async function loadVideoProgress(env,user) {
  const {results}=await env.DB.prepare("SELECT youtube_id AS youtubeId,completed,version FROM video_progress WHERE user_id=? ORDER BY youtube_id").bind(user.id).all();
  return json({user:user.username,fields:results.map(r=>({...r,completed:r.completed===1}))});
}
async function saveVideoProgress(env,user,body) {
  if(body.expectedUser!==user.username)return json({code:"ACCOUNT_MISMATCH",error:"A sessão mudou. Recarregue a página."},409);
  const {youtubeId,completed,expectedVersion}=body;
  if(!allowedVideoId(youtubeId)||typeof completed!=="boolean"||!Number.isSafeInteger(expectedVersion)||expectedVersion<0)return json({code:"INVALID_VIDEO_PROGRESS",error:"Progresso audiovisual inválido."},400);
  const value=completed?1:0,now=Date.now();
  if(expectedVersion===0){
    await env.DB.prepare("INSERT INTO video_progress(user_id,youtube_id,completed,version,updated) VALUES(?,?,?,1,?) ON CONFLICT(user_id,youtube_id) DO NOTHING").bind(user.id,youtubeId,value,now).run();
  }else{
    await env.DB.prepare("UPDATE video_progress SET completed=?,version=version+1,updated=? WHERE user_id=? AND youtube_id=? AND version=? AND completed<>?").bind(value,now,user.id,youtubeId,expectedVersion,value).run();
  }
  const row=await env.DB.prepare("SELECT youtube_id AS youtubeId,completed,version FROM video_progress WHERE user_id=? AND youtube_id=?").bind(user.id,youtubeId).first();
  const current=row?{...row,completed:row.completed===1}:null;
  if(!current||current.completed!==completed)return json({code:"VIDEO_PROGRESS_CONFLICT",user:user.username,current},409);
  return json({saved:true,user:user.username,current});
}

async function getAccountProfile(env,user) {
  return await env.DB.prepare(
    "SELECT display_name AS name,study_goal AS goal,version FROM account_profiles WHERE user_id=?"
  ).bind(user.id).first() || {name:"",goal:"",version:0};
}
async function saveAccountProfile(env,user,body) {
  if(body.expectedUser!==user.username)return json({code:"ACCOUNT_MISMATCH",error:"A sessão mudou. Entre novamente na conta correta."},409);
  if(typeof body.name!=="string"||typeof body.goal!=="string"||body.name.length>60||body.goal.length>80||!Number.isSafeInteger(body.expectedVersion)||body.expectedVersion<0){
    return json({code:"INVALID_PROFILE",error:"Dados de perfil inválidos."},400);
  }
  const name=body.name.trim(),goal=body.goal.trim(),now=Date.now();
  if(body.expectedVersion===0){
    await env.DB.prepare(`
      INSERT INTO account_profiles(user_id,display_name,study_goal,version,updated)
      VALUES(?,?,?,1,?) ON CONFLICT(user_id) DO NOTHING
    `).bind(user.id,name,goal,now).run();
  }else{
    await env.DB.prepare(`
      UPDATE account_profiles SET display_name=?,study_goal=?,version=version+1,updated=?
      WHERE user_id=? AND version=? AND (display_name<>? OR study_goal<>?)
    `).bind(name,goal,now,user.id,body.expectedVersion,name,goal).run();
  }
  const profile=await getAccountProfile(env,user);
  if(profile.name!==name||profile.goal!==goal)return json({code:"PROFILE_CONFLICT",user:user.username,profile,error:"O perfil na nuvem mudou. Consulte a versão atual antes de salvar."},409);
  return json({saved:true,user:user.username,profile});
}

async function changeAccountPassword(env,request,user,body) {
  if(body.expectedUser!==user.username)return json({code:"ACCOUNT_MISMATCH",error:"A sessão mudou. Entre novamente."},409);
  if(typeof body.currentPassword!=="string"||body.currentPassword.length<1||body.currentPassword.length>128||!validPassword(body.newPassword)||body.currentPassword===body.newPassword)return json({error:"Informe a senha atual e uma senha nova diferente, de 10 a 128 caracteres."},400);
  const limit=await rateLimit(env,request,"password-change-"+user.id,5,15*60*1000);
  if(!limit.allowed)return json({error:"Muitas tentativas. Tente novamente mais tarde."},429,{"Retry-After":String(limit.retryAfter)});
  const old=await env.DB.prepare("SELECT salt,pass_hash FROM users WHERE id=?").bind(user.id).first();
  if(!old||!safeEqual(await passwordHash(body.currentPassword,old.salt),old.pass_hash))return json({error:"Senha atual incorreta."},403);
  const token=getCookie(request,"rt");
  if(!token)return json({error:"Sessão expirada."},401);
  const salt=randomHex(16),hash=await passwordHash(body.newPassword,salt),now=Date.now();
  const [changed]=await env.DB.batch([
    env.DB.prepare(`
      UPDATE users SET salt=?,pass_hash=? WHERE id=? AND salt=? AND pass_hash=?
      AND EXISTS(SELECT 1 FROM sessions WHERE user_id=? AND token_hash=? AND expires>?)
    `).bind(salt,hash,user.id,old.salt,old.pass_hash,user.id,await sha256(token),now),
    env.DB.prepare(`
      DELETE FROM sessions WHERE user_id=?
      AND EXISTS(SELECT 1 FROM users WHERE id=? AND salt=? AND pass_hash=?)
    `).bind(user.id,user.id,salt,hash)
  ]);
  if(changed.meta.changes!==1)return json({error:"A sessão ou senha mudou. Entre novamente e tente outra vez."},409);
  return json({changed:true,user:user.username},200,{"Set-Cookie":clearCookie()});
}
async function accountSessionSummary(env,request,user) {
  const token=getCookie(request,"rt");
  if(!token)return json({error:"Sessão expirada."},401);
  const {results}=await env.DB.prepare("SELECT token_hash,expires FROM sessions WHERE user_id=? AND expires>? ORDER BY expires DESC").bind(user.id,Date.now()).all();
  const current=await sha256(token);
  return json({user:user.username,sessions:results.map(row=>({current:row.token_hash===current,expires:row.expires}))});
}
async function revokeOtherSessions(env,request,user,body) {
  if(body.expectedUser!==user.username)return json({code:"ACCOUNT_MISMATCH",error:"A sessão mudou. Entre novamente."},409);
  const token=getCookie(request,"rt");
  if(!token)return json({error:"Sessão expirada."},401);
  const current=await sha256(token),now=Date.now();
  await env.DB.prepare(`
    DELETE FROM sessions WHERE user_id=? AND token_hash<>?
    AND EXISTS(SELECT 1 FROM sessions AS active WHERE active.user_id=? AND active.token_hash=? AND active.expires>?)
  `).bind(user.id,current,user.id,current,now).run();
  return await accountSessionSummary(env,request,user);
}
export async function onRequest({ request, env }) {
  if (!env.DB) return json({ error: "Banco D1 não conectado. Verifique o binding DB." }, 500);

  const url = new URL(request.url);
  const route = url.pathname.replace(/^\/api\/?/, "").replace(/\/$/, "");
  const method = request.method.toUpperCase();

  if (method === "OPTIONS") {
    return json({ error: "Método não permitido." }, 405, { Allow: "GET, POST" });
  }

  if (method !== "GET" && method !== "POST") {
    return json({ error: "Método não permitido." }, 405, { Allow: "GET, POST" });
  }

  let body = {};
  if (method === "POST") {
    if (!sameOrigin(request)) return json({ error: "Origem da requisição não autorizada." }, 403);
    try {
      body = await readBody(request);
    } catch (error) {
      const code = String(error.message || "");
      if (code === "BODY_TOO_LARGE") return json({ error: "Requisição muito grande." }, 413);
      if (code === "BAD_CONTENT_TYPE") return json({ error: "Envie os dados em formato JSON." }, 415);
      return json({ error: "Corpo da requisição inválido." }, 400);
    }
  }

  try {
    if (route === "register" && method === "POST") return await handleRegister(env, request, body);
    if (route === "login" && method === "POST") return await handleLogin(env, request, body);

    if (route === "logout" && method === "POST") {
      const token = getCookie(request, "rt");
      if (token) {
        await env.DB.prepare("DELETE FROM sessions WHERE token_hash=?")
          .bind(await sha256(token)).run();
      }
      return json({}, 200, { "Set-Cookie": clearCookie() });
    }

    const user = await getSessionUser(env, request);
    if (!user) {
      return json({ error: "Sessão expirada. Entre novamente." }, 401, {
        "Set-Cookie": clearCookie()
      });
    }

    if (route === "me" && method === "GET") {
      return json({ user: user.username, d: await loadData(env, user.id) });
    }

    if (route === "answer" && method === "POST") {
      return await handleAnswer(env, user, body);
    }

    if (route === "official-progress" && (method === "GET" || method === "POST")) {
      try {
        return method==="GET"?await loadOfficialFields(env,user):await saveOfficialField(env,user,body);
      } catch(error) {
        if(/no such table.*official_exam_fields/i.test(String(error?.message||error))) {
          return json({code:"OFFICIAL_MIGRATION_REQUIRED",error:"O armazenamento oficial ainda não foi configurado."},503);
        }
        throw error;
      }
    }

    if (route === "password" && method === "POST") return await changeAccountPassword(env,request,user,body);
    if (route === "sessions" && method === "GET") return await accountSessionSummary(env,request,user);
    if (route === "sessions" && method === "POST") return await revokeOtherSessions(env,request,user,body);

    if (route === "video-progress") {
      try {
        return method==="GET"?await loadVideoProgress(env,user):await saveVideoProgress(env,user,body);
      }catch(error){
        if(/no such table.*video_progress/i.test(String(error?.message||error)))return json({code:"VIDEO_MIGRATION_REQUIRED",error:"O progresso audiovisual na nuvem ainda não foi configurado."},503);
        throw error;
      }
    }

    if (route === "profile") {
      try {
        return method==="GET"?json({user:user.username,profile:await getAccountProfile(env,user)}):await saveAccountProfile(env,user,body);
      }catch(error){
        if(/no such table.*account_profiles/i.test(String(error?.message||error)))return json({code:"PROFILE_MIGRATION_REQUIRED",error:"O perfil na nuvem ainda não foi configurado."},503);
        throw error;
      }
    }

    // O endpoint antigo aceitava XP e estatísticas enviados pelo navegador.
    if (route === "sync" && method === "POST") {
      return json({
        error: "Endpoint antigo desativado. Atualize o index.html para usar /api/answer."
      }, 410);
    }

    return json({ error: "Rota não encontrada." }, 404);
  } catch (error) {
    // Diagnóstico restrito aos logs do Cloudflare; nunca envia detalhes ao navegador.
    console.error("[Rota UNEB] Falha na API", {
      route,
      method,
      name: error && error.name ? String(error.name) : "Error",
      message: error && error.message ? String(error.message) : "Erro sem mensagem"
    });
    return json({ error: "Erro interno. Consulte os registros da Function para identificar a causa." }, 500);
  }
}
