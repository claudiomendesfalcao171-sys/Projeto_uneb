-- Rota UNEB — schema completo para banco novo
-- Para banco existente, aplique também migration_part1.sql.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE COLLATE NOCASE,
  salt TEXT NOT NULL,
  pass_hash TEXT NOT NULL,
  created INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires INTEGER NOT NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS progress (
  user_id INTEGER NOT NULL,
  qid TEXT NOT NULL,
  n INTEGER NOT NULL DEFAULT 0 CHECK(n >= 0),
  c INTEGER NOT NULL DEFAULT 0 CHECK(c >= 0 AND c <= n),
  ease REAL NOT NULL DEFAULT 2.3 CHECK(ease >= 1.0 AND ease <= 5.0),
  iv INTEGER NOT NULL DEFAULT 0 CHECK(iv >= 0),
  due INTEGER NOT NULL DEFAULT 0 CHECK(due >= 0),
  PRIMARY KEY (user_id, qid),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS stats (
  user_id INTEGER PRIMARY KEY,
  xp INTEGER NOT NULL DEFAULT 0 CHECK(xp >= 0),
  streak INTEGER NOT NULL DEFAULT 0 CHECK(streak >= 0),
  last TEXT NOT NULL DEFAULT '',
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS daily_log (
  user_id INTEGER NOT NULL,
  day TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0 CHECK(count >= 0),
  PRIMARY KEY (user_id, day),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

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

CREATE INDEX IF NOT EXISTS idx_sessions_exp ON sessions(expires);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
CREATE INDEX IF NOT EXISTS idx_progress_user ON progress(user_id);
CREATE INDEX IF NOT EXISTS idx_daily_user_day ON daily_log(user_id, day);
CREATE INDEX IF NOT EXISTS idx_answers_user_created ON answer_history(user_id, created);
CREATE INDEX IF NOT EXISTS idx_answers_user_qid ON answer_history(user_id, qid);
CREATE INDEX IF NOT EXISTS idx_answers_user_mode_created ON answer_history(user_id, mode, created);
CREATE INDEX IF NOT EXISTS idx_rate_window ON auth_rate_limits(window_start);

-- Rota UNEB: respostas do acervo oficial, independentes de XP e revisão.
-- Execute uma vez no D1 existente; seguro repetir. Não apaga dados.
CREATE TABLE IF NOT EXISTS official_exam_fields (
  user_id INTEGER NOT NULL,
  paper_id TEXT NOT NULL,
  question_number INTEGER NOT NULL CHECK(question_number BETWEEN 1 AND 45),
  field TEXT NOT NULL CHECK(field IN ('answer','key')),
  value TEXT NOT NULL CHECK(value IN ('','A','B','C','D','E')),
  version INTEGER NOT NULL CHECK(version >= 1),
  updated INTEGER NOT NULL,
  PRIMARY KEY(user_id,paper_id,question_number,field),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Perfil opcional em nuvem. Não altera contas nem dados de estudo existentes.
CREATE TABLE IF NOT EXISTS account_profiles (
  user_id INTEGER PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '' CHECK(length(display_name)<=60),
  study_goal TEXT NOT NULL DEFAULT '' CHECK(length(study_goal)<=80),
  version INTEGER NOT NULL CHECK(version>=1),
  updated INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- Progresso audiovisual por vídeo, incluindo desmarcações. Seguro repetir.
CREATE TABLE IF NOT EXISTS video_progress (
  user_id INTEGER NOT NULL,
  youtube_id TEXT NOT NULL CHECK(length(youtube_id)=11),
  completed INTEGER NOT NULL CHECK(completed IN (0,1)),
  version INTEGER NOT NULL CHECK(version>=1),
  updated INTEGER NOT NULL,
  PRIMARY KEY(user_id,youtube_id),
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
