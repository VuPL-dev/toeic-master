import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config();
const { Pool } = pg;

const app = express();
const PORT = process.env.PORT || 4000;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

app.use(cors());
app.use(express.json());

// Auth login / auto-register
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password = '', name } = req.body;
    if (!email || !email.trim()) {
      return res.status(400).json({ error: 'Vui lòng nhập email' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const displayName = (name && name.trim()) || cleanEmail.split('@')[0];

    const existing = await pool.query('SELECT id, email, name, password_hash FROM users WHERE email = $1', [cleanEmail]);
    if (existing.rows.length > 0) {
      const u = existing.rows[0];
      if (u.password_hash !== password && password.length > 0 && u.password_hash !== '') {
        return res.status(401).json({ error: 'Mật khẩu không chính xác' });
      }
      return res.json({ user: { id: u.id, email: u.email, name: u.name } });
    }

    const created = await pool.query(
      'INSERT INTO users (email, name, password_hash) VALUES ($1, $2, $3) RETURNING id, email, name',
      [cleanEmail, displayName, password]
    );
    res.json({ user: created.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Health check
app.get('/api/health', async (_req, res) => {
  try {
    const r = await pool.query('SELECT NOW() as now');
    res.json({ ok: true, dbTime: r.rows[0].now });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// Dashboard overview
app.get('/api/dashboard', async (_req, res) => {
  try {
    const [countsRes, stageRes, topicsRes, logsRes] = await Promise.all([
      pool.query(`
        SELECT
          COUNT(*)::int AS total_words,
          COUNT(*) FILTER (WHERE p.status = 'mastered')::int AS mastered_count,
          COUNT(*) FILTER (WHERE p.status = 'learning')::int AS learning_count,
          COUNT(*) FILTER (WHERE p.is_bookmarked = true)::int AS bookmarked_count
        FROM words w
        LEFT JOIN user_word_progress p ON p.word_id = w.id
      `),
      pool.query(`
        SELECT
          w.stage,
          COUNT(*)::int AS total,
          COUNT(*) FILTER (WHERE p.status = 'mastered')::int AS mastered
        FROM words w
        LEFT JOIN user_word_progress p ON p.word_id = w.id
        GROUP BY w.stage
        ORDER BY w.stage
      `),
      pool.query(`
        SELECT
          t.*,
          COUNT(w.id)::int AS word_count,
          COUNT(w.id) FILTER (WHERE p.status = 'mastered')::int AS mastered_count
        FROM topics t
        LEFT JOIN words w ON w.topic_id = t.id
        LEFT JOIN user_word_progress p ON p.word_id = w.id
        GROUP BY t.id
        ORDER BY t.sort_order
      `),
      pool.query(`
        SELECT study_date, words_learned, quizzes_taken, correct_answers
        FROM study_logs
        ORDER BY study_date DESC
        LIMIT 30
      `),
    ]);

    res.json({
      stats: countsRes.rows[0],
      stages: stageRes.rows,
      topics: topicsRes.rows,
      logs: logsRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Topics
app.get('/api/topics', async (_req, res) => {
  try {
    const r = await pool.query(`
      SELECT
        t.*,
        COUNT(w.id)::int AS word_count,
        COUNT(w.id) FILTER (WHERE p.status = 'mastered')::int AS mastered_count
      FROM topics t
      LEFT JOIN words w ON w.topic_id = t.id
      LEFT JOIN user_word_progress p ON p.word_id = w.id
      GROUP BY t.id
      ORDER BY t.sort_order
    `);
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Words list with filters, search, and daily schedule slicing
app.get('/api/words', async (req, res) => {
  try {
    const {
      topic,
      stage,
      pos,
      status,
      bookmarked,
      q,
      day,
      perDay = 10,
      page = 1,
      limit = 30,
    } = req.query;

    const conditions = [];
    const params = [];
    let idx = 1;

    if (topic && topic !== 'all') {
      conditions.push(`t.slug = $${idx++}`);
      params.push(topic);
    }
    if (stage && stage !== 'all') {
      conditions.push(`w.stage = $${idx++}`);
      params.push(Number(stage));
    }
    if (pos && pos !== 'all') {
      conditions.push(`w.pos ILIKE $${idx++}`);
      params.push(`%${pos}%`);
    }
    if (status && status !== 'all') {
      if (status === 'new') {
        conditions.push(`(p.status IS NULL OR p.status = 'new')`);
      } else {
        conditions.push(`p.status = $${idx++}`);
        params.push(status);
      }
    }
    if (bookmarked === 'true') {
      conditions.push(`p.is_bookmarked = true`);
    }
    if (q && q.trim()) {
      conditions.push(`(w.term ILIKE $${idx} OR w.meaning_vi ILIKE $${idx} OR w.collocation ILIKE $${idx})`);
      params.push(`%${q.trim()}%`);
      idx++;
    }
    if (day) {
      const d = Math.max(1, Number(day));
      const size = Math.max(1, Number(perDay));
      const startStt = (d - 1) * size + 1;
      const endStt = d * size;
      conditions.push(`w.global_stt BETWEEN $${idx++} AND $${idx++}`);
      params.push(startStt, endStt);
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const pageNum = Math.max(1, Number(page));
    const limitNum = Math.min(200, Math.max(1, Number(limit)));
    const offset = (pageNum - 1) * limitNum;

    const countQuery = `
      SELECT COUNT(*)::int AS total
      FROM words w
      LEFT JOIN topics t ON t.id = w.topic_id
      LEFT JOIN user_word_progress p ON p.word_id = w.id
      ${whereClause}
    `;
    const totalRes = await pool.query(countQuery, params);
    const total = totalRes.rows[0].total;

    const dataQuery = `
      SELECT
        w.*,
        t.slug AS topic_slug,
        t.name_vi AS topic_name_vi,
        t.color AS topic_color,
        COALESCE(p.status, 'new') AS status,
        COALESCE(p.is_bookmarked, false) AS is_bookmarked,
        COALESCE(p.review_count, 0) AS review_count
      FROM words w
      LEFT JOIN topics t ON t.id = w.topic_id
      LEFT JOIN user_word_progress p ON p.word_id = w.id
      ${whereClause}
      ORDER BY w.global_stt ASC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
    const rowsRes = await pool.query(dataQuery, [...params, limitNum, offset]);

    res.json({
      items: rowsRes.rows,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Single word detail
app.get('/api/words/:id', async (req, res) => {
  try {
    const r = await pool.query(
      `SELECT
        w.*,
        t.slug AS topic_slug,
        t.name_vi AS topic_name_vi,
        t.color AS topic_color,
        COALESCE(p.status, 'new') AS status,
        COALESCE(p.is_bookmarked, false) AS is_bookmarked,
        COALESCE(p.review_count, 0) AS review_count
      FROM words w
      LEFT JOIN topics t ON t.id = w.topic_id
      LEFT JOIN user_word_progress p ON p.word_id = w.id
      WHERE w.id = $1`,
      [Number(req.params.id)]
    );
    if (!r.rows.length) {
      return res.status(404).json({ error: 'Word not found' });
    }
    res.json(r.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Update progress / bookmark
app.patch('/api/words/:id/progress', async (req, res) => {
  try {
    const wordId = Number(req.params.id);
    const { status, is_bookmarked } = req.body;

    const existing = await pool.query('SELECT * FROM user_word_progress WHERE word_id = $1', [wordId]);
    const prev = existing.rows[0];

    const nextStatus = status ?? prev?.status ?? 'new';
    const nextBookmark = is_bookmarked !== undefined ? Boolean(is_bookmarked) : (prev?.is_bookmarked ?? false);
    const nextReviewCount = (prev?.review_count ?? 0) + (status ? 1 : 0);

    const r = await pool.query(
      `INSERT INTO user_word_progress (word_id, status, is_bookmarked, review_count, last_reviewed_at, updated_at)
       VALUES ($1, $2, $3, $4, NOW(), NOW())
       ON CONFLICT (word_id) DO UPDATE SET
         status = EXCLUDED.status,
         is_bookmarked = EXCLUDED.is_bookmarked,
         review_count = EXCLUDED.review_count,
         last_reviewed_at = NOW(),
         updated_at = NOW()
       RETURNING *`,
      [wordId, nextStatus, nextBookmark, nextReviewCount]
    );

    if (status === 'mastered' && prev?.status !== 'mastered') {
      await pool.query(`
        INSERT INTO study_logs (study_date, words_learned)
        VALUES (CURRENT_DATE, 1)
        ON CONFLICT (study_date) DO UPDATE SET words_learned = study_logs.words_learned + 1
      `);
    }

    res.json(r.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Quiz generator (supports daily 10-word exam, full stage exam, topic exam, and en_to_vi / vi_to_en / mixed)
app.get('/api/quiz', async (req, res) => {
  try {
    const { topic, stage, day, perDay = 10, direction = 'mixed' } = req.query;
    const count = Math.min(50, Math.max(5, Number(req.query.count || (day ? perDay : 10))));

    const conds = [];
    const params = [];
    let idx = 1;

    if (day) {
      const d = Math.max(1, Number(day));
      const size = Math.max(1, Number(perDay));
      conds.push(`w.global_stt BETWEEN $${idx++} AND $${idx++}`);
      params.push((d - 1) * size + 1, d * size);
    } else {
      if (topic && topic !== 'all') {
        conds.push(`t.slug = $${idx++}`);
        params.push(topic);
      }
      if (stage && stage !== 'all') {
        conds.push(`w.stage = $${idx++}`);
        params.push(Number(stage));
      }
    }

    const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
    const limitVal = day ? Math.max(1, Number(perDay)) : count;

    const targetRes = await pool.query(
      `SELECT w.id, w.global_stt, w.term, w.pos, w.meaning_vi, w.example_en
       FROM words w
       LEFT JOIN topics t ON t.id = w.topic_id
       ${where}
       ORDER BY RANDOM()
       LIMIT $${idx}`,
      [...params, limitVal]
    );

    const distractorRes = await pool.query(
      `SELECT id, term, meaning_vi FROM words ORDER BY RANDOM() LIMIT 120`
    );
    const poolRows = distractorRes.rows;

    const questions = targetRes.rows.map((item, i) => {
      const qType =
        direction === 'en_to_vi'
          ? 'en_to_vi'
          : direction === 'vi_to_en'
            ? 'vi_to_en'
            : i % 2 === 0
              ? 'en_to_vi'
              : 'vi_to_en';

      if (qType === 'vi_to_en') {
        const distractors = poolRows
          .filter((d) => d.id !== item.id && d.term.toLowerCase() !== item.term.toLowerCase())
          .slice(0, 3)
          .map((d) => d.term);
        const options = [...distractors, item.term].sort(() => Math.random() - 0.5);
        return {
          id: item.id,
          global_stt: item.global_stt,
          qType,
          term: item.term,
          pos: item.pos,
          meaning_vi: item.meaning_vi,
          example_en: item.example_en,
          prompt: item.meaning_vi,
          correct_answer: item.term,
          options,
        };
      }

      const distractors = poolRows
        .filter((d) => d.id !== item.id && d.meaning_vi !== item.meaning_vi)
        .slice(0, 3)
        .map((d) => d.meaning_vi);
      const options = [...distractors, item.meaning_vi].sort(() => Math.random() - 0.5);
      return {
        id: item.id,
        global_stt: item.global_stt,
        qType,
        term: item.term,
        pos: item.pos,
        meaning_vi: item.meaning_vi,
        example_en: item.example_en,
        prompt: item.term,
        correct_answer: item.meaning_vi,
        options,
      };
    });

    res.json({ questions });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit quiz result & save history
app.post('/api/quiz/submit', async (req, res) => {
  try {
    const {
      correctCount = 0,
      totalQuestions = 10,
      mode = 'daily',
      label = 'Bài luyện thi',
      direction = 'mixed',
      details = [],
    } = req.body;

    await pool.query(
      `INSERT INTO study_logs (study_date, quizzes_taken, correct_answers)
       VALUES (CURRENT_DATE, 1, $1)
       ON CONFLICT (study_date) DO UPDATE SET
         quizzes_taken = study_logs.quizzes_taken + 1,
         correct_answers = study_logs.correct_answers + $1`,
      [Number(correctCount)]
    );

    const hist = await pool.query(
      `INSERT INTO quiz_history (mode, label, direction, score, total_questions, details)
       VALUES ($1, $2, $3, $4, $5, $6::jsonb)
       RETURNING *`,
      [mode, label, direction, Number(correctCount), Number(totalQuestions), JSON.stringify(details)]
    );

    res.json({ ok: true, historyItem: hist.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Get quiz history
app.get('/api/quiz/history', async (_req, res) => {
  try {
    const r = await pool.query(
      `SELECT * FROM quiz_history ORDER BY created_at DESC LIMIT 50`
    );
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Grammar, Tenses, Formulas & Phrases
app.get('/api/grammar', async (req, res) => {
  try {
    const { category } = req.query;
    const r = category
      ? await pool.query('SELECT * FROM grammar_items WHERE category = $1 ORDER BY sort_order', [category])
      : await pool.query('SELECT * FROM grammar_items ORDER BY category, sort_order');
    res.json(r.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(PORT, () => {
  console.log(`TOEIC Master API listening on http://localhost:${PORT}`);
});
