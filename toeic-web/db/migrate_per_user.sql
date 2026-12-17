-- Migrate D1 tables to support per-user progress, study logs, and quiz history

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 1. Migrate user_word_progress to composite key (user_id, word_id)
CREATE TABLE IF NOT EXISTS user_word_progress_v2 (
  user_id INTEGER NOT NULL DEFAULT 1,
  word_id INTEGER NOT NULL REFERENCES words(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'new',
  is_bookmarked INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, word_id)
);
INSERT OR IGNORE INTO user_word_progress_v2 (user_id, word_id, status, is_bookmarked, review_count, last_reviewed_at, updated_at)
SELECT 1, word_id, status, is_bookmarked, review_count, last_reviewed_at, updated_at FROM user_word_progress;
DROP TABLE user_word_progress;
ALTER TABLE user_word_progress_v2 RENAME TO user_word_progress;

-- 2. Migrate study_logs to UNIQUE(user_id, study_date)
CREATE TABLE IF NOT EXISTS study_logs_v2 (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL DEFAULT 1,
  study_date TEXT NOT NULL,
  words_learned INTEGER NOT NULL DEFAULT 0,
  quizzes_taken INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0,
  UNIQUE(user_id, study_date)
);
INSERT OR IGNORE INTO study_logs_v2 (id, user_id, study_date, words_learned, quizzes_taken, correct_answers)
SELECT id, 1, study_date, words_learned, quizzes_taken, correct_answers FROM study_logs;
DROP TABLE study_logs;
ALTER TABLE study_logs_v2 RENAME TO study_logs;

-- 3. Add user_id to quiz_history
ALTER TABLE quiz_history ADD COLUMN user_id INTEGER NOT NULL DEFAULT 1;
