-- PostgreSQL Schema for TOEIC Master Web App

CREATE TABLE IF NOT EXISTS topics (
    id SERIAL PRIMARY KEY,
    slug VARCHAR(80) UNIQUE NOT NULL,
    name_vi VARCHAR(150) NOT NULL,
    name_en VARCHAR(150) NOT NULL,
    description TEXT,
    icon VARCHAR(50) DEFAULT 'Briefcase',
    color VARCHAR(30) DEFAULT '#b8f53d',
    sort_order INT DEFAULT 0
);

CREATE TABLE IF NOT EXISTS words (
    id SERIAL PRIMARY KEY,
    stage INT NOT NULL CHECK (stage IN (1, 2, 3)),
    stage_stt INT NOT NULL,
    global_stt INT NOT NULL UNIQUE,
    term VARCHAR(150) NOT NULL,
    pos VARCHAR(40) NOT NULL,
    meaning_vi TEXT NOT NULL,
    collocation TEXT,
    example_en TEXT,
    example_vi TEXT,
    topic_id INT REFERENCES topics(id) ON DELETE SET NULL,
    variants JSONB NOT NULL DEFAULT '[]'::jsonb,
    phonetic VARCHAR(100),
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_words_term ON words (LOWER(term));
CREATE INDEX IF NOT EXISTS idx_words_topic ON words (topic_id);
CREATE INDEX IF NOT EXISTS idx_words_stage ON words (stage);
CREATE INDEX IF NOT EXISTS idx_words_global_stt ON words (global_stt);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    email VARCHAR(255) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    password_hash TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_word_progress (
    user_id INT NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
    word_id INT NOT NULL REFERENCES words(id) ON DELETE CASCADE,
    status VARCHAR(20) NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'learning', 'mastered')),
    is_bookmarked BOOLEAN NOT NULL DEFAULT FALSE,
    review_count INT NOT NULL DEFAULT 0,
    last_reviewed_at TIMESTAMP,
    updated_at TIMESTAMP DEFAULT NOW(),
    PRIMARY KEY (user_id, word_id)
);

CREATE TABLE IF NOT EXISTS study_logs (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
    study_date DATE NOT NULL DEFAULT CURRENT_DATE,
    words_learned INT NOT NULL DEFAULT 0,
    quizzes_taken INT NOT NULL DEFAULT 0,
    correct_answers INT NOT NULL DEFAULT 0,
    UNIQUE(user_id, study_date)
);

CREATE TABLE IF NOT EXISTS quiz_history (
    id SERIAL PRIMARY KEY,
    user_id INT NOT NULL DEFAULT 1 REFERENCES users(id) ON DELETE CASCADE,
    mode VARCHAR(30) NOT NULL,
    label VARCHAR(200) NOT NULL,
    direction VARCHAR(20) NOT NULL DEFAULT 'mixed',
    score INT NOT NULL,
    total_questions INT NOT NULL,
    details JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS grammar_items (
    id SERIAL PRIMARY KEY,
    category VARCHAR(40) NOT NULL CHECK (category IN ('tense', 'formula', 'phrase', 'toeic_tip')),
    slug VARCHAR(100) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    subtitle VARCHAR(250),
    formula TEXT,
    usage_vi TEXT NOT NULL,
    signals TEXT,
    examples JSONB NOT NULL DEFAULT '[]'::jsonb,
    notes TEXT,
    sort_order INT DEFAULT 0
);
