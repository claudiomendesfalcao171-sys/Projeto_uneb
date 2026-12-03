-- MIGRAÇÃO DA PARTE 2 — executar uma única vez no D1.
-- Cria índice para consulta eficiente do histórico por modo e período.
-- Não remove nem altera os dados existentes.
CREATE INDEX IF NOT EXISTS idx_answers_user_mode_created
ON answer_history(user_id, mode, created);
