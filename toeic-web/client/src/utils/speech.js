export const VOICE_PRESETS = [
  { id: 'cool', label: 'Lạnh lùng', pitch: 0.90, rate: 0.88, sample: 'Did you really think you could break me? Let us begin.' },
  { id: 'oneesan', label: 'Ngự tỷ', pitch: 0.86, rate: 0.91, sample: 'Take your time. Tell me, what is on your mind today?' },
  { id: 'playful', label: 'Trong tr\u1EBBo tinh ngh\u1ECBch', pitch: 1.12, rate: 1.0, sample: 'Hehe, ready to practice English with me? It will be fun, I promise!' },
  { id: 'gentle', label: 'Dịu dàng', pitch: 1.04, rate: 0.95, sample: 'Hi there, I am Master. How are you feeling today?' },
  { id: 'energetic', label: 'Năng động', pitch: 1.15, rate: 1.05, sample: 'Awesome! You are doing great, let us keep going!' },
];

const FEMALE_HINTS = [
  'aria', 'jenny', 'michelle', 'ava', 'emma', 'sonia', 'libby', 'maisie',
  'natasha', 'clara', 'zira', 'hazel', 'susan', 'samantha', 'victoria',
  'karen', 'tessa', 'moira', 'fiona', 'female', 'google us english',
  'google uk english female',
];

const MALE_HINTS = [
  'david', 'mark', 'guy', 'christopher', 'eric', 'steffan', 'ryan',
  'george', 'daniel', 'male', 'andrew', 'brian', 'roger',
];

let activeSpeakSession = 0;
let pauseTimer = null;
let activeAudio = null;
let activeAudioUrl = null;
let activeAbort = null;
const ttsCache = new Map();

export function stopSpeaking() {
  activeSpeakSession++;
  if (activeAbort) {
    try {
      activeAbort.abort();
    } catch {
      // ignore
    }
    activeAbort = null;
  }
  if (pauseTimer) {
    clearTimeout(pauseTimer);
    pauseTimer = null;
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.src = '';
    } catch {
      // ignore
    }
    activeAudio = null;
  }
  if (activeAudioUrl) {
    URL.revokeObjectURL(activeAudioUrl);
    activeAudioUrl = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

export function getEnglishVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  return window.speechSynthesis
    .getVoices()
    .filter((v) => v.lang.toLowerCase().startsWith('en'));
}

export function pickFemaleVoice(voices, preferredURI) {
  if (!voices.length) return null;
  if (preferredURI) {
    const exact = voices.find((v) => v.voiceURI === preferredURI);
    if (exact) return exact;
  }

  const scoreVoice = (v) => {
    const name = v.name.toLowerCase();
    let score = 0;
    if (v.lang === 'en-US') score += 6;
    if (name.includes('natural')) score += 35;
    if (name.includes('online')) score += 20;
    if (name.includes('google')) score += 18;
    if (name.includes('aria') || name.includes('jenny') || name.includes('ava') || name.includes('emma')) {
      score += 15;
    }
    if (FEMALE_HINTS.some((h) => name.includes(h))) score += 20;
    if (MALE_HINTS.some((h) => name.includes(h))) score -= 35;
    if (name.includes('desktop') || name.includes('espeak')) score -= 12;
    return score;
  };

  return [...voices].sort((a, b) => scoreVoice(b) - scoreVoice(a))[0];
}

function buildProsodyChunks(text, basePitch, baseRate) {
  const rawParts = (text || '')
    .replace(/([.!?])\s+/g, '$1|')
    .replace(/([,;:])\s+/g, '$1|')
    .split('|')
    .map((s) => s.trim())
    .filter(Boolean);

  if (rawParts.length === 0) return [];

  return rawParts.map((part, idx) => {
    const isLast = idx === rawParts.length - 1;
    let p = basePitch;
    let r = baseRate;
    let pauseMs = 95;

    if (part.endsWith('?')) {
      p = Math.min(1.5, basePitch + 0.08);
      r = Math.max(0.82, baseRate * 0.98);
      pauseMs = 190;
    } else if (part.endsWith('!')) {
      p = Math.min(1.5, basePitch + 0.07);
      r = Math.min(1.2, baseRate * 1.03);
      pauseMs = 170;
    } else if (part.endsWith(',') || part.endsWith(';') || part.endsWith(':')) {
      p = Math.min(1.5, basePitch + 0.03);
      r = baseRate;
      pauseMs = 115;
    } else if (isLast) {
      p = Math.max(0.75, basePitch - 0.03);
      r = Math.max(0.82, baseRate * 0.96);
      pauseMs = 0;
    } else {
      p = idx % 2 === 0 ? basePitch + 0.02 : basePitch - 0.01;
      pauseMs = 180;
    }

    return { text: part, pitch: p, rate: r, pauseMs };
  });
}

function speakWithBrowser(text, { session, rate, pitch, preset, savedURI, lang, onStart, onEnd }) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    if (onEnd) onEnd();
    return;
  }

  const baseRate = rate ?? preset.rate;
  const basePitch = pitch ?? preset.pitch;
  const voices = getEnglishVoices();
  const chosen = pickFemaleVoice(voices, savedURI);

  const chunks = buildProsodyChunks(text, basePitch, baseRate);
  if (chunks.length === 0) {
    if (onEnd) onEnd();
    return;
  }

  let started = false;

  const speakChunk = (index) => {
    if (session !== activeSpeakSession) return;
    if (index >= chunks.length) {
      if (onEnd) onEnd();
      return;
    }

    const chunk = chunks[index];
    const utterance = new SpeechSynthesisUtterance(chunk.text);
    utterance.lang = lang;
    utterance.rate = chunk.rate;
    utterance.pitch = chunk.pitch;
    if (chosen) utterance.voice = chosen;

    utterance.onstart = () => {
      if (session !== activeSpeakSession) return;
      if (!started) {
        started = true;
        if (onStart) onStart();
      }
    };

    utterance.onend = () => {
      if (session !== activeSpeakSession) return;
      if (index + 1 >= chunks.length) {
        if (onEnd) onEnd();
        return;
      }
      pauseTimer = setTimeout(() => speakChunk(index + 1), chunk.pauseMs);
    };

    utterance.onerror = () => {
      if (session !== activeSpeakSession) return;
      if (onEnd) onEnd();
    };

    window.speechSynthesis.speak(utterance);
  };

  speakChunk(0);
}

export async function speakText(
  text,
  { rate, pitch, presetId, voiceURI, lang = 'en-US', onStart, onEnd } = {}
) {
  if (typeof window === 'undefined') return;
  const clean = (text || '').trim();
  if (!clean) {
    if (onEnd) onEnd();
    return;
  }

  stopSpeaking();
  const session = activeSpeakSession;

  const savedPresetId =
    presetId || (typeof localStorage !== 'undefined' ? localStorage.getItem('master_voice_style') : null) || 'cool';
  const preset = VOICE_PRESETS.find((p) => p.id === savedPresetId) || VOICE_PRESETS[0];

  const savedURI =
    voiceURI ?? (typeof localStorage !== 'undefined' ? localStorage.getItem('master_voice_uri') : null);

  const chatterboxUrl =
    typeof localStorage !== 'undefined'
      ? (localStorage.getItem('chatterbox_url') || '').trim().replace(/\/+$/, '')
      : '';

  // Priority: 1. Chatterbox TTS (if configured) -> 2. Cloudflare Workers AI /api/tts -> 3. Browser SpeechSynthesis
  if (!savedURI) {
    try {
      const endpoint = chatterboxUrl ? `${chatterboxUrl}/tts` : '/api/tts';
      const cacheKey = `${chatterboxUrl ? 'cb' : 'ai'}:${savedPresetId}:${clean}`;
      let blob = ttsCache.get(cacheKey);
      if (!blob) {
        activeAbort = new AbortController();
        let resp = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text: clean, presetId: savedPresetId }),
          signal: activeAbort.signal,
        });
        // If Chatterbox server is offline, seamlessly try Workers AI /api/tts
        if (!resp.ok && chatterboxUrl) {
          resp = await fetch('/api/tts', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: clean, presetId: savedPresetId }),
            signal: activeAbort.signal,
          });
        }
        if (!resp.ok) throw new Error('TTS unavailable');
        blob = await resp.blob();
        if (ttsCache.size > 40) {
          const firstKey = ttsCache.keys().next().value;
          ttsCache.delete(firstKey);
        }
        ttsCache.set(cacheKey, blob);
      }

      if (session !== activeSpeakSession) return;

      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      if (rate && rate < 0.8) {
        audio.playbackRate = 0.72;
      } else if (!chatterboxUrl) {
        // Match the pacing of the 4 reference mp3 styles when using Cloud AI
        const rateMap = { cool: 0.9, oneesan: 0.93, playful: 1.0, gentle: 0.96, energetic: 1.05 };
        audio.playbackRate = rateMap[savedPresetId] || 1.0;
      }
      activeAudio = audio;
      activeAudioUrl = url;

      audio.onplay = () => {
        if (session === activeSpeakSession && onStart) onStart();
      };
      audio.onended = () => {
        if (session === activeSpeakSession && onEnd) onEnd();
      };
      audio.onerror = () => {
        if (session !== activeSpeakSession) return;
        speakWithBrowser(clean, { session, rate, pitch, preset, savedURI, lang, onStart, onEnd });
      };

      await audio.play();
      return;
    } catch {
      if (session !== activeSpeakSession) return;
      // Fallback seamlessly to browser SpeechSynthesis
    }
  }

  speakWithBrowser(clean, { session, rate, pitch, preset, savedURI, lang, onStart, onEnd });
}
