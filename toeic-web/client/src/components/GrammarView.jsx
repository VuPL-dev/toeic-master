import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { speakText } from '../utils/speech';
import { Volume2, Clock, Sparkles, BookMarked, Lightbulb } from 'lucide-react';
import { DreamyCard } from './DreamyEffects';

export default function GrammarView() {
  const [tab, setTab] = useState('tense');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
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
        </div>
      </DreamyCard>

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
    </div>
  );
}
