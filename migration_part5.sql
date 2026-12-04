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
