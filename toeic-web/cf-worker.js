const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, X-User-Id',
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

async function hashPassword(password) {
  const data = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest('SHA-256', data);
  const hex = Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  return `sha256:${hex}`;
}

function getUserId(request) {
  const raw = request.headers.get('X-User-Id');
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function parseWordRow(row) {
  if (!row) return row;
  let variants = [];
  try {
    variants = typeof row.variants === 'string' ? JSON.parse(row.variants) : row.variants || [];
  } catch {
    variants = [];
  }
  return {
    ...row,
    is_bookmarked: Boolean(row.is_bookmarked),
    variants,
  };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname, searchParams } = url;

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: CORS_HEADERS,
      });
    }

    if (!pathname.startsWith('/api/')) {
      return env.ASSETS.fetch(request);
    }

    try {
      // POST /api/auth/login
      if (pathname === '/api/auth/login' && request.method === 'POST') {
        const { email, password = '', name } = await request.json();
        if (!email || !email.trim()) {
          return json({ error: 'Vui lòng nhập email' }, 400);
        }
        const cleanEmail = email.trim().toLowerCase();
        const displayName = (name && name.trim()) || cleanEmail.split('@')[0];
        const hashedInput = await hashPassword(password);

        const existing = await env.DB.prepare(
          'SELECT id, email, name, password_hash FROM users WHERE email = ?'
        )
          .bind(cleanEmail)
          .first();

        if (existing) {
          const stored = existing.password_hash || '';
          const isHashed = stored.startsWith('sha256:');
          const matches = isHashed ? stored === hashedInput : stored === '' || stored === password;
          if (!matches) {
            return json({ error: 'Mật khẩu không chính xác' }, 401);
          }
          // Upgrade legacy plaintext or empty password_hash to sha256
          if (!isHashed && password) {
            await env.DB.prepare('UPDATE users SET password_hash = ? WHERE id = ?')
              .bind(hashedInput, existing.id)
              .run();
          }
          return json({ user: { id: existing.id, email: existing.email, name: existing.name } });
        }

        await env.DB.prepare('INSERT INTO users (email, name, password_hash) VALUES (?, ?, ?)')
          .bind(cleanEmail, displayName, hashedInput)
          .run();
        const created = await env.DB.prepare('SELECT id, email, name FROM users WHERE email = ?')
          .bind(cleanEmail)
          .first();
        return json({ user: created });
      }

      // GET /api/health
      if (pathname === '/api/health' && request.method === 'GET') {
        const r = await env.DB.prepare("SELECT datetime('now') AS now").first();
        return json({ ok: true, dbTime: r?.now });
      }

      // GET /api/dashboard
      if (pathname === '/api/dashboard' && request.method === 'GET') {
        const userId = getUserId(request);
        const stats = await env.DB.prepare(`
          SELECT
            COUNT(*) AS total_words,
            SUM(CASE WHEN p.status = 'mastered' THEN 1 ELSE 0 END) AS mastered_count,
            SUM(CASE WHEN p.status = 'learning' THEN 1 ELSE 0 END) AS learning_count,
            SUM(CASE WHEN p.is_bookmarked = 1 THEN 1 ELSE 0 END) AS bookmarked_count
          FROM words w
          LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
        `)
          .bind(userId)
          .first();

        const stagesRes = await env.DB.prepare(`
          SELECT
            w.stage,
            COUNT(*) AS total,
            SUM(CASE WHEN p.status = 'mastered' THEN 1 ELSE 0 END) AS mastered
          FROM words w
          LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
          GROUP BY w.stage
          ORDER BY w.stage
        `)
          .bind(userId)
          .all();

        const topicsRes = await env.DB.prepare(`
          SELECT
            t.*,
            COUNT(w.id) AS word_count,
            SUM(CASE WHEN p.status = 'mastered' THEN 1 ELSE 0 END) AS mastered_count
          FROM topics t
          LEFT JOIN words w ON w.topic_id = t.id
          LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
          GROUP BY t.id
          ORDER BY t.sort_order
        `)
          .bind(userId)
          .all();

        const logsRes = await env.DB.prepare(`
          SELECT study_date, words_learned, quizzes_taken, correct_answers
          FROM study_logs
          WHERE user_id = ?
          ORDER BY study_date DESC
          LIMIT 30
        `)
          .bind(userId)
          .all();

        return json({
          stats: {
            total_words: Number(stats?.total_words || 0),
            mastered_count: Number(stats?.mastered_count || 0),
            learning_count: Number(stats?.learning_count || 0),
            bookmarked_count: Number(stats?.bookmarked_count || 0),
          },
          stages: (stagesRes.results || []).map((s) => ({
            stage: Number(s.stage),
            total: Number(s.total),
            mastered: Number(s.mastered || 0),
          })),
          topics: (topicsRes.results || []).map((t) => ({
            ...t,
            word_count: Number(t.word_count || 0),
            mastered_count: Number(t.mastered_count || 0),
          })),
          logs: logsRes.results || [],
        });
      }

      // GET /api/topics
      if (pathname === '/api/topics' && request.method === 'GET') {
        const userId = getUserId(request);
        const res = await env.DB.prepare(`
          SELECT
            t.*,
            COUNT(w.id) AS word_count,
            SUM(CASE WHEN p.status = 'mastered' THEN 1 ELSE 0 END) AS mastered_count
          FROM topics t
          LEFT JOIN words w ON w.topic_id = t.id
          LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
          GROUP BY t.id
          ORDER BY t.sort_order
        `)
          .bind(userId)
          .all();
        return json(res.results || []);
      }

      // GET /api/words
      if (pathname === '/api/words' && request.method === 'GET') {
        const userId = getUserId(request);
        const topic = searchParams.get('topic');
        const stage = searchParams.get('stage');
        const pos = searchParams.get('pos');
        const status = searchParams.get('status');
        const bookmarked = searchParams.get('bookmarked');
        const q = searchParams.get('q');
        const day = searchParams.get('day');
        const perDay = Number(searchParams.get('perDay') || 10);
        const pageNum = Math.max(1, Number(searchParams.get('page') || 1));
        const limitNum = Math.min(200, Math.max(1, Number(searchParams.get('limit') || 30)));
        const offset = (pageNum - 1) * limitNum;

        const conds = [];
        const params = [];

        if (topic && topic !== 'all') {
          conds.push('t.slug = ?');
          params.push(topic);
        }
        if (stage && stage !== 'all') {
          conds.push('w.stage = ?');
          params.push(Number(stage));
        }
        if (pos && pos !== 'all') {
          conds.push('LOWER(w.pos) LIKE ?');
          params.push(`%${pos.toLowerCase()}%`);
        }
        if (status && status !== 'all') {
          if (status === 'new') {
            conds.push("(p.status IS NULL OR p.status = 'new')");
          } else if (status === 'unmastered') {
            conds.push("(p.status IS NULL OR p.status != 'mastered')");
          } else {
            conds.push('p.status = ?');
            params.push(status);
          }
        }
        const randomOrder = searchParams.get('random') === 'true';
        if (bookmarked === 'true') {
          conds.push('p.is_bookmarked = 1');
        }
        if (q && q.trim()) {
          const like = `%${q.trim().toLowerCase()}%`;
          conds.push('(LOWER(w.term) LIKE ? OR LOWER(w.meaning_vi) LIKE ? OR LOWER(w.collocation) LIKE ?)');
          params.push(like, like, like);
        }
        if (day) {
          const d = Math.max(1, Number(day));
          const size = Math.max(1, perDay);
          conds.push('w.global_stt BETWEEN ? AND ?');
          params.push((d - 1) * size + 1, d * size);
        }

        const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
        const countRow = await env.DB.prepare(
          `SELECT COUNT(*) AS total FROM words w LEFT JOIN topics t ON t.id = w.topic_id LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ? ${where}`
        )
          .bind(userId, ...params)
          .first();
        const total = Number(countRow?.total || 0);

        const rowsRes = await env.DB.prepare(`
          SELECT
            w.*,
            t.slug AS topic_slug,
            t.name_vi AS topic_name_vi,
            t.color AS topic_color,
            COALESCE(p.status, 'new') AS status,
            COALESCE(p.is_bookmarked, 0) AS is_bookmarked,
            COALESCE(p.review_count, 0) AS review_count
          FROM words w
          LEFT JOIN topics t ON t.id = w.topic_id
          LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
          ${where}
          ORDER BY ${randomOrder ? 'RANDOM()' : 'w.global_stt ASC'}
          LIMIT ? OFFSET ?
        `)
          .bind(userId, ...params, limitNum, offset)
          .all();

        return json({
          items: (rowsRes.results || []).map(parseWordRow),
          total,
          page: pageNum,
          limit: limitNum,
          totalPages: Math.ceil(total / limitNum),
        });
      }

      // PATCH /api/words/:id/progress
      const progressMatch = pathname.match(/^\/api\/words\/(\d+)\/progress$/);
      if (progressMatch && request.method === 'PATCH') {
        const userId = getUserId(request);
        const wordId = Number(progressMatch[1]);
        const body = await request.json();
        const { status, is_bookmarked } = body;

        const prev = await env.DB.prepare(
          'SELECT * FROM user_word_progress WHERE user_id = ? AND word_id = ?'
        )
          .bind(userId, wordId)
          .first();

        const nextStatus = status ?? prev?.status ?? 'new';
        const nextBookmark =
          is_bookmarked !== undefined ? (is_bookmarked ? 1 : 0) : prev?.is_bookmarked ?? 0;
        const nextReview = (prev?.review_count ?? 0) + (status ? 1 : 0);

        await env.DB.prepare(`
          INSERT INTO user_word_progress (user_id, word_id, status, is_bookmarked, review_count, last_reviewed_at, updated_at)
          VALUES (?, ?, ?, ?, ?, datetime('now'), datetime('now'))
          ON CONFLICT(user_id, word_id) DO UPDATE SET
            status = excluded.status,
            is_bookmarked = excluded.is_bookmarked,
            review_count = excluded.review_count,
            last_reviewed_at = datetime('now'),
            updated_at = datetime('now')
        `)
          .bind(userId, wordId, nextStatus, nextBookmark, nextReview)
          .run();

        if (status === 'mastered' && prev?.status !== 'mastered') {
          await env.DB.prepare(`
            INSERT INTO study_logs (user_id, study_date, words_learned)
            VALUES (?, date('now'), 1)
            ON CONFLICT(user_id, study_date) DO UPDATE SET words_learned = words_learned + 1
          `)
            .bind(userId)
            .run();
        }

        const updated = await env.DB.prepare(
          'SELECT * FROM user_word_progress WHERE user_id = ? AND word_id = ?'
        )
          .bind(userId, wordId)
          .first();
        return json({ ...updated, is_bookmarked: Boolean(updated?.is_bookmarked) });
      }

      // GET /api/quiz (supports daily 10-word exam, full stage exam, topic exam, bookmarked/unmastered review, and en_to_vi / vi_to_en / mixed)
      if (pathname === '/api/quiz' && request.method === 'GET') {
        const userId = getUserId(request);
        const topic = searchParams.get('topic');
        const stage = searchParams.get('stage');
        const day = searchParams.get('day');
        const bookmarked = searchParams.get('bookmarked');
        const status = searchParams.get('status');
        const perDay = Number(searchParams.get('perDay') || 10);
        const direction = searchParams.get('direction') || 'mixed';
        const count = Math.min(50, Math.max(5, Number(searchParams.get('count') || (day ? perDay : 10))));

        const conds = [];
        const params = [];

        if (day) {
          const d = Math.max(1, Number(day));
          const size = Math.max(1, perDay);
          conds.push('w.global_stt BETWEEN ? AND ?');
          params.push((d - 1) * size + 1, d * size);
        } else {
          if (topic && topic !== 'all') {
            conds.push('t.slug = ?');
            params.push(topic);
          }
          if (stage && stage !== 'all') {
            conds.push('w.stage = ?');
            params.push(Number(stage));
          }
          if (bookmarked === 'true') {
            conds.push('p.is_bookmarked = 1');
          }
          if (status === 'unmastered') {
            conds.push("(p.status IS NULL OR p.status != 'mastered')");
          }
        }

        const where = conds.length ? `WHERE ${conds.join(' AND ')}` : '';
        const limitVal = day ? Math.max(1, perDay) : count;

        const targetRes = await env.DB.prepare(`
          SELECT w.id, w.global_stt, w.term, w.pos, w.meaning_vi, w.example_en
          FROM words w
          LEFT JOIN topics t ON t.id = w.topic_id
          LEFT JOIN user_word_progress p ON p.word_id = w.id AND p.user_id = ?
          ${where}
          ORDER BY RANDOM()
          LIMIT ?
        `)
          .bind(userId, ...params, limitVal)
          .all();

        const distractorRes = await env.DB.prepare(
          'SELECT id, term, meaning_vi FROM words ORDER BY RANDOM() LIMIT 120'
        ).all();
        const poolRows = distractorRes.results || [];

        const questions = (targetRes.results || []).map((item, i) => {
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
        return json({ questions });
      }

      // POST /api/quiz/submit
      if (pathname === '/api/quiz/submit' && request.method === 'POST') {
        const userId = getUserId(request);
        const {
          correctCount = 0,
          totalQuestions = 10,
          mode = 'daily',
          label = 'Bài luyện thi',
          direction = 'mixed',
          details = [],
        } = await request.json();

        await env.DB.prepare(`
          INSERT INTO study_logs (user_id, study_date, quizzes_taken, correct_answers)
          VALUES (?, date('now'), 1, ?)
          ON CONFLICT(user_id, study_date) DO UPDATE SET
            quizzes_taken = quizzes_taken + 1,
            correct_answers = correct_answers + excluded.correct_answers
        `)
          .bind(userId, Number(correctCount))
          .run();

        await env.DB.prepare(`
          INSERT INTO quiz_history (user_id, mode, label, direction, score, total_questions, details)
          VALUES (?, ?, ?, ?, ?, ?, ?)
        `)
          .bind(userId, mode, label, direction, Number(correctCount), Number(totalQuestions), JSON.stringify(details))
          .run();

        return json({ ok: true });
      }

      // GET /api/quiz/history
      if (pathname === '/api/quiz/history' && request.method === 'GET') {
        const userId = getUserId(request);
        const res = await env.DB.prepare(
          'SELECT * FROM quiz_history WHERE user_id = ? ORDER BY id DESC LIMIT 50'
        )
          .bind(userId)
          .all();
        const items = (res.results || []).map((row) => {
          let details = [];
          try {
            details = typeof row.details === 'string' ? JSON.parse(row.details) : row.details || [];
          } catch {
            details = [];
          }
          return { ...row, details };
        });
        return json(items);
      }

      // GET /api/grammar
      if (pathname === '/api/grammar' && request.method === 'GET') {
        const category = searchParams.get('category');
        const res = category
          ? await env.DB.prepare('SELECT * FROM grammar_items WHERE category = ? ORDER BY sort_order')
              .bind(category)
              .all()
          : await env.DB.prepare('SELECT * FROM grammar_items ORDER BY category, sort_order').all();
        const items = (res.results || []).map((g) => {
          let examples = [];
          try {
            examples = typeof g.examples === 'string' ? JSON.parse(g.examples) : g.examples || [];
          } catch {
            examples = [];
          }
          return { ...g, examples };
        });
        return json(items);
      }

      return json({ error: 'Not found' }, 404);
    } catch (err) {
      return json({ error: err.message }, 500);
    }
  },
};
