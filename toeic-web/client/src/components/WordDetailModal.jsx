import { motion } from 'framer-motion';
import { Volume2, Star, CheckCircle2, Clock, X, Sparkles, BookOpen } from 'lucide-react';
import { speakText } from '../utils/speech';
import { useState } from 'react';
import { DreamyCard, MagneticButton } from './DreamyEffects';

export default function WordDetailModal({ word, onClose, onUpdateProgress }) {
  const [speakingKey, setSpeakingKey] = useState(null);

  if (!word) return null;

  const playAudio = (text, key, rate = 0.95) => {
    speakText(text, {
      rate,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey(null),
    });
  };

  const variants = Array.isArray(word.variants) ? word.variants : [];

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.94, y: 16 }}
        transition={{ type: 'spring', stiffness: 320, damping: 26 }}
        className="w-full max-w-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <DreamyCard dark className="rounded-3xl overflow-hidden max-h-[90vh] flex flex-col">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 p-6 border-b border-white/10 bg-white/5">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#A78BFA]/20 text-[#A78BFA] border border-[#A78BFA]/30">
                  Giai đoạn {word.stage} • #{word.global_stt}
                </span>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-white/10 text-slate-200">
                  {word.pos}
                </span>
                {word.topic_name_vi && (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#34D399]/15 text-[#34D399]">
                    {word.topic_name_vi}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3">
                <h2 className="text-3xl font-extrabold tracking-tight text-white">{word.term}</h2>
                <button
                  onClick={() => playAudio(word.term, 'main')}
                  className={`p-2.5 rounded-xl transition cursor-pointer ${
                    speakingKey === 'main'
                      ? 'bg-[#A78BFA] text-white scale-105'
                      : 'bg-white/10 text-[#A78BFA] hover:bg-[#A78BFA] hover:text-white'
                  }`}
                  title="Phát âm chuẩn (US)"
                >
                  <Volume2 className="w-5 h-5" />
                </button>
                <button
                  onClick={() => playAudio(word.term, 'slow', 0.65)}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white/10 text-slate-300 hover:text-white hover:bg-white/20 transition cursor-pointer"
                  title="Nghe chậm 0.65x"
                >
                  0.65x
                </button>
              </div>
              <p className="text-lg font-semibold text-[#34D399] mt-1">{word.meaning_vi}</p>
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5 overflow-y-auto">
            <div className="grid grid-cols-1 gap-3">
              {word.collocation && (
                <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#F472B6]" />
                    Cụm từ / Collocation thường gặp
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-slate-200 font-medium">{word.collocation}</p>
                    <button
                      onClick={() => playAudio(word.collocation, 'colloc')}
                      className="p-1.5 rounded-lg bg-white/10 text-slate-300 hover:text-[#A78BFA] transition cursor-pointer shrink-0"
                      title="Nghe cụm từ"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {word.example_en && (
                <div className="rounded-xl bg-white/5 border border-white/10 p-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-[#34D399]" />
                    Câu ví dụ ngữ cảnh TOEIC
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-slate-200 italic">"{word.example_en}"</p>
                    <button
                      onClick={() => playAudio(word.example_en, 'example')}
                      className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                        speakingKey === 'example'
                          ? 'bg-[#A78BFA] text-white'
                          : 'bg-white/10 text-slate-300 hover:text-[#A78BFA]'
                      }`}
                      title="Nghe câu ví dụ"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Word Family / Variants */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Biến thể & Gia đình từ (Word Family)
                </h3>
                <span className="text-xs text-slate-500">{variants.length} dạng từ</span>
              </div>

              {variants.length > 0 ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {variants.map((v, idx) => (
                    <div
                      key={`${v.word}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl bg-white/5 border border-white/10 hover:border-[#A78BFA]/50 px-3.5 py-2.5 transition"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-white truncate">{v.word}</span>
                          <span className="px-1.5 py-0.5 rounded text-[11px] font-mono font-semibold bg-[#A78BFA]/20 text-[#A78BFA]">
                            {v.pos}
                          </span>
                        </div>
                        <p className="text-xs text-slate-400 truncate mt-0.5">{v.meaning_vi}</p>
                      </div>
                      <button
                        onClick={() => playAudio(v.word, `var-${idx}`)}
                        className={`p-1.5 rounded-lg transition cursor-pointer shrink-0 ${
                          speakingKey === `var-${idx}`
                            ? 'bg-[#A78BFA] text-white'
                            : 'bg-white/10 text-slate-400 hover:text-[#A78BFA]'
                        }`}
                        title={`Nghe "${v.word}"`}
                      >
                        <Volume2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Chưa có biến thể mở rộng cho cụm từ này.</p>
              )}
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-5 border-t border-white/10 bg-[#0B0E17]/60">
            <button
              onClick={() => onUpdateProgress(word.id, { is_bookmarked: !word.is_bookmarked })}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                word.is_bookmarked
                  ? 'bg-[#F472B6]/15 border-[#F472B6]/40 text-[#F472B6]'
                  : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              <Star className={`w-4 h-4 ${word.is_bookmarked ? 'fill-[#F472B6]' : ''}`} />
              {word.is_bookmarked ? 'Đã lưu yêu thích' : 'Lưu từ khó'}
            </button>

            <div className="flex items-center gap-2">
              <button
                onClick={() => onUpdateProgress(word.id, { status: 'learning' })}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-semibold border transition cursor-pointer ${
                  word.status === 'learning'
                    ? 'bg-[#A78BFA]/20 border-[#A78BFA]/45 text-[#A78BFA]'
                    : 'bg-white/5 border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                <Clock className="w-4 h-4" />
                Đang học
              </button>
              <MagneticButton
                onClick={() => onUpdateProgress(word.id, { status: 'mastered' })}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold ${
                  word.status === 'mastered'
                    ? 'bg-[#34D399] text-[#0B0E17]'
                    : 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                }`}
              >
                <CheckCircle2 className="w-4 h-4" />
                {word.status === 'mastered' ? 'Đã thuộc ✓' : 'Đánh dấu đã thuộc'}
              </MagneticButton>
            </div>
          </div>
        </DreamyCard>
      </motion.div>
    </motion.div>
  );
}
