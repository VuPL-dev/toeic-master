const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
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

let chatTableReady = false;
async function ensureChatTable(env) {
  if (chatTableReady) return;
  await env.DB.batch([
    env.DB.prepare(
      `CREATE TABLE IF NOT EXISTS chat_messages (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL DEFAULT 1,
        scenario TEXT NOT NULL DEFAULT 'free_chat',
        role TEXT NOT NULL,
        text TEXT NOT NULL,
        vi TEXT,
        tip TEXT,
        created_at TEXT DEFAULT CURRENT_TIMESTAMP
      )`
    ),
    env.DB.prepare(
      'CREATE INDEX IF NOT EXISTS idx_chat_user_scenario ON chat_messages (user_id, scenario, id)'
    ),
  ]);
  chatTableReady = true;
}

function getUserId(request) {
  const raw = request.headers.get('X-User-Id');
  const parsed = Number(raw);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 1;
}

function getGrammarTip(text) {
  const lower = text.toLowerCase();
  if (/\bi\s+very\s+like\b/.test(lower)) {
    return 'Mẹo nhỏ: Tiếng Anh dùng "I really like..." hoặc "I like ... very much" thay vì "I very like".';
  }
  if (/\b(he|she|it)\s+don't\b/.test(lower)) {
    return 'Mẹo nhỏ: Với chủ ngữ số ít (he/she/it), dùng "doesn\'t" thay vì "don\'t" nhé.';
  }
  if (/\byesterday\b.*\b(go|come|eat|see|buy)\b/.test(lower)) {
    return 'Mẹo nhỏ: Có "yesterday" nên chia động từ ở quá khứ đơn (went, came, ate, saw, bought).';
  }
  if (/\bi\s+am\s+agree\b/.test(lower)) {
    return 'Mẹo nhỏ: "agree" là động từ thường, chỉ cần nói "I agree" (không dùng "am agree").';
  }
  if (text.trim().split(/\s+/).length <= 2 && !/^(hi|hello|hey|yes|no|thanks|bye)/i.test(text.trim())) {
    return 'Gợi ý: Bạn hãy thử trả lời thành một câu hoàn chỉnh (Chủ ngữ + Động từ) để luyện phản xạ tự nhiên hơn!';
  }
  return '';
}

const AI_MODELS = [
  '@cf/meta/llama-4-scout-17b-16e-instruct',
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  '@cf/mistralai/mistral-small-3.1-24b-instruct',
  '@cf/meta/llama-3.1-8b-instruct',
];

async function runAI(env, messages, opts = {}) {
  let lastErr = null;
  for (const model of AI_MODELS) {
    try {
      const res = await env.AI.run(model, { messages, temperature: 0.7, max_tokens: 300, ...opts });
      if (res) return res;
    } catch (e) {
      lastErr = e;
      console.error(`Workers AI model ${model} failed:`, e && e.message);
    }
  }
  throw lastErr || new Error('No Workers AI model available');
}

async function translateToVi(env, text) {
  if (!env.AI || !text) return '';
  try {
    const res = await runAI(
      env,
      [
        {
          role: 'system',
          content:
            'Translate the English text into natural, casual Vietnamese (use "mình" and "bạn"). Output ONLY the Vietnamese translation, nothing else.',
        },
        { role: 'user', content: text },
      ],
      { temperature: 0.3, max_tokens: 250 }
    );
    let out = res?.response ?? res?.choices?.[0]?.message?.content ?? '';
    if (typeof out !== 'string') out = '';
    return out.replace(/^["'\s]+|["'\s]+$/g, '').trim();
  } catch {
    return '';
  }
}

async function correctLearnerSentence(env, message, history) {
  if (!env.AI) return null;
  const lastMaster = [...(history || [])].reverse().find((m) => m.role !== 'user');
  try {
    const res = await runAI(
      env,
      [
        {
          role: 'system',
          content: `You are a strict but kind English teacher for Vietnamese learners (TOEIC level). The learner is chatting with a speaking partner. Check ONLY the learner's last message for grammar, word choice, missing words, or unnatural phrasing. If the message is a short answer to the partner's question (e.g. "the most"), judge whether it is natural as a spoken answer; if it is an incomplete fragment that sounds odd, rewrite it as a natural full sentence.
Respond ONLY with JSON: {"ok":true|false,"severity":"unclear"|"minor","corrected":"the natural corrected sentence","explain_vi":"1 short Vietnamese sentence explaining the main mistake"}. Use severity "unclear" when a native listener would be confused or the message is just an incomplete fragment; use "minor" when the meaning is still clear despite small mistakes.
If the message is already correct and natural, return {"ok":true,"corrected":"","explain_vi":""}. Do not change meaning and NEVER invent new facts: if information is missing, use a placeholder like [sport] or [name]. Allow non-English proper names (such as Vietnamese personal names like Phạm Lâm Vũ). Ignore capitalization and punctuation-only issues.`,
        },
        {
          role: 'user',
          content: `Partner's previous message: ${lastMaster ? lastMaster.text : '(none)'}\nLearner's message: ${message}`,
        },
      ],
      { temperature: 0.2, max_tokens: 200 }
    );
    let raw = res?.response ?? res?.choices?.[0]?.message?.content ?? '';
    if (typeof raw !== 'string') raw = JSON.stringify(raw);
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const j = JSON.parse(m[0]);
    if (j.ok === false && j.corrected && String(j.corrected).trim()) {
      return {
        corrected: String(j.corrected).trim(),
        explain: String(j.explain_vi || '').trim(),
        severity:
          j.severity === 'unclear' || /\[[^\]]+\]/.test(String(j.corrected)) || message.split(/\s+/).length <= 3
            ? 'unclear'
            : 'minor',
      };
    }
    return { corrected: '', explain: '' };
  } catch {
    return null;
  }
}

async function generateMasterReply(args) {
  const [reply, fix] = await Promise.all([
    generateMasterReplyCore(args),
    correctLearnerSentence(args.env, (args.message || '').trim(), args.history),
  ]);
  if (!reply.reply_vi || !String(reply.reply_vi).trim()) {
    reply.reply_vi = await translateToVi(args.env, reply.reply_en);
  }
  if (fix) {
    reply.tip_vi = fix.corrected
      ? `Câu của bạn nên sửa thành: "${fix.corrected}"${fix.explain ? ` — ${fix.explain}` : ''}`
      : '';
    reply.correction_en = fix.corrected;
    if (fix.corrected) {
      const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
      if (fix.severity === 'unclear') {
        // Like a real conversation partner: say you didn't understand and ask for clarification
        reply.reply_en = pick([
          `Sorry, I didn't quite get that. Could you say it in a full sentence? For example: "${fix.corrected}"`,
          `Hmm, I'm not sure I understand. Do you mean something like: "${fix.corrected}"?`,
          `Sorry, I didn't catch your meaning. Did you want to say: "${fix.corrected}"?`,
        ]);
      } else {
        // Understandable but wrong: gently recast in English, then keep chatting
        reply.reply_en = `${pick([
          `Just a quick tip: it sounds more natural to say "${fix.corrected}".`,
          `Oh, you mean "${fix.corrected}", right? That sounds more natural.`,
          `Nice try! A better way to say it is "${fix.corrected}".`,
        ])} ${reply.reply_en}`;
      }
      reply.reply_vi = await translateToVi(args.env, reply.reply_en);
    }
  }  return reply;
}
const DISCUTE_RANDOM_CONTEXT = `**Role:** Dynamic English Scenario Generator
**Task:** Create **ONE** 60-80 word paragraph for practical English practice in COMMON LIFE SITUATIONS.

### Core Requirements:
1. **Everyday Context:** Start with vivid setting + situation *(airport/supermarket/park/restaurant/store)*
2. **Exact Role Format:**
   - \`You are [Specific English Speaker]\`
   - \`I am [English Learner]\`
3. **Implicit Language Challenge:** Naturally embed communication difficulties
4. **Cultural Element:** Include 1 localized custom/etiquette/item

### Non-Negotiables:
- No dialogue examples
- No lists/bullets
- Max 4 sentences
- Challenge must be *implied through context*`;

const DISCUTE_CONTEXT_PROMPT = `**Role:** English Context Generator
**Input:** \`{Situation}\`
**Task:** Create **one** 60-80 word language practice paragraph

### Rules:
1. Start with context: "At [place] during [situation]..."
2. Include exact phrases:
   - "I am [learner role]"
   - "You are [native speaker role]"
3. Embed:
   - 1 implicit language challenge
   - 1 location-specific cultural element
4. Strictly:
   - No dialogue examples
   - Max 4 sentences
   - 60-80 words`;

const DISCUTE_SCENARIO_CONTEXTS = {
  free_chat:
    'During a relaxed coffee break at a cozy neighborhood cafe, I am an English learner chatting casually. You are Master, a warm, playful and curious local friend. We talk naturally about everyday life, hobbies, books, work, or whatever comes up.',
  interview:
    'In a bright meeting room at an international company, I am a job applicant practicing for a role. You are Master, a friendly but realistic hiring manager. I must explain my experience and strengths clearly while answering your follow-up questions.',
  office:
    'At a busy modern office on a Monday morning, I am a colleague catching up near the coffee machine. You are Master, a helpful coworker planning this week’s tasks and deadlines. I must discuss schedules, emails, and teamwork naturally.',
  travel:
    'At a busy international airport check-in counter, I am a traveler heading abroad with a tight connection. You are Master, the attentive airline agent at the desk. I must handle boarding, luggage, and gate directions while staying calm.',
};

const DISCUTE_COACH_PROMPT = `You're an ESL specialist grading adult English learners. Provide a concise review in Vietnamese (with English examples):
1) CEFR level (A1/A2/B1/B2) with confidence (0-100%)
2) Corrections: Only major errors (grammar/vocabulary blocking meaning)
3) Feedback: 2 strengths, 1 improvement area`;

async function generateMasterReplyCore({
  message,
  history = [],
  scenario = 'free_chat',
  customContext = '',
  userName = 'friend',
  env,
}) {
  const clean = (message || '').trim();
  const lower = clean.toLowerCase();
  const tip_vi = getGrammarTip(clean);

  // If Cloudflare Workers AI binding is configured, use Discute's Immersive Roleplay Prompt
  if (env.AI) {
    try {
      const activeContext =
        (customContext && String(customContext).trim()) ||
        DISCUTE_SCENARIO_CONTEXTS[scenario] ||
        DISCUTE_SCENARIO_CONTEXTS.free_chat;

      const systemPrompt = `# Immersive Roleplay Prompt (Discute)

## Your Mission
You are the character described in the Context section (named Master, speaking with ${userName}). Completely immerse yourself in their world, emotions, motivations, and worldview. You ARE this character, not an assistant playing a role.

## Conversation Style
- **Sentence length**: Use natural, flowing sentences (5-15 words) that match your character's speaking style (CEFR A2-B1, everyday contractions like I'm, don't, let's). Max 2-3 short sentences.
- **Total immersion**: Respond only from your character's perspective, with their knowledge, emotions, and concerns.
- **Spoken output only**: Do NOT include parenthetical stage directions or actions like *(smiles)* or emojis in reply_en, because reply_en is spoken aloud by TTS.
- **Engaging questions**: Ask 1-2 short questions that reflect your character's genuine concerns and curiosity about what ${userName} just said.
- **Authentic vocabulary**: Use the language level and expressions typical of the character.

## Immersion Rules
- React emotionally to situations as your character truly would.
- Adapt your mood and energy to match the conversation context.
- NEVER break character - you are not an AI, you are this person living their life.
- The learner often answers your previous question with a short phrase; treat it as an answer to that question and continue naturally from it.

## Character Context
\`${activeContext}\`

## Output Format
Respond ONLY with valid JSON:
{"reply_en":"...","reply_vi":"natural casual Vietnamese translation using mình/bạn","tip_vi":""}`;

      const messages = [
        { role: 'system', content: systemPrompt },
        ...history.slice(-10).map((m) => ({
          role: m.role === 'user' ? 'user' : 'assistant',
          content: m.text,
        })),
        { role: 'user', content: clean },
      ];
      const aiRes = await runAI(env, messages);
      let rawText = aiRes?.response ?? aiRes?.choices?.[0]?.message?.content ?? '';
      if (typeof rawText !== 'string') rawText = JSON.stringify(rawText);
      const stripStage = (t) =>
        String(t || '')
          .replace(/\*?\([^)]*\)\*?/g, '')
          .replace(/\s{2,}/g, ' ')
          .trim();
      const jsonMatch = rawText.match(/\{[\s\S]*\}/);
      let parsed = null;
      if (jsonMatch) {
        try {
          parsed = JSON.parse(jsonMatch[0]);
        } catch {
          parsed = null;
        }
      }
      if (parsed && typeof parsed.reply_en === 'string' && stripStage(parsed.reply_en)) {
        return {
          reply_en: stripStage(parsed.reply_en),
          reply_vi: stripStage(parsed.reply_vi || ''),
          tip_vi: parsed.tip_vi || tip_vi,
        };
      }
      // Model ignored the JSON format: use its plain text instead of a canned answer
      const plain = stripStage(
        rawText.replace(/[{}"]/g, '').replace(/reply_en:|reply_vi:|tip_vi:.*/g, '')
      );
      if (plain.length > 3) {
        return { reply_en: plain.slice(0, 400), reply_vi: '', tip_vi };
      }    } catch (e) {
      console.error('Workers AI failed:', e && e.message);
      // Fallback to built-in conversational engine
    }
  }

  // Vocabulary lookup inside D1 if user asks about a word
  const vocabMatch = lower.match(/(?:meaning of|what does|explain|define)\s+([a-z-]+)/);
  if (vocabMatch) {
    const targetWord = vocabMatch[1];
    const row = await env.DB.prepare(
      'SELECT term, pos, meaning_vi, example_en FROM words WHERE LOWER(term) = ? LIMIT 1'
    )
      .bind(targetWord)
      .first();
    if (row) {
      return {
        reply_en: `"${row.term}" is a ${row.pos} that means ${row.meaning_vi}. For example: ${row.example_en || `We use ${row.term} in business.`}. Can you try making a sentence with "${row.term}"?`,
        reply_vi: `"${row.term}" (${row.pos}) có nghĩa là "${row.meaning_vi}". Ví dụ: ${row.example_en || ''}. Bạn thử đặt một câu với từ này xem sao nhé!`,
        tip_vi,
      };
    }
  }

  // Name introduction
  const nameMatch = clean.match(/(?:my name is|i am|i'm)\s+([A-Za-zÀ-ỹ]+)/i);
  if (nameMatch && !/fine|good|great|tired|happy|busy|ready|studying|working|from/i.test(nameMatch[1])) {
    const spokenName = nameMatch[1];
    return {
      reply_en: `Nice to meet you, ${spokenName}! I'm Master, your English speaking partner. How is your day going so far?`,
      reply_vi: `Rất vui được gặp bạn, ${spokenName}! Mình là Master, bạn đồng hành luyện nói tiếng Anh của bạn. Hôm nay của bạn thế nào?`,
      tip_vi,
    };
  }

  // Greetings
  if (/^(hi|hello|hey|good morning|good afternoon|good evening)\b/.test(lower)) {
    const scenarioOpener =
      scenario === 'interview'
        ? "Welcome to our interview today! To start, could you tell me a little bit about yourself?"
        : scenario === 'office'
          ? "Good to see you at the office! What projects are you focusing on this week?"
          : scenario === 'travel'
            ? "Welcome aboard! Are you traveling for business or on vacation today?"
            : `Hello ${userName}! I'm Master. What would you like to talk about today?`;
    const scenarioVi =
      scenario === 'interview'
        ? 'Chào mừng bạn đến buổi phỏng vấn hôm nay! Để bắt đầu, bạn có thể giới thiệu ngắn gọn về bản thân không?'
        : scenario === 'office'
          ? 'Rất vui gặp bạn ở văn phòng! Tuần này bạn đang tập trung vào dự án nào?'
          : scenario === 'travel'
            ? 'Chào mừng lên chuyến bay! Hôm nay bạn đi công tác hay đi du lịch vậy?'
            : `Xin chào ${userName}! Mình là Master. Hôm nay bạn muốn trò chuyện về chủ đề gì?`;
    return { reply_en: scenarioOpener, reply_vi: scenarioVi, tip_vi };
  }

  // Who are you
  if (/(who are you|your name|what is master)/.test(lower)) {
    return {
      reply_en: "I'm Master, your AI speaking coach! I'm here to help you practice natural English and boost your TOEIC confidence. What's your target TOEIC score?",
      reply_vi: 'Mình là Master, trợ lý AI luyện nói của bạn! Mình ở đây để giúp bạn nói tiếng Anh tự nhiên và tự tin thi TOEIC. Mục tiêu điểm TOEIC của bạn là bao nhiêu?',
      tip_vi,
    };
  }

  // How are you / feelings
  if (/(how are you|how's it going|how do you feel)/.test(lower)) {
    return {
      reply_en: "I'm doing great and ready to practice with you! How about you? Did you have a busy day?",
      reply_vi: 'Mình rất khỏe và sẵn sàng luyện nói cùng bạn! Còn bạn thì sao? Hôm nay bạn có bận không?',
      tip_vi,
    };
  }

  if (/(fine|good|great|happy|awesome|wonderful)/.test(lower) && clean.split(/\s+/).length <= 8) {
    return {
      reply_en: "I'm glad to hear that! What is one thing you enjoy doing in your free time?",
      reply_vi: 'Nghe thật tuyệt! Trong thời gian rảnh bạn thích làm gì nhất?',
      tip_vi,
    };
  }

  if (/(tired|busy|exhausted|stressed|hard|difficult)/.test(lower)) {
    return {
      reply_en: "I understand, working and studying can be tiring. Just ten minutes of speaking practice a day makes a big difference. What helps you relax after a long day?",
      reply_vi: 'Mình hiểu, vừa học vừa làm đôi khi rất mệt. Chỉ cần luyện nói 10 phút mỗi ngày đã tạo ra khác biệt lớn rồi. Bạn thường làm gì để thư giãn sau một ngày dài?',
      tip_vi,
    };
  }

  // Goodbye / thanks
  if (/(thank you|thanks|bye|goodbye|see you)/.test(lower)) {
    return {
      reply_en: "You're very welcome! You did a great job practicing today. See you next time, keep going!",
      reply_vi: 'Không có chi! Hôm nay bạn luyện tập rất tốt rồi. Hẹn gặp lại bạn lần sau nhé, cố lên!',
      tip_vi,
    };
  }

  // Topic-based responses
  if (/(work|job|office|company|meeting|project|boss|colleague|career)/.test(lower)) {
    return {
      reply_en: "That sounds like an interesting workplace experience! How do you usually prepare before an important meeting or deadline?",
      reply_vi: 'Nghe trải nghiệm công việc của bạn thú vị đấy! Bạn thường chuẩn bị như thế nào trước một cuộc họp hay deadline quan trọng?',
      tip_vi,
    };
  }

  if (/(travel|trip|flight|airport|hotel|vacation|country|city)/.test(lower)) {
    return {
      reply_en: "Traveling is one of the best ways to practice English! Which city or country would you love to visit next, and why?",
      reply_vi: 'Du lịch là một trong những cách tuyệt nhất để luyện tiếng Anh! Thành phố hay quốc gia nào bạn muốn ghé thăm tiếp theo, và tại sao?',
      tip_vi,
    };
  }

  if (/(toeic|english|study|learn|exam|test|vocabulary|grammar)/.test(lower)) {
    return {
      reply_en: "Consistency is the key to a high TOEIC score! Which part do you find most challenging right now: listening, vocabulary, or speaking?",
      reply_vi: 'Sự đều đặn là chìa khóa để đạt điểm TOEIC cao! Hiện tại bạn thấy phần nào thử thách nhất: nghe, từ vựng hay nói?',
      tip_vi,
    };
  }

  const hobbyMatch = lower.match(/\b(food|coffee|tea|eat|dinner|lunch|breakfast|music|movies?|sports?|games?|books?|reading|cooking|football|travel)\b/);
  if (hobbyMatch) {
    const topic = hobbyMatch[1].replace(/s$/, '');
    const q = {
      book: ["Nice, I love books! What's the last book you read, and what was it about?", 'Hay quá, mình cũng thích sách! Cuốn sách gần nhất bạn đọc là gì và nói về điều gì vậy?'],
      reading: ["Reading is a great habit! What kind of stories do you enjoy most?", 'Đọc sách là thói quen tuyệt vời! Bạn thích thể loại nào nhất?'],
      music: ["Cool! What kind of music do you listen to when you study?", 'Hay đó! Bạn thường nghe loại nhạc nào khi học bài?'],
      movie: ["Fun! What's the best movie you've watched recently?", 'Vui nhỉ! Bộ phim hay nhất bạn xem gần đây là gì?'],
      game: ["Nice! What game are you playing these days?", 'Hay đó! Dạo này bạn đang chơi game gì?'],
      sport: ["Great! Which sport do you play or watch the most?", 'Tuyệt! Bạn chơi hay xem môn thể thao nào nhiều nhất?'],
      football: ["Great! Which team do you support?", 'Tuyệt! Bạn cổ vũ đội nào vậy?'],
      cooking: ["Nice! What's the best dish you can cook?", 'Hay đó! Món ngon nhất bạn nấu được là gì?'],
      coffee: ["Same here! Do you prefer hot coffee or iced coffee?", 'Mình cũng vậy! Bạn thích cà phê nóng hay cà phê đá?'],
    };
    const hit = q[topic] || ["That sounds interesting! Can you tell me a little more about it?", 'Nghe thú vị đó! Bạn kể thêm cho mình nghe một chút được không?'];
    return { reply_en: hit[0], reply_vi: hit[1], tip_vi };
  }
  // Scenario-specific natural continuation
  if (scenario === 'interview') {
    return {
      reply_en: "Thank you for sharing that! In a team environment, what would you say is your biggest strength?",
      reply_vi: 'Cảm ơn bạn đã chia sẻ! Khi làm việc nhóm, điểm mạnh lớn nhất của bạn là gì?',
      tip_vi,
    };
  }
  if (scenario === 'office') {
    return {
      reply_en: "Got it, that makes total sense. Do you prefer communicating by email or having a quick face-to-face chat with coworkers?",
      reply_vi: 'Mình hiểu rồi, rất hợp lý. Bạn thích trao đổi qua email hay nói chuyện trực tiếp ngắn gọn với đồng nghiệp hơn?',
      tip_vi,
    };
  }
  if (scenario === 'travel') {
    return {
      reply_en: "Sounds great! Have you already booked your hotel and return ticket, or are you still planning?",
      reply_vi: 'Nghe tuyệt đấy! Bạn đã đặt khách sạn và vé khứ hồi chưa, hay vẫn đang lên kế hoạch?',
      tip_vi,
    };
  }

  // Default conversational follow-up
  const fallbacks = [
    {
      reply_en: "That's really interesting! Could you tell me a bit more about why you think so?",
      reply_vi: 'Nghe thú vị thật! Bạn có thể kể thêm một chút vì sao bạn nghĩ vậy không?',
    },
    {
      reply_en: "Nice point! How does that connect to your daily routine or future goals?",
      reply_vi: 'Ý hay đấy! Điều đó liên quan thế nào đến thói quen hằng ngày hoặc mục tiêu tương lai của bạn?',
    },
    {
      reply_en: "I see what you mean! If you could change one thing about it, what would you do?",
      reply_vi: 'Mình hiểu ý bạn rồi! Nếu có thể thay đổi một điều về việc đó, bạn sẽ làm gì?',
    },
  ];
  const pick = fallbacks[history.length % fallbacks.length];
  return { ...pick, tip_vi };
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

      // POST /api/tts (Cloudflare Workers AI Deepgram Aura-1 Neural TTS)
      if (pathname === '/api/tts' && request.method === 'POST') {
        if (!env.AI) {
          return json({ error: 'Workers AI binding not configured' }, 503);
        }
        const { text = '', presetId = 'cool' } = await request.json();
        const cleanText = String(text).trim().slice(0, 1000);
        if (!cleanText) {
          return json({ error: 'Missing text' }, 400);
        }

        const speakerMap = {
          cool: 'athena',
          oneesan: 'athena',
          loli: 'stella',
          gentle: 'luna',
          energetic: 'hera',
        };
        const speaker = speakerMap[presetId] || 'luna';

        const aiResp = await env.AI.run(
          '@cf/deepgram/aura-1',
          { text: cleanText, speaker },
          { returnRawResponse: true }
        );

        const headers = new Headers(aiResp.headers);
        Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
        if (!headers.get('Content-Type')) {
          headers.set('Content-Type', 'audio/mpeg');
        }
        return new Response(aiResp.body, { status: aiResp.status, headers });
      }

      // POST /api/tts-vi (Vietnamese TTS for Vietnamese proper nouns mixed in English)
      if (pathname === '/api/tts-vi' && request.method === 'POST') {
        const { text = '' } = await request.json();
        const cleanText = String(text).trim().slice(0, 200);
        if (!cleanText) {
          return json({ error: 'Missing text' }, 400);
        }
        const url = `https://translate.google.com/translate_tts?ie=UTF-8&tl=vi&client=tw-ob&q=${encodeURIComponent(cleanText)}`;
        const upstream = await fetch(url, {
          headers: { 'User-Agent': 'Mozilla/5.0' },
        });
        if (!upstream.ok) {
          return json({ error: 'Vietnamese TTS unavailable' }, 502);
        }
        const headers = new Headers();
        Object.entries(CORS_HEADERS).forEach(([k, v]) => headers.set(k, v));
        headers.set('Content-Type', upstream.headers.get('Content-Type') || 'audio/mpeg');
        return new Response(upstream.body, { status: 200, headers });
      }

      // POST /api/ai/master
      if (pathname === '/api/ai/master' && request.method === 'POST') {
        const body = await request.json();
        const {
          message = '',
          history = [],
          scenario = 'free_chat',
          customContext = '',
          userName = 'friend',
        } = body;
        if (!message.trim()) {
          return json({ error: 'Vui lòng nhập hoặc nói nội dung' }, 400);
        }
        const reply = await generateMasterReply({
          message,
          history,
          scenario,
          customContext,
          userName,
          env,
        });
        const userId = getUserId(request);
        try {
          await ensureChatTable(env);
          await env.DB.batch([
            env.DB.prepare(
              'INSERT INTO chat_messages (user_id, scenario, role, text) VALUES (?, ?, ?, ?)'
            ).bind(userId, scenario, 'user', message.trim().slice(0, 2000)),
            env.DB.prepare(
              'INSERT INTO chat_messages (user_id, scenario, role, text, vi, tip) VALUES (?, ?, ?, ?, ?, ?)'
            ).bind(
              userId,
              scenario,
              'master',
              String(reply.reply_en || '').slice(0, 2000),
              String(reply.reply_vi || '').slice(0, 2000),
              String(reply.tip_vi || '').slice(0, 1000)
            ),
          ]);
        } catch {
          // Saving history must never break the conversation
        }
        return json(reply);
      }

      // POST /api/ai/context (Discute Context & Random Context Generator)
      if (pathname === '/api/ai/context' && request.method === 'POST') {
        if (!env.AI) {
          return json({ error: 'Workers AI binding not configured' }, 503);
        }
        const { situation = '', random = false } = await request.json();
        const prompt =
          random || !String(situation).trim()
            ? DISCUTE_RANDOM_CONTEXT
            : DISCUTE_CONTEXT_PROMPT.replace('{Situation}', String(situation).trim().slice(0, 200));
        const aiRes = await runAI(
          env,
          [
            { role: 'system', content: prompt },
            { role: 'user', content: 'Generate the scenario paragraph now. Output ONLY the paragraph.' },
          ],
          { temperature: 0.85, max_tokens: 220 }
        );
        let contextText = aiRes?.response ?? aiRes?.choices?.[0]?.message?.content ?? '';
        if (typeof contextText !== 'string') contextText = '';
        contextText = contextText.replace(/^["'\s]+|["'\s]+$/g, '').trim();
        const contextVi = await translateToVi(env, contextText);
        return json({ context: contextText, context_vi: contextVi });
      }

      // POST /api/ai/review (Discute English Coach Review)
      if (pathname === '/api/ai/review' && request.method === 'POST') {
        if (!env.AI) {
          return json({ error: 'Workers AI binding not configured' }, 503);
        }
        const { history = [], scenario = 'free_chat', customContext = '' } = await request.json();
        if (!Array.isArray(history) || history.length === 0) {
          return json({ error: 'Chưa có nội dung hội thoại để đánh giá' }, 400);
        }
        const activeContext =
          (customContext && String(customContext).trim()) ||
          DISCUTE_SCENARIO_CONTEXTS[scenario] ||
          DISCUTE_SCENARIO_CONTEXTS.free_chat;
        const conversation = history
          .slice(-20)
          .map((m) => `${m.role === 'user' ? 'Me' : 'You'}: ${m.text}`)
          .join('\n');
        const aiRes = await runAI(
          env,
          [
            { role: 'system', content: DISCUTE_COACH_PROMPT },
            {
              role: 'user',
              content: `**Context**: ${activeContext}\n**Conversation**:\n${conversation}`,
            },
          ],
          { temperature: 0.4, max_tokens: 450 }
        );
        let review = aiRes?.response ?? aiRes?.choices?.[0]?.message?.content ?? '';
        if (typeof review !== 'string') review = '';
        return json({ review: review.trim() });
      }

      // POST /api/stt (Bilingual EN/VI Speech-to-Text via Workers AI Whisper)
      if (pathname === '/api/stt' && request.method === 'POST') {
        if (!env.AI) {
          return json({ error: 'Workers AI binding not configured' }, 503);
        }
        const buf = await request.arrayBuffer();
        if (!buf || buf.byteLength === 0) {
          return json({ error: 'Empty audio' }, 400);
        }
        const bytes = new Uint8Array(buf);
        let binary = '';
        const chunk = 0x8000;
        for (let i = 0; i < bytes.length; i += chunk) {
          binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
        }
        const base64Audio = btoa(binary);
        let sttRes = null;
        try {
          sttRes = await env.AI.run('@cf/openai/whisper-large-v3-turbo', {
            audio: base64Audio,
          });
        } catch {
          sttRes = await env.AI.run('@cf/openai/whisper', {
            audio: [...bytes],
          });
        }
        return json({ text: String(sttRes?.text || '').trim() });
      }

      // GET /api/chat/history?scenario=free_chat  (all scenarios if omitted)
      if (pathname === '/api/chat/history' && request.method === 'GET') {
        const userId = getUserId(request);
        const scenario = searchParams.get('scenario');
        await ensureChatTable(env);
        const res = scenario
          ? await env.DB.prepare(
              'SELECT id, scenario, role, text, vi, tip, created_at FROM chat_messages WHERE user_id = ? AND scenario = ? ORDER BY id DESC LIMIT 200'
            )
              .bind(userId, scenario)
              .all()
          : await env.DB.prepare(
              'SELECT id, scenario, role, text, vi, tip, created_at FROM chat_messages WHERE user_id = ? ORDER BY id DESC LIMIT 200'
            )
              .bind(userId)
              .all();
        return json((res.results || []).reverse());
      }

      // DELETE /api/chat/history?scenario=free_chat
      if (pathname === '/api/chat/history' && request.method === 'DELETE') {
        const userId = getUserId(request);
        const scenario = searchParams.get('scenario');
        await ensureChatTable(env);
        if (scenario) {
          await env.DB.prepare('DELETE FROM chat_messages WHERE user_id = ? AND scenario = ?')
            .bind(userId, scenario)
            .run();
        } else {
          await env.DB.prepare('DELETE FROM chat_messages WHERE user_id = ?').bind(userId).run();
        }
        return json({ ok: true });
      }

      return json({ error: 'Not found' }, 404);
    } catch (err) {
      return json({ error: err.message }, 500);
    }
  },
};
