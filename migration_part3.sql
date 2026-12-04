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
