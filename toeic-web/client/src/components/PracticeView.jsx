import { useEffect, useState, useCallback } from 'react';
import { api } from '../utils/api';
import { speakText } from '../utils/speech';
import {
  Volume2,
  RotateCw,
  CheckCircle2,
  XCircle,
  Trophy,
  RefreshCw,
  Calendar,
  Layers,
  BookOpen,
  ArrowLeftRight,
  History,
  ChevronDown,
  ChevronUp,
  Star,
  Shuffle,
} from 'lucide-react';
import { DreamyCard, MagneticButton } from './DreamyEffects';

export default function PracticeView({ topics, onUpdateProgress, initialQuizConfig }) {
  const [mode, setMode] = useState(initialQuizConfig?.mode || 'daily');
  const [day, setDay] = useState(initialQuizConfig?.day || 1);
  const [perDay, setPerDay] = useState(initialQuizConfig?.perDay || 10);
  const [stage, setStage] = useState('1');
  const [topic, setTopic] = useState('all');
  const [count, setCount] = useState(20);
  const [direction, setDirection] = useState('mixed');
  const [reviewSource, setReviewSource] = useState('bookmarked'); // 'bookmarked' | 'unmastered'
  const [flashSource, setFlashSource] = useState('topic'); // 'topic' | 'day' | 'stage' | 'bookmarked' | 'unmastered'
  const [flashRandom, setFlashRandom] = useState(false);

  const [cards, setCards] = useState([]);
  const [cardIdx, setCardIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);

  const [questions, setQuestions] = useState([]);
  const [qIdx, setQIdx] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [score, setScore] = useState(0);
  const [quizDone, setQuizDone] = useState(false);
  const [loading, setLoading] = useState(false);

  const [historyItems, setHistoryItems] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [expandedHistId, setExpandedHistId] = useState(null);

  useEffect(() => {
    if (initialQuizConfig?.day) {
      setMode('daily');
      setDay(initialQuizConfig.day);
      setPerDay(initialQuizConfig.perDay || 10);
    }
  }, [initialQuizConfig]);

  const totalDays = Math.ceil(2500 / perDay);

  const loadQuiz = () => {
    setLoading(true);
    const params = { direction };
    if (mode === 'daily') {
      params.day = day;
      params.perDay = perDay;
      params.count = perDay;
    } else if (mode === 'stage') {
      params.stage = stage;
      params.count = count;
    } else if (mode === 'topic') {
      params.topic = topic;
      params.count = count;
    } else if (mode === 'review') {
      if (reviewSource === 'bookmarked') params.bookmarked = 'true';
      else params.status = 'unmastered';
      params.count = count;
    }

    api
      .getQuiz(params)
      .then((res) => {
        setQuestions(res.questions || []);
        setQIdx(0);
        setSelectedOpt(null);
        setAnswers([]);
        setScore(0);
        setQuizDone(false);
      })
      .finally(() => setLoading(false));
  };

  const loadFlashcards = useCallback(() => {
    const params = { limit: 25, page: 1, random: flashRandom ? 'true' : undefined };
    if (flashSource === 'topic') params.topic = topic;
    else if (flashSource === 'day') {
      params.day = day;
      params.perDay = perDay;
      params.limit = perDay;
    } else if (flashSource === 'stage') params.stage = stage;
    else if (flashSource === 'bookmarked') params.bookmarked = 'true';
    else if (flashSource === 'unmastered') params.status = 'unmastered';

    api.getWords(params).then((res) => {
      setCards(res.items || []);
      setCardIdx(0);
      setFlipped(false);
    });
  }, [flashSource, flashRandom, topic, day, perDay, stage]);

  useEffect(() => {
    if (mode === 'flashcard') {
      loadFlashcards();
    } else if (mode === 'history') {
      setHistoryLoading(true);
      api
        .getQuizHistory()
        .then((res) => setHistoryItems(res || []))
        .finally(() => setHistoryLoading(false));
    } else {
      loadQuiz();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, day, perDay, stage, topic, count, direction, reviewSource, loadFlashcards]);

  const currentCard = cards[cardIdx];
  const currentQ = questions[qIdx];

  const getExamLabel = () => {
    if (mode === 'daily') return `Ngày ${day} (${perDay} từ)`;
    if (mode === 'stage') {
      if (stage === 'all') return `Full 3 Giai đoạn (${questions.length} câu)`;
      return `Giai đoạn ${stage} (${questions.length} câu)`;
    }
    if (mode === 'review') {
      return reviewSource === 'bookmarked'
        ? `Ôn từ yêu thích (${questions.length} câu)`
        : `Ôn từ chưa thuộc (${questions.length} câu)`;
    }
    const tName = topics.find((t) => t.slug === topic)?.name_vi || 'Tất cả chủ đề';
    return `${tName} (${questions.length} câu)`;
  };

  const handleAnswer = (opt) => {
    if (selectedOpt !== null) return;
    setSelectedOpt(opt);
    const isRight = opt === currentQ.correct_answer;
    const nextAnswers = [...answers, { q: currentQ, selected: opt, isRight }];
    const nextScore = score + (isRight ? 1 : 0);
    if (isRight) setScore(nextScore);
    setAnswers(nextAnswers);

    setTimeout(() => {
      if (qIdx + 1 < questions.length) {
        setQIdx((i) => i + 1);
        setSelectedOpt(null);
      } else {
        setQuizDone(true);
        api.submitQuiz({
          correctCount: nextScore,
          totalQuestions: questions.length,
          mode,
          label: getExamLabel(),
          direction,
          details: nextAnswers.map((a) => ({
            term: a.q.term,
            pos: a.q.pos,
            meaning_vi: a.q.meaning_vi,
            selected: a.selected,
            correct_answer: a.q.correct_answer,
            isRight: a.isRight,
          })),
        });
      }
    }, 850);
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (mode === 'flashcard' && currentCard) {
        if (e.code === 'Space') {
          e.preventDefault();
          setFlipped((f) => !f);
        } else if (e.key === 'ArrowRight') {
          e.preventDefault();
          setFlipped(false);
          setCardIdx((i) => (i + 1) % cards.length);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          setFlipped(false);
          setCardIdx((i) => (i - 1 + cards.length) % cards.length);
        } else if (e.key === 'r' || e.key === 'R' || e.key === 's' || e.key === 'S') {
          speakText(currentCard.term);
        }
      } else if (mode !== 'flashcard' && mode !== 'history' && !quizDone && currentQ) {
        if (['1', '2', '3', '4'].includes(e.key)) {
          const idx = Number(e.key) - 1;
          if (currentQ.options?.[idx] !== undefined) {
            handleAnswer(currentQ.options[idx]);
          }
        } else if (e.key === 'r' || e.key === 'R' || e.key === 's' || e.key === 'S') {
          speakText(currentQ.term);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, currentCard, cards.length, quizDone, currentQ, selectedOpt, qIdx, score, answers]);

  return (
    <div className="space-y-6">
      {/* Mode Selector Header */}
      <DreamyCard className="rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'daily', label: 'Luyện thi từng ngày', icon: Calendar },
              { id: 'stage', label: 'Luyện thi Full giai đoạn', icon: Layers },
              { id: 'topic', label: 'Thi theo chủ đề', icon: BookOpen },
              { id: 'review', label: 'Ôn từ yếu / Đã lưu', icon: Star },
              { id: 'flashcard', label: 'Flashcard 3D', icon: null },
              { id: 'history', label: 'Lịch sử thi', icon: History },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    mode === m.id
                      ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-[#0F172A] shadow-[0_0_18px_rgba(167,139,250,0.4)]'
                      : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4" />}
                  {m.label}
                </button>
              );
            })}
          </div>

          {mode !== 'flashcard' && mode !== 'history' && (
            <div className="flex items-center gap-1 bg-white/55 p-1 rounded-xl border border-white/50">
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#A78BFA] ml-2" />
              {[
                { id: 'mixed', label: 'Trộn Anh ↔ Việt' },
                { id: 'en_to_vi', label: 'Từ → Nghĩa' },
                { id: 'vi_to_en', label: 'Nghĩa → Từ' },
              ].map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDirection(d.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    direction === d.id
                      ? 'bg-[#A78BFA] text-white'
                      : 'text-slate-700 hover:text-[#0F172A]'
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Sub-filters */}
        {mode === 'daily' && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/50">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-600">Chọn ngày:</span>
              <input
                type="number"
                min={1}
                max={totalDays}
                value={day}
                onChange={(e) => setDay(Math.min(totalDays, Math.max(1, Number(e.target.value) || 1)))}
                className="w-20 px-2.5 py-1.5 rounded-xl bg-white/55 border border-white/50 text-xs font-bold text-[#0F172A] text-center"
              />
              <span className="text-xs text-slate-500">/ {totalDays} ngày</span>
            </div>

            <div className="flex items-center gap-1.5">
              {[10, 15, 20].map((n) => (
                <button
                  key={n}
                  onClick={() => setPerDay(n)}
                  className={`px-2.5 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer ${
                    perDay === n
                      ? 'bg-[#A78BFA]/20 text-[#A78BFA] border border-[#A78BFA]/40'
                      : 'bg-white/55 text-slate-600 border border-white/50'
                  }`}
                >
                  {n} từ/ngày
                </button>
              ))}
            </div>

            <span className="text-xs font-semibold text-[#34D399]">
              Đang thi đúng {perDay} từ của Ngày {day} (STT {(day - 1) * perDay + 1}–{Math.min(2500, day * perDay)})
            </span>
          </div>
        )}

        {mode === 'stage' && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/50">
            <select
              value={stage}
              onChange={(e) => setStage(e.target.value)}
              className="px-3.5 py-2 rounded-xl bg-white/75 text-[#0F172A] border border-white/50 text-xs font-semibold focus:outline-none focus:border-[#A78BFA]"
            >
              <option value="1">Giai đoạn 1 — 1.000 từ nền tảng</option>
              <option value="2">Giai đoạn 2 — 1.000 từ trọng tâm</option>
              <option value="3">Giai đoạn 3 — 500 từ nâng cao 600+</option>
              <option value="all">Full 3 Giai đoạn (2.500 từ)</option>
            </select>

            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-600">Số câu:</span>
              {[10, 20, 30, 50].map((c) => (
                <button
                  key={c}
                  onClick={() => setCount(c)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    count === c
                      ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                      : 'bg-white/55 text-slate-700 border border-white/50'
                  }`}
                >
                  {c} câu
                </button>
              ))}
            </div>
          </div>
        )}

        {mode === 'review' && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/50">
            <div className="flex items-center gap-1.5">
              {[
                { id: 'bookmarked', label: 'Từ yêu thích (Bookmark)' },
                { id: 'unmastered', label: 'Từ chưa thuộc' },
              ].map((src) => (
                <button
                  key={src.id}
                  onClick={() => setReviewSource(src.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    reviewSource === src.id
                      ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                      : 'bg-white/55 text-slate-700 border border-white/50'
                  }`}
                >
                  {src.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-slate-600">Số câu:</span>
              {[10, 20, 30].map((c) => (
                <button
                  key={c}
                  onClick={() => setCount(c)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    count === c
                      ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                      : 'bg-white/55 text-slate-700 border border-white/50'
                  }`}
                >
                  {c} câu
                </button>
              ))}
            </div>
          </div>
        )}

        {(mode === 'topic' || mode === 'flashcard') && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/50">
            {mode === 'flashcard' && (
              <select
                value={flashSource}
                onChange={(e) => setFlashSource(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white/75 text-[#0F172A] border border-white/50 text-xs font-semibold focus:outline-none focus:border-[#A78BFA]"
              >
                <option value="topic">Nguồn: Theo chủ đề</option>
                <option value="day">Nguồn: Theo ngày học</option>
                <option value="stage">Nguồn: Theo giai đoạn</option>
                <option value="bookmarked">Nguồn: Từ yêu thích</option>
                <option value="unmastered">Nguồn: Từ chưa thuộc</option>
              </select>
            )}

            {(mode === 'topic' || (mode === 'flashcard' && flashSource === 'topic')) && (
              <select
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white/75 text-[#0F172A] border border-white/50 text-xs font-semibold focus:outline-none focus:border-[#A78BFA]"
              >
                <option value="all">Tất cả chủ đề</option>
                {topics.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.name_vi}
                  </option>
                ))}
              </select>
            )}

            {mode === 'flashcard' && flashSource === 'day' && (
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-600">Ngày:</span>
                <input
                  type="number"
                  min={1}
                  max={totalDays}
                  value={day}
                  onChange={(e) => setDay(Math.min(totalDays, Math.max(1, Number(e.target.value) || 1)))}
                  className="w-20 px-2.5 py-1.5 rounded-xl bg-white/65 border border-white/50 text-xs font-bold text-[#0F172A] text-center"
                />
              </div>
            )}

            {mode === 'flashcard' && flashSource === 'stage' && (
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value)}
                className="px-3.5 py-2 rounded-xl bg-white/75 text-[#0F172A] border border-white/50 text-xs font-semibold focus:outline-none focus:border-[#A78BFA]"
              >
                <option value="1">Giai đoạn 1 (Nền tảng)</option>
                <option value="2">Giai đoạn 2 (Trọng tâm)</option>
                <option value="3">Giai đoạn 3 (600+)</option>
              </select>
            )}

            {mode === 'flashcard' && (
              <div className="flex items-center gap-2 ml-auto">
                <button
                  onClick={() => setFlashRandom((r) => !r)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                    flashRandom
                      ? 'bg-[#A78BFA] text-white border-[#A78BFA]'
                      : 'bg-white/65 text-slate-700 border-white/50 hover:text-[#0F172A]'
                  }`}
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  Xáo trộn
                </button>
                <button
                  onClick={loadFlashcards}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/65 border border-white/50 text-xs font-bold text-slate-700 hover:text-[#0F172A] transition cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Đổi bộ thẻ
                </button>
              </div>
            )}

            {mode === 'topic' && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-slate-600">Số câu:</span>
                {[10, 20, 30].map((c) => (
                  <button
                    key={c}
                    onClick={() => setCount(c)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                      count === c
                        ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                        : 'bg-white/55 text-slate-700 border border-white/50'
                    }`}
                  >
                    {c} câu
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </DreamyCard>

      {/* FLASHCARD MODE */}
      {mode === 'flashcard' && cards.length === 0 && (
        <DreamyCard className="max-w-xl mx-auto rounded-3xl p-10 text-center text-slate-600 text-sm">
          Chưa có từ nào trong nguồn thẻ này (ví dụ bạn chưa gắn sao từ yêu thích nào). Hãy thử chọn nguồn khác hoặc đánh dấu từ trong mục Từ vựng!
        </DreamyCard>
      )}
      {mode === 'flashcard' && currentCard && (
        <div className="max-w-xl mx-auto space-y-5">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>
              Thẻ <strong className="text-white">{cardIdx + 1}</strong> / {cards.length}
            </span>
            <span>Nhấn vào thẻ để lật xem nghĩa & ví dụ</span>
          </div>

          <div
            onClick={() => setFlipped(!flipped)}
            className="perspective-1000 cursor-pointer select-none"
          >
            <div
              className={`relative h-80 w-full transition-transform duration-500 transform-style-3d ${
                flipped ? 'rotate-y-180' : ''
              }`}
            >
              <div className="absolute inset-0 backface-hidden rounded-3xl bg-white/85 backdrop-blur-2xl border border-white/15 p-8 flex flex-col items-center justify-center text-center shadow-2xl">
                <span className="px-3 py-1 rounded-full text-xs font-mono font-semibold bg-[#A78BFA]/20 text-[#A78BFA] mb-4">
                  {currentCard.pos} • #{currentCard.global_stt}
                </span>
                <h2 className="text-4xl font-extrabold text-[#0F172A] tracking-tight">
                  {currentCard.term}
                </h2>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(currentCard.term);
                  }}
                  className="mt-5 flex items-center gap-2 px-4 py-2 rounded-xl bg-white/65 hover:bg-[#A78BFA] text-[#A78BFA] hover:text-[#0F172A] text-sm font-semibold transition cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  Nghe phát âm
                </button>
                <span className="mt-6 text-xs text-slate-600 flex items-center gap-1">
                  <RotateCw className="w-3.5 h-3.5" /> Chạm để lật mặt sau
                </span>
              </div>

              <div className="absolute inset-0 backface-hidden rotate-y-180 rounded-3xl bg-gradient-to-br from-[#1d1633]/95 to-[#112229]/95 backdrop-blur-2xl border border-[#A78BFA]/35 p-8 flex flex-col items-center justify-center text-center shadow-2xl">
                <span className="text-xs uppercase tracking-wider text-[#34D399] font-bold mb-2">
                  Nghĩa tiếng Việt
                </span>
                <h3 className="text-2xl font-bold text-white mb-3">{currentCard.meaning_vi}</h3>
                {currentCard.collocation && (
                  <p className="text-xs text-slate-200 bg-white/10 border border-white/15 px-3 py-1.5 rounded-lg mb-3">
                    {currentCard.collocation}
                  </p>
                )}
                {currentCard.example_en && (
                  <p className="text-sm text-slate-300 italic max-w-md">"{currentCard.example_en}"</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <button
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i - 1 + cards.length) % cards.length);
              }}
              className="px-4 py-2.5 rounded-xl bg-white/55 border border-white/50 text-sm font-semibold text-slate-700 hover:text-[#0F172A] cursor-pointer"
            >
              ← Thẻ trước
            </button>

            <MagneticButton
              onClick={() => {
                onUpdateProgress(currentCard.id, { status: 'mastered' });
                setFlipped(false);
                setCardIdx((i) => (i + 1) % cards.length);
              }}
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#34D399] to-[#A78BFA] text-[#0B0E17] text-sm font-bold"
            >
              <CheckCircle2 className="w-4 h-4" />
              Đã thuộc & Tiếp theo
            </MagneticButton>

            <button
              onClick={() => {
                setFlipped(false);
                setCardIdx((i) => (i + 1) % cards.length);
              }}
              className="px-4 py-2.5 rounded-xl bg-white/55 border border-white/50 text-sm font-semibold text-slate-700 hover:text-[#0F172A] cursor-pointer"
            >
              Thẻ sau →
            </button>
          </div>
          <p className="text-center text-[11px] text-slate-400">
            Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">Space</kbd> lật thẻ •{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">←</kbd>{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">→</kbd> chuyển thẻ •{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-slate-200">R</kbd> nghe phát âm
          </p>
        </div>
      )}

      {/* HISTORY MODE */}
      {mode === 'history' && (
        <div className="max-w-3xl mx-auto space-y-3">
          {historyLoading ? (
            <div className="space-y-2.5">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="h-20 rounded-2xl bg-white/55 border border-white/50 animate-pulse" />
              ))}
            </div>
          ) : historyItems.length === 0 ? (
            <DreamyCard className="rounded-2xl p-10 text-center text-slate-600">
              Bạn chưa hoàn thành bài luyện thi nào. Hãy thử làm 1 bài ở tab Luyện thi từng ngày hoặc Full giai đoạn!
            </DreamyCard>
          ) : (
            historyItems.map((h) => {
              const pct = h.total_questions ? Math.round((h.score / h.total_questions) * 100) : 0;
              const isExpanded = expandedHistId === h.id;
              const details = Array.isArray(h.details) ? h.details : [];
              return (
                <DreamyCard key={h.id} className="rounded-2xl overflow-hidden">
                  <button
                    onClick={() => setExpandedHistId(isExpanded ? null : h.id)}
                    className="w-full flex flex-wrap items-center justify-between gap-3 px-5 py-4 text-left hover:bg-white/55 transition cursor-pointer"
                  >
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-[#0F172A] text-sm">{h.label}</span>
                        <span className="px-2 py-0.5 rounded-full text-[11px] bg-[#A78BFA]/20 text-[#A78BFA] font-semibold">
                          {h.direction === 'vi_to_en'
                            ? 'Nghĩa → Từ'
                            : h.direction === 'en_to_vi'
                              ? 'Từ → Nghĩa'
                              : 'Trộn Anh ↔ Việt'}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1">
                        {new Date(h.created_at).toLocaleString('vi-VN')}
                      </p>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <span className="text-base font-extrabold text-[#34D399]">
                          {h.score}/{h.total_questions}
                        </span>
                        <span className="ml-2 text-xs font-semibold text-slate-600">({pct}%)</span>
                      </div>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-600" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-600" />
                      )}
                    </div>
                  </button>

                  {isExpanded && details.length > 0 && (
                    <div className="px-5 pb-4 pt-2 border-t border-white/50 space-y-2 bg-black/20">
                      {details.map((d, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center justify-between gap-3 rounded-xl px-3.5 py-2.5 border ${
                            d.isRight
                              ? 'bg-[#34D399]/10 border-[#34D399]/30'
                              : 'bg-[#F472B6]/10 border-[#F472B6]/30'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-[#0F172A] text-sm">{d.term}</span>
                              <span className="text-xs text-slate-600">({d.pos})</span>
                            </div>
                            <p className="text-xs text-slate-700">{d.meaning_vi}</p>
                            {!d.isRight && (
                              <p className="text-[11px] text-[#F472B6] font-medium">
                                Đã chọn: {d.selected}
                              </p>
                            )}
                          </div>
                          <button
                            onClick={() => speakText(d.term)}
                            className="p-1.5 rounded-lg bg-white/65 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-[#0F172A] transition cursor-pointer shrink-0"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </DreamyCard>
              );
            })
          )}
        </div>
      )}

      {/* QUIZ MODES */}
      {mode !== 'flashcard' && mode !== 'history' && (
        <div className="max-w-2xl mx-auto">
          {loading ? (
            <div className="h-72 rounded-3xl bg-white/55 border border-white/50 animate-pulse" />
          ) : quizDone ? (
            <div className="space-y-5">
              <DreamyCard className="rounded-3xl p-8 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#A78BFA]/20 text-[#A78BFA] flex items-center justify-center mx-auto">
                  <Trophy className="w-8 h-8" />
                </div>
                <h2 className="text-2xl font-extrabold text-[#0F172A]">Hoàn thành bài luyện thi!</h2>
                <p className="text-4xl font-black text-emerald-600">
                  {score} / {questions.length}
                </p>
                <p className="text-sm text-slate-600">
                  Tỷ lệ chính xác:{' '}
                  <strong className="text-[#0F172A]">
                    {questions.length ? Math.round((score / questions.length) * 100) : 0}%
                  </strong>
                </p>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <MagneticButton
                    onClick={loadQuiz}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white font-bold text-sm"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Thi lại đề mới
                  </MagneticButton>
                </div>
              </DreamyCard>

              <DreamyCard className="rounded-2xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-[#0F172A]">Xem lại đáp án</h3>
                <div className="space-y-2">
                  {answers.map((a, idx) => (
                    <div
                      key={idx}
                      className={`flex items-center justify-between gap-3 rounded-xl px-4 py-3 border ${
                        a.isRight
                          ? 'bg-[#34D399]/10 border-[#34D399]/30'
                          : 'bg-[#F472B6]/10 border-[#F472B6]/30'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#0F172A]">{a.q.term}</span>
                          <span className="text-xs text-slate-600">({a.q.pos})</span>
                        </div>
                        <p className="text-xs text-slate-700 mt-0.5">{a.q.meaning_vi}</p>
                        {!a.isRight && (
                          <p className="text-[11px] text-pink-600 font-medium mt-0.5">
                            Bạn đã chọn: {a.selected}
                          </p>
                        )}
                      </div>
                      <button
                        onClick={() => speakText(a.q.term)}
                        className="p-2 rounded-lg bg-white/65 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-[#0F172A] transition cursor-pointer shrink-0"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </DreamyCard>
            </div>
          ) : currentQ ? (
            <DreamyCard className="rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <span>
                    Câu <strong className="text-[#0F172A]">{qIdx + 1}</strong> / {questions.length}
                  </span>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#A78BFA]/20 text-violet-700">
                    {currentQ.qType === 'vi_to_en'
                      ? 'Nghĩa Việt → Chọn Từ Anh'
                      : 'Từ Anh → Chọn Nghĩa Việt'}
                  </span>
                </div>
                <span className="text-emerald-700 font-bold">Điểm: {score}</span>
              </div>

              <div className="text-center py-4">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-mono font-semibold bg-white/75 text-[#0F172A] border border-white/60">
                  {currentQ.pos} {currentQ.global_stt ? `• #${currentQ.global_stt}` : ''}
                </span>
                <div className="flex items-center justify-center gap-3 mt-2">
                  <h2 className="text-2xl sm:text-3xl font-extrabold text-[#0F172A]">
                    {currentQ.prompt}
                  </h2>
                  {currentQ.qType === 'en_to_vi' && (
                    <button
                      onClick={() => speakText(currentQ.term)}
                      className="p-2 rounded-xl bg-white/65 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-[#0F172A] transition cursor-pointer"
                      title="Nghe phát âm"
                    >
                      <Volume2 className="w-5 h-5" />
                    </button>
                  )}
                </div>
                {currentQ.qType === 'en_to_vi' && currentQ.example_en && (
                  <p className="text-xs text-slate-600 italic mt-2">"{currentQ.example_en}"</p>
                )}
              </div>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isSelected = selectedOpt === opt;
                  const isCorrect = opt === currentQ.correct_answer;
                  let cls =
                    'bg-white/65 border-white/60 text-[#0F172A] hover:border-[#A78BFA] hover:bg-white/90';
                  if (selectedOpt !== null) {
                    if (isCorrect) cls = 'bg-emerald-500/20 border-emerald-500 text-emerald-900 font-bold';
                    else if (isSelected) cls = 'bg-pink-500/20 border-pink-500 text-pink-900 font-bold';
                  }
                  return (
                    <button
                      key={idx}
                      onClick={() => handleAnswer(opt)}
                      className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition flex items-center justify-between cursor-pointer ${cls}`}
                    >
                      <span className="flex items-center gap-2.5">
                        <span className="w-5 h-5 rounded-md bg-slate-900/10 text-[11px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <span>{opt}</span>
                      </span>
                      {selectedOpt !== null && isCorrect && <CheckCircle2 className="w-4 h-4" />}
                      {selectedOpt !== null && isSelected && !isCorrect && (
                        <XCircle className="w-4 h-4" />
                      )}
                    </button>
                  );
                })}
              </div>
              <p className="text-center text-[11px] text-slate-500 pt-1">
                Phím tắt: <kbd className="px-1.5 py-0.5 rounded bg-slate-900/10 font-mono">1–4</kbd> chọn đáp án •{' '}
                <kbd className="px-1.5 py-0.5 rounded bg-slate-900/10 font-mono">R</kbd> phát âm
              </p>
            </DreamyCard>
          ) : (
            <DreamyCard className="rounded-3xl p-10 text-center text-slate-600 text-sm">
              Không tìm thấy câu hỏi phù hợp (nếu bạn đang chọn Ôn từ yêu thích, hãy đánh dấu sao ít nhất 1 từ trước).
            </DreamyCard>
          )}
        </div>
      )}
    </div>
  );
}
