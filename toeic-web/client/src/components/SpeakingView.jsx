import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import { speakText } from '../utils/speech';
import {
  Mic,
  MicOff,
  Volume2,
  BookOpen,
  FileText,
  MessageCircle,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Bot,
} from 'lucide-react';
import { DreamyCard, MagneticButton } from './DreamyEffects';
import { SPEAKING_READ_ALOUD, SPEAKING_QA_PROMPTS } from '../data/speakingPrompts';
import MasterChatPanel from './MasterChatPanel';

function normalizeWords(str) {
  return (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

function evaluateSpeech(expected, spoken) {
  const expTokens = normalizeWords(expected);
  const spkTokens = normalizeWords(spoken);
  if (expTokens.length === 0) return { score: 0, results: [] };

  const spkCounts = {};
  spkTokens.forEach((w) => {
    spkCounts[w] = (spkCounts[w] || 0) + 1;
  });

  const results = expTokens.map((w) => {
    if (spkCounts[w] > 0) {
      spkCounts[w] -= 1;
      return { word: w, matched: true };
    }
    return { word: w, matched: false };
  });

  const matchedCount = results.filter((r) => r.matched).length;
  const score = Math.round((matchedCount / expTokens.length) * 100);
  return { score, results };
}

export default function SpeakingView({ topics = [], user }) {
  const [mode, setMode] = useState('master'); // 'master' | 'word' | 'read_aloud' | 'qa'
  const [topic, setTopic] = useState('all');
  const [words, setWords] = useState([]);
  const [idx, setIdx] = useState(0);
  const [loading, setLoading] = useState(false);

  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interim, setInterim] = useState('');
  const [error, setError] = useState('');
  const [showSample, setShowSample] = useState(false);

  const recognitionRef = useRef(null);

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const stopListening = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    setListening(false);
  };

  useEffect(() => {
    return () => stopListening();
  }, []);

  useEffect(() => {
    stopListening();
    setTranscript('');
    setInterim('');
    setError('');
    setIdx(0);
    setShowSample(false);
  }, [mode, topic]);

  useEffect(() => {
    if (mode !== 'word') return;
    let active = true;
    setLoading(true);
    api
      .getWords({ topic, limit: 30, page: 1, random: 'true' })
      .then((res) => {
        if (active) setWords(res.items || []);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [mode, topic]);

  const list =
    mode === 'word'
      ? words
      : mode === 'read_aloud'
        ? SPEAKING_READ_ALOUD
        : SPEAKING_QA_PROMPTS;
  const current = list[idx];

  const expectedText =
    mode === 'word'
      ? current?.example_en || current?.term || ''
      : mode === 'read_aloud'
        ? current?.text || ''
        : current?.sample || '';

  const evaluation =
    transcript && expectedText && mode !== 'qa'
      ? evaluateSpeech(expectedText, transcript)
      : null;

  const startListening = () => {
    if (!SpeechRecognition) {
      setError('Trình duyệt hiện tại chưa hỗ trợ nhận diện giọng nói. Vui lòng dùng Google Chrome hoặc Microsoft Edge.');
      return;
    }
    if (listening) {
      stopListening();
      return;
    }

    setError('');
    setTranscript('');
    setInterim('');

    const rec = new SpeechRecognition();
    rec.lang = 'en-US';
    rec.continuous = mode !== 'word';
    rec.interimResults = true;

    let finalStr = '';
    rec.onresult = (e) => {
      let inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          finalStr += (finalStr ? ' ' : '') + res[0].transcript;
        } else {
          inter += res[0].transcript;
        }
      }
      if (finalStr) setTranscript(finalStr.trim());
      setInterim(inter.trim());
    };

    rec.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setError('Bạn chưa cấp quyền Micro cho trình duyệt. Hãy bật quyền Micro trên thanh địa chỉ.');
      } else if (e.error === 'no-speech') {
        setError('Không nghe thấy giọng nói. Hãy thử nói to và rõ hơn gần micro.');
      } else if (e.error !== 'aborted') {
        setError(`Lỗi nhận diện giọng nói: ${e.error}`);
      }
      setListening(false);
    };

    rec.onend = () => {
      setListening(false);
      setInterim('');
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const goItem = (delta) => {
    if (!list.length) return;
    stopListening();
    setTranscript('');
    setInterim('');
    setError('');
    setShowSample(false);
    setIdx((i) => (i + delta + list.length) % list.length);
  };

  return (
    <div className="space-y-5">
      {/* Header & Mode Selector */}
      <DreamyCard className="rounded-3xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-[#0F172A] flex items-center gap-2">
              <Mic className="w-5 h-5 text-[#A78BFA]" />
              Luyện nói tiếng Anh (TOEIC Speaking)
            </h1>
            <p className="text-xs text-slate-600 mt-0.5">
              Nghe phát âm chuẩn, nói vào micro và kiểm tra độ chính xác từng từ theo thời gian thực
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'master', label: 'Nói chuyện với Master AI', icon: Bot },
              { id: 'word', label: 'Đọc từ & câu ví dụ', icon: BookOpen },
              { id: 'read_aloud', label: 'Đọc đoạn văn (Part 1)', icon: FileText },
              { id: 'qa', label: 'Trả lời câu hỏi (Part 3)', icon: MessageCircle },
            ].map((m) => {
              const Icon = m.icon;
              return (
                <button
                  key={m.id}
                  onClick={() => setMode(m.id)}
                  className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                    mode === m.id
                      ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                      : 'bg-white/55 text-slate-700 hover:text-[#0F172A] border border-white/50'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {m.label}
                </button>
              );
            })}
          </div>
        </div>

        {mode === 'word' && (
          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-white/50">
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
            <span className="text-xs text-slate-600">
              {list.length ? `Bài ${idx + 1} / ${list.length}` : ''}
            </span>
          </div>
        )}
      </DreamyCard>

      {/* Main Practice Card */}
      {mode === 'master' ? (
        <MasterChatPanel user={user} />
      ) : loading ? (
        <div className="h-72 max-w-3xl mx-auto rounded-3xl bg-white/55 border border-white/50 animate-pulse" />
      ) : current ? (
        <DreamyCard className="max-w-3xl mx-auto rounded-3xl p-6 space-y-5">
          {/* Top navigation */}
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-bold text-violet-700 px-2.5 py-1 rounded-full bg-[#A78BFA]/20">
              {mode === 'word'
                ? `${current.pos} • #${current.global_stt}`
                : mode === 'read_aloud'
                  ? current.title
                  : current.topic}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => goItem(-1)}
                className="p-1.5 rounded-lg bg-white/65 border border-white/60 text-slate-700 hover:bg-[#0F172A] hover:text-white transition cursor-pointer"
                title="Bài trước"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="font-mono font-bold text-[#0F172A]">
                {idx + 1} / {list.length}
              </span>
              <button
                onClick={() => goItem(1)}
                className="p-1.5 rounded-lg bg-white/65 border border-white/60 text-slate-700 hover:bg-[#0F172A] hover:text-white transition cursor-pointer"
                title="Bài tiếp theo"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Prompt Content */}
          {mode === 'word' && (
            <div className="space-y-3 text-center py-2">
              <div className="flex items-center justify-center gap-3 flex-wrap">
                <h2 className="text-3xl font-extrabold text-[#0F172A]">{current.term}</h2>
                <button
                  onClick={() => speakText(current.term)}
                  className="p-2 rounded-xl bg-white/75 text-violet-700 hover:bg-[#A78BFA] hover:text-white transition cursor-pointer"
                  title="Nghe từ vựng"
                >
                  <Volume2 className="w-4 h-4" />
                </button>
                <button
                  onClick={() => speakText(current.term, { rate: 0.65 })}
                  className="px-2.5 py-1.5 rounded-lg bg-white/75 text-xs font-bold text-slate-700 hover:bg-[#0F172A] hover:text-white transition cursor-pointer"
                >
                  0.65x
                </button>
              </div>
              <p className="text-sm font-semibold text-emerald-700">{current.meaning_vi}</p>
              {current.example_en && (
                <div className="rounded-2xl bg-white/65 border border-white/70 p-4 text-left space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                      Câu mẫu cần đọc theo
                    </span>
                    <button
                      onClick={() => speakText(current.example_en)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#A78BFA]/15 text-violet-700 hover:bg-[#A78BFA] hover:text-white text-xs font-bold transition cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      Nghe câu mẫu
                    </button>
                  </div>
                  <p className="text-base font-semibold text-[#0F172A] leading-relaxed">
                    "{current.example_en}"
                  </p>
                </div>
              )}
            </div>
          )}

          {mode === 'read_aloud' && (
            <div className="rounded-2xl bg-white/65 border border-white/70 p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Đọc to đoạn văn bản sau
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => speakText(current.text, { rate: 0.9 })}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#A78BFA]/15 text-violet-700 hover:bg-[#A78BFA] hover:text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    Nghe đọc mẫu
                  </button>
                </div>
              </div>
              <p className="text-base sm:text-lg font-semibold text-[#0F172A] leading-relaxed">
                {current.text}
              </p>
              <p className="text-xs text-slate-600 border-t border-slate-200/70 pt-2.5">
                <strong>Dịch nghĩa:</strong> {current.vi}
              </p>
            </div>
          )}

          {mode === 'qa' && (
            <div className="space-y-3">
              <div className="rounded-2xl bg-white/65 border border-white/70 p-5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Câu hỏi phỏng vấn / giao tiếp
                  </span>
                  <button
                    onClick={() => speakText(current.question)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#A78BFA]/15 text-violet-700 hover:bg-[#A78BFA] hover:text-white text-xs font-bold transition cursor-pointer"
                  >
                    <Volume2 className="w-4 h-4" />
                    Nghe câu hỏi
                  </button>
                </div>
                <p className="text-lg font-bold text-[#0F172A]">{current.question}</p>
                <p className="text-xs text-slate-600">{current.questionVi}</p>
                <p className="text-xs text-amber-700 font-medium pt-1 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  {current.tips}
                </p>
              </div>

              <div>
                <button
                  onClick={() => setShowSample((s) => !s)}
                  className="text-xs font-bold text-violet-700 hover:underline cursor-pointer"
                >
                  {showSample ? 'Ẩn câu trả lời mẫu' : 'Xem & nghe câu trả lời mẫu gợi ý'}
                </button>
                {showSample && (
                  <div className="mt-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3.5 flex items-start justify-between gap-3">
                    <p className="text-sm text-emerald-950 font-medium">{current.sample}</p>
                    <button
                      onClick={() => speakText(current.sample)}
                      className="p-2 rounded-lg bg-white/80 text-emerald-700 hover:bg-emerald-600 hover:text-white transition cursor-pointer shrink-0"
                    >
                      <Volume2 className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Mic Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <MagneticButton
              onClick={startListening}
              className={`inline-flex items-center gap-2 px-6 py-3 rounded-2xl text-sm font-bold ${
                listening
                  ? 'bg-pink-600 text-white animate-pulse'
                  : 'bg-gradient-to-r from-[#34D399] via-[#22b8cf] to-[#A78BFA] text-[#0B0E17]'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Đang nghe... (Nhấn để dừng)' : 'Nhấn để bắt đầu nói'}
            </MagneticButton>

            {(transcript || interim) && (
              <button
                onClick={() => {
                  setTranscript('');
                  setInterim('');
                }}
                className="inline-flex items-center gap-1.5 px-4 py-3 rounded-2xl bg-white/65 border border-white/60 text-xs font-bold text-slate-700 hover:text-[#0F172A] transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Nói lại
              </button>
            )}
          </div>

          {error && (
            <div className="rounded-xl bg-pink-500/15 border border-pink-500/30 px-4 py-3 text-xs text-pink-900 font-medium flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-pink-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Live / Final Recognition Result */}
          {(interim || transcript) && (
            <div className="rounded-2xl bg-white/75 border border-white/80 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Nội dung bạn vừa nói
                </span>
                {evaluation && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-extrabold ${
                      evaluation.score >= 80
                        ? 'bg-emerald-500/20 text-emerald-800'
                        : evaluation.score >= 50
                          ? 'bg-amber-500/20 text-amber-800'
                          : 'bg-pink-500/20 text-pink-800'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Độ khớp: {evaluation.score}%
                  </span>
                )}
              </div>

              <p className="text-sm font-medium text-[#0F172A]">
                {transcript}
                {interim && <span className="text-slate-400 italic"> {interim}...</span>}
              </p>

              {evaluation && evaluation.results.length > 0 && (
                <div className="pt-2 border-t border-slate-200/70">
                  <div className="text-[11px] font-bold text-slate-500 mb-1.5">
                    Chi tiết từng từ (xanh = phát âm khớp, đỏ = thiếu/chưa rõ):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {evaluation.results.map((r, i) => (
                      <span
                        key={i}
                        className={`px-2 py-0.5 rounded-md text-xs font-semibold ${
                          r.matched
                            ? 'bg-emerald-500/15 text-emerald-800 border border-emerald-500/30'
                            : 'bg-pink-500/15 text-pink-800 border border-pink-500/30'
                        }`}
                      >
                        {r.word}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </DreamyCard>
      ) : null}
    </div>
  );
}
