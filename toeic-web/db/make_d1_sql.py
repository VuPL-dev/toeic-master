import json
from pathlib import Path

DB_DIR = Path(__file__).resolve().parent
data = json.loads((DB_DIR / "seed_data.json").read_text(encoding="utf-8"))

def esc(val):
    if val is None:
        return "NULL"
    s = str(val).replace("'", "''")
    return f"'{s}'"

lines = [
    """CREATE TABLE IF NOT EXISTS topics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT UNIQUE NOT NULL,
  name_vi TEXT NOT NULL,
  name_en TEXT NOT NULL,
  description TEXT,
  icon TEXT DEFAULT 'Briefcase',
  color TEXT DEFAULT '#b8f53d',
  sort_order INTEGER DEFAULT 0
);""",
    """CREATE TABLE IF NOT EXISTS words (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  stage INTEGER NOT NULL,
  stage_stt INTEGER NOT NULL,
  global_stt INTEGER NOT NULL UNIQUE,
  term TEXT NOT NULL,
  pos TEXT NOT NULL,
  meaning_vi TEXT NOT NULL,
  collocation TEXT,
  example_en TEXT,
  topic_id INTEGER REFERENCES topics(id) ON DELETE SET NULL,
  variants TEXT NOT NULL DEFAULT '[]',
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);""",
    "CREATE INDEX IF NOT EXISTS idx_words_term ON words(term);",
    "CREATE INDEX IF NOT EXISTS idx_words_topic ON words(topic_id);",
    "CREATE INDEX IF NOT EXISTS idx_words_stage ON words(stage);",
    "CREATE INDEX IF NOT EXISTS idx_words_global_stt ON words(global_stt);",
    """CREATE TABLE IF NOT EXISTS user_word_progress (
  word_id INTEGER PRIMARY KEY REFERENCES words(id) ON DELETE CASCADE,
  status TEXT NOT NULL DEFAULT 'new',
  is_bookmarked INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  last_reviewed_at TEXT,
  updated_at TEXT DEFAULT CURRENT_TIMESTAMP
);""",
    """CREATE TABLE IF NOT EXISTS study_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  study_date TEXT NOT NULL UNIQUE,
  words_learned INTEGER NOT NULL DEFAULT 0,
  quizzes_taken INTEGER NOT NULL DEFAULT 0,
  correct_answers INTEGER NOT NULL DEFAULT 0
);""",
    """CREATE TABLE IF NOT EXISTS grammar_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  subtitle TEXT,
  formula TEXT,
  usage_vi TEXT NOT NULL,
  signals TEXT,
  examples TEXT NOT NULL DEFAULT '[]',
  notes TEXT,
  sort_order INTEGER DEFAULT 0
);""",
]

slug_to_id = {}
for idx, t in enumerate(data["topics"], start=1):
    slug_to_id[t["slug"]] = idx
    lines.append(
        f"INSERT OR REPLACE INTO topics (id, slug, name_vi, name_en, description, icon, color, sort_order) "
        f"VALUES ({idx}, {esc(t['slug'])}, {esc(t['name_vi'])}, {esc(t['name_en'])}, {esc(t['description'])}, {esc(t['icon'])}, {esc(t['color'])}, {t['sort_order']});"
    )

for w in data["words"]:
    tid = slug_to_id.get(w["topic_slug"], "NULL")
    vjson = json.dumps(w.get("variants", []), ensure_ascii=False)
    lines.append(
        f"INSERT OR REPLACE INTO words (stage, stage_stt, global_stt, term, pos, meaning_vi, collocation, example_en, topic_id, variants) "
        f"VALUES ({w['stage']}, {w['stage_stt']}, {w['global_stt']}, {esc(w['term'])}, {esc(w['pos'])}, {esc(w['meaning_vi'])}, {esc(w['collocation'])}, {esc(w['example_en'])}, {tid}, {esc(vjson)});"
    )

for g in data["grammar_items"]:
    exjson = json.dumps(g.get("examples", []), ensure_ascii=False)
    lines.append(
        f"INSERT OR REPLACE INTO grammar_items (category, slug, title, subtitle, formula, usage_vi, signals, examples, notes, sort_order) "
        f"VALUES ({esc(g['category'])}, {esc(g['slug'])}, {esc(g['title'])}, {esc(g['subtitle'])}, {esc(g['formula'])}, {esc(g['usage_vi'])}, {esc(g['signals'])}, {esc(exjson)}, {esc(g['notes'])}, {g['sort_order']});"
    )

grammar_lines = [
    f"INSERT OR REPLACE INTO grammar_items (category, slug, title, subtitle, formula, usage_vi, signals, examples, notes, sort_order) "
    f"VALUES ({esc(g['category'])}, {esc(g['slug'])}, {esc(g['title'])}, {esc(g['subtitle'])}, {esc(g['formula'])}, {esc(g['usage_vi'])}, {esc(g['signals'])}, {esc(json.dumps(g.get('examples', []), ensure_ascii=False))}, {esc(g['notes'])}, {g['sort_order']});"
    for g in data["grammar_items"]
]
(DB_DIR / "d1_grammar.sql").write_text("\n".join(grammar_lines), encoding="utf-8")

out = DB_DIR / "d1_seed.sql"
out.write_text("\n".join(lines), encoding="utf-8")
print(f"Wrote {out} ({len(lines)} statements) and d1_grammar.sql ({len(grammar_lines)} statements)")
