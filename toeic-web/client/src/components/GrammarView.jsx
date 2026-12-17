import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { speakText } from '../utils/speech';
import { Volume2, Clock, Sparkles, BookMarked, Lightbulb, CheckCircle2, XCircle, Trophy, RefreshCw, HelpCircle } from 'lucide-react';
import { DreamyCard, MagneticButton } from './DreamyEffects';
import { PART5_QUESTIONS } from '../data/part5Questions';

export default function GrammarView() {
  const [tab, setTab] = useState('tense');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  // Part 5 Quiz state
  const [quizCat, setQuizCat] = useState('all');
  const [qIdx, setQIdx] = useState(0);
  const [selected, setSelected] = useState(null);
  const [score, setScore] = useState(0);
  const [done, setDone] = useState(false);

  const quizList = quizCat === 'all' ? PART5_QUESTIONS : PART5_QUESTIONS.filter((q) => q.category === quizCat);
  const currentQ = quizList[qIdx];

  const resetQuiz = (cat = quizCat) => {
    setQuizCat(cat);
    setQIdx(0);
    setSelected(null);
    setScore(0);
    setDone(false);
  };

  useEffect(() => {
    if (tab === 'part5') return;
    let active = true;
    setLoading(true);
    api
      .getGrammar(tab)
      .then((res) => {
        if (active) setItems(res || []);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [tab]);

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <DreamyCard className="rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A]">
            Ngữ pháp, 12 Thì & Công thức câu TOEIC
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Tổng hợp đầy đủ 31 chuyên đề trọng tâm (12 thì, Wish, Điều kiện If, Đảo ngữ, Từ loại Part 5...)
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={() => setTab('tense')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'tense'
                ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
            }`}
          >
            <Clock className="w-4 h-4" />
            12 Thì Tiếng Anh
          </button>
          <button
            onClick={() => setTab('formula')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'formula'
                ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
            }`}
          >
            <Sparkles className="w-4 h-4" />
            Công thức câu (13)
          </button>
          <button
            onClick={() => setTab('phrase')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'phrase'
                ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
            }`}
          >
            <BookMarked className="w-4 h-4" />
            Cụm từ & Giới từ (6)
          </button>
          <button
            onClick={() => setTab('part5')}
            className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
              tab === 'part5'
                ? 'bg-gradient-to-r from-[#34D399] to-[#A78BFA] text-[#0B0E17]'
                : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
            }`}
          >
            <HelpCircle className="w-4 h-4" />
            Luyện tập Part 5 ({PART5_QUESTIONS.length})
          </button>
        </div>
      </DreamyCard>

      {/* Part 5 Interactive Quiz */}
      {tab === 'part5' ? (
        <div className="max-w-2xl mx-auto space-y-4">
          <DreamyCard className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'all', label: 'Tất cả (20)' },
                { id: 'tense', label: '12 Thì & Bị động' },
                { id: 'formula', label: 'Từ loại & Công thức' },
                { id: 'phrase', label: 'Giới từ & Liên từ' },
              ].map((c) => (
                <button
                  key={c.id}
                  onClick={() => resetQuiz(c.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    quizCat === c.id
                      ? 'bg-[#0F172A] text-white'
                      : 'bg-white/60 text-slate-700 hover:text-[#0F172A]'
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <span className="text-xs font-bold text-emerald-700">Điểm: {score}/{quizList.length}</span>
          </DreamyCard>

          {done ? (
            <DreamyCard className="rounded-3xl p-8 text-center space-y-4">
              <div className="w-16 h-16 rounded-2xl bg-[#A78BFA]/20 text-violet-700 flex items-center justify-center mx-auto">
                <Trophy className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-extrabold text-[#0F172A]">Hoàn thành luyện tập Part 5!</h2>
              <p className="text-4xl font-black text-emerald-600">
                {score} / {quizList.length}
              </p>
              <p className="text-sm text-slate-600">
                Tỷ lệ chính xác:{' '}
                <strong className="text-[#0F172A]">
                  {quizList.length ? Math.round((score / quizList.length) * 100) : 0}%
                </strong>
              </p>
              <MagneticButton
                onClick={() => resetQuiz(quizCat)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white font-bold text-sm"
              >
                <RefreshCw className="w-4 h-4" />
                Làm lại bộ câu hỏi
              </MagneticButton>
            </DreamyCard>
          ) : currentQ ? (
            <DreamyCard className="rounded-3xl p-6 space-y-5">
              <div className="flex items-center justify-between text-xs text-slate-600">
                <span>
                  Câu <strong className="text-[#0F172A]">{qIdx + 1}</strong> / {quizList.length}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-[#A78BFA]/20 text-violet-700 font-semibold">
                  TOEIC Part 5
                </span>
              </div>

              <p className="text-base sm:text-lg font-bold text-[#0F172A] leading-relaxed">
                {currentQ.question}
              </p>

              <div className="space-y-2.5">
                {currentQ.options.map((opt, idx) => {
                  const isSel = selected === opt;
                  const isRight = opt === currentQ.answer;
                  let cls = 'bg-white/65 border-white/60 text-[#0F172A] hover:border-[#A78BFA] hover:bg-white/90';
                  if (selected !== null) {
                    if (isRight) cls = 'bg-emerald-500/20 border-emerald-500 text-emerald-900 font-bold';
                    else if (isSel) cls = 'bg-pink-500/20 border-pink-500 text-pink-900 font-bold';
                  }
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        if (selected !== null) return;
                        setSelected(opt);
                        if (opt === currentQ.answer) setScore((s) => s + 1);
                      }}
                      className={`w-full text-left px-4 py-3 rounded-xl border text-sm font-medium transition flex items-center justify-between cursor-pointer ${cls}`}
                    >
                      <span>
                        <strong className="mr-2">{String.fromCharCode(65 + idx)}.</strong>
                        {opt}
                      </span>
                      {selected !== null && isRight && <CheckCircle2 className="w-4 h-4" />}
                      {selected !== null && isSel && !isRight && <XCircle className="w-4 h-4" />}
                    </button>
                  );
                })}
              </div>

              {selected !== null && (
                <div className="space-y-3 pt-1">
                  <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3.5 text-xs text-slate-800 leading-relaxed flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                    <span>{currentQ.explain}</span>
                  </div>
                  <div className="flex justify-end">
                    <MagneticButton
                      onClick={() => {
                        if (qIdx + 1 < quizList.length) {
                          setQIdx((i) => i + 1);
                          setSelected(null);
                        } else {
                          setDone(true);
                        }
                      }}
                      className="px-5 py-2 rounded-xl bg-gradient-to-r from-[#34D399] to-[#A78BFA] text-[#0B0E17] text-xs font-bold"
                    >
                      {qIdx + 1 < quizList.length ? 'Câu tiếp theo →' : 'Xem kết quả'}
                    </MagneticButton>
                  </div>
                </div>
              )}
            </DreamyCard>
          ) : null}
        </div>
      ) : (
      <>
      {/* Cards Grid */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-56 rounded-2xl bg-white/55 border border-white/50 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {items.map((g) => {
            const examples = Array.isArray(g.examples) ? g.examples : [];
            return (
              <DreamyCard
                key={g.id}
                className="rounded-3xl p-5 flex flex-col justify-between"
              >
                <div className="space-y-3">
                  <div>
                    <h2 className="text-lg font-bold text-[#0F172A]">{g.title}</h2>
                    {g.subtitle && <p className="text-xs font-semibold text-emerald-700 mt-0.5">{g.subtitle}</p>}
                  </div>

                  {g.formula && (
                    <pre className="rounded-xl bg-[#0B0E17]/90 border border-slate-800/40 text-[#C4B5FD] p-3.5 text-xs font-mono whitespace-pre-wrap leading-relaxed">
                      {g.formula}
                    </pre>
                  )}

                  <p className="text-sm text-slate-700 leading-relaxed">{g.usage_vi}</p>

                  {g.signals && (
                    <div className="text-xs text-slate-600">
                      <span className="font-bold text-[#0F172A]">Dấu hiệu nhận biết: </span>
                      <span className="text-pink-600 font-semibold">{g.signals}</span>
                    </div>
                  )}

                  {examples.length > 0 && (
                    <div className="space-y-2 pt-1">
                      <div className="text-xs font-bold uppercase tracking-wider text-slate-600">
                        Ví dụ minh họa
                      </div>
                      {examples.map((ex, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between gap-3 rounded-xl bg-white/55 border border-white/50 p-3"
                        >
                          <div>
                            <p className="text-sm text-[#0F172A] font-medium">{ex.en}</p>
                            <p className="text-xs text-slate-600 mt-0.5">{ex.vi}</p>
                          </div>
                          <button
                            onClick={() => speakText(ex.en)}
                            className="p-1.5 rounded-lg bg-white/65 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-[#0F172A] transition cursor-pointer shrink-0"
                            title="Nghe câu ví dụ"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {g.notes && (
                  <div className="mt-4 rounded-xl bg-pink-500/10 border border-pink-500/25 px-3.5 py-2.5 text-xs text-pink-900 font-medium flex items-start gap-2">
                    <Lightbulb className="w-4 h-4 text-pink-600 shrink-0 mt-0.5" />
                    <span>{g.notes}</span>
                  </div>
                )}
              </DreamyCard>
            );
          })}
        </div>
      )}
      </>
      )}
    </div>
  );
}
