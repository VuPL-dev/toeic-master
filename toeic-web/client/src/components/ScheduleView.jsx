import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { speakText } from '../utils/speech';
import { Volume2, CheckCircle2, Calendar, Layers, Sparkles } from 'lucide-react';
import { DreamyCard, MagneticButton } from './DreamyEffects';

export default function ScheduleView({
  onSelectWord,
  onUpdateProgress,
  lastWordUpdate,
  onStartDailyExam,
}) {
  const [perDay, setPerDay] = useState(10);
  const [day, setDay] = useState(1);
  const [words, setWords] = useState([]);
  const [loading, setLoading] = useState(false);

  const totalDays = Math.ceil(2500 / perDay);

  useEffect(() => {
    if (day > totalDays) setDay(1);
  }, [perDay, totalDays, day]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getWords({ day, perDay, limit: perDay })
      .then((res) => {
        if (active) setWords(res.items || []);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [day, perDay]);

  useEffect(() => {
    if (!lastWordUpdate) return;
    setWords((prev) =>
      prev.map((w) =>
        w.id === lastWordUpdate.wordId
          ? { ...w, status: lastWordUpdate.status, is_bookmarked: lastWordUpdate.is_bookmarked }
          : w
      )
    );
  }, [lastWordUpdate]);

  const startStt = (day - 1) * perDay + 1;
  const endStt = Math.min(2500, day * perDay);
  const masteredToday = words.filter((w) => w.status === 'mastered').length;

  return (
    <div className="space-y-5">
      {/* Schedule Header */}
      <DreamyCard className="rounded-3xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
            <Calendar className="w-5 h-5 text-[#A78BFA]" />
            Lộ trình học từ vựng theo ngày ({totalDays} ngày)
          </h1>
          <p className="text-xs text-slate-600 mt-0.5">
            Đang xem <strong className="text-[#34D399]">Ngày {day}</strong> (STT {startStt}–{endStt}) • Hoàn thành {masteredToday}/{words.length} từ
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-slate-600">Số từ/ngày:</span>
          {[10, 15, 20].map((n) => (
            <button
              key={n}
              onClick={() => setPerDay(n)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                perDay === n
                  ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                  : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
              }`}
            >
              {n} từ/ngày
            </button>
          ))}
          {onStartDailyExam && (
            <MagneticButton
              onClick={() => onStartDailyExam(day, perDay)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-[#A78BFA] via-[#F472B6] to-[#34D399] text-[#0F172A] text-xs font-bold ml-1"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Luyện thi {perDay} từ Ngày {day}
            </MagneticButton>
          )}
        </div>
      </DreamyCard>

      {/* Quick Day Selector */}
      <DreamyCard className="rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <span className="text-xs font-bold text-slate-700">Chọn nhanh ngày học</span>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setDay((d) => Math.max(1, d - 1))}
              disabled={day <= 1}
              className="px-2.5 py-1 rounded-lg bg-white/65 border border-white/50 text-xs font-bold text-slate-700 hover:bg-[#0F172A] hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              ← Trước
            </button>
            <input
              type="number"
              min={1}
              max={totalDays}
              value={day}
              onChange={(e) => setDay(Math.min(totalDays, Math.max(1, Number(e.target.value) || 1)))}
              className="w-20 px-2.5 py-1 rounded-lg bg-white/65 border border-white/50 text-xs font-semibold text-[#0F172A] text-center"
            />
            <span className="text-xs text-slate-600">/ {totalDays}</span>
            <button
              onClick={() => setDay((d) => Math.min(totalDays, d + 1))}
              disabled={day >= totalDays}
              className="px-2.5 py-1 rounded-lg bg-white/65 border border-white/50 text-xs font-bold text-slate-700 hover:bg-[#0F172A] hover:text-white disabled:opacity-40 transition cursor-pointer"
            >
              Sau →
            </button>
          </div>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(() => {
            const windowSize = 30;
            const start = Math.max(1, Math.min(totalDays - windowSize + 1, day - Math.floor(windowSize / 2)));
            const count = Math.min(windowSize, totalDays);
            return Array.from({ length: count }, (_, i) => start + i).map((d) => (
              <button
                key={d}
                onClick={() => setDay(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  day === d
                    ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                    : 'bg-white/55 text-slate-700 hover:bg-white/85 hover:text-[#0F172A]'
                }`}
              >
                Ngày {d}
              </button>
            ));
          })()}
        </div>
      </DreamyCard>

      {/* Words for Selected Day */}
      {loading ? (
        <div className="space-y-2.5">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-16 rounded-2xl bg-white/55 border border-white/50 animate-pulse" />
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          {words.map((w) => (
            <DreamyCard
              key={w.id}
              tilt
              onClick={() => onSelectWord(w)}
              className="rounded-2xl px-5 py-3.5 cursor-pointer"
            >
              <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
                <div className="flex items-center gap-4 min-w-0">
                  <span className="text-xs font-mono text-slate-600 w-9">#{w.global_stt}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-base font-bold text-[#0F172A]">{w.term}</span>
                      <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-[#A78BFA]/20 text-[#A78BFA]">
                        {w.pos}
                      </span>
                      {Array.isArray(w.variants) && w.variants.length > 1 && (
                        <span className="flex items-center gap-1 text-[11px] text-[#34D399] font-medium">
                          <Layers className="w-3 h-3" /> {w.variants.length} biến thể
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 mt-0.5">{w.meaning_vi}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => speakText(w.term)}
                    className="p-2 rounded-xl bg-white/65 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-[#0F172A] transition cursor-pointer"
                    title="Nghe phát âm"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() =>
                      onUpdateProgress(w.id, {
                        status: w.status === 'mastered' ? 'learning' : 'mastered',
                      })
                    }
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                      w.status === 'mastered'
                        ? 'bg-[#34D399] text-[#0B0E17]'
                        : 'bg-white/65 text-slate-700 hover:bg-[#0F172A] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {w.status === 'mastered' ? 'Đã thuộc' : 'Hoàn thành'}
                  </button>
                </div>
              </div>
            </DreamyCard>
          ))}
        </div>
      )}
    </div>
  );
}
