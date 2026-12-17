import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  Briefcase,
  TrendingUp,
  MessageSquare,
  ShoppingBag,
  Plane,
  Package,
  HeartPulse,
  BookOpen,
  Layers,
  Zap,
  Volume2,
  Flame,
  Star,
  CheckCircle2,
  GraduationCap,
} from 'lucide-react';
import { speakText } from '../utils/speech';
import { DreamyCard, MagneticButton } from './DreamyEffects';

const ICON_MAP = {
  Briefcase,
  TrendingUp,
  MessageSquare,
  ShoppingBag,
  Plane,
  Package,
  HeartPulse,
  BookOpen,
  Layers,
  Zap,
};

export default function DashboardHome({
  user,
  dashboard,
  todayWords,
  currentDay = 1,
  onSelectTopic,
  onSelectWord,
  onNavigate,
  onUpdateProgress,
}) {
  const rootRef = useRef(null);
  const [activeBarIdx, setActiveBarIdx] = useState(5);

  const stats = dashboard?.stats || {
    total_words: 2500,
    mastered_count: 0,
    learning_count: 0,
    bookmarked_count: 0,
  };
  const stages = dashboard?.stages || [];
  const topics = dashboard?.topics || [];
  const logs = dashboard?.logs || [];

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayLog = logs.find((l) => l.study_date === todayStr) || {
    words_learned: 0,
    quizzes_taken: 0,
  };

  const streak = (() => {
    const activeDates = new Set(
      logs.filter((l) => (l.words_learned || 0) > 0 || (l.quizzes_taken || 0) > 0).map((l) => l.study_date)
    );
    let count = 0;
    const d = new Date();
    if (!activeDates.has(d.toISOString().slice(0, 10))) {
      d.setDate(d.getDate() - 1);
    }
    while (activeDates.has(d.toISOString().slice(0, 10))) {
      count++;
      d.setDate(d.getDate() - 1);
    }
    return count;
  })();

  const pct = stats.total_words
    ? Math.round((stats.mastered_count / stats.total_words) * 1000) / 10
    : 0;

  const chartBars = [
    { label: 'GĐ 1', value: stages[0]?.total || 1000 },
    { label: 'GĐ 2', value: stages[1]?.total || 1000 },
    { label: 'GĐ 3', value: stages[2]?.total || 500 },
    { label: 'Văn phòng', value: topics[0]?.word_count || 81 },
    { label: 'Kinh doanh', value: topics[1]?.word_count || 93 },
    { label: 'Colloc', value: topics[8]?.word_count || 1003 },
  ];

  const radius = 42;
  const C = 2 * Math.PI * radius;

  useEffect(() => {
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.gsap-glass-card',
        { y: 20, opacity: 0, scale: 0.98 },
        {
          y: 0,
          opacity: 1,
          scale: 1,
          duration: 0.55,
          stagger: 0.045,
          ease: 'power3.out',
          clearProps: 'transform',
        }
      );

      gsap.fromTo(
        '.gsap-bar',
        { scaleY: 0, transformOrigin: 'bottom center' },
        {
          scaleY: 1,
          duration: 0.8,
          stagger: 0.07,
          ease: 'back.out(1.2)',
          delay: 0.12,
        }
      );

      gsap.fromTo(
        '.gsap-donut-seg',
        { strokeDashoffset: C },
        {
          strokeDashoffset: (_i, el) => Number(el.dataset.targetOffset || 0),
          duration: 1.0,
          stagger: 0.12,
          ease: 'power3.out',
          delay: 0.18,
        }
      );

      document.querySelectorAll('.gsap-counter').forEach((el) => {
        const target = Number(el.dataset.target || 0);
        const obj = { val: 0 };
        gsap.to(obj, {
          val: target,
          duration: 0.8,
          ease: 'power2.out',
          onUpdate: () => {
            el.textContent = Math.round(obj.val).toLocaleString();
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, [C, stats.mastered_count, stats.learning_count, stats.bookmarked_count]);

  return (
    <div ref={rootRef} className="space-y-5">
      {/* Greeting Header */}
      <div className="gsap-glass-card flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-white">
            {(() => {
              const h = new Date().getHours();
              return h < 12 ? 'Chào buổi sáng' : h < 18 ? 'Chào buổi chiều' : 'Chào buổi tối';
            })()},{' '}
            <span className="bg-gradient-to-r from-[#34D399] via-[#A78BFA] to-[#F472B6] bg-clip-text text-transparent">
              {user?.name || 'Học viên'}
            </span>
          </h1>
          <p className="text-xs font-medium text-slate-300 mt-0.5">
            Lộ trình 2.500 từ TOEIC • 10 từ mới mỗi ngày • 31 chuyên đề ngữ pháp
          </p>
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-400/15 border border-amber-400/30 text-[11px] font-bold text-amber-200">
              <Flame className="w-3.5 h-3.5 text-amber-400" />
              Streak: {streak} ngày liên tục
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#34D399]/15 border border-[#34D399]/30 text-[11px] font-bold text-emerald-200">
              Hôm nay: {todayLog.words_learned || 0} từ đã thuộc • {todayLog.quizzes_taken || 0} bài thi
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => onNavigate('grammar')}
            className="px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-xl border border-white/25 text-xs font-bold text-white transition cursor-pointer"
          >
            Ngữ pháp & Thì
          </button>
          <MagneticButton
            onClick={() => onNavigate('practice')}
            className="px-4 py-2 rounded-full bg-gradient-to-r from-[#34D399] via-[#A78BFA] to-[#F472B6] text-xs font-bold text-white"
          >
            + Luyện thi ngay
          </MagneticButton>
        </div>
      </div>

      {/* Top Row: Bar Chart (7 cols) + Donut Ring (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <DreamyCard className="gsap-glass-card lg:col-span-7 rounded-3xl p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-extrabold text-[#0F172A]">Phân bổ từ vựng TOEIC</h2>
              <p className="text-xs font-medium text-slate-600">
                Di chuột vào cột để xem số lượng từ chi tiết
              </p>
            </div>
            <MagneticButton
              onClick={() => onNavigate('vocabulary')}
              className="px-3.5 py-1.5 rounded-full bg-[#0F172A] text-white text-[11px] font-bold"
            >
              Mở kho từ
            </MagneticButton>
          </div>

          <div className="relative h-[168px] mt-2 pl-10 pr-2">
            {/* Horizontal grid lines: 1000, 500, 0 */}
            {[
              { label: '1000', bottom: `${Math.round((1000 / 1200) * 136) + 24}px` },
              { label: '500', bottom: `${Math.round((500 / 1200) * 136) + 24}px` },
              { label: '0', bottom: '24px' },
            ].map((g) => (
              <div
                key={g.label}
                style={{ bottom: g.bottom }}
                className="absolute left-0 right-2 flex items-center pointer-events-none"
              >
                <span className="w-8 text-right pr-2 text-[10px] font-mono font-bold text-slate-600">
                  {g.label}
                </span>
                <div className="flex-1 border-b border-dashed border-slate-400/40" />
              </div>
            ))}

            <div className="relative z-10 h-full flex items-end justify-between gap-3">
              {chartBars.map((b, i) => {
                const barPx = Math.max(14, Math.round((b.value / 1200) * 136));
                const isSelected = activeBarIdx === i;
                return (
                  <div
                    key={b.label}
                    onMouseEnter={() => setActiveBarIdx(i)}
                    onClick={() => setActiveBarIdx(i)}
                    className="flex-1 flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <div className="w-full h-[136px] flex flex-col items-center justify-end relative">
                      {/* Hover-only dark tooltip */}
                      <span className="mb-1.5 px-2 py-0.5 rounded-md bg-[#0F172A] text-white text-[10px] font-mono font-bold shadow-md opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap">
                        {b.value.toLocaleString()}
                      </span>
                      <div
                        className={`gsap-bar w-full max-w-[44px] rounded-t-xl transition-all duration-200 ${
                          isSelected
                            ? 'bg-gradient-to-t from-[#34D399] to-[#06b6d4] shadow-[0_8px_20px_rgba(52,211,153,0.45)]'
                            : 'bg-gradient-to-t from-[#34D399]/75 to-[#22d3ee]/75 group-hover:from-[#34D399] group-hover:to-[#06b6d4]'
                        }`}
                        style={{ height: `${barPx}px` }}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-[#0F172A] truncate max-w-full h-5 leading-5">
                      {b.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </DreamyCard>

        <DreamyCard className="gsap-glass-card lg:col-span-5 rounded-3xl p-6 flex flex-col justify-between">
          <div>
            <h2 className="text-sm font-extrabold text-[#0F172A]">Tổng quan làm chủ</h2>
            <p className="text-xs font-medium text-slate-600">Tỷ lệ hoàn thành mục tiêu 2.500 từ</p>
          </div>

          <div className="flex items-center justify-center my-2 relative">
            <svg className="w-32 h-32 -rotate-90" viewBox="0 0 108 108">
              <circle
                cx="54"
                cy="54"
                r={radius}
                fill="none"
                stroke="rgba(15,23,42,0.08)"
                strokeWidth="12"
              />
              <circle
                className="gsap-donut-seg"
                data-target-offset="0"
                cx="54"
                cy="54"
                r={radius}
                fill="none"
                stroke="#34D399"
                strokeWidth="12"
                strokeDasharray={`${C * 0.4} ${C}`}
                strokeDashoffset={C}
              />
              <circle
                className="gsap-donut-seg"
                data-target-offset={-C * 0.42}
                cx="54"
                cy="54"
                r={radius}
                fill="none"
                stroke="#A78BFA"
                strokeWidth="12"
                strokeDasharray={`${C * 0.25} ${C}`}
                strokeDashoffset={C}
              />
              <circle
                className="gsap-donut-seg"
                data-target-offset={-C * 0.69}
                cx="54"
                cy="54"
                r={radius}
                fill="none"
                stroke="#F472B6"
                strokeWidth="12"
                strokeDasharray={`${C * 0.3} ${C}`}
                strokeDashoffset={C}
              />
            </svg>
            <div className="absolute text-center">
              <div className="text-xl font-black text-[#0F172A]">{stats.mastered_count}</div>
              <div className="text-[10px] font-bold text-slate-600">/ 2,500 ({pct}%)</div>
            </div>
          </div>

          {/* 4 horizontal mini rounded cards */}
          <div className="grid grid-cols-4 gap-2 pt-2">
            {[
              { label: 'GĐ 1', val: '1,000', dot: 'bg-[#34D399]' },
              { label: 'GĐ 2', val: '1,000', dot: 'bg-[#A78BFA]' },
              { label: 'GĐ 3', val: '500', dot: 'bg-[#F472B6]' },
              { label: 'Ngữ pháp', val: '31', dot: 'bg-[#0F172A]' },
            ].map((item) => (
              <div
                key={item.label}
                className="bg-white/50 rounded-xl p-2.5 text-center border border-white/40"
              >
                <div className="flex items-center justify-center gap-1 text-[10px] font-bold text-slate-700">
                  <span className={`w-2 h-2 rounded-full ${item.dot}`} />
                  {item.label}
                </div>
                <div className="text-xs font-mono font-extrabold text-[#0F172A] mt-0.5">
                  {item.val}
                </div>
              </div>
            ))}
          </div>
        </DreamyCard>
      </div>

      {/* 4 Frosted KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <DreamyCard tilt className="gsap-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="w-9 h-9 rounded-full bg-emerald-500/15 text-emerald-700 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" strokeWidth={2.4} />
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-700">
              +{pct}%
            </span>
          </div>
          <div
            className="gsap-counter text-2xl font-black text-[#0F172A]"
            data-target={stats.mastered_count}
          >
            {stats.mastered_count}
          </div>
          <div className="text-xs font-bold text-slate-600 mt-0.5">Từ đã thuộc</div>
        </DreamyCard>

        <DreamyCard tilt className="gsap-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="w-9 h-9 rounded-full bg-violet-500/15 text-violet-700 flex items-center justify-center">
              <Flame className="w-4 h-4" strokeWidth={2.4} />
            </span>
            <span className="text-[10px] font-bold text-slate-600">1–3–7 ngày</span>
          </div>
          <div
            className="gsap-counter text-2xl font-black text-[#0F172A]"
            data-target={stats.learning_count}
          >
            {stats.learning_count}
          </div>
          <div className="text-xs font-bold text-slate-600 mt-0.5">Đang ôn tập</div>
        </DreamyCard>

        <DreamyCard tilt className="gsap-glass-card rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <span className="w-9 h-9 rounded-full bg-pink-500/15 text-pink-600 flex items-center justify-center">
              <Star className="w-4 h-4" strokeWidth={2.4} />
            </span>
            <span className="text-[10px] font-bold text-slate-600">Cloud D1</span>
          </div>
          <div
            className="gsap-counter text-2xl font-black text-[#0F172A]"
            data-target={stats.bookmarked_count}
          >
            {stats.bookmarked_count}
          </div>
          <div className="text-xs font-bold text-slate-600 mt-0.5">Từ khó đã lưu</div>
        </DreamyCard>

        <DreamyCard
          tilt
          onClick={() => onNavigate('grammar')}
          className="gsap-glass-card rounded-2xl p-4 cursor-pointer"
        >
          <div className="flex items-center justify-between mb-3">
            <span className="w-9 h-9 rounded-full bg-sky-500/15 text-sky-700 flex items-center justify-center">
              <GraduationCap className="w-4 h-4" strokeWidth={2.4} />
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-500/15 text-sky-700">
              Full TOEIC
            </span>
          </div>
          <div className="gsap-counter text-2xl font-black text-[#0F172A]" data-target={31}>
            31
          </div>
          <div className="text-xs font-bold text-slate-600 mt-0.5">Chuyên đề ngữ pháp</div>
        </DreamyCard>
      </div>

      {/* Topic Groups Grid */}
      <div className="gsap-glass-card">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-extrabold text-white">10 Nhóm từ vựng theo chủ đề</h2>
          <button
            onClick={() => onSelectTopic('all')}
            className="text-xs font-bold text-[#34D399] hover:text-[#A78BFA] transition cursor-pointer"
          >
            Xem tất cả 2.500 từ →
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {topics.map((t) => {
            const Icon = ICON_MAP[t.icon] || Briefcase;
            const tpct = t.word_count ? Math.round((t.mastered_count / t.word_count) * 100) : 0;
            return (
              <DreamyCard
                key={t.id}
                as="button"
                tilt
                onClick={() => onSelectTopic(t.slug)}
                className="group text-left rounded-2xl p-4 cursor-pointer flex flex-col justify-between"
              >
                <div className="flex items-start justify-between gap-2 mb-3">
                  <div className="w-8 h-8 rounded-xl flex items-center justify-center bg-[#0F172A]/5 text-teal-700 group-hover:bg-[#0F172A] group-hover:text-white transition">
                    <Icon className="w-4 h-4" strokeWidth={2.3} />
                  </div>
                  <span className="text-xs font-mono font-extrabold text-[#0F172A]">
                    {t.word_count}
                  </span>
                </div>
                <div>
                  <h3 className="text-sm font-extrabold text-[#0F172A] line-clamp-1">{t.name_vi}</h3>
                  <p className="text-[11px] font-medium text-slate-600 mt-0.5 line-clamp-1">
                    {t.name_en}
                  </p>
                  <div className="mt-3 h-1.5 rounded-full bg-slate-900/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#34D399] to-[#A78BFA]"
                      style={{ width: `${Math.max(tpct, t.mastered_count > 0 ? 5 : 0)}%` }}
                    />
                  </div>
                </div>
              </DreamyCard>
            );
          })}
        </div>
      </div>

      {/* Today's 10 Words Preview */}
      <DreamyCard className="gsap-glass-card rounded-3xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              10 từ mục tiêu Ngày {currentDay} (STT {(currentDay - 1) * 10 + 1}–{Math.min(2500, currentDay * 10)})
            </h2>
            <p className="text-xs font-medium text-slate-600">
              Nhấn vào từ để xem biến thể (n, v, adj, adv) hoặc nhấn icon loa để nghe phát âm
            </p>
          </div>
          <button
            onClick={() => onNavigate('schedule')}
            className="px-3.5 py-1.5 rounded-full bg-[#0F172A] text-white hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
          >
            Mở Lộ trình 250 ngày →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {todayWords.map((w) => (
            <div
              key={w.id}
              onClick={() => onSelectWord(w)}
              className="flex items-center justify-between gap-3 rounded-xl bg-white/60 hover:bg-white/90 border border-white/70 px-4 py-3 transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="text-xs font-mono font-bold text-slate-500 w-6">
                  #{w.global_stt}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-extrabold text-[#0F172A] truncate">{w.term}</span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-teal-500/15 text-teal-800">
                      {w.pos}
                    </span>
                  </div>
                  <p className="text-xs font-medium text-slate-600 truncate">{w.meaning_vi}</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0" onClick={(e) => e.stopPropagation()}>
                <button
                  onClick={() => speakText(w.term)}
                  className="p-2 rounded-lg bg-white border border-slate-200/70 text-teal-700 hover:bg-teal-600 hover:text-white transition cursor-pointer"
                  title="Nghe phát âm"
                >
                  <Volume2 className="w-4 h-4" strokeWidth={2.3} />
                </button>
                <button
                  onClick={() =>
                    onUpdateProgress(w.id, {
                      status: w.status === 'mastered' ? 'learning' : 'mastered',
                    })
                  }
                  className={`p-2 rounded-lg transition cursor-pointer ${
                    w.status === 'mastered'
                      ? 'bg-[#34D399] text-[#0F172A]'
                      : 'bg-white border border-slate-200/70 text-slate-400 hover:text-[#0F172A]'
                  }`}
                  title="Đánh dấu đã thuộc"
                >
                  <CheckCircle2 className="w-4 h-4" strokeWidth={2.3} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </DreamyCard>
    </div>
  );
}
