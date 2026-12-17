import { useEffect, useState } from 'react';
import { api } from '../utils/api';
import { speakText } from '../utils/speech';
import { Volume2, Star, CheckCircle2, Search, ChevronLeft, ChevronRight, Layers } from 'lucide-react';
import { DreamyCard } from './DreamyEffects';

export default function VocabularyView({
  topics,
  selectedTopic,
  onTopicChange,
  onSelectWord,
  lastWordUpdate,
  onUpdateProgress,
  externalSearch,
}) {
  const [words, setWords] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [stage, setStage] = useState('all');
  const [status, setStatus] = useState('all');
  const [bookmarked, setBookmarked] = useState(false);
  const [q, setQ] = useState(externalSearch?.term || '');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (externalSearch?.ts) {
      setQ(externalSearch.term || '');
    }
  }, [externalSearch]);

  useEffect(() => {
    setPage(1);
  }, [selectedTopic, stage, status, bookmarked, q]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .getWords({
        topic: selectedTopic,
        stage,
        status,
        bookmarked: bookmarked ? 'true' : undefined,
        q,
        page,
        limit: 24,
      })
      .then((res) => {
        if (!active) return;
        setWords(res.items);
        setTotal(res.total);
        setTotalPages(res.totalPages || 1);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [selectedTopic, stage, status, bookmarked, q, page]);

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

  return (
    <div className="space-y-5">
      {/* Header & Filter Bar */}
      <DreamyCard className="rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A]">
              Kho từ vựng TOEIC ({total.toLocaleString()} từ)
            </h1>
            <p className="text-xs text-slate-600">
              Nhấn vào từ bất kỳ để xem biến thể từ (n, v, adj, adv), collocation và câu ví dụ
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-600 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Tìm từ tiếng Anh hoặc nghĩa..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white/55 border border-white/50 text-sm text-[#0F172A] placeholder-slate-500 focus:outline-none focus:border-[#A78BFA]"
            />
          </div>
        </div>

        {/* Topic Pills */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            onClick={() => onTopicChange('all')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
              selectedTopic === 'all'
                ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
            }`}
          >
            Tất cả chủ đề
          </button>
          {topics.map((t) => (
            <button
              key={t.slug}
              onClick={() => onTopicChange(t.slug)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                selectedTopic === t.slug
                  ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                  : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
              }`}
            >
              {t.name_vi} ({t.word_count})
            </button>
          ))}
        </div>

        {/* Stage & Status Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={stage}
            onChange={(e) => setStage(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white/75 text-[#0F172A] border border-white/50 text-xs font-medium focus:outline-none focus:border-[#A78BFA]"
          >
            <option value="all">Tất cả giai đoạn</option>
            <option value="1">Giai đoạn 1 (Nền tảng 1000)</option>
            <option value="2">Giai đoạn 2 (Trọng tâm 1000)</option>
            <option value="3">Giai đoạn 3 (600+ 500)</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-1.5 rounded-xl bg-white/75 text-[#0F172A] border border-white/50 text-xs font-medium focus:outline-none focus:border-[#A78BFA]"
          >
            <option value="all">Mọi trạng thái</option>
            <option value="new">Chưa học</option>
            <option value="learning">Đang học</option>
            <option value="mastered">Đã thuộc</option>
          </select>

          <button
            onClick={() => setBookmarked(!bookmarked)}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
              bookmarked
                ? 'bg-[#F472B6]/15 border-[#F472B6]/40 text-pink-700'
                : 'bg-white/55 border-white/50 text-slate-700 hover:text-[#0F172A]'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${bookmarked ? 'fill-[#F472B6]' : ''}`} />
            Từ yêu thích
          </button>
        </div>
      </DreamyCard>

      {/* Words Grid with 3D Tilt & Mouse Spotlight */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-32 rounded-2xl bg-white/55 border border-white/50 animate-pulse" />
          ))}
        </div>
      ) : words.length === 0 ? (
        <DreamyCard className="rounded-2xl p-10 text-center text-slate-600">
          Không tìm thấy từ vựng phù hợp với bộ lọc hiện tại.
        </DreamyCard>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {words.map((w) => {
            const varCount = Array.isArray(w.variants) ? w.variants.length : 0;
            return (
              <DreamyCard
                key={w.id}
                tilt
                onClick={() => onSelectWord(w)}
                className="group rounded-2xl p-4 cursor-pointer flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[11px] font-mono text-slate-600">#{w.global_stt}</span>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-semibold bg-[#A78BFA]/20 text-[#A78BFA]">
                          {w.pos}
                        </span>
                        {varCount > 1 && (
                          <span className="flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-[#34D399]/15 text-[#34D399] font-medium">
                            <Layers className="w-3 h-3" />
                            {varCount} biến thể
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-bold text-[#0F172A] group-hover:text-[#A78BFA] transition mt-1 truncate">
                        {w.term}
                      </h3>
                    </div>

                    <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => speakText(w.term)}
                        className="p-2 rounded-xl bg-white/65 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-[#0F172A] transition cursor-pointer"
                        title="Nghe phát âm"
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => onUpdateProgress(w.id, { is_bookmarked: !w.is_bookmarked })}
                        className={`p-2 rounded-xl transition cursor-pointer ${
                          w.is_bookmarked
                            ? 'bg-[#F472B6]/20 text-[#F472B6]'
                            : 'bg-white/65 text-slate-600 hover:text-[#F472B6]'
                        }`}
                        title="Lưu từ khó"
                      >
                        <Star className={`w-4 h-4 ${w.is_bookmarked ? 'fill-[#F472B6]' : ''}`} />
                      </button>
                    </div>
                  </div>
                  <p className="text-sm text-slate-700 mt-1 line-clamp-2">{w.meaning_vi}</p>
                </div>

                <div className="flex items-center justify-between gap-2 mt-3 pt-3 border-t border-white/50">
                  <span className="text-[11px] text-slate-600 truncate">{w.topic_name_vi}</span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onUpdateProgress(w.id, {
                        status: w.status === 'mastered' ? 'learning' : 'mastered',
                      });
                    }}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition cursor-pointer ${
                      w.status === 'mastered'
                        ? 'bg-[#34D399] text-[#0B0E17]'
                        : 'bg-white/65 text-slate-700 hover:bg-[#0F172A] hover:text-white'
                    }`}
                  >
                    <CheckCircle2 className="w-3 h-3" />
                    {w.status === 'mastered' ? 'Đã thuộc' : 'Học xong'}
                  </button>
                </div>
              </DreamyCard>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <DreamyCard className="rounded-2xl px-4 py-3 flex items-center justify-between">
          <span className="text-xs text-slate-600">
            Trang <strong className="text-[#0F172A]">{page}</strong> / {totalPages} ({total} từ)
          </span>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="p-2 rounded-xl bg-white/65 text-slate-700 disabled:opacity-35 hover:bg-white/20 transition cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="p-2 rounded-xl bg-white/65 text-slate-700 disabled:opacity-35 hover:bg-white/20 transition cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </DreamyCard>
      )}
    </div>
  );
}
