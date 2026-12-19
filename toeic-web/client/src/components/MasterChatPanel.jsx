import { useEffect, useRef, useState } from 'react';
import { api } from '../utils/api';
import { speakText, stopSpeaking, VOICE_PRESETS, getEnglishVoices } from '../utils/speech';
import {
  Mic,
  MicOff,
  Volume2,
  Send,
  Bot,
  RotateCcw,
  Sparkles,
  Languages,
  AlertCircle,
  Eye,
  EyeOff,
  Server,
} from 'lucide-react';
import { DreamyCard, MagneticButton } from './DreamyEffects';
import MasterVtuberCanvas from './MasterVtuberCanvas';

const SCENARIOS = [
  {
    id: 'free_chat',
    label: 'Giao tiếp tự do',
    welcomeEn: "Hello! I'm Master, your AI speaking partner. How are you doing today?",
    welcomeVi: 'Xin chào! Mình là Master, bạn đồng hành luyện nói AI của bạn. Hôm nay bạn thế nào?',
  },
  {
    id: 'interview',
    label: 'Phỏng vấn xin việc',
    welcomeEn: "Welcome to our interview! I'm Master. To begin, could you tell me a little about yourself?",
    welcomeVi: 'Chào mừng đến buổi phỏng vấn! Mình là Master. Để bắt đầu, bạn hãy giới thiệu ngắn gọn về bản thân nhé.',
  },
  {
    id: 'office',
    label: 'Văn phòng & Công việc',
    welcomeEn: "Good morning at the office! I'm Master. What tasks or projects are you working on today?",
    welcomeVi: 'Chào buổi sáng tại văn phòng! Mình là Master. Hôm nay bạn đang làm công việc hay dự án gì?',
  },
  {
    id: 'travel',
    label: 'Du lịch & Sân bay',
    welcomeEn: "Welcome aboard! I'm Master. Where are you flying to today, for work or vacation?",
    welcomeVi: 'Chào mừng lên chuyến bay! Mình là Master. Hôm nay bạn bay đi đâu, công tác hay du lịch?',
  },
];

export default function MasterChatPanel({ user }) {
  const [scenario, setScenario] = useState('free_chat');
  const [messages, setMessages] = useState(() => {
    const s = SCENARIOS[0];
    return [{ id: 'init', role: 'master', text: s.welcomeEn, vi: s.welcomeVi }];
  });
  const [input, setInput] = useState('');
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [thinking, setThinking] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [showVi, setShowVi] = useState(true);
  const [show3D, setShow3D] = useState(true);
  const [autoListen, setAutoListen] = useState(false);
  const [error, setError] = useState('');
  const [voiceStyle, setVoiceStyle] = useState(
    () => localStorage.getItem('master_voice_style') || 'cool'
  );
  const [voiceURI, setVoiceURI] = useState(
    () => localStorage.getItem('master_voice_uri') || ''
  );
  const [voices, setVoices] = useState(() => getEnglishVoices());
  const [showCbConfig, setShowCbConfig] = useState(false);
  const [cbUrl, setCbUrl] = useState(() => localStorage.getItem('chatterbox_url') || '');
  const [cbStatus, setCbStatus] = useState('');
  const [showDiscuteTools, setShowDiscuteTools] = useState(false);
  const [situationInput, setSituationInput] = useState('');
  const [customContext, setCustomContext] = useState(null);
  const [genLoading, setGenLoading] = useState(false);
  const [coachReview, setCoachReview] = useState('');
  const [reviewLoading, setReviewLoading] = useState(false);
  const [micLang, setMicLang] = useState(
    () => localStorage.getItem('master_mic_lang') || 'vi-VN'
  );
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  useEffect(() => {
    const syncVoices = () => setVoices(getEnglishVoices());
    syncVoices();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.addEventListener('voiceschanged', syncVoices);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', syncVoices);
    }
  }, []);

  const recognitionRef = useRef(null);
  const bottomRef = useRef(null);
  const autoListenRef = useRef(autoListen);
  autoListenRef.current = autoListen;

  const SpeechRecognition =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const stopMic = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    setListening(false);
  };

  useEffect(() => {
    return () => {
      stopMic();
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, interim, thinking]);

  const speakMaster = (text, overridePresetId, overrideURI) => {
    const presetId = overridePresetId || voiceStyle;
    const uri = overrideURI !== undefined ? overrideURI : voiceURI;
    speakText(text, {
      presetId,
      voiceURI: uri,
      onStart: () => setSpeaking(true),
      onEnd: () => {
        setSpeaking(false);
        if (autoListenRef.current) {
          startMic();
        }
      },
    });
  };

  const handleSelectVoiceStyle = (id) => {
    setVoiceStyle(id);
    localStorage.setItem('master_voice_style', id);
    const preset = VOICE_PRESETS.find((p) => p.id === id);
    if (preset) {
      speakMaster(preset.sample, id, voiceURI);
    }
  };

  const handleSelectVoiceURI = (uri) => {
    setVoiceURI(uri);
    localStorage.setItem('master_voice_uri', uri);
    const preset = VOICE_PRESETS.find((p) => p.id === voiceStyle);
    if (preset) {
      speakMaster(preset.sample, voiceStyle, uri);
    }
  };

  const handleSaveChatterbox = async (e) => {
    e.preventDefault();
    const clean = cbUrl.trim().replace(/\/+$/, '');
    if (!clean) {
      localStorage.removeItem('chatterbox_url');
      setCbStatus('Đã tắt Chatterbox (đang dùng Cloud AI).');
      return;
    }
    setCbStatus('Đang kiểm tra kết nối...');
    try {
      const resp = await fetch(`${clean}/health`);
      if (!resp.ok) throw new Error('Server không phản hồi');
      const data = await resp.json();
      localStorage.setItem('chatterbox_url', clean);
      setCbUrl(clean);
      setCbStatus(`Đã kết nối Chatterbox (${data.device || 'ready'})!`);
    } catch {
      localStorage.setItem('chatterbox_url', clean);
      setCbStatus('Đã lưu URL (chưa thấy server phản hồi — sẽ tự dùng Cloud AI khi server tắt).');
    }
  };

  const welcomeFor = (id) => {
    const s = SCENARIOS.find((x) => x.id === id) || SCENARIOS[0];
    return { id: `init-${id}`, role: 'master', text: s.welcomeEn, vi: s.welcomeVi };
  };

  // Load saved conversation for the current scenario (persisted per user)
  const loadHistory = async (id) => {
    try {
      const saved = await api.getChatHistory(id);
      const restored = (saved || []).map((m) => ({
        id: `db-${m.id}`,
        role: m.role,
        text: m.text,
        vi: m.vi || '',
        tip: m.tip || '',
      }));
      setMessages([welcomeFor(id), ...restored]);
    } catch {
      setMessages([welcomeFor(id)]);
    }
  };

  useEffect(() => {
    loadHistory(scenario);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scenario, user?.id]);

  const switchScenario = (nextId) => {
    if (nextId === scenario) return;
    stopMic();
    stopSpeaking();
    setError('');
    setInterim('');
    setScenario(nextId);
  };

  const resetScenario = async (nextId = scenario) => {
    if (!window.confirm('Xóa toàn bộ hội thoại đã lưu của chủ đề này và bắt đầu lại?')) return;
    stopMic();
    stopSpeaking();
    setError('');
    setInterim('');
    try {
      await api.clearChatHistory(nextId);
    } catch {
      // ignore
    }
    const w = welcomeFor(nextId);
    setMessages([w]);
    speakMaster(w.text);
  };

  const sendToMaster = async (rawText) => {
    const clean = (rawText || '').trim();
    if (!clean || thinking) return;

    setError('');
    setInput('');
    const userMsg = { id: `u-${Date.now()}`, role: 'user', text: clean };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setThinking(true);

    try {
      const res = await api.chatMaster({
        message: clean,
        history: nextHistory.slice(-8).map((m) => ({ role: m.role, text: m.text })),
        scenario,
        customContext: customContext?.en || '',
        userName: user?.name || 'friend',
      });
      const masterMsg = {
        id: `m-${Date.now()}`,
        role: 'master',
        text: res.reply_en,
        vi: res.reply_vi,
        tip: res.tip_vi,
      };
      setMessages((prev) => [...prev, masterMsg]);
      speakMaster(res.reply_en);
    } catch (err) {
      setError(err.message || 'Không thể kết nối với Master AI');
    } finally {
      setThinking(false);
    }
  };

  const handleGenerateContext = async (random = false) => {
    if (genLoading) return;
    setGenLoading(true);
    setError('');
    try {
      const res = await api.generateContext({
        situation: situationInput,
        random,
      });
      if (res.context) {
        setCustomContext({ en: res.context, vi: res.context_vi || '' });
        setCoachReview('');
      }
    } catch (err) {
      setError(err.message || 'Không thể tạo bối cảnh');
    } finally {
      setGenLoading(false);
    }
  };

  const handleReviewChat = async () => {
    if (reviewLoading) return;
    const chatHistory = messages.filter((m) => !String(m.id).startsWith('init-'));
    if (chatHistory.length === 0) {
      setError('Hãy trò chuyện vài câu trước khi đánh giá nhé.');
      return;
    }
    setReviewLoading(true);
    setError('');
    try {
      const res = await api.reviewChat({
        history: chatHistory.map((m) => ({ role: m.role, text: m.text })),
        scenario,
        customContext: customContext?.en || '',
      });
      setCoachReview(res.review || '');
    } catch (err) {
      setError(err.message || 'Không thể đánh giá hội thoại');
    } finally {
      setReviewLoading(false);
    }
  };

  const startMic = async () => {
    if (listening) {
      stopMic();
      return;
    }
    stopSpeaking();
    setSpeaking(false);
    setError('');
    setInterim('');

    // Bilingual AI Whisper mode (handles mixed Vietnamese + English in one sentence)
    if (micLang === 'auto') {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        setError('Trình duyệt không hỗ trợ ghi âm. Hãy thử chế độ EN hoặc VI.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = async () => {
          stream.getTracks().forEach((t) => t.stop());
          setListening(false);
          setInterim('');
          const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
          if (blob.size < 500) return;
          setThinking(true);
          try {
            const resp = await fetch('/api/stt', { method: 'POST', body: blob });
            const data = await resp.json();
            setThinking(false);
            if (data.text) {
              sendToMaster(data.text);
            } else {
              setError('Master chưa nghe rõ. Bạn hãy bấm Micro và nói lại nhé!');
            }
          } catch {
            setThinking(false);
            setError('Không thể nhận dạng giọng nói lúc này.');
          }
        };
        mediaRecorderRef.current = recorder;
        setListening(true);
        setInterim('Đang ghi âm song ngữ (bấm lại Micro để gửi)');
        recorder.start();
      } catch {
        setError('Bạn chưa cấp quyền Micro cho trình duyệt.');
      }
      return;
    }

    if (!SpeechRecognition) {
      setError('Trình duyệt chưa hỗ trợ Micro. Hãy dùng Google Chrome/Edge hoặc gõ tin nhắn bên dưới.');
      return;
    }

    const rec = new SpeechRecognition();
    rec.lang = micLang;
    rec.continuous = false;
    rec.interimResults = true;

    let finalStr = '';
    rec.onresult = (e) => {
      let inter = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalStr += (finalStr ? ' ' : '') + r[0].transcript;
        else inter += r[0].transcript;
      }
      setInterim(inter.trim());
    };

    rec.onerror = (e) => {
      if (e.error === 'not-allowed') {
        setError('Bạn chưa cấp quyền Micro cho trình duyệt.');
      } else if (e.error === 'no-speech') {
        setError('Master chưa nghe rõ. Bạn hãy bấm Micro và nói lại nhé!');
      } else if (e.error !== 'aborted') {
        setError(`Lỗi Micro: ${e.error}`);
      }
      setListening(false);
      setInterim('');
    };

    rec.onend = () => {
      setListening(false);
      setInterim('');
      if (finalStr.trim()) {
        sendToMaster(finalStr.trim());
      }
    };

    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  };

  const statusText = listening
    ? 'Master đang lắng nghe bạn...'
    : thinking
      ? 'Master đang suy nghĩ câu trả lời...'
      : speaking
        ? 'Master đang nói...'
        : 'Sẵn sàng trò chuyện tiếng Anh cùng bạn';

  return (
    <DreamyCard className="max-w-5xl mx-auto rounded-3xl p-5 space-y-4">
      {/* Master Header & Avatar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/60">
        <div className="flex items-center gap-3">
          <div
            className={`w-11 h-11 rounded-2xl bg-gradient-to-br from-[#34D399] via-[#22b8cf] to-[#A78BFA] text-white flex items-center justify-center shadow-lg ${
              speaking || listening ? 'animate-pulse ring-4 ring-[#34D399]/30' : ''
            }`}
          >
            <Bot className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-extrabold text-[#0F172A]">Master AI</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-800">
                Voice Coach
              </span>
            </div>
            <p className="text-xs text-slate-600">{statusText}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setShow3D((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              show3D
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800'
                : 'bg-white/60 border-white/60 text-slate-600'
            }`}
          >
            {show3D ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            VTuber 3D
          </button>
          <button
            onClick={() => setShowVi((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              showVi
                ? 'bg-[#A78BFA]/20 border-[#A78BFA]/40 text-violet-800'
                : 'bg-white/60 border-white/60 text-slate-600'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            Dịch Việt
          </button>
          <button
            onClick={() => setAutoListen((a) => !a)}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
              autoListen
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800'
                : 'bg-white/60 border-white/60 text-slate-600'
            }`}
            title="Tự bật Micro sau khi Master nói xong"
          >
            <Mic className="w-3.5 h-3.5" />
            Tự nghe tiếp
          </button>
          <button
            onClick={() => resetScenario(scenario)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/65 border border-white/60 text-xs font-bold text-slate-700 hover:text-[#0F172A] transition cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Làm mới
          </button>
        </div>
      </div>

      {/* Scenario Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {SCENARIOS.map((s) => (
          <button
            key={s.id}
            onClick={() => switchScenario(s.id)}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition cursor-pointer ${
              scenario === s.id
                ? 'bg-[#0F172A] text-white'
                : 'bg-white/60 text-slate-700 hover:text-[#0F172A] border border-white/50'
            }`}
          >
            {s.label}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowDiscuteTools((v) => !v)}
          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition cursor-pointer ${
            showDiscuteTools || customContext
              ? 'bg-[#A78BFA]/20 border-[#A78BFA]/40 text-violet-800'
              : 'bg-white/60 border-white/50 text-slate-700 hover:text-[#0F172A]'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5" />
          Bối cảnh & Đánh giá
        </button>
      </div>

      {showDiscuteTools && (
        <div className="rounded-2xl bg-white/65 border border-white/75 p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={situationInput}
              onChange={(e) => setSituationInput(e.target.value)}
              placeholder="Nhập tình huống bất kỳ (vd: airport security, ordering coffee)..."
              className="flex-1 min-w-[200px] px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-[#0F172A] focus:outline-none focus:border-[#A78BFA]"
            />
            <button
              type="button"
              disabled={genLoading}
              onClick={() => handleGenerateContext(false)}
              className="px-3 py-1.5 rounded-xl bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-50 transition cursor-pointer"
            >
              {genLoading ? 'Đang tạo...' : 'Tạo bối cảnh'}
            </button>
            <button
              type="button"
              disabled={genLoading}
              onClick={() => handleGenerateContext(true)}
              className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-[#0F172A] hover:bg-slate-50 disabled:opacity-50 transition cursor-pointer"
            >
              Ngẫu nhiên
            </button>
            <button
              type="button"
              disabled={reviewLoading}
              onClick={handleReviewChat}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 disabled:opacity-50 transition cursor-pointer"
            >
              {reviewLoading ? 'Đang chấm...' : 'Đánh giá hội thoại'}
            </button>
          </div>
          {customContext && (
            <div className="rounded-xl bg-violet-500/10 border border-violet-500/25 p-2.5 text-xs text-slate-800 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-violet-900">Bối cảnh đang nhập vai:</span>
                <button
                  type="button"
                  onClick={() => setCustomContext(null)}
                  className="text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                >
                  Bỏ bối cảnh riêng
                </button>
              </div>
              <p className="leading-relaxed">{customContext.en}</p>
              {showVi && customContext.vi && (
                <p className="text-slate-600 italic leading-relaxed">{customContext.vi}</p>
              )}
            </div>
          )}
          {coachReview && (
            <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/25 p-2.5 text-xs text-slate-800 whitespace-pre-wrap leading-relaxed">
              <div className="font-bold text-emerald-900 mb-1">Nhận xét từ AI Coach:</div>
              {coachReview}
            </div>
          )}
        </div>
      )}

      {/* Female Voice Style & System Voice Selector */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-white/55 border border-white/60 px-3.5 py-2.5">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-bold text-slate-600 mr-1 flex items-center gap-1">
            <Volume2 className="w-3.5 h-3.5 text-violet-600" />
            Kiểu giọng nữ:
          </span>
          {VOICE_PRESETS.map((p) => (
            <button
              key={p.id}
              onClick={() => handleSelectVoiceStyle(p.id)}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition cursor-pointer ${
                voiceStyle === p.id
                  ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white shadow-sm'
                  : 'bg-white/70 text-slate-700 hover:text-[#0F172A] border border-white/60'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowCbConfig((v) => !v)}
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
              cbUrl
                ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-800'
                : 'bg-white/75 border-white/70 text-slate-700 hover:text-[#0F172A]'
            }`}
            title="Cấu hình server Chatterbox TTS riêng"
          >
            <Server className="w-3 h-3" />
            {cbUrl ? 'Chatterbox On' : 'Chatterbox'}
          </button>

          <select
            value={voiceURI}
            onChange={(e) => handleSelectVoiceURI(e.target.value)}
            className="px-2.5 py-1 rounded-lg bg-white/80 border border-white/70 text-[11px] font-semibold text-[#0F172A] max-w-[190px] focus:outline-none focus:border-[#A78BFA]"
            title="Chọn giọng hệ thống"
          >
            <option value="">Tự động (Giọng AI)</option>
            {voices.map((v) => (
              <option key={v.voiceURI} value={v.voiceURI}>
                {v.name} ({v.lang})
              </option>
            ))}
          </select>
        </div>
      </div>

      {showCbConfig && (
        <form
          onSubmit={handleSaveChatterbox}
          className="rounded-2xl bg-white/70 border border-white/80 px-3.5 py-2.5 flex flex-wrap items-center gap-2"
        >
          <span className="text-[11px] font-bold text-[#0F172A]">Chatterbox URL:</span>
          <input
            type="text"
            value={cbUrl}
            onChange={(e) => setCbUrl(e.target.value)}
            placeholder="http://localhost:8000 (để trống = dùng Cloud AI)"
            className="flex-1 min-w-[200px] px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-[#0F172A] focus:outline-none focus:border-[#A78BFA]"
          />
          <button
            type="submit"
            className="px-3 py-1 rounded-lg bg-[#0F172A] text-white text-[11px] font-bold hover:bg-slate-800 transition cursor-pointer"
          >
            Lưu & Test
          </button>
          {cbStatus && <span className="text-[11px] font-medium text-slate-700 w-full">{cbStatus}</span>}
        </form>
      )}

      {/* 3D VTuber Stage + Chat Messages */}
      <div className={`grid grid-cols-1 ${show3D ? 'lg:grid-cols-12' : ''} gap-4`}>
        {show3D && (
          <div className="lg:col-span-5 h-[340px] lg:h-[400px]">
            <MasterVtuberCanvas
              modelUrl="/models/master.vrm"
              speaking={speaking}
              listening={listening}
              thinking={thinking}
            />
          </div>
        )}

        <div className={`${show3D ? 'lg:col-span-7' : ''} flex flex-col justify-between`}>
          <div className="h-[320px] lg:h-[340px] overflow-y-auto space-y-3 pr-1">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
                m.role === 'user'
                  ? 'bg-gradient-to-r from-[#A78BFA] to-[#F472B6] text-white'
                  : 'bg-white/85 border border-white text-[#0F172A]'
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <p className="font-medium leading-relaxed">{m.text}</p>
                {m.role === 'master' && (
                  <button
                    onClick={() => speakMaster(m.text)}
                    className="p-1.5 rounded-lg bg-[#A78BFA]/15 text-violet-700 hover:bg-[#A78BFA] hover:text-white transition cursor-pointer shrink-0"
                    title="Nghe Master nói lại"
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              {m.role === 'master' && showVi && m.vi && (
                <p className="text-xs text-slate-600 mt-1.5 pt-1.5 border-t border-slate-200/70">
                  {m.vi}
                </p>
              )}
              {m.role === 'master' && m.tip && (
                <p className="text-[11px] text-amber-800 bg-amber-500/10 rounded-lg px-2.5 py-1.5 mt-2 flex items-start gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                  <span>{m.tip}</span>
                </p>
              )}
            </div>
          </div>
        ))}

        {interim && (
          <div className="flex justify-end">
            <div className="max-w-[85%] rounded-2xl px-4 py-2.5 text-sm bg-violet-500/20 text-[#0F172A] italic">
              {interim}...
            </div>
          </div>
        )}

        {thinking && (
          <div className="flex justify-start">
            <div className="rounded-2xl px-4 py-2.5 text-xs font-semibold bg-white/75 text-slate-600 animate-pulse">
              Master đang trả lời...
            </div>
          </div>
        )}
        <div ref={bottomRef} />
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-pink-500/15 border border-pink-500/30 px-3.5 py-2.5 text-xs text-pink-900 font-medium flex items-center gap-2">
          <AlertCircle className="w-4 h-4 text-pink-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Voice + Text Input Bar */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendToMaster(input);
        }}
        className="flex flex-wrap sm:flex-nowrap items-center gap-2 pt-2 border-t border-white/60"
      >
        <MagneticButton
          type="button"
          onClick={startMic}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold shrink-0 ${
            listening
              ? 'bg-pink-600 text-white animate-pulse'
              : 'bg-gradient-to-r from-[#34D399] to-[#A78BFA] text-[#0B0E17]'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          {listening ? (micLang === 'auto' ? 'Bấm để gửi' : 'Đang nghe...') : 'Nói với Master'}
        </MagneticButton>

        <select
          value={micLang}
          onChange={(e) => {
            const val = e.target.value;
            setMicLang(val);
            localStorage.setItem('master_mic_lang', val);
          }}
          disabled={listening}
          className="px-2.5 py-2.5 rounded-2xl bg-white/80 border border-white/70 text-xs font-bold text-[#0F172A] focus:outline-none focus:border-[#A78BFA] shrink-0 cursor-pointer"
          title="Ngôn ngữ nhận dạng giọng nói"
        >
          <option value="vi-VN">Mic: Tiếng Việt</option>
          <option value="en-US">Mic: English</option>
          <option value="auto">Mic: Song ngữ (AI)</option>
        </select>

        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Hoặc gõ tiếng Anh tại đây rồi nhấn Gửi..."
          className="flex-1 min-w-[180px] px-3.5 py-2.5 rounded-2xl bg-white/75 border border-white/70 text-sm text-[#0F172A] placeholder-slate-500 focus:outline-none focus:border-[#A78BFA]"
        />

        <button
          type="submit"
          disabled={!input.trim() || thinking}
          className="px-4 py-2.5 rounded-2xl bg-[#0F172A] text-white text-xs font-bold hover:bg-slate-800 disabled:opacity-40 transition cursor-pointer inline-flex items-center gap-1.5 shrink-0"
        >
          <Send className="w-3.5 h-3.5" />
          Gửi
        </button>
      </form>
    </DreamyCard>
  );
}
