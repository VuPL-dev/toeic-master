-- Saved conversations with Master AI (also auto-created by cf-worker.js)
CREATE TABLE IF NOT EXISTS chat_messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 1,
  scenario TEXT NOT NULL DEFAULT 'free_chat',
  role TEXT NOT NULL,
  text TEXT NOT NULL,
  vi TEXT,
  tip TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_chat_user_scenario ON chat_messages (user_id, scenario, id);
