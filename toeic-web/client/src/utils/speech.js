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

const VI_CHAR_RE =
  /[àáảãạăằắẳẵặâầấẩẫậđèéẻẽẹêềếểễệìíỉĩịòóỏõọôồốổỗộơờớởỡợùúủũụưừứửữựỳýỷỹỵ]/i;

function splitMixedLangSegments(text) {
  if (!VI_CHAR_RE.test(text)) {
    return [{ lang: 'en', text }];
  }
  const tokens = text.split(/\s+/).filter(Boolean);
  const segments = [];
  let currentLang = null;
  let buf = [];

  const flush = () => {
    if (buf.length) {
      const joined = buf.join(' ').trim();
      if (joined) segments.push({ lang: currentLang, text: joined });
      buf = [];
    }
  };

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const isViToken = VI_CHAR_RE.test(tok);
    const prevEndedSentence = i > 0 && /[.!?]["']?$/.test(tokens[i - 1]);
    const isCapitalizedNamePart =
      !isViToken &&
      currentLang === 'vi' &&
      !prevEndedSentence &&
      /^[A-Z][a-z]+[,!?."']*$/.test(tok);

    const tokLang = isViToken || isCapitalizedNamePart ? 'vi' : 'en';
    if (tokLang !== currentLang) {
      flush();
      currentLang = tokLang;
    }
    buf.push(tok);
  }
  flush();

  // Move trailing sentence punctuation off Vietnamese segments so VI TTS reads cleanly
  for (let i = 0; i < segments.length; i++) {
    if (segments[i].lang === 'vi') {
      const m = segments[i].text.match(/^(.*?)([.!?,;:]+)$/);
      if (m && m[1].trim()) {
        segments[i].text = m[1].trim();
        if (i + 1 < segments.length && segments[i + 1].lang === 'en') {
          segments[i + 1].text = `${m[2]} ${segments[i + 1].text}`;
        }
      }
    }
  }
  return segments.filter((s) => s.text.replace(/[.!?,;:\s]/g, '').length > 0);
}

async function fetchEnglishBlob(clean, { chatterboxUrl, savedPresetId, signal }) {
  const endpoint = chatterboxUrl ? `${chatterboxUrl}/tts` : '/api/tts';
  const cacheKey = `${chatterboxUrl ? 'cb' : 'ai'}:${savedPresetId}:${clean}`;
  let blob = ttsCache.get(cacheKey);
  if (!blob) {
    let resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean, presetId: savedPresetId }),
      signal,
    });
    if (!resp.ok && chatterboxUrl) {
      resp = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: clean, presetId: savedPresetId }),
        signal,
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
  return blob;
}

async function fetchVietnameseBlob(clean, signal) {
  const cacheKey = `vi:${clean}`;
  let blob = ttsCache.get(cacheKey);
  if (!blob) {
    const resp = await fetch('/api/tts-vi', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: clean }),
      signal,
    });
    if (!resp.ok) throw new Error('VI TTS unavailable');
    blob = await resp.blob();
    if (ttsCache.size > 40) {
      const firstKey = ttsCache.keys().next().value;
      ttsCache.delete(firstKey);
    }
    ttsCache.set(cacheKey, blob);
  }
  return blob;
}

function playBlob(blob, playbackRate, session, onFirstPlay) {
  return new Promise((resolve, reject) => {
    if (session !== activeSpeakSession) return resolve();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    if (playbackRate && playbackRate !== 1.0) {
      audio.playbackRate = playbackRate;
    }
    activeAudio = audio;
    activeAudioUrl = url;
    audio.onplay = () => {
      if (session === activeSpeakSession && onFirstPlay) onFirstPlay();
    };
    audio.onended = () => {
      URL.revokeObjectURL(url);
      if (activeAudioUrl === url) activeAudioUrl = null;
      if (activeAudio === audio) activeAudio = null;
      resolve();
    };
    audio.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Audio playback failed'));
    };
    audio.play().catch(reject);
  });
}

function speakVietnameseBrowser(text, session, onFirstPlay) {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window) || session !== activeSpeakSession) {
      return resolve();
    }
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = 'vi-VN';
    const viVoice = window.speechSynthesis
      .getVoices()
      .find((v) => v.lang.toLowerCase().startsWith('vi'));
    if (viVoice) utt.voice = viVoice;
    utt.onstart = () => {
      if (session === activeSpeakSession && onFirstPlay) onFirstPlay();
    };
    utt.onend = () => resolve();
    utt.onerror = () => resolve();
    window.speechSynthesis.speak(utt);
  });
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

  const rateMap = { cool: 0.9, oneesan: 0.93, playful: 1.0, gentle: 0.96, energetic: 1.05 };
  const enPlaybackRate =
    rate && rate < 0.8 ? 0.72 : !chatterboxUrl ? rateMap[savedPresetId] || 1.0 : 1.0;

  const segments = splitMixedLangSegments(clean);

  // Mixed English + Vietnamese proper nouns: pre-fetch in parallel and play sequentially
  if (segments.some((s) => s.lang === 'vi')) {
    activeAbort = new AbortController();
    const signal = activeAbort.signal;
    const blobs = await Promise.all(
      segments.map(async (seg) => {
        try {
          if (seg.lang === 'vi') return await fetchVietnameseBlob(seg.text, signal);
          if (!savedURI) return await fetchEnglishBlob(seg.text, { chatterboxUrl, savedPresetId, signal });
          return null;
        } catch {
          return null;
        }
      })
    );
    if (session !== activeSpeakSession) return;

    let started = false;
    const notifyStart = () => {
      if (!started) {
        started = true;
        if (onStart) onStart();
      }
    };

    for (let i = 0; i < segments.length; i++) {
      if (session !== activeSpeakSession) return;
      const seg = segments[i];
      const blob = blobs[i];
      if (blob) {
        try {
          await playBlob(blob, seg.lang === 'vi' ? 1.0 : enPlaybackRate, session, notifyStart);
          continue;
        } catch {
          // fall through to browser speech
        }
      }
      if (seg.lang === 'vi') {
        await speakVietnameseBrowser(seg.text, session, notifyStart);
      } else {
        await new Promise((resolve) =>
          speakWithBrowser(seg.text, {
            session,
            rate,
            pitch,
            preset,
            savedURI,
            lang,
            onStart: notifyStart,
            onEnd: resolve,
          })
        );
      }
    }
    if (session === activeSpeakSession && onEnd) onEnd();
    return;
  }

  // Pure English: Priority 1. Chatterbox TTS -> 2. Workers AI /api/tts -> 3. Browser SpeechSynthesis
  if (!savedURI) {
    try {
      activeAbort = new AbortController();
      const blob = await fetchEnglishBlob(clean, {
        chatterboxUrl,
        savedPresetId,
        signal: activeAbort.signal,
      });

      if (session !== activeSpeakSession) return;

      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      if (enPlaybackRate !== 1.0) {
        audio.playbackRate = enPlaybackRate;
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
