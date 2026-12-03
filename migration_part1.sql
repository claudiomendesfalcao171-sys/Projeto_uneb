-- MIGRAÇÃO DA PARTE 1 — executar uma única vez no D1 já existente.
-- Não apaga usuários, senhas, sessões, progresso, XP ou histórico diário.
-- As tabelas antigas permanecem intactas.

CREATE TABLE IF NOT EXISTS answer_history (
  attempt_id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  qid TEXT NOT NULL,
  selected INTEGER NOT NULL CHECK(selected >= 0),
  correct INTEGER NOT NULL CHECK(correct IN (0,1)),
  elapsed_ms INTEGER NOT NULL CHECK(elapsed_ms >= 0),
  created INTEGER NOT NULL,
  mode TEXT NOT NULL DEFAULT 'study',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS auth_rate_limits (
  bucket TEXT PRIMARY KEY,
  hits INTEGER NOT NULL DEFAULT 0 CHECK(hits >= 0),
  window_start INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_user_day ON daily_log(user_id, day);
CREATE INDEX IF NOT EXISTS idx_answers_user_created ON answer_history(user_id, created);
CREATE INDEX IF NOT EXISTS idx_answers_user_qid ON answer_history(user_id, qid);
CREATE INDEX IF NOT EXISTS idx_rate_window ON auth_rate_limits(window_start);
