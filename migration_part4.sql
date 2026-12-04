-- Perfil opcional em nuvem. Não altera contas nem dados de estudo existentes.
CREATE TABLE IF NOT EXISTS account_profiles (
  user_id INTEGER PRIMARY KEY,
  display_name TEXT NOT NULL DEFAULT '' CHECK(length(display_name)<=60),
  study_goal TEXT NOT NULL DEFAULT '' CHECK(length(study_goal)<=80),
  version INTEGER NOT NULL CHECK(version>=1),
  updated INTEGER NOT NULL,
  FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE
);
