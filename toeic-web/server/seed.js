import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import pg from 'pg';
import dotenv from 'dotenv';

dotenv.config();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function seed() {
  const raw = fs.readFileSync(path.join(__dirname, '../db/seed_data.json'), 'utf8');
  const data = JSON.parse(raw);

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Seed topics
    const topicIdBySlug = {};
    for (const t of data.topics) {
      const res = await client.query(
        `INSERT INTO topics (slug, name_vi, name_en, description, icon, color, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (slug) DO UPDATE SET
           name_vi = EXCLUDED.name_vi,
           name_en = EXCLUDED.name_en,
           description = EXCLUDED.description,
           icon = EXCLUDED.icon,
           color = EXCLUDED.color,
           sort_order = EXCLUDED.sort_order
         RETURNING id, slug`,
        [t.slug, t.name_vi, t.name_en, t.description, t.icon, t.color, t.sort_order]
      );
      topicIdBySlug[res.rows[0].slug] = res.rows[0].id;
    }

    // 2. Seed 2,500 words
    for (const w of data.words) {
      const topicId = topicIdBySlug[w.topic_slug] || null;
      await client.query(
        `INSERT INTO words (stage, stage_stt, global_stt, term, pos, meaning_vi, collocation, example_en, topic_id, variants)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)
         ON CONFLICT (global_stt) DO UPDATE SET
           stage = EXCLUDED.stage,
           stage_stt = EXCLUDED.stage_stt,
           term = EXCLUDED.term,
           pos = EXCLUDED.pos,
           meaning_vi = EXCLUDED.meaning_vi,
           collocation = EXCLUDED.collocation,
           example_en = EXCLUDED.example_en,
           topic_id = EXCLUDED.topic_id,
           variants = EXCLUDED.variants`,
        [
          w.stage,
          w.stage_stt,
          w.global_stt,
          w.term,
          w.pos,
          w.meaning_vi,
          w.collocation,
          w.example_en,
          topicId,
          JSON.stringify(w.variants || []),
        ]
      );
    }

    // 3. Seed grammar items
    for (const g of data.grammar_items) {
      await client.query(
        `INSERT INTO grammar_items (category, slug, title, subtitle, formula, usage_vi, signals, examples, notes, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10)
         ON CONFLICT (slug) DO UPDATE SET
           category = EXCLUDED.category,
           title = EXCLUDED.title,
           subtitle = EXCLUDED.subtitle,
           formula = EXCLUDED.formula,
           usage_vi = EXCLUDED.usage_vi,
           signals = EXCLUDED.signals,
           examples = EXCLUDED.examples,
           notes = EXCLUDED.notes,
           sort_order = EXCLUDED.sort_order`,
        [
          g.category,
          g.slug,
          g.title,
          g.subtitle,
          g.formula,
          g.usage_vi,
          g.signals,
          JSON.stringify(g.examples || []),
          g.notes,
          g.sort_order,
        ]
      );
    }

    await client.query('COMMIT');
    console.log(`Seeded ${data.topics.length} topics, ${data.words.length} words, ${data.grammar_items.length} grammar items.`);
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Seed failed:', err);
    process.exitCode = 1;
  } finally {
    client.release();
    await pool.end();
  }
}

seed();
